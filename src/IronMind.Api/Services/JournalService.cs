using System.Text;
using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class JournalService(IWebHostEnvironment env, ClaudeService claudeService, ILogger<JournalService> logger)
{
    private const string HaikuModel = "claude-haiku-4-5-20251001";
    private readonly string _journalPrompt = LoadJournalPrompt(env.ContentRootPath);

    private static string LoadJournalPrompt(string contentRoot)
    {
        try
        {
            var path = Path.Combine(contentRoot, "Docs", "IRONMIND_SYSTEM_PROMPT.md");
            var content = File.ReadAllText(path);

            const string begin = "---BEGIN JOURNAL UPDATE PROMPT---";
            const string end = "---END JOURNAL UPDATE PROMPT---";

            var startIdx = content.IndexOf(begin, StringComparison.Ordinal);
            var endIdx = content.IndexOf(end, StringComparison.Ordinal);

            if (startIdx >= 0 && endIdx > startIdx)
                return content[(startIdx + begin.Length)..endIdx].Trim();
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[JournalService] Could not load journal prompt: {ex.Message}");
        }

        return "You are updating the campaign journal. Return ESTABLISHED LORE and RECENT RECAP sections.";
    }

    public async Task<JournalUpdate?> GenerateUpdateAsync(
        string? currentLore, string? currentRecap, List<Message> recentMessages, CancellationToken ct = default)
    {
        try
        {
            var userContent = new StringBuilder();
            userContent.AppendLine("## Current ESTABLISHED LORE:");
            userContent.AppendLine(string.IsNullOrWhiteSpace(currentLore) ? "(none yet)" : currentLore);
            userContent.AppendLine();
            userContent.AppendLine("## Current RECENT RECAP:");
            userContent.AppendLine(string.IsNullOrWhiteSpace(currentRecap) ? "(none yet)" : currentRecap);
            userContent.AppendLine();
            userContent.AppendLine("## Recent messages:");
            foreach (var msg in recentMessages)
            {
                var role = msg.Role == "user" ? "PLAYER" : "GM";
                userContent.AppendLine($"[{role}] {msg.Content}");
            }

            var messages = new List<object>
            {
                new { role = "user", content = userContent.ToString() }
            };

            var fullResponse = new StringBuilder();
            await foreach (var chunk in claudeService.StreamAsync(_journalPrompt, messages, HaikuModel, ct))
            {
                if (chunk == "[API_ERROR]")
                {
                    logger.LogWarning("Journal update failed: API error");
                    return null;
                }
                if (chunk.StartsWith("[USAGE:")) continue;
                fullResponse.Append(chunk);
            }

            return ParseResponse(fullResponse.ToString());
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Journal update failed");
            return null;
        }
    }

    private static JournalUpdate? ParseResponse(string response)
    {
        const string loreMarker = "---ESTABLISHED LORE---";
        const string recapMarker = "---RECENT RECAP---";

        var loreIdx = response.IndexOf(loreMarker, StringComparison.OrdinalIgnoreCase);
        var recapIdx = response.IndexOf(recapMarker, StringComparison.OrdinalIgnoreCase);

        if (loreIdx < 0 && recapIdx < 0) return null;

        string? lore = null;
        string? recap = null;

        if (loreIdx >= 0 && recapIdx >= 0)
        {
            lore = response[(loreIdx + loreMarker.Length)..recapIdx].Trim();
            recap = response[(recapIdx + recapMarker.Length)..].Trim();
        }
        else if (loreIdx >= 0)
        {
            lore = response[(loreIdx + loreMarker.Length)..].Trim();
        }
        else
        {
            recap = response[(recapIdx + recapMarker.Length)..].Trim();
        }

        if (string.IsNullOrWhiteSpace(lore)) lore = null;
        if (string.IsNullOrWhiteSpace(recap)) recap = null;

        return new JournalUpdate { EstablishedLore = lore, RecentRecap = recap };
    }
}

public class JournalUpdate
{
    public string? EstablishedLore { get; set; }
    public string? RecentRecap { get; set; }
}
