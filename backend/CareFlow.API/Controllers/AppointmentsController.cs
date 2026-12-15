using System.Data;
using System.Security.Claims;
using CareFlow.API.Hubs;
using CareFlow.Core;
using CareFlow.Core.DTOs;
using CareFlow.Core.Entities;
using CareFlow.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace CareFlow.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class AppointmentsController(AppDbContext db, IHubContext<QueueHub> hub) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private string UserEmail => User.FindFirstValue(ClaimTypes.Email) ?? "";

    [HttpGet("mine")]
    [Authorize(Roles = "Patient")]
    public async Task<IActionResult> Mine()
    {
        var rows = await db.Appointments.Include(x => x.Doctor)
            .Where(x => x.PatientId == UserId)
            .OrderByDescending(x => x.SlotStartUtc)
            .Select(x => new AppointmentResponse(x.Id, x.DoctorId, x.Doctor!.FullName,
                x.SlotStartUtc, x.Status, x.QueueToken))
            .ToListAsync();
        return Ok(rows);
    }

    [HttpPost]
    [Authorize(Roles = "Patient")]
    public async Task<IActionResult> Book(CreateAppointmentRequest request)
    {
        var slot = request.SlotStartUtc;
        if (slot.Kind == DateTimeKind.Unspecified)
            return BadRequest(new { message = "Send SlotStartUtc as an ISO-8601 UTC timestamp." });
        slot = slot.ToUniversalTime();

        if (slot <= DateTime.UtcNow.AddMinutes(5))
            return BadRequest(new { message = "Choose a future appointment time." });

        var doctor = await db.Doctors.FirstOrDefaultAsync(x => x.Id == request.DoctorId && x.IsActive);
        if (doctor is null)
            return NotFound(new { message = "Doctor not found." });

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        Appointment appointment;
        try
        {
            var alreadyBooked = await db.Appointments.AnyAsync(x =>
                x.DoctorId == request.DoctorId && x.SlotStartUtc == slot && x.Status != AppointmentStatus.Cancelled);
            if (alreadyBooked)
                return Conflict(new { message = "This appointment slot has already been booked." });

            var dayCount = await db.Appointments.CountAsync(x =>
                x.DoctorId == request.DoctorId && x.SlotStartUtc.Date == slot.Date && x.Status != AppointmentStatus.Cancelled);
            appointment = new Appointment
            {
                PatientId = UserId,
                DoctorId = request.DoctorId,
                SlotStartUtc = slot,
                Status = AppointmentStatus.Booked,
                QueueToken = dayCount + 1
            };
            db.Appointments.Add(appointment);
            db.AuditLogs.Add(new AuditLog
            {
                UserId = UserId,
                UserEmail = UserEmail,
                Action = "AppointmentBooked",
                EntityType = "Appointment",
                EntityId = appointment.Id.ToString(),
                Details = $"Booked {doctor.FullName} at {slot:O} (Token #{appointment.QueueToken})"
            });

            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }
        catch (Exception ex) when (IsBookingConflict(ex))
        {
            try { await tx.RollbackAsync(); } catch { /* already aborted by SQL Server on deadlock */ }
            return Conflict(new { message = "This slot was just booked by another patient. Please choose another." });
        }

        await hub.Clients.All.SendAsync("QueueUpdated", new
        {
            eventType = "Booked",
            appointment.Id,
            appointment.DoctorId,
            appointment.Status,
            appointment.QueueToken
        });

        return Ok(new AppointmentResponse(appointment.Id, appointment.DoctorId,
            doctor.FullName, appointment.SlotStartUtc, appointment.Status, appointment.QueueToken));
    }

    [HttpPost("{id:guid}/status")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateStatus(Guid id, UpdateAppointmentStatusRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Status) || !AppointmentStatus.IsValidStatus(request.Status))
            return BadRequest(new { message = "Invalid target status." });

        var appointment = await db.Appointments.Include(x => x.Doctor).FirstOrDefaultAsync(x => x.Id == id);
        if (appointment is null) return NotFound();

        if (!AppointmentStatus.CanTransition(appointment.Status, request.Status))
        {
            return BadRequest(new
            {
                message = $"Cannot transition appointment from '{appointment.Status}' to '{request.Status}'."
            });
        }

        var previous = appointment.Status;
        appointment.Status = request.Status;
        appointment.UpdatedAtUtc = DateTime.UtcNow;

        db.AuditLogs.Add(new AuditLog
        {
            UserId = UserId,
            UserEmail = UserEmail,
            Action = "AppointmentStatusChanged",
            EntityType = "Appointment",
            EntityId = appointment.Id.ToString(),
            Details = $"{previous} -> {appointment.Status} (Token #{appointment.QueueToken})"
        });

        await db.SaveChangesAsync();
        await hub.Clients.All.SendAsync("QueueUpdated", new
        {
            eventType = "StatusChanged",
            appointment.Id,
            appointment.DoctorId,
            appointment.Status,
            appointment.QueueToken
        });

        return Ok(new AppointmentResponse(appointment.Id, appointment.DoctorId,
            appointment.Doctor!.FullName, appointment.SlotStartUtc, appointment.Status, appointment.QueueToken));
    }

    [HttpPost("{id:guid}/cancel")]
    [Authorize(Roles = "Patient,Admin")]
    public async Task<IActionResult> Cancel(Guid id)
    {
        var appointment = await db.Appointments.FindAsync(id);
        if (appointment is null) return NotFound();
        if (User.IsInRole("Patient") && appointment.PatientId != UserId) return Forbid();
        if (appointment.Status == AppointmentStatus.Cancelled)
            return BadRequest(new { message = "Already cancelled." });
        if (!AppointmentStatus.CanTransition(appointment.Status, AppointmentStatus.Cancelled))
            return BadRequest(new { message = $"Cannot cancel an appointment with status '{appointment.Status}'." });

        appointment.Status = AppointmentStatus.Cancelled;
        appointment.UpdatedAtUtc = DateTime.UtcNow;
        db.AuditLogs.Add(new AuditLog
        {
            UserId = UserId,
            UserEmail = UserEmail,
            Action = "AppointmentCancelled",
            EntityType = "Appointment",
            EntityId = appointment.Id.ToString(),
            Details = $"Cancelled Token #{appointment.QueueToken}"
        });

        await db.SaveChangesAsync();
        await hub.Clients.All.SendAsync("QueueUpdated", new
        {
            eventType = "Cancelled",
            appointment.Id,
            appointment.DoctorId,
            appointment.Status,
            appointment.QueueToken
        });

        return NoContent();
    }

    private static bool IsBookingConflict(Exception ex)
    {
        for (Exception? cur = ex; cur is not null; cur = cur.InnerException)
        {
            if (cur is DbUpdateException) return true;
            if (cur is SqlException sql && sql.Number is 1205 or 1222 or 2601 or 2627 or 3960) return true;
        }
        return false;
    }
}
