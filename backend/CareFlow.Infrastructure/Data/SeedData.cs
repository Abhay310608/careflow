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

        if (!await db.DoctorSlots.AnyAsync())
        {
            var doctors = await db.Doctors.Where(d => d.IsActive).ToListAsync();
            var localToday = DateTime.Now.Date;
            var slots = new List<DoctorSlot>();

            foreach (var doctor in doctors)
            {
                var step = Math.Clamp(doctor.ConsultationMinutes, 10, 120);
                for (var dayOffset = 0; dayOffset <= 1; dayOffset++)
                {
                    var day = localToday.AddDays(dayOffset);
                    var start = day.AddHours(9);
                    var end = day.AddHours(17);
                    for (var cursor = start; cursor < end; cursor = cursor.AddMinutes(step))
                    {
                        slots.Add(new DoctorSlot
                        {
                            DoctorId = doctor.Id,
                            StartUtc = DateTime.SpecifyKind(cursor, DateTimeKind.Local).ToUniversalTime()
                        });
                    }
                }
            }

            db.DoctorSlots.AddRange(slots);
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
