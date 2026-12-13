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
    public async Task<IActionResult> Appointments()
    {
        var result = await db.Appointments.Include(x => x.Patient).Include(x => x.Doctor)
            .OrderByDescending(x => x.SlotStartUtc)
            .Select(x => new
            {
                x.Id, Patient = x.Patient!.FullName, Doctor = x.Doctor!.FullName,
                x.SlotStartUtc, x.Status, x.QueueToken
            }).ToListAsync();
        return Ok(result);
    }

    [HttpGet("summary")]
    public async Task<IActionResult> Summary()
    {
        var today = DateTime.UtcNow.Date;
        return Ok(new
        {
            Patients = await db.Users.CountAsync(x => x.Role == "Patient"),
            Doctors = await db.Doctors.CountAsync(x => x.IsActive),
            TodayAppointments = await db.Appointments.CountAsync(x =>
                x.SlotStartUtc >= today && x.SlotStartUtc < today.AddDays(1) && x.Status == "Booked")
        });
    }
}
