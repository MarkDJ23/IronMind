using System.Text;
using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class ContextBuilder(IWebHostEnvironment env)
{
    private readonly string _systemPromptBase = LoadSystemPrompt(env.ContentRootPath);

    private static string LoadSystemPrompt(string contentRoot)
    {
        try
        {
            var path = Path.Combine(contentRoot, "Docs", "IRONMIND_SYSTEM_PROMPT.md");
            var content = File.ReadAllText(path);

            const string begin = "---BEGIN SYSTEM PROMPT---";
            const string end   = "---END SYSTEM PROMPT---";

            var startIdx = content.IndexOf(begin, StringComparison.Ordinal);
            var endIdx   = content.IndexOf(end,   StringComparison.Ordinal);

            if (startIdx >= 0 && endIdx > startIdx)
                return content[(startIdx + begin.Length)..endIdx].Trim();
        }
        catch (Exception ex)
        {
            // Log but fall back — a missing file shouldn't take down the app
            Console.Error.WriteLine($"[ContextBuilder] Could not load system prompt: {ex.Message}");
        }

        // Minimal fallback so the game is still playable if the file is missing
        return """
            You are the GM for an Ironsworn solo RPG campaign. Narrate the world, voice NPCs,
            and adjudicate the fiction. Never resolve dice outcomes yourself — signal via rollRequired.
            End every response with a fenced ```json state-change block (use zeroes/nulls if nothing changed).
            """;
    }

    public List<object> Build(GameSession session, string playerMessage, RollResult? rollResult = null)
    {
        var messages = new List<object>();

        var stateBlock = BuildStateBlock(session);
        messages.Add(new { role = "user",      content = stateBlock });
        messages.Add(new { role = "assistant", content = "Understood. Context received. Awaiting your action." });

        // Recent conversation history
        foreach (var msg in session.Messages)
            messages.Add(new { role = msg.Role, content = msg.Content });

        // Current player message, with roll result appended if this is a Call B
        var userContent = playerMessage;
        if (rollResult != null)
            userContent += "\n\n" + FormatRoll(rollResult);

        messages.Add(new { role = "user", content = userContent });

        return messages;
    }

    public string GetSystemPrompt(string? worldTruths = null)
    {
        if (string.IsNullOrWhiteSpace(worldTruths))
            return _systemPromptBase;

        try
        {
            var truths = System.Text.Json.JsonSerializer.Deserialize<List<WorldTruth>>(
                worldTruths,
                new System.Text.Json.JsonSerializerOptions { PropertyNameCaseInsensitive = true });

            if (truths == null || truths.Count == 0)
                return _systemPromptBase;

            var sb = new StringBuilder(_systemPromptBase);
            sb.AppendLine();
            sb.AppendLine();
            sb.AppendLine("[WORLD TRUTHS]");
            foreach (var t in truths)
            {
                if (!string.IsNullOrWhiteSpace(t.Category))
                    sb.AppendLine($"- {t.Category}: {t.Text}");
            }
            return sb.ToString();
        }
        catch
        {
            return _systemPromptBase;
        }
    }

    public object[] GetSystemParts(string? worldTruths = null)
    {
        var text = GetSystemPrompt(worldTruths);
        return [new { type = "text", text, cache_control = new { type = "ephemeral" } }];
    }

    private record WorldTruth(string Category, string Text);

    private static string BuildStateBlock(GameSession session)
    {
        var c = session.Character;
        var sb = new StringBuilder();
        sb.AppendLine("[CHARACTER]");
        sb.AppendLine($"Name: {c.Name}");
        sb.AppendLine($"Edge: {c.Edge}  Heart: {c.Heart}  Iron: {c.Iron}  Shadow: {c.Shadow}  Wits: {c.Wits}");
        sb.AppendLine($"Health: {c.Health}/5  Spirit: {c.Spirit}/5  Supply: {c.Supply}/5");
        sb.AppendLine($"Momentum: {c.Momentum} (max {c.MomentumMax}, reset {c.MomentumReset})");

        if (c.Conditions.Count > 0)
            sb.AppendLine($"Conditions: {string.Join(", ", c.Conditions)}");

        if (c.Assets.Count > 0)
        {
            var assetSummary = string.Join(", ", c.Assets.Select(a =>
            {
                var marked = a.Abilities.Count(x => x);
                return $"{a.Name} ({marked}/3)";
            }));
            sb.AppendLine($"Assets: {assetSummary}");
        }

        if (c.Bonds.Count > 0)
        {
            var bonded = c.Bonds.Where(b => b.Bonded).Select(b => b.Name);
            var unbonded = c.Bonds.Where(b => !b.Bonded).Select(b => b.Name);
            sb.AppendLine($"Bonds: {c.Bonds.Count(b => b.Bonded)} forged");
            if (bonded.Any()) sb.AppendLine($"  Bonded: {string.Join(", ", bonded)}");
            if (unbonded.Any()) sb.AppendLine($"  Known (no bond): {string.Join(", ", unbonded)}");
        }

        sb.AppendLine($"Experience: {c.ExperienceEarned} earned, {c.ExperienceSpent} spent, {c.ExperienceAvailable} available");

        if (session.ActiveCombat.Count > 0)
        {
            sb.AppendLine();
            sb.AppendLine("[COMBAT]");
            foreach (var foe in session.ActiveCombat)
            {
                var boxes = foe.Progress / 4;
                sb.AppendLine($"- {foe.Name}  Rank: {foe.Rank}  Progress: {boxes}/10 boxes");
            }
            if (session.PlayerHasInitiative.HasValue)
            {
                sb.AppendLine(session.PlayerHasInitiative.Value
                    ? "Initiative: PLAYER (can Strike)"
                    : "Initiative: FOE (player must Clash, Face Danger, or Secure an Advantage)");
            }
        }

        if (session.ActiveVows is { Count: > 0 })
        {
            sb.AppendLine();
            sb.AppendLine("[ACTIVE VOWS]");
            foreach (var v in session.ActiveVows)
            {
                var boxes = v.Progress / 4;
                sb.AppendLine($"- {v.Name}  Rank: {v.Rank}  Progress: {boxes}/10 boxes");
            }
        }

        if (session.ActiveConnections is { Count: > 0 })
        {
            sb.AppendLine();
            sb.AppendLine("[CONNECTIONS]");
            foreach (var conn in session.ActiveConnections)
            {
                var boxes = conn.Progress / 4;
                sb.AppendLine($"- {conn.Name}  Rank: {conn.Rank}  Progress: {boxes}/10 boxes");
            }
        }

        if (!string.IsNullOrWhiteSpace(session.CurrentLocation))
        {
            sb.AppendLine();
            sb.AppendLine("[LOCATION]");
            sb.AppendLine(session.CurrentLocation);
        }

        if (session.Npcs.Count > 0)
        {
            sb.AppendLine();
            sb.AppendLine("[NAMED NPCs]");
            foreach (var npc in session.Npcs)
            {
                var parts = new List<string> { npc.Name };
                if (!string.IsNullOrWhiteSpace(npc.Role)) parts.Add(npc.Role);
                if (!string.IsNullOrWhiteSpace(npc.Disposition)) parts.Add(npc.Disposition);
                if (!string.IsNullOrWhiteSpace(npc.Notes)) parts.Add(npc.Notes);
                sb.AppendLine($"- {string.Join(", ", parts)}");
            }
        }

        if (!string.IsNullOrWhiteSpace(session.EstablishedLore))
        {
            sb.AppendLine();
            sb.AppendLine("[ESTABLISHED LORE]");
            sb.AppendLine(session.EstablishedLore);
        }

        if (!string.IsNullOrWhiteSpace(session.JournalSummary))
        {
            sb.AppendLine();
            sb.AppendLine("[RECENT RECAP]");
            sb.AppendLine(session.JournalSummary);
        }

        return sb.ToString().TrimEnd();
    }

    private static string FormatRoll(RollResult r)
    {
        // Format matches the examples in IRONMIND_SYSTEM_PROMPT.md so Claude recognises the block
        var move = string.IsNullOrWhiteSpace(r.MoveName) ? r.StatUsed : r.MoveName;
        return $"[ROLL RESULT] move: {move}, stat: {r.StatUsed}, " +
               $"actionDie: {r.ActionDie}, challengeDie1: {r.ChallengeDice[0]}, challengeDie2: {r.ChallengeDice[1]}, " +
               $"outcome: {r.Outcome}, isMatch: {r.IsMatch.ToString().ToLower()}";
    }
}
