using System.Security.Claims;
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
    public async Task<IActionResult> Today()
    {
        var today = DateTime.UtcNow.Date;
        var query = db.Appointments.Include(x => x.Doctor).Include(x => x.Patient)
            .Where(x => x.SlotStartUtc >= today && x.SlotStartUtc < today.AddDays(1) && x.Status == "Booked");

        if (User.IsInRole("Patient"))
        {
            var id = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            query = query.Where(x => x.PatientId == id);
        }

        var result = await query.OrderBy(x => x.SlotStartUtc)
            .Select(x => new
            {
                x.Id,
                x.QueueToken,
                Doctor = x.Doctor!.FullName,
                Patient = User.IsInRole("Patient") ? null : x.Patient!.FullName,
                x.SlotStartUtc,
                x.Status
            }).ToListAsync();
        return Ok(result);
    }
}
