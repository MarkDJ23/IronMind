using System.Text.Json;
using System.Text.RegularExpressions;
using IronMind.Api.Models.Claude;
using IronMind.Api.Models.Domain;
using Microsoft.Extensions.Logging;

namespace IronMind.Api.Services;

public partial class StateParser(ILogger<StateParser> logger)
{
    [GeneratedRegex(@"```json\s*([\s\S]*?)\s*```", RegexOptions.Multiline)]
    private static partial Regex JsonBlockRegex();

    public (string prose, StateChangeBlock? stateBlock) Parse(string rawResponse, RollResult? expectedRoll)
    {
        var match = JsonBlockRegex().Match(rawResponse);
        if (!match.Success)
        {
            logger.LogWarning("No JSON state block found in Claude response");
            return (rawResponse, null);
        }

        var prose = rawResponse[..match.Index].Trim();
        var json = match.Groups[1].Value;

        StateChangeBlock? block;
        try
        {
            block = JsonSerializer.Deserialize<StateChangeBlock>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });
        }
        catch (JsonException ex)
        {
            logger.LogWarning(ex, "Failed to parse Claude JSON state block");
            return (prose, null);
        }

        if (block == null) return (prose, null);

        // Validate outcome matches what the dice actually said
        if (expectedRoll != null && block.MoveOutcome != null &&
            block.MoveOutcome != expectedRoll.Outcome)
        {
            logger.LogWarning(
                "Drift detected: Claude claimed {ClaudeOutcome} but dice said {DiceOutcome}. Overriding.",
                block.MoveOutcome, expectedRoll.Outcome);
            block.MoveOutcome = expectedRoll.Outcome;
        }

        // Clamp state changes to legal ranges
        ClampStatChanges(block.StateChanges);

        return (prose, block);
    }

    private static void ClampStatChanges(Dictionary<string, int> changes)
    {
        // We don't clamp deltas themselves, but validate they're in a sane range
        foreach (var key in changes.Keys.ToList())
        {
            changes[key] = Math.Clamp(changes[key], -10, 10);
        }
    }
}
