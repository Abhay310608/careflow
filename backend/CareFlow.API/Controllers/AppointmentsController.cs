using System.Data;
using System.Security.Claims;
using CareFlow.Core.DTOs;
using CareFlow.Core.Entities;
using CareFlow.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CareFlow.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class AppointmentsController(AppDbContext db) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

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

        if (!await db.Doctors.AnyAsync(x => x.Id == request.DoctorId && x.IsActive))
            return NotFound(new { message = "Doctor not found." });

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var alreadyBooked = await db.Appointments.AnyAsync(x =>
            x.DoctorId == request.DoctorId && x.SlotStartUtc == slot && x.Status != "Cancelled");
        if (alreadyBooked)
            return Conflict(new { message = "This appointment slot has already been booked." });

        var dayCount = await db.Appointments.CountAsync(x =>
            x.DoctorId == request.DoctorId && x.SlotStartUtc.Date == slot.Date && x.Status != "Cancelled");
        var appointment = new Appointment
        {
            PatientId = UserId,
            DoctorId = request.DoctorId,
            SlotStartUtc = slot,
            Status = "Booked",
            QueueToken = dayCount + 1
        };
        db.Appointments.Add(appointment);
        try
        {
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }
        catch (DbUpdateException)
        {
            await tx.RollbackAsync();
            return Conflict(new { message = "This slot was just booked by another patient. Please choose another." });
        }

        var doctor = await db.Doctors.FindAsync(request.DoctorId);
        return Ok(new AppointmentResponse(appointment.Id, appointment.DoctorId,
            doctor!.FullName, appointment.SlotStartUtc, appointment.Status, appointment.QueueToken));
    }

    [HttpPost("{id:guid}/cancel")]
    [Authorize(Roles = "Patient,Admin")]
    public async Task<IActionResult> Cancel(Guid id)
    {
        var appointment = await db.Appointments.FindAsync(id);
        if (appointment is null) return NotFound();
        if (User.IsInRole("Patient") && appointment.PatientId != UserId) return Forbid();
        if (appointment.Status == "Cancelled") return BadRequest(new { message = "Already cancelled." });
        appointment.Status = "Cancelled";
        await db.SaveChangesAsync();
        return NoContent();
    }
}
