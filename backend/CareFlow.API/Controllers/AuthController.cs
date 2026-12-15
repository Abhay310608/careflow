using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using CareFlow.Core.DTOs;
using CareFlow.Core.Entities;
using CareFlow.Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace CareFlow.API.Controllers;

[ApiController]
[EnableRateLimiting("auth")]
[Route("api/[controller]")]
public class AuthController(AppDbContext db, IConfiguration config) : ControllerBase
{
    private readonly PasswordHasher<User> _hasher = new();

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.FullName) ||
            string.IsNullOrWhiteSpace(request.Email) ||
            request.Password.Length < 8)
            return BadRequest(new { message = "Name, email and a password of at least 8 characters are required." });

        var email = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(x => x.Email == email))
            return Conflict(new { message = "An account with this email already exists." });

        var user = new User { FullName = request.FullName.Trim(), Email = email, Role = "Patient" };
        user.PasswordHash = _hasher.HashPassword(user, request.Password);
        db.Users.Add(user);
        db.AuditLogs.Add(new AuditLog
        {
            UserId = user.Id,
            UserEmail = user.Email,
            Action = "UserRegistered",
            EntityType = "User",
            EntityId = user.Id.ToString(),
            Details = $"Patient registered: {user.FullName}"
        });
        await db.SaveChangesAsync();
        return Ok(CreateToken(user));
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users.SingleOrDefaultAsync(x => x.Email == email);
        if (user is null || _hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password)
            == PasswordVerificationResult.Failed)
        {
            db.AuditLogs.Add(new AuditLog
            {
                UserEmail = email,
                Action = "LoginFailed",
                EntityType = "User",
                EntityId = email,
                Details = "Invalid credentials"
            });
            await db.SaveChangesAsync();
            return Unauthorized(new { message = "Invalid email or password." });
        }

        db.AuditLogs.Add(new AuditLog
        {
            UserId = user.Id,
            UserEmail = user.Email,
            Action = "UserLoggedIn",
            EntityType = "User",
            EntityId = user.Id.ToString(),
            Details = $"Signed in as {user.Role}"
        });
        await db.SaveChangesAsync();
        return Ok(CreateToken(user));
    }

    private AuthResponse CreateToken(User user)
    {
        var key = config["Jwt:Key"]!;
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.FullName),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role)
        };
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            config["Jwt:Issuer"] ?? "CareFlow",
            config["Jwt:Audience"] ?? "CareFlowClient",
            claims,
            expires: DateTime.UtcNow.AddHours(4),
            signingCredentials: credentials);
        return new AuthResponse(new JwtSecurityTokenHandler().WriteToken(token),
            user.FullName, user.Email, user.Role);
    }
}
