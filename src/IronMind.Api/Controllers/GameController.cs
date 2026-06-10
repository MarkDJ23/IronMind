using System.Text;
using System.Text.Json;
using IronMind.Api.Extensions;
using IronMind.Api.Models.Domain;
using IronMind.Api.Models.Dto;
using IronMind.Api.Repositories;
using IronMind.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace IronMind.Api.Controllers;

[ApiController]
[Route("api/campaigns/{campaignId}/game")]
[Authorize]
public class GameController(
    GameRepository repo,
    MoveDetector moveDetector,
    DiceService diceService,
    ContextBuilder contextBuilder,
    ClaudeService claudeService,
    StateParser stateParser,
    ProgressEngine progressEngine,
    UsageService usageService,
    UsageRepository usageRepo,
    ExchangeGuard exchangeGuard,
    CampaignLock campaignLock,
    IServiceScopeFactory scopeFactory,
    ILogger<GameController> logger) : ControllerBase
{
    private async Task<bool> VerifyOwnership(Guid campaignId)
    {
        return await repo.UserOwnsCampaignAsync(campaignId, User.GetUserId());
    }
    [HttpGet("state")]
    public async Task<IActionResult> GetState(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        var icCount = await repo.GetIcMessageCountAsync(campaignId);
        var response = ToStateResponse(session);
        response.ExchangeCount = icCount / 2;
        return Ok(response);
    }

    [HttpPost("message")]
    [EnableRateLimiting("claude")]
    public async Task<IActionResult> PostMessage(Guid campaignId, [FromBody] PlayerMessageRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Content))
            return BadRequest("Content is required");
        if (!await VerifyOwnership(campaignId)) return Forbid();

        var sem = campaignLock.GetLock(campaignId);
        if (!await sem.WaitAsync(0))
            return StatusCode(429, new { error = "A response is already in progress." });

        try
        {
            var userId = User.GetUserId();
            var eval = await exchangeGuard.EvaluateAsync(userId, GetValidModel());
            if (!eval.Allowed)
                return StatusCode(402, new { error = eval.DenialReason });

            var session = await repo.LoadSessionAsync(campaignId);

            return await StreamClaudeResponse(campaignId, userId, session, req.Content, null, eval, ct);
        }
        finally { sem.Release(); }
    }

    [HttpPost("roll")]
    [EnableRateLimiting("claude")]
    public async Task<IActionResult> PostRoll(Guid campaignId, [FromBody] RollRequest req, CancellationToken ct)
    {
        if (req.ChallengeDice?.Length != 2)
            return BadRequest("Must supply exactly 2 challenge dice");
        if (!await VerifyOwnership(campaignId)) return Forbid();

        var sem = campaignLock.GetLock(campaignId);
        if (!await sem.WaitAsync(0))
            return StatusCode(429, new { error = "A response is already in progress." });

        try
        {
            var userId = User.GetUserId();
            var eval = await exchangeGuard.EvaluateAsync(userId, GetValidModel());
            if (!eval.Allowed)
                return StatusCode(402, new { error = eval.DenialReason });

            var session = await repo.LoadSessionAsync(campaignId);
            var rollResult = diceService.Resolve(
                req.StatUsed, req.StatValue, req.Bonus,
                req.ActionDie, req.ChallengeDice, req.IsRarity, req.MomentumBurned);
            rollResult.MoveName = moveDetector.GetById(req.MoveId)?.Name ?? req.MoveId;

            return await StreamClaudeResponse(campaignId, userId, session, req.PendingContent, rollResult, eval, ct);
        }
        finally { sem.Release(); }
    }

    private string GetValidModel()
    {
        var requested = Request.Headers["X-Claude-Model"].FirstOrDefault() ?? ClaudeService.DefaultModel;
        return ClaudeService.AllowedModels.Contains(requested) ? requested : ClaudeService.DefaultModel;
    }

    [HttpPatch("character")]
    public async Task<IActionResult> PatchCharacter(Guid campaignId, [FromBody] PatchCharacterRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        var c = session.Character;
        if (req.Health.HasValue)   c.Health   = Math.Clamp(req.Health.Value,   0, 5);
        if (req.Spirit.HasValue)   c.Spirit   = Math.Clamp(req.Spirit.Value,   0, 5);
        if (req.Supply.HasValue)   c.Supply   = Math.Clamp(req.Supply.Value,   0, 5);
        if (req.Conditions != null) c.SetConditions(req.Conditions);
        if (req.Momentum.HasValue) c.Momentum = Math.Clamp(req.Momentum.Value, -6, c.MomentumMax);
        if (req.FailureProgress.HasValue) c.FailureProgress = Math.Clamp(req.FailureProgress.Value, 0, 40);
        if (req.ExperienceEarned.HasValue) c.ExperienceEarned = Math.Max(0, req.ExperienceEarned.Value);
        await repo.SaveCharacterAsync(campaignId, c);
        return Ok(ToCharacterDto(c));
    }

    [HttpPatch("location")]
    public async Task<IActionResult> PatchLocation(Guid campaignId, [FromBody] PatchLocationRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        await repo.SaveCurrentLocationAsync(campaignId, req.Location);
        return Ok();
    }

    [HttpGet("journal")]
    public async Task<IActionResult> GetJournal(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        var tracks = new List<ProgressTrackDto>();
        foreach (var v in session.ActiveVows)
            tracks.Add(ToTrackDto(v, "vow"));
        foreach (var c in session.ActiveCombat)
            tracks.Add(ToTrackDto(c, "combat"));
        if (session.ActiveJourney != null)
            tracks.Add(ToTrackDto(session.ActiveJourney, "journey"));
        if (session.ActiveDelve != null)
            tracks.Add(ToTrackDto(session.ActiveDelve, "delve"));
        foreach (var conn in session.ActiveConnections)
            tracks.Add(ToTrackDto(conn, "connection"));

        var completedVows = await repo.GetCompletedVowsAsync(campaignId);
        var completedDtos = completedVows.Select(v => new CompletedVowDto
        {
            Id = v.Id.ToString()!,
            Name = v.Name,
            Rank = v.Rank,
            Progress = v.Progress,
            Outcome = v.Outcome,
        }).ToList();

        return Ok(new JournalResponse
        {
            Description = session.Character.Description ?? "",
            Inventory = session.Character.Inventory ?? "",
            Notes = session.Character.Notes ?? "",
            Assets = session.Character.Assets.Select(a => new CharacterAssetDto
            {
                Name = a.Name,
                Abilities = a.Abilities,
                Essence = a.Essence
            }).ToList(),
            Bonds = session.Character.Bonds.Select(b => new BondDto
            {
                Name = b.Name,
                Bonded = b.Bonded
            }).ToList(),
            ExperienceEarned = session.Character.ExperienceEarned,
            ExperienceSpent = session.Character.ExperienceSpent,
            ProgressTracks = tracks,
            CompletedVows = completedDtos
        });
    }

    [HttpPatch("journal")]
    public async Task<IActionResult> PatchJournal(Guid campaignId, [FromBody] PatchJournalRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        if (req.Description != null) session.Character.Description = req.Description;
        if (req.Inventory != null) session.Character.Inventory = req.Inventory;
        if (req.Notes != null) session.Character.Notes = req.Notes;
        if (req.Assets != null)
            session.Character.Assets = req.Assets.Select(a => new CharacterAsset
            {
                Name = a.Name,
                Abilities = a.Abilities,
                Essence = a.Essence
            }).ToList();
        if (req.Bonds != null)
            session.Character.Bonds = req.Bonds.Select(b => new Bond
            {
                Name = b.Name,
                Bonded = b.Bonded
            }).ToList();
        if (req.ExperienceEarned.HasValue) session.Character.ExperienceEarned = req.ExperienceEarned.Value;
        if (req.ExperienceSpent.HasValue) session.Character.ExperienceSpent = req.ExperienceSpent.Value;
        await repo.SaveCharacterAsync(campaignId, session.Character);
        return Ok();
    }

    [HttpPost("progress")]
    public async Task<IActionResult> CreateProgressTrack(Guid campaignId, [FromBody] CreateProgressTrackRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var validTypes = new HashSet<string> { "vow", "journey", "connection", "combat", "delve" };
        if (!validTypes.Contains(req.Type))
            return BadRequest("Type must be vow, journey, connection, combat, or delve");

        var track = new ProgressTrack
        {
            Name = req.Name,
            Rank = req.Rank.ToLower(),
            Progress = 0,
            Theme = req.Theme,
            Domain = req.Domain
        };

        var session = await repo.LoadSessionAsync(campaignId);
        if (req.Type == "delve" && !session.IncludeDelve)
            return BadRequest("Delve is not enabled for this campaign");
        if (req.Type == "vow")
            session.ActiveVows.Add(track);
        else if (req.Type == "combat")
            session.ActiveCombat.Add(track);
        else if (req.Type == "journey")
            session.ActiveJourney = track;
        else if (req.Type == "delve")
            session.ActiveDelve = track;
        else if (req.Type == "connection")
            session.ActiveConnections.Add(track);

        await repo.SaveProgressTracksAsync(campaignId, session);
        return Ok(ToTrackDto(track, req.Type));
    }

    [HttpPost("progress/{trackId}/tick")]
    public async Task<IActionResult> TickProgress(Guid campaignId, Guid trackId, [FromBody] TickProgressRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        var track = FindTrack(session, trackId);
        if (track == null) return NotFound();

        var ticks = req.Ticks != 0 ? req.Ticks : ProgressTrack.TicksPerHit(track.Rank);
        track.Progress = Math.Clamp(track.Progress + ticks, 0, 40);
        await repo.SaveProgressTracksAsync(campaignId, session);
        return Ok(new { track.Progress });
    }

    [HttpPatch("progress/{trackId}")]
    public async Task<IActionResult> SetProgress(Guid campaignId, Guid trackId, [FromBody] SetProgressRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        var track = FindTrack(session, trackId);
        if (track == null) return NotFound();

        track.Progress = Math.Clamp(req.Progress, 0, 40);
        if (!string.IsNullOrEmpty(req.Rank))
            track.Rank = req.Rank;
        await repo.SaveProgressTracksAsync(campaignId, session);
        return Ok(new { track.Progress, track.Rank });
    }

    [HttpPost("progress/{trackId}/complete")]
    public async Task<IActionResult> CompleteProgress(Guid campaignId, Guid trackId, [FromBody] CompleteTrackRequest? req = null)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        await repo.CompleteTrackAsync(trackId, req?.Outcome);
        return Ok();
    }

    [HttpDelete("progress/{trackId}")]
    public async Task<IActionResult> DeleteProgressTrack(Guid campaignId, Guid trackId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        await repo.DeleteProgressTrackAsync(campaignId, trackId);
        return Ok();
    }

    [HttpPut("progress/{trackId}/denizens")]
    public async Task<IActionResult> SetDenizenMatrix(Guid campaignId, Guid trackId, [FromBody] SetDenizenMatrixRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        if (!session.IncludeDelve) return BadRequest("Delve is not enabled for this campaign");
        var track = FindTrack(session, trackId);
        if (track == null) return NotFound();
        if (track.Theme == null) return BadRequest("Only delve sites have denizen matrices");

        var matrix = new List<DenizenSlot>();
        foreach (var input in req.Denizens)
        {
            if (input.SlotIndex < 0 || input.SlotIndex >= ProgressTrack.DenizenSlotRanges.Length) continue;
            var range = ProgressTrack.DenizenSlotRanges[input.SlotIndex];
            matrix.Add(new DenizenSlot
            {
                SlotIndex = input.SlotIndex,
                Name = input.Name,
                Floor = range.Floor,
                Ceiling = range.Ceiling
            });
        }

        track.DenizenMatrix = matrix;
        await repo.SaveDenizenMatrixAsync(trackId, matrix);
        return Ok(ToTrackDto(track, "delve"));
    }

    [HttpPost("progress/{trackId}/denizens/roll")]
    public async Task<IActionResult> RollDenizenMatrix(Guid campaignId, Guid trackId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        if (!session.IncludeDelve) return BadRequest("Delve is not enabled for this campaign");
        var track = FindTrack(session, trackId);
        if (track == null) return NotFound();
        if (track.DenizenMatrix == null || track.DenizenMatrix.Count == 0)
            return BadRequest("No denizen matrix set for this site");

        var roll = Random.Shared.Next(1, 101);
        var slot = track.DenizenMatrix.FirstOrDefault(d => roll >= d.Floor && roll <= d.Ceiling);
        if (slot == null) return Ok(new { roll, slotIndex = -1, name = "Unknown", rarity = "Unknown" });

        var label = slot.SlotIndex < ProgressTrack.DenizenSlotRanges.Length
            ? ProgressTrack.DenizenSlotRanges[slot.SlotIndex].Label
            : "";
        return Ok(new { roll, slotIndex = slot.SlotIndex, name = slot.Name, rarity = label });
    }

    private static ProgressTrack? FindTrack(GameSession session, Guid trackId)
    {
        return session.ActiveCombat.FirstOrDefault(c => c.Id == trackId)
            ?? (session.ActiveJourney?.Id == trackId ? session.ActiveJourney : null)
            ?? (session.ActiveDelve?.Id == trackId ? session.ActiveDelve : null)
            ?? session.ActiveVows.FirstOrDefault(v => v.Id == trackId)
            ?? session.ActiveConnections.FirstOrDefault(c => c.Id == trackId);
    }

    private const string OocSystemPrompt = """
        You are a concise out-of-character helper for an Ironsworn solo RPG session.
        You have full context of the campaign state and recent story events below.
        Answer in 1-3 short paragraphs max. Use bullet points for lists. No narrative prose.
        Help with: rules, strategy, vow/NPC/enemy ideas, move advice, world-building questions.
        When suggesting vows, give a clear objective + recommended rank.
        When suggesting enemies, give a name + rank (troublesome/dangerous/formidable/extreme/epic).
        Do NOT narrate or advance the story — that happens in the main IC chat.
        """;

    [HttpGet("ooc")]
    public async Task<IActionResult> GetOocMessages(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var messages = await repo.LoadOocMessagesAsync(campaignId);
        return Ok(messages.Select(m => new { m.Role, m.Content }));
    }

    [HttpPost("ooc")]
    [EnableRateLimiting("claude")]
    public async Task<IActionResult> PostOoc(Guid campaignId, [FromBody] PlayerMessageRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Content))
            return BadRequest("Content is required");
        if (!await VerifyOwnership(campaignId)) return Forbid();

        var sem = campaignLock.GetLock(campaignId);
        if (!await sem.WaitAsync(0))
            return StatusCode(429, new { error = "A response is already in progress." });

        try
        {
        var userId = User.GetUserId();
        var eval = await exchangeGuard.EvaluateAsync(userId, GetValidModel());
        if (!eval.Allowed)
            return StatusCode(402, new { error = eval.DenialReason });

        var session = await repo.LoadSessionAsync(campaignId);
        var oocHistory = await repo.LoadOocMessagesAsync(campaignId);

        Response.ContentType = "text/event-stream";
        Response.Headers["Cache-Control"] = "no-cache";
        Response.Headers["Connection"] = "keep-alive";

        var ctx = new StringBuilder();
        ctx.AppendLine("[CAMPAIGN CONTEXT]");
        ctx.AppendLine($"Character: {session.Character.Name}");
        ctx.AppendLine($"Health: {session.Character.Health}/5  Spirit: {session.Character.Spirit}/5  Supply: {session.Character.Supply}/5  Momentum: {session.Character.Momentum}");
        if (!string.IsNullOrWhiteSpace(session.CurrentLocation))
            ctx.AppendLine($"Location: {session.CurrentLocation}");
        if (session.ActiveVows.Count > 0)
            ctx.AppendLine($"Active Vows: {string.Join(", ", session.ActiveVows.Select(v => $"{v.Name} ({v.Rank})"))}");
        if (session.ActiveJourney != null)
            ctx.AppendLine($"Active Journey: {session.ActiveJourney.Name} ({session.ActiveJourney.Rank})");
        if (session.ActiveCombat.Count > 0)
            ctx.AppendLine($"Active Combat: {string.Join(", ", session.ActiveCombat.Select(c => $"{c.Name} ({c.Rank})"))}");

        if (session.Npcs.Count > 0)
            ctx.AppendLine($"NPCs: {string.Join(", ", session.Npcs.Where(n => n.IsAlive).Select(n => n.Name + (string.IsNullOrWhiteSpace(n.Role) ? "" : $" ({n.Role})")))}");
        if (!string.IsNullOrWhiteSpace(session.JournalSummary))
            ctx.AppendLine($"Story so far: {session.JournalSummary}");
        if (!string.IsNullOrWhiteSpace(session.EstablishedLore))
            ctx.AppendLine($"Established lore: {session.EstablishedLore}");

        var recentIc = session.Messages
            .Where(m => !m.IsOoc)
            .TakeLast(6)
            .ToList();
        if (recentIc.Count > 0)
        {
            ctx.AppendLine("\n[RECENT STORY]");
            foreach (var m in recentIc)
                ctx.AppendLine($"{(m.Role == "user" ? "Player" : "GM")}: {(m.Content.Length > 300 ? m.Content[..300] + "..." : m.Content)}");
        }

        var stateContext = ctx.ToString();

        var messages = new List<object>();
        messages.Add(new { role = "user", content = stateContext });
        messages.Add(new { role = "assistant", content = "Got it. How can I help?" });
        var recentOoc = oocHistory.Count > 15 ? oocHistory.Skip(oocHistory.Count - 15).ToList() : oocHistory;
        foreach (var msg in recentOoc)
            messages.Add(new { role = msg.Role, content = msg.Content });
        messages.Add(new { role = "user", content = req.Content });

        var playerMsg = new Message { Role = "user", Content = req.Content, IsOoc = true };
        await repo.AddMessageAsync(campaignId, playerMsg);

        var model = eval.Model;
        if (eval.WasDowngraded)
            await WriteEvent("modelDowngrade", model, ct);

        var fullResponse = new StringBuilder();
        int oocInput = 0, oocOutput = 0;

        await foreach (var chunk in claudeService.StreamAsync(OocSystemPrompt, messages, model, ct))
        {
            if (chunk == "[API_ERROR]")
            {
                await WriteEvent("text", "OOC assistant unavailable.", ct);
                break;
            }
            if (chunk.StartsWith("[USAGE:"))
            {
                var usageJson = chunk["[USAGE:".Length..^1];
                await WriteEvent("usage", usageJson, ct);
                try
                {
                    using var doc = JsonDocument.Parse(usageJson);
                    oocInput = doc.RootElement.GetProperty("input").GetInt32();
                    oocOutput = doc.RootElement.GetProperty("output").GetInt32();
                }
                catch { /* best-effort */ }
                continue;
            }
            fullResponse.Append(chunk);
            await WriteEvent("text", chunk, ct);
        }

        _ = usageService.LogExchangeAsync(campaignId, model, "ooc", oocInput, oocOutput);
        await exchangeGuard.RecordExchangeAsync(userId, User.GetTier(), User.IsAdmin());

        var assistantMsg = new Message { Role = "assistant", Content = fullResponse.ToString(), IsOoc = true };
        await repo.AddMessageAsync(campaignId, assistantMsg);

        await WriteEvent("done", "", ct);
        return new EmptyResult();
        }
        finally { sem.Release(); }
    }

    [HttpGet("usage")]
    public async Task<IActionResult> GetUsage(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var info = await usageRepo.LoadUsageAsync(campaignId);
        return Ok(new UsageInfoResponse
        {
            Tier = info.Tier,
            OpusBalance = info.OpusBalance,
            OpusExchangesUsed = info.OpusExchangesUsed,
            SonnetExchangesUsed = info.SonnetExchangesUsed,
            TotalInputTokens = info.TotalInputTokens,
            TotalOutputTokens = info.TotalOutputTokens,
        });
    }

    [HttpPost("usage/add-opus")]
    public async Task<IActionResult> AddOpusExchanges(Guid campaignId, [FromBody] AddOpusExchangesRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        if (req.Count <= 0 || req.Count > 500)
            return BadRequest("Count must be between 1 and 500");
        await usageRepo.AddOpusExchangesAsync(campaignId, req.Count);
        return Ok(new { added = req.Count });
    }

    [HttpGet("context-memory")]
    public async Task<IActionResult> GetContextMemory(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var lore = await repo.LoadEstablishedLoreAsync(campaignId);
        var recap = await repo.LoadJournalSummaryAsync(campaignId);
        return Ok(new ContextMemoryResponse
        {
            EstablishedLore = lore ?? string.Empty,
            RecentRecap = recap ?? string.Empty,
        });
    }

    [HttpPatch("context-memory")]
    public async Task<IActionResult> PatchContextMemory(Guid campaignId, [FromBody] PatchContextMemoryRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var currentLore = await repo.LoadEstablishedLoreAsync(campaignId);
        var currentRecap = await repo.LoadJournalSummaryAsync(campaignId);
        await repo.SaveJournalAsync(
            campaignId,
            req.RecentRecap ?? currentRecap,
            req.EstablishedLore ?? currentLore);
        return Ok();
    }

    [HttpPost("reset")]
    public async Task<IActionResult> Reset(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        // Reset meters to defaults; stats are fixed in the seed
        session.Character.Health = 5;
        session.Character.Spirit = 5;
        session.Character.Supply = 5;
        session.Character.Momentum = 2;
        session.Character.Conditions = [];
        session.ActiveCombat.Clear();
        session.ActiveJourney = null;
        session.ActiveDelve = null;
        await repo.SaveCharacterAsync(campaignId, session.Character);
        await repo.SaveProgressTracksAsync(campaignId, session);
        return Ok();
    }

    [HttpPost("threats")]
    public async Task<IActionResult> CreateThreat(Guid campaignId, [FromBody] CreateThreatRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        if (!session.IncludeDelve) return BadRequest("Delve is not enabled for this campaign");
        var threat = await repo.CreateThreatAsync(campaignId, req.Name, req.Category);
        return Ok(new ThreatDto { Id = threat.Id, Name = threat.Name, Category = threat.Category, Menace = threat.Menace });
    }

    [HttpPost("threats/{threatId}/advance")]
    public async Task<IActionResult> AdvanceThreat(Guid campaignId, Guid threatId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        var threat = session.ActiveThreats.FirstOrDefault(t => t.Id == threatId);
        if (threat == null) return NotFound();

        var roll = Random.Shared.Next(1, 101);
        int menaceBoxes;
        string result;
        bool preventable;
        if (roll <= 30)
        {
            menaceBoxes = 1;
            preventable = true;
            result = "The threat readies its next step, or a new danger looms. If you act to prevent it, Reach a Milestone instead of marking menace.";
        }
        else if (roll <= 70)
        {
            menaceBoxes = 1;
            preventable = false;
            result = "The threat works subtly to advance toward its goal, or the danger escalates. Mark menace.";
        }
        else
        {
            menaceBoxes = 2;
            preventable = false;
            result = "The threat makes a dramatic and immediate move, or a major event reveals new complications. Mark menace twice.";
        }

        var isMatch = roll % 11 == 0;
        if (!preventable)
        {
            threat.Menace = Math.Min(40, threat.Menace + menaceBoxes * 4);
            await repo.SaveThreatMenaceAsync(threatId, threat.Menace);
        }

        var achieved = threat.Menace >= 40;
        if (achieved) await repo.ResolveThreatAsync(threatId);

        return Ok(new { roll, result, isMatch, preventable, menaceBoxes, menace = threat.Menace, achieved });
    }

    [HttpPost("threats/{threatId}/resolve")]
    public async Task<IActionResult> ResolveThreat(Guid campaignId, Guid threatId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        await repo.ResolveThreatAsync(threatId);
        return Ok();
    }

    [HttpPost("hiatus")]
    public async Task<IActionResult> TakeHiatus(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var session = await repo.LoadSessionAsync(campaignId);
        if (!session.IncludeDelve) return BadRequest("Delve is not enabled");

        var c = session.Character;
        c.Health = 5;
        c.Spirit = 5;
        c.Supply = 5;
        c.Momentum = c.MomentumReset;
        c.SetConditions([]);
        await repo.SaveCharacterAsync(campaignId, c);

        return Ok(new { activeThreats = session.ActiveThreats.Select(t => t.Id).ToList() });
    }

    [HttpPost("clear")]
    public async Task<IActionResult> ClearCampaign(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        await repo.ClearCampaignAsync(campaignId);
        return Ok();
    }

    [HttpPost("messages/truncate")]
    public async Task<IActionResult> TruncateMessages(Guid campaignId, [FromBody] TruncateMessagesRequest req)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        if (req.DeleteCount <= 0) return BadRequest("deleteCount must be positive");

        var userId = User.GetUserId();
        var editEval = await exchangeGuard.EvaluateEditAsync(userId);
        if (!editEval.Allowed)
            return StatusCode(402, new { error = editEval.DenialReason });

        await repo.DeleteNewestMessagesAsync(campaignId, req.DeleteCount);
        await exchangeGuard.RecordEditAsync(userId, User.GetTier(), User.IsAdmin());
        FireJournalUpdate(campaignId);
        return Ok();
    }

    [HttpGet("export")]
    public async Task<IActionResult> ExportCampaign(Guid campaignId)
    {
        if (!await VerifyOwnership(campaignId)) return Forbid();
        var export = await repo.LoadCampaignExportAsync(campaignId);
        if (export == null) return NotFound();
        var json = JsonSerializer.Serialize(export, new JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
        var fileName = $"{export.CampaignName?.Replace(' ', '-') ?? "campaign"}-export.json";
        return File(System.Text.Encoding.UTF8.GetBytes(json), "application/json", fileName);
    }

    private async Task<IActionResult> StreamClaudeResponse(
        Guid campaignId, Guid userId, GameSession session, string playerContent, RollResult? rollResult, ExchangeEvaluation eval, CancellationToken ct)
    {
        Response.ContentType = "text/event-stream";
        Response.Headers["Cache-Control"] = "no-cache";
        Response.Headers["Connection"] = "keep-alive";

        var actualModel = eval.Model;

        if (eval.WasDowngraded)
            await WriteEvent("modelDowngrade", actualModel, ct);
        if (eval.SpendWarning != null)
            await WriteEvent("spendWarning", eval.SpendWarning, ct);

        var messages = contextBuilder.Build(session, playerContent, rollResult);
        var systemPrompt = contextBuilder.GetSystemParts(session.WorldTruths, session.IncludeDelve, session.NarrativePerspective);

        var playerMsg = new Message { Role = "user", Content = playerContent, RollResult = rollResult };
        await repo.AddMessageAsync(campaignId, playerMsg);

        var fullResponse = new StringBuilder();
        int trackedInput = 0, trackedOutput = 0;

        await foreach (var chunk in claudeService.StreamAsync(systemPrompt, messages, actualModel, ct))
        {
            if (chunk == "[API_ERROR]")
            {
                var errMsg = "The mists obscure your path... (service temporarily unavailable)";
                await WriteEvent("text", errMsg, ct);
                break;
            }

            if (chunk.StartsWith("[USAGE:"))
            {
                var usageJson = chunk["[USAGE:".Length..^1];
                await WriteEvent("usage", usageJson, ct);
                try
                {
                    using var doc = JsonDocument.Parse(usageJson);
                    trackedInput = doc.RootElement.GetProperty("input").GetInt32();
                    trackedOutput = doc.RootElement.GetProperty("output").GetInt32();
                }
                catch { /* best-effort */ }
                continue;
            }

            fullResponse.Append(chunk);
            await WriteEvent("text", chunk, ct);
        }

        _ = usageService.LogExchangeAsync(campaignId, actualModel, "ic", trackedInput, trackedOutput);
        await exchangeGuard.RecordExchangeAsync(userId, User.GetTier(), User.IsAdmin());

        var (prose, stateBlock) = stateParser.Parse(fullResponse.ToString(), rollResult);

        string? progressToast = null;
        if (stateBlock != null)
        {
            stateBlock.StateChanges.Remove("momentum");
            session.Character.ApplyChanges(stateBlock.StateChanges);
            session.Character.ApplyCondition(stateBlock.AddCondition, stateBlock.RemoveCondition);
            session.ForwardBonus = 0;
            progressToast = progressEngine.Apply(session, stateBlock);
        }

        if (stateBlock?.NarrativeFlags != null)
        {
            var flags = stateBlock.NarrativeFlags;
            if (flags.NewNpc != null && !string.IsNullOrWhiteSpace(flags.NewNpc.Name))
                await repo.UpsertNpcAsync(campaignId, flags.NewNpc.Name, flags.NewNpc.Role, null);
            if (!string.IsNullOrWhiteSpace(flags.LocationChange))
                await repo.SaveCurrentLocationAsync(campaignId, flags.LocationChange);
        }

        var assistantMsg = new Message
        {
            Role = "assistant",
            Content = prose,
            MoveTriggered = stateBlock?.MoveTriggered
        };
        await repo.AddMessageAsync(campaignId, assistantMsg);
        await repo.SaveCharacterAsync(campaignId, session.Character);
        await repo.SaveProgressTracksAsync(campaignId, session);

        var stateDiff = new StateDiffEvent
        {
            Character = ToCharacterDto(session.Character),
            ActiveCombat = session.ActiveCombat.Select(c => ToTrackDto(c, "combat")).ToList(),
            ActiveJourney = session.ActiveJourney != null ? ToTrackDto(session.ActiveJourney, "journey") : null,
            ActiveDelve = session.ActiveDelve != null ? ToTrackDto(session.ActiveDelve, "delve") : null,
            ActiveVows = session.ActiveVows.Select(v => ToTrackDto(v, "vow")).ToList(),
            CurrentLocation = session.CurrentLocation,
            ProgressToast = progressToast
        };
        await WriteEvent("state", JsonSerializer.Serialize(stateDiff, CamelCaseOptions), ct);

        if (stateBlock?.FollowUpMove != null)
        {
            var followUp = stateBlock.FollowUpMove;
            var followUpMove = moveDetector.GetById(followUp.MoveId);
            if (followUpMove != null)
            {
                var stat = string.IsNullOrEmpty(followUp.Stat) ? followUpMove.Stat : followUp.Stat;
                var statValue = stat == "any" ? 2 : session.Character.GetStat(stat);
                var moveReq = new MoveRequiredResponse
                {
                    MoveId = followUpMove.Id,
                    MoveName = followUpMove.Name,
                    Trigger = followUpMove.Trigger,
                    Stat = stat,
                    StatValue = statValue,
                    PendingContent = prose
                };
                await WriteEvent("followUpMove", JsonSerializer.Serialize(moveReq, CamelCaseOptions), ct);
            }
        }

        var journalFired = false;
        if (stateBlock?.NarrativeFlags?.SceneEnd == true)
        {
            await WriteEvent("journalUpdated", "", ct);
            FireJournalUpdate(campaignId);
            journalFired = true;
        }

        if (!journalFired)
        {
            var currentCount = await repo.GetIcMessageCountAsync(campaignId);
            var lastCount = await repo.LoadLastJournalMessageCountAsync(campaignId);
            if (currentCount - lastCount >= 10)
            {
                await WriteEvent("journalUpdated", "", ct);
                FireJournalUpdate(campaignId);
            }
        }

        await WriteEvent("done", "", ct);

        return new EmptyResult();
    }

    private void FireJournalUpdate(Guid campaignId)
    {
        _ = Task.Run(async () =>
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var journalSvc = scope.ServiceProvider.GetRequiredService<JournalService>();
                var journalRepo = scope.ServiceProvider.GetRequiredService<GameRepository>();

                var currentLore = await journalRepo.LoadEstablishedLoreAsync(campaignId);
                var currentRecap = await journalRepo.LoadJournalSummaryAsync(campaignId);
                var journalMessages = await journalRepo.LoadMessagesForJournalAsync(campaignId, 30);

                var update = await journalSvc.GenerateUpdateAsync(
                    currentLore, currentRecap, journalMessages);

                if (update != null)
                {
                    await journalRepo.SaveJournalAsync(
                        campaignId,
                        update.RecentRecap ?? currentRecap,
                        update.EstablishedLore ?? currentLore);

                    var messageCount = await journalRepo.GetIcMessageCountAsync(campaignId);
                    await journalRepo.SaveLastJournalMessageCountAsync(campaignId, messageCount);

                    logger.LogInformation("Journal updated for campaign {CampaignId}", campaignId);
                }
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Background journal update failed for campaign {CampaignId}", campaignId);
            }
        });
    }

    private static readonly JsonSerializerOptions CamelCaseOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private async Task WriteEvent(string eventType, string data, CancellationToken ct)
    {
        // SSE spec: multi-line data requires a "data:" prefix on each line
        var sb = new StringBuilder();
        sb.Append($"event: {eventType}\n");
        foreach (var line in data.Split('\n'))
            sb.Append($"data: {line}\n");
        sb.Append('\n'); // blank line terminates the event
        await Response.Body.WriteAsync(Encoding.UTF8.GetBytes(sb.ToString()), ct);
        await Response.Body.FlushAsync(ct);
    }

    private static GameStateResponse ToStateResponse(GameSession session) => new()
    {
        Character = ToCharacterDto(session.Character),
        Messages = session.Messages.Select(m => new MessageDto
        {
            Role = m.Role,
            Content = m.Content,
            CreatedAt = m.CreatedAt,
            RollResult = m.RollResult != null ? new RollResultDto
            {
                ActionDie = m.RollResult.ActionDie,
                ChallengeDice = m.RollResult.ChallengeDice,
                StatValue = m.RollResult.StatValue,
                Bonus = m.RollResult.Bonus,
                Outcome = m.RollResult.Outcome,
                IsMatch = m.RollResult.IsMatch,
                IsRarity = m.RollResult.IsRarity,
                RarityEffect = m.RollResult.RarityEffect
            } : null
        }).ToList(),
        ActiveCombat = session.ActiveCombat.Select(c => ToTrackDto(c, "combat")).ToList(),
        ActiveJourney = session.ActiveJourney != null ? ToTrackDto(session.ActiveJourney, "journey") : null,
        ActiveDelve = session.ActiveDelve != null ? ToTrackDto(session.ActiveDelve, "delve") : null,
        ActiveVows = session.ActiveVows.Select(v => ToTrackDto(v, "vow")).ToList(),
        CurrentLocation = session.CurrentLocation,
        IncludeDelve = session.IncludeDelve,
        NarrativePerspective = session.NarrativePerspective
    };

    private static CharacterStateDto ToCharacterDto(CharacterState c) => new()
    {
        Name = c.Name,
        Edge = c.Edge, Heart = c.Heart, Iron = c.Iron, Shadow = c.Shadow, Wits = c.Wits,
        Health = c.Health, Spirit = c.Spirit, Supply = c.Supply,
        Momentum = c.Momentum, MomentumMax = c.MomentumMax, MomentumReset = c.MomentumReset,
        Conditions = c.Conditions,
        FailureProgress = c.FailureProgress
    };

    private static ProgressTrackDto ToTrackDto(ProgressTrack t, string type = "") => new()
    {
        Id = t.Id,
        Type = type,
        Name = t.Name,
        Rank = t.Rank,
        Progress = t.Progress,
        Theme = t.Theme,
        Domain = t.Domain,
        DenizenMatrix = t.DenizenMatrix?.Select(d => new DenizenSlotDto
        {
            SlotIndex = d.SlotIndex,
            Name = d.Name,
            Floor = d.Floor,
            Ceiling = d.Ceiling,
            Label = d.SlotIndex < ProgressTrack.DenizenSlotRanges.Length
                ? ProgressTrack.DenizenSlotRanges[d.SlotIndex].Label
                : ""
        }).ToList()
    };
}
