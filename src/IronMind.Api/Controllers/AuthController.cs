using IronMind.Api.Extensions;
using IronMind.Api.Models.Dto;
using IronMind.Api.Repositories;
using IronMind.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace IronMind.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(AuthService auth, UserRepository userRepo, LoginThrottle loginThrottle, IConfiguration config) : ControllerBase
{
    [HttpGet("config")]
    [AllowAnonymous]
    public IActionResult GetConfig()
    {
        return Ok(new { registrationOpen = config.GetValue("Registration:Open", false) });
    }

    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest req)
    {
        if (!config.GetValue("Registration:Open", false))
            return StatusCode(403, new { error = "Registration is currently closed." });

        if (string.IsNullOrWhiteSpace(req.Email))
            return BadRequest(new { error = "Email is required." });
        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 8)
            return BadRequest(new { error = "Password must be at least 8 characters." });

        var result = await auth.RegisterAsync(req);
        if (result == null)
            return Conflict(new { error = "An account with this email already exists." });

        return Ok(result);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Login([FromBody] LoginRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Email))
            return BadRequest(new { error = "Email is required." });

        if (loginThrottle.IsLockedOut(req.Email))
        {
            var remaining = loginThrottle.GetRemainingLockout(req.Email);
            var mins = remaining.HasValue ? (int)Math.Ceiling(remaining.Value.TotalMinutes) : 15;
            return StatusCode(429, new { error = $"Too many failed attempts. Try again in {mins} minute{(mins != 1 ? "s" : "")}." });
        }

        var result = await auth.LoginAsync(req);
        if (result == null)
        {
            loginThrottle.RecordFailure(req.Email);
            return Unauthorized(new { error = "Invalid email or password." });
        }

        loginThrottle.RecordSuccess(req.Email);
        return Ok(result);
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest req)
    {
        var result = await auth.RefreshAsync(req.RefreshToken);
        if (result == null)
            return Unauthorized(new { error = "Invalid or expired refresh token." });

        return Ok(result);
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout()
    {
        await auth.RevokeAsync(User.GetUserId());
        return Ok();
    }

    [HttpPut("password")]
    [Authorize]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.NewPassword) || req.NewPassword.Length < 8)
            return BadRequest(new { error = "New password must be at least 8 characters." });

        var ok = await auth.ChangePasswordAsync(User.GetUserId(), req.CurrentPassword, req.NewPassword);
        if (!ok)
            return Unauthorized(new { error = "Current password is incorrect." });

        return Ok();
    }

    [HttpPut("email")]
    [Authorize]
    public async Task<IActionResult> ChangeEmail([FromBody] ChangeEmailRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.NewEmail))
            return BadRequest(new { error = "Email is required." });

        var result = await auth.ChangeEmailAsync(User.GetUserId(), req.NewEmail, req.Password);
        if (result == null)
            return Unauthorized(new { error = "Password is incorrect." });
        if (result == "conflict")
            return Conflict(new { error = "An account with this email already exists." });

        return Ok();
    }

    [HttpPut("display-name")]
    [Authorize]
    public async Task<IActionResult> ChangeDisplayName([FromBody] ChangeDisplayNameRequest req)
    {
        await userRepo.UpdateDisplayNameAsync(User.GetUserId(), req.DisplayName);
        return Ok();
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> Me()
    {
        var user = await userRepo.GetByIdAsync(User.GetUserId());
        if (user == null) return NotFound();

        return Ok(new UserInfoDto(
            user.Id, user.Email, user.DisplayName, user.Tier,
            user.IsAdmin, user.FreeExchangesUsed, user.OpusExchangesBalance));
    }
}
