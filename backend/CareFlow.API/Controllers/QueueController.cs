using System.Security.Claims;
using CareFlow.Core;
using CareFlow.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CareFlow.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class QueueController(AppDbContext db) : ControllerBase
{
    [HttpGet("today")]
    public async Task<IActionResult> Today([FromQuery] int tzOffsetMinutes = 0)
    {
        var localToday = DateTime.UtcNow.AddMinutes(-tzOffsetMinutes).Date;
        var windowStartUtc = DateTime.SpecifyKind(localToday.AddMinutes(tzOffsetMinutes), DateTimeKind.Utc);
        var windowEndUtc = windowStartUtc.AddDays(1);

        var isPatient = User.IsInRole("Patient");
        var currentUserId = isPatient ? Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!) : Guid.Empty;

        var activeAll = await db.Appointments.Include(x => x.Doctor).Include(x => x.Patient)
            .Where(x => x.SlotStartUtc >= windowStartUtc && x.SlotStartUtc < windowEndUtc &&
                        AppointmentStatus.ActiveQueueStatuses.Contains(x.Status))
            .OrderBy(x => x.SlotStartUtc)
            .ThenBy(x => x.QueueToken)
            .ToListAsync();

        var nowServingEntity = activeAll
            .Where(x => x.Status == AppointmentStatus.InConsultation)
            .OrderByDescending(x => x.UpdatedAtUtc ?? x.CreatedAtUtc)
            .FirstOrDefault();

        var nowServing = nowServingEntity is null
            ? null
            : new
            {
                nowServingEntity.Id,
                nowServingEntity.QueueToken,
                Doctor = nowServingEntity.Doctor!.FullName,
                Patient = isPatient ? null : nowServingEntity.Patient!.FullName,
                nowServingEntity.SlotStartUtc,
                nowServingEntity.Status
            };

        var visible = isPatient
            ? activeAll.Where(x => x.PatientId == currentUserId)
            : activeAll;

        var items = visible.Select(x => new
        {
            x.Id,
            x.QueueToken,
            Doctor = x.Doctor!.FullName,
            ConsultationMinutes = x.Doctor!.ConsultationMinutes,
            Patient = isPatient ? null : x.Patient!.FullName,
            x.SlotStartUtc,
            x.Status
        }).ToList();

        return Ok(new
        {
            nowServing,
            waitingCount = activeAll.Count(x => x.Status == AppointmentStatus.Booked || x.Status == AppointmentStatus.CheckedIn),
            items
        });
    }
}
