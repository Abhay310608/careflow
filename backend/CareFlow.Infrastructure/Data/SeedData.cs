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
                new Doctor { FullName = "Dr. Asha Sharma", Specialty = "Cardiology", Department = "Cardiology" },
                new Doctor { FullName = "Dr. Rahul Verma", Specialty = "Neurology", Department = "Neurology" },
                new Doctor { FullName = "Dr. Neha Singh", Specialty = "Dermatology", Department = "Dermatology" },
                new Doctor { FullName = "Dr. Arjun Mehta", Specialty = "General Medicine", Department = "General Medicine" }
            );
            await db.SaveChangesAsync();
        }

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
}
