using System.Data;
using Dapper;
using IronMind.Api.Extensions;
using IronMind.Api.Models.Dto;
using IronMind.Api.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace IronMind.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize]
public class AdminController(UserRepository userRepo, IConfiguration config) : ControllerBase
{
    private static readonly HashSet<string> ValidTiers = ["free", "adventurer", "storyteller", "admin"];

    private IDbConnection OpenDb() =>
        new NpgsqlConnection(config.GetConnectionString("Default"));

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

    [HttpPut("users/{userId}/admin")]
    public async Task<IActionResult> SetAdmin(Guid userId, [FromBody] SetAdminRequest req)
    {
        if (!User.IsAdmin()) return Forbid();
        if (userId == User.GetUserId())
            return BadRequest(new { error = "Cannot change your own admin status." });

        await userRepo.SetAdminAsync(userId, req.IsAdmin);
        return Ok();
    }

    [HttpDelete("users/{userId}")]
    public async Task<IActionResult> DeleteUser(Guid userId)
    {
        if (!User.IsAdmin()) return Forbid();
        if (userId == User.GetUserId())
            return BadRequest(new { error = "Cannot delete yourself." });

        using var db = OpenDb();
        db.Open();
        using var tx = db.BeginTransaction();

        var campaignIds = (await db.QueryAsync<Guid>(
            "SELECT Id FROM Campaigns WHERE UserId = @userId", new { userId }, tx)).ToList();

        if (campaignIds.Count > 0)
        {
            await db.ExecuteAsync(
                "DELETE FROM Messages WHERE CampaignId = ANY(@ids)",
                new { ids = campaignIds.ToArray() }, tx);
            await db.ExecuteAsync(
                "DELETE FROM ProgressTracks WHERE CampaignId = ANY(@ids)",
                new { ids = campaignIds.ToArray() }, tx);
            await db.ExecuteAsync(
                "DELETE FROM Npcs WHERE CampaignId = ANY(@ids)",
                new { ids = campaignIds.ToArray() }, tx);
            await db.ExecuteAsync(
                "DELETE FROM Characters WHERE CampaignId = ANY(@ids)",
                new { ids = campaignIds.ToArray() }, tx);
            await db.ExecuteAsync(
                "DELETE FROM Foes WHERE CampaignId = ANY(@ids)",
                new { ids = campaignIds.ToArray() }, tx);
            await db.ExecuteAsync(
                "DELETE FROM ExchangeLog WHERE CampaignId = ANY(@ids)",
                new { ids = campaignIds.ToArray() }, tx);
            await db.ExecuteAsync(
                "DELETE FROM ApiUsageLog WHERE CampaignId = ANY(@ids)",
                new { ids = campaignIds.ToArray() }, tx);
            await db.ExecuteAsync(
                "DELETE FROM Campaigns WHERE UserId = @userId",
                new { userId }, tx);
        }

        await db.ExecuteAsync("DELETE FROM Users WHERE Id = @userId", new { userId }, tx);
        tx.Commit();
        return Ok();
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        if (!User.IsAdmin()) return Forbid();

        using var db = OpenDb();
        var stats = await db.QuerySingleAsync<StatsRow>(@"
            SELECT
                (SELECT COUNT(1) FROM Users WHERE Email != 'dev@ironmind.local') AS TotalUsers,
                (SELECT COUNT(1) FROM Campaigns WHERE IsActive = TRUE) AS ActiveCampaigns,
                (SELECT COUNT(1) FROM Messages) AS TotalMessages,
                (SELECT COUNT(1) FROM ExchangeLog) AS TotalExchanges,
                (SELECT COALESCE(SUM(InputTokens), 0) FROM ExchangeLog) AS TotalInputTokens,
                (SELECT COALESCE(SUM(OutputTokens), 0) FROM ExchangeLog) AS TotalOutputTokens
        ");
        return Ok(stats);
    }

    [HttpGet("registration")]
    public IActionResult GetRegistration()
    {
        if (!User.IsAdmin()) return Forbid();
        return Ok(new { open = config.GetValue("Registration:Open", false) });
    }

    [HttpPut("registration")]
    public IActionResult SetRegistration([FromBody] SetRegistrationRequest req)
    {
        if (!User.IsAdmin()) return Forbid();
        config["Registration:Open"] = req.Open.ToString();
        return Ok(new { open = req.Open });
    }
}

public record SetTierRequest(string Tier);
public record AdjustOpusRequest(int Delta);
public record SetAdminRequest(bool IsAdmin);
public record SetRegistrationRequest(bool Open);

file record StatsRow(
    long TotalUsers, long ActiveCampaigns, long TotalMessages,
    long TotalExchanges, long TotalInputTokens, long TotalOutputTokens);
