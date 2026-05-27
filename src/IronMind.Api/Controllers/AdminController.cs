using IronMind.Api.Extensions;
using IronMind.Api.Models.Dto;
using IronMind.Api.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace IronMind.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize]
public class AdminController(UserRepository userRepo) : ControllerBase
{
    private static readonly HashSet<string> ValidTiers = ["free", "adventurer", "storyteller"];

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers()
    {
        if (!User.IsAdmin()) return Forbid();

        var users = await userRepo.GetAllUsersAsync();
        var dtos = users.Select(u => new UserInfoDto(
            u.Id, u.Email, u.DisplayName, u.Tier,
            u.IsAdmin, u.FreeExchangesUsed, u.OpusExchangesBalance));
        return Ok(dtos);
    }

    [HttpPut("users/{userId}/tier")]
    public async Task<IActionResult> SetTier(Guid userId, [FromBody] SetTierRequest req)
    {
        if (!User.IsAdmin()) return Forbid();
        if (!ValidTiers.Contains(req.Tier))
            return BadRequest(new { error = "Tier must be free, adventurer, or storyteller." });

        await userRepo.SetTierAsync(userId, req.Tier);
        return Ok();
    }

    [HttpPost("users/{userId}/opus")]
    public async Task<IActionResult> AdjustOpus(Guid userId, [FromBody] AdjustOpusRequest req)
    {
        if (!User.IsAdmin()) return Forbid();

        await userRepo.AdjustOpusBalanceAsync(userId, req.Delta);
        var user = await userRepo.GetByIdAsync(userId);
        return Ok(new { opusExchangesBalance = user?.OpusExchangesBalance ?? 0 });
    }
}

public record SetTierRequest(string Tier);
public record AdjustOpusRequest(int Delta);
