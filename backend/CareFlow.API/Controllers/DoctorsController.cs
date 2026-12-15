using System.Security.Claims;
using CareFlow.Core;
using CareFlow.Core.DTOs;
using CareFlow.Core.Entities;
using CareFlow.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CareFlow.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DoctorsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? search, [FromQuery] string? department, [FromQuery] bool includeInactive = false)
    {
        var query = db.Doctors.AsQueryable();
        if (!includeInactive || !User.IsInRole("Admin"))
            query = query.Where(x => x.IsActive);

        if (!string.IsNullOrWhiteSpace(department))
        {
            var dept = department.Trim().ToLowerInvariant();
            query = query.Where(x => x.Department.ToLower() == dept);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(x =>
                x.FullName.ToLower().Contains(term) ||
                x.Specialty.ToLower().Contains(term) ||
                x.Department.ToLower().Contains(term));
        }

        var doctors = await query
            .OrderBy(x => x.Department)
            .ThenBy(x => x.FullName)
            .Select(x => new { x.Id, x.FullName, x.Specialty, x.Department, x.ConsultationMinutes, x.IsActive })
            .ToListAsync();
        return Ok(doctors);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var doctor = await db.Doctors.FindAsync(id);
        return doctor is null ? NotFound() : Ok(doctor);
    }

    [HttpGet("{id:guid}/slots")]
    public async Task<IActionResult> GetSlots(Guid id, [FromQuery] string? date, [FromQuery] int tzOffsetMinutes = 0)
    {
        var doctor = await db.Doctors.FindAsync(id);
        if (doctor is null || !doctor.IsActive) return NotFound(new { message = "Doctor not found." });

        // tzOffsetMinutes matches JS Date.getTimezoneOffset() (UTC - local, e.g. -330 for IST +05:30).
        var localToday = DateTime.UtcNow.AddMinutes(-tzOffsetMinutes).Date;
        var targetLocalDate = DateTime.TryParse(date, out var parsed) ? parsed.Date : localToday;
        var windowStartUtc = DateTime.SpecifyKind(targetLocalDate.AddMinutes(tzOffsetMinutes), DateTimeKind.Utc);
        var windowEndUtc = windowStartUtc.AddDays(1);

        var slots = await db.DoctorSlots
            .Where(x => x.DoctorId == id && x.StartUtc >= windowStartUtc && x.StartUtc < windowEndUtc)
            .OrderBy(x => x.StartUtc)
            .ToListAsync();

        var bookedTimes = await db.Appointments
            .Where(x => x.DoctorId == id && x.SlotStartUtc >= windowStartUtc && x.SlotStartUtc < windowEndUtc
                        && x.Status != AppointmentStatus.Cancelled)
            .Select(x => x.SlotStartUtc)
            .ToListAsync();
        var bookedSet = bookedTimes.ToHashSet();

        var nowCutoff = DateTime.UtcNow.AddMinutes(5);
        var result = slots.Select(s => new DoctorSlotDto(
            s.Id,
            s.StartUtc,
            !s.IsBlocked && s.StartUtc > nowCutoff && !bookedSet.Contains(s.StartUtc),
            s.IsBlocked
        ));
        return Ok(result);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create(CreateDoctorRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.Specialty))
            return BadRequest(new { message = "Doctor name and specialty are required." });

        var doctor = new Doctor
        {
            FullName = request.FullName.Trim(),
            Specialty = request.Specialty.Trim(),
            Department = string.IsNullOrWhiteSpace(request.Department) ? request.Specialty.Trim() : request.Department.Trim(),
            ConsultationMinutes = Math.Clamp(request.ConsultationMinutes, 10, 120)
        };
        db.Doctors.Add(doctor);

        // Seed default today + tomorrow slots for the new doctor.
        var localToday = DateTime.Now.Date;
        for (var dayOffset = 0; dayOffset <= 1; dayOffset++)
        {
            var day = localToday.AddDays(dayOffset);
            for (var cursor = day.AddHours(9); cursor < day.AddHours(17); cursor = cursor.AddMinutes(doctor.ConsultationMinutes))
            {
                db.DoctorSlots.Add(new DoctorSlot
                {
                    DoctorId = doctor.Id,
                    StartUtc = DateTime.SpecifyKind(cursor, DateTimeKind.Local).ToUniversalTime()
                });
            }
        }

        db.AuditLogs.Add(new AuditLog
        {
            UserId = TryGetUserId(),
            UserEmail = User.FindFirstValue(ClaimTypes.Email) ?? "",
            Action = "DoctorCreated",
            EntityType = "Doctor",
            EntityId = doctor.Id.ToString(),
            Details = $"Added {doctor.FullName} ({doctor.Department})"
        });

        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = doctor.Id }, doctor);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:guid}/slots")]
    public async Task<IActionResult> CreateSlots(Guid id, CreateSlotRequest request)
    {
        var doctor = await db.Doctors.FindAsync(id);
        if (doctor is null) return NotFound(new { message = "Doctor not found." });

        var candidates = new List<DateTime>();
        if (request.SlotStartUtc.HasValue)
        {
            var slot = request.SlotStartUtc.Value;
            if (slot.Kind == DateTimeKind.Unspecified)
                return BadRequest(new { message = "Send SlotStartUtc as an ISO-8601 UTC timestamp." });
            candidates.Add(slot.ToUniversalTime());
        }
        else
        {
            var localDate = DateTime.TryParse(request.Date, out var parsed)
                ? parsed.Date
                : DateTime.UtcNow.AddMinutes(-request.TzOffsetMinutes).Date;
            var startHour = Math.Clamp(request.StartHour, 0, 23);
            var endHour = Math.Clamp(request.EndHour, startHour + 1, 24);
            var step = Math.Clamp(doctor.ConsultationMinutes, 10, 120);

            var startUtc = DateTime.SpecifyKind(localDate.AddHours(startHour).AddMinutes(request.TzOffsetMinutes), DateTimeKind.Utc);
            var endUtc = DateTime.SpecifyKind(localDate.AddHours(endHour).AddMinutes(request.TzOffsetMinutes), DateTimeKind.Utc);
            for (var cursor = startUtc; cursor < endUtc; cursor = cursor.AddMinutes(step))
                candidates.Add(cursor);
        }

        var existing = await db.DoctorSlots
            .Where(x => x.DoctorId == id && candidates.Contains(x.StartUtc))
            .Select(x => x.StartUtc)
            .ToListAsync();
        var existingSet = existing.ToHashSet();

        var added = 0;
        foreach (var utc in candidates.Where(c => !existingSet.Contains(c)))
        {
            db.DoctorSlots.Add(new DoctorSlot { DoctorId = id, StartUtc = utc });
            added++;
        }

        db.AuditLogs.Add(new AuditLog
        {
            UserId = TryGetUserId(),
            UserEmail = User.FindFirstValue(ClaimTypes.Email) ?? "",
            Action = "SlotsGenerated",
            EntityType = "Doctor",
            EntityId = id.ToString(),
            Details = $"Generated {added} slot(s) for {doctor.FullName}"
        });

        await db.SaveChangesAsync();
        return Ok(new { added, doctorId = id });
    }

    [Authorize(Roles = "Admin")]
    [HttpPatch("{id:guid}/active")]
    public async Task<IActionResult> ToggleActive(Guid id)
    {
        var doctor = await db.Doctors.FindAsync(id);
        if (doctor is null) return NotFound();
        doctor.IsActive = !doctor.IsActive;
        db.AuditLogs.Add(new AuditLog
        {
            UserId = TryGetUserId(),
            UserEmail = User.FindFirstValue(ClaimTypes.Email) ?? "",
            Action = doctor.IsActive ? "DoctorActivated" : "DoctorDeactivated",
            EntityType = "Doctor",
            EntityId = doctor.Id.ToString(),
            Details = $"{doctor.FullName} active={doctor.IsActive}"
        });
        await db.SaveChangesAsync();
        return Ok(new { doctor.Id, doctor.IsActive });
    }

    private Guid? TryGetUserId() =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
}
