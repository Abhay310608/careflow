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
    public async Task<IActionResult> GetAll() =>
        Ok(await db.Doctors.Where(x => x.IsActive)
            .OrderBy(x => x.Department)
            .Select(x => new { x.Id, x.FullName, x.Specialty, x.Department, x.ConsultationMinutes })
            .ToListAsync());

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var doctor = await db.Doctors.FindAsync(id);
        return doctor is null ? NotFound() : Ok(doctor);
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
            Department = request.Department.Trim(),
            ConsultationMinutes = Math.Clamp(request.ConsultationMinutes, 10, 120)
        };
        db.Doctors.Add(doctor);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = doctor.Id }, doctor);
    }
}
