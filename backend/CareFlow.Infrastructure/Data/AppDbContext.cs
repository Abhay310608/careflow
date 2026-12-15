using CareFlow.Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace CareFlow.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Doctor> Doctors => Set<Doctor>();
    public DbSet<Appointment> Appointments => Set<Appointment>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // SQL Server datetime2 omits timezone kind; mark persisted timestamps as UTC on read
        // so JSON responses include 'Z' and Angular converts them back to local time.
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    private sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
        v => v.Kind == DateTimeKind.Utc ? v : (v.Kind == DateTimeKind.Unspecified ? DateTime.SpecifyKind(v, DateTimeKind.Utc) : v.ToUniversalTime()),
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>().HasIndex(x => x.Email).IsUnique();
        modelBuilder.Entity<User>().Property(x => x.Email).HasMaxLength(256);
        modelBuilder.Entity<User>().Property(x => x.Role).HasMaxLength(30);

        modelBuilder.Entity<Doctor>().Property(x => x.FullName).HasMaxLength(150);
        modelBuilder.Entity<Doctor>().Property(x => x.Specialty).HasMaxLength(100);
        modelBuilder.Entity<Doctor>().Property(x => x.Department).HasMaxLength(100);

        modelBuilder.Entity<Appointment>()
            .HasOne(x => x.Patient).WithMany().HasForeignKey(x => x.PatientId)
            .OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Appointment>()
            .HasOne(x => x.Doctor).WithMany().HasForeignKey(x => x.DoctorId)
            .OnDelete(DeleteBehavior.Restrict);

        // The database is the final guard against two active bookings for one doctor/time.
        modelBuilder.Entity<Appointment>()
            .HasIndex(x => new { x.DoctorId, x.SlotStartUtc })
            .IsUnique()
            .HasFilter("[Status] <> 'Cancelled'");
    }
}
