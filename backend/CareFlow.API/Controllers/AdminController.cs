using CareFlow.Core;
using CareFlow.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CareFlow.API.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/admin")]
public class AdminController(AppDbContext db) : ControllerBase
{
    [HttpGet("appointments")]
    public async Task<IActionResult> Appointments(
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.Appointments.Include(x => x.Patient).Include(x => x.Doctor).AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var s = status.Trim();
            query = query.Where(x => x.Status == s);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(x =>
                x.Patient!.FullName.ToLower().Contains(term) ||
                x.Patient!.Email.ToLower().Contains(term) ||
                x.Doctor!.FullName.ToLower().Contains(term) ||
                x.Doctor!.Department.ToLower().Contains(term));
        }

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(x => x.SlotStartUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new
            {
                x.Id,
                Patient = x.Patient!.FullName,
                PatientEmail = x.Patient!.Email,
                Doctor = x.Doctor!.FullName,
                Department = x.Doctor!.Department,
                x.SlotStartUtc,
                x.Status,
                x.QueueToken
            })
            .ToListAsync();

        return Ok(new { total, page, pageSize, items });
    }

    [HttpGet("summary")]
    public async Task<IActionResult> Summary([FromQuery] int tzOffsetMinutes = 0)
    {
        var localToday = DateTime.UtcNow.AddMinutes(-tzOffsetMinutes).Date;
        var windowStartUtc = DateTime.SpecifyKind(localToday.AddMinutes(tzOffsetMinutes), DateTimeKind.Utc);
        var windowEndUtc = windowStartUtc.AddDays(1);

        var todayQuery = db.Appointments
            .Where(x => x.SlotStartUtc >= windowStartUtc && x.SlotStartUtc < windowEndUtc);

        var byDepartment = await db.Appointments
            .Include(x => x.Doctor)
            .Where(x => x.Status != AppointmentStatus.Cancelled)
            .GroupBy(x => x.Doctor!.Department)
            .Select(g => new { department = g.Key, count = g.Count() })
            .OrderByDescending(x => x.count)
            .ToListAsync();

        return Ok(new
        {
            Patients = await db.Users.CountAsync(x => x.Role == "Patient"),
            Doctors = await db.Doctors.CountAsync(x => x.IsActive),
            TodayAppointments = await todayQuery.CountAsync(x => AppointmentStatus.ActiveQueueStatuses.Contains(x.Status)),
            CheckedInToday = await todayQuery.CountAsync(x => x.Status == AppointmentStatus.CheckedIn),
            InConsultationToday = await todayQuery.CountAsync(x => x.Status == AppointmentStatus.InConsultation),
            CompletedToday = await todayQuery.CountAsync(x => x.Status == AppointmentStatus.Completed),
            CancelledToday = await todayQuery.CountAsync(x => x.Status == AppointmentStatus.Cancelled),
            ByDepartment = byDepartment
        });
    }

    [HttpGet("audit-logs")]
    public async Task<IActionResult> AuditLogs([FromQuery] int limit = 40)
    {
        limit = Math.Clamp(limit, 1, 100);
        var logs = await db.AuditLogs
            .OrderByDescending(x => x.CreatedAtUtc)
            .Take(limit)
            .Select(x => new
            {
                x.Id,
                x.UserEmail,
                x.Action,
                x.EntityType,
                x.EntityId,
                x.Details,
                x.CreatedAtUtc
            })
            .ToListAsync();
        return Ok(logs);
    }
}
