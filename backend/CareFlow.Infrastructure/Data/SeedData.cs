using CareFlow.Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.AspNetCore.Identity;

namespace CareFlow.Infrastructure.Data;

public static class SeedData
{
    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.MigrateAsync();

        if (!await db.Doctors.AnyAsync())
        {
            db.Doctors.AddRange(
                new Doctor { FullName = "Dr. Asha Sharma", Specialty = "Cardiology", Department = "Cardiology", ConsultationMinutes = 30 },
                new Doctor { FullName = "Dr. Rahul Verma", Specialty = "Neurology", Department = "Neurology", ConsultationMinutes = 30 },
                new Doctor { FullName = "Dr. Neha Singh", Specialty = "Dermatology", Department = "Dermatology", ConsultationMinutes = 30 },
                new Doctor { FullName = "Dr. Arjun Mehta", Specialty = "General Medicine", Department = "General Medicine", ConsultationMinutes = 30 }
            );
            await db.SaveChangesAsync();
        }

        await EnsureUpcomingSlotsAsync(db);

        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var email = config["BootstrapAdmin:Email"];
        var password = config["BootstrapAdmin:Password"];
        if (!string.IsNullOrWhiteSpace(email) && !string.IsNullOrWhiteSpace(password) &&
            !await db.Users.AnyAsync(x => x.Email == email.ToLowerInvariant()))
        {
            var hasher = new PasswordHasher<User>();
            var admin = new User { FullName = "CareFlow Administrator", Email = email.ToLowerInvariant(), Role = "Admin" };
            admin.PasswordHash = hasher.HashPassword(admin, password);
            db.Users.Add(admin);
            await db.SaveChangesAsync();
        }
    }

    private static async Task EnsureUpcomingSlotsAsync(AppDbContext db)
    {
        var doctors = await db.Doctors.Where(d => d.IsActive).ToListAsync();
        if (doctors.Count == 0) return;

        var utcToday = DateTime.UtcNow.Date;
        var candidates = new List<(Guid DoctorId, DateTime StartUtc)>();

        foreach (var doctor in doctors)
        {
            var step = Math.Clamp(doctor.ConsultationMinutes, 10, 120);
            for (var dayOffset = 0; dayOffset < 7; dayOffset++)
            {
                var day = utcToday.AddDays(dayOffset);
                // 03:30 UTC - 16:00 UTC covers 09:00 AM - 09:30 PM IST (and daytime UTC)
                var start = day.AddHours(3).AddMinutes(30);
                var end = day.AddHours(16);
                for (var cursor = start; cursor < end; cursor = cursor.AddMinutes(step))
                {
                    candidates.Add((doctor.Id, DateTime.SpecifyKind(cursor, DateTimeKind.Utc)));
                }
            }
        }

        var minUtc = candidates.Min(c => c.StartUtc);
        var maxUtc = candidates.Max(c => c.StartUtc);
        var existingPairs = (await db.DoctorSlots
                .Where(s => s.StartUtc >= minUtc && s.StartUtc <= maxUtc)
                .Select(s => new { s.DoctorId, s.StartUtc })
                .ToListAsync())
            .Select(s => (s.DoctorId, s.StartUtc))
            .ToHashSet();

        var toAdd = candidates
            .Where(c => !existingPairs.Contains(c))
            .Select(c => new DoctorSlot { DoctorId = c.DoctorId, StartUtc = c.StartUtc })
            .ToList();

        if (toAdd.Count > 0)
        {
            db.DoctorSlots.AddRange(toAdd);
            await db.SaveChangesAsync();
        }
    }
}
