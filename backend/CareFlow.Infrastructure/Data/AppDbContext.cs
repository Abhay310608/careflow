using CareFlow.Core.Entities;
using Microsoft.EntityFrameworkCore;

namespace CareFlow.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Doctor> Doctors => Set<Doctor>();
    public DbSet<Appointment> Appointments => Set<Appointment>();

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
