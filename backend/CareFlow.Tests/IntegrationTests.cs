using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using CareFlow.Core;
using CareFlow.Core.DTOs;
using CareFlow.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace CareFlow.Tests;

public class CareFlowApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public string TestDbName { get; } = $"CareFlowTest_{Guid.NewGuid():N}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        var connTemplate = Environment.GetEnvironmentVariable("CAREFLOW_TEST_CONNECTION")
            ?? "Server=localhost;Database={DB};Trusted_Connection=True;TrustServerCertificate=True;Connection Timeout=30;";
        var conn = connTemplate.Replace("{DB}", TestDbName, StringComparison.Ordinal);

        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DefaultConnection", conn);
        builder.UseSetting("Jwt:Key", "SuperSecretIntegrationTestJwtKeyAtLeast32CharsLong!");
        builder.UseSetting("Jwt:Issuer", "CareFlow");
        builder.UseSetting("Jwt:Audience", "CareFlowClient");
        builder.UseSetting("BootstrapAdmin:Email", "admin@test.local");
        builder.UseSetting("BootstrapAdmin:Password", "AdminPass123!");
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public new async Task DisposeAsync()
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.EnsureDeletedAsync();
        await base.DisposeAsync();
    }
}

public class IntegrationTests(CareFlowApiFactory factory) : IClassFixture<CareFlowApiFactory>
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    private async Task<HttpClient> CreateClientWithTokenAsync(string fullName, string email, string password, bool register = true)
    {
        var client = factory.CreateClient();
        var url = register ? "/api/auth/register" : "/api/auth/login";
        object payload = register ? new RegisterRequest(fullName, email, password) : new LoginRequest(email, password);
        var res = await client.PostAsJsonAsync(url, payload);
        res.EnsureSuccessStatusCode();
        var auth = await res.Content.ReadFromJsonAsync<AuthResponse>(JsonOpts);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.Token);
        return client;
    }

    private async Task<Guid> GetFirstDoctorIdAsync(HttpClient client)
    {
        var doctors = await client.GetFromJsonAsync<List<JsonElement>>("/api/doctors");
        return doctors![0].GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task UnauthenticatedQueue_ReturnsUnauthorized()
    {
        var client = factory.CreateClient();
        var res = await client.GetAsync("/api/queue/today");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task PatientCannotAccessAdminEndpoints_ReturnsForbidden()
    {
        var patient = await CreateClientWithTokenAsync("Alice Patient", $"alice_{Guid.NewGuid():N}@test.local", "Password123!");
        var res = await patient.GetAsync("/api/admin/summary");
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task ConcurrentBookingForSameSlot_AllowsOnlyOneSuccessAndRejectsSecond()
    {
        var p1 = await CreateClientWithTokenAsync("Patient One", $"p1_{Guid.NewGuid():N}@test.local", "Password123!");
        var p2 = await CreateClientWithTokenAsync("Patient Two", $"p2_{Guid.NewGuid():N}@test.local", "Password123!");
        var doctorId = await GetFirstDoctorIdAsync(p1);
        var slot = DateTime.UtcNow.Date.AddDays(2).AddHours(10);

        var t1 = p1.PostAsJsonAsync("/api/appointments", new CreateAppointmentRequest(doctorId, slot));
        var t2 = p2.PostAsJsonAsync("/api/appointments", new CreateAppointmentRequest(doctorId, slot));
        var results = await Task.WhenAll(t1, t2);

        var codes = results.Select(r => r.StatusCode).OrderBy(c => (int)c).ToArray();
        if (!codes.SequenceEqual([HttpStatusCode.OK, HttpStatusCode.Conflict]))
        {
            var bodies = await Task.WhenAll(results.Select(async r => $"{(int)r.StatusCode}: {await r.Content.ReadAsStringAsync()}"));
            Assert.Fail($"Unexpected responses: {string.Join(" | ", bodies)}");
        }
    }

    [Fact]
    public async Task AppointmentStateMachine_EnforcesValidTransitions_AndRecordsAuditLogs()
    {
        var patient = await CreateClientWithTokenAsync("Bob Patient", $"bob_{Guid.NewGuid():N}@test.local", "Password123!");
        var admin = await CreateClientWithTokenAsync("Admin", "admin@test.local", "AdminPass123!", register: false);
        var doctorId = await GetFirstDoctorIdAsync(patient);
        var slot = DateTime.UtcNow.Date.AddDays(3).AddHours(11);

        var bookRes = await patient.PostAsJsonAsync("/api/appointments", new CreateAppointmentRequest(doctorId, slot));
        bookRes.EnsureSuccessStatusCode();
        var created = await bookRes.Content.ReadFromJsonAsync<AppointmentResponse>(JsonOpts);

        foreach (var nextStatus in new[] { AppointmentStatus.CheckedIn, AppointmentStatus.InConsultation, AppointmentStatus.Completed })
        {
            var statusRes = await admin.PostAsJsonAsync($"/api/appointments/{created!.Id}/status", new UpdateAppointmentStatusRequest(nextStatus));
            Assert.Equal(HttpStatusCode.OK, statusRes.StatusCode);
        }

        // Completed is a terminal state: cancelling it must be rejected.
        var invalidCancel = await admin.PostAsync($"/api/appointments/{created!.Id}/cancel", null);
        Assert.Equal(HttpStatusCode.BadRequest, invalidCancel.StatusCode);

        var auditRes = await admin.GetFromJsonAsync<List<JsonElement>>("/api/admin/audit-logs");
        Assert.Contains(auditRes!, x => x.GetProperty("action").GetString() == "AppointmentStatusChanged");
    }

    [Fact]
    public async Task CancelledSlot_BecomesAvailableAgainForBooking()
    {
        var p1 = await CreateClientWithTokenAsync("Carol Patient", $"carol_{Guid.NewGuid():N}@test.local", "Password123!");
        var p2 = await CreateClientWithTokenAsync("Dave Patient", $"dave_{Guid.NewGuid():N}@test.local", "Password123!");
        var doctorId = await GetFirstDoctorIdAsync(p1);
        var slot = DateTime.UtcNow.Date.AddDays(4).AddHours(14);

        var firstBook = await p1.PostAsJsonAsync("/api/appointments", new CreateAppointmentRequest(doctorId, slot));
        Assert.Equal(HttpStatusCode.OK, firstBook.StatusCode);
        var appt = await firstBook.Content.ReadFromJsonAsync<AppointmentResponse>(JsonOpts);

        var cancelRes = await p1.PostAsync($"/api/appointments/{appt!.Id}/cancel", null);
        Assert.Equal(HttpStatusCode.NoContent, cancelRes.StatusCode);

        var secondBook = await p2.PostAsJsonAsync("/api/appointments", new CreateAppointmentRequest(doctorId, slot));
        Assert.Equal(HttpStatusCode.OK, secondBook.StatusCode);
    }
}
