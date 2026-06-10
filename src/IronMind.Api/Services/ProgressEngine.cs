using IronMind.Api.Models.Claude;
using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class ProgressEngine
{
    private static readonly HashSet<string> CombatProgressMoves = ["strike", "clash"];
    private static readonly HashSet<string> JourneyProgressMoves = ["undertake_a_journey"];
    private static readonly HashSet<string> DelveProgressMoves = ["delve_the_depths"];
    private static readonly HashSet<string> ProgressMoves = [
        "fulfill_your_vow", "reach_your_destination", "locate_your_objective",
        "end_the_fight", "write_your_epilogue", "learn_from_your_failures"
    ];
    private static readonly HashSet<string> InitiativeMoves = [
        "enter_the_fray", "strike", "clash", "secure_an_advantage", "face_danger"
    ];

    private static readonly Dictionary<(string moveId, string outcome), int> MomentumRewards = new()
    {
        { ("face_danger", "strong_hit"), 1 },
        { ("secure_an_advantage", "strong_hit"), 2 },
        { ("secure_an_advantage", "weak_hit"), 1 },
        { ("gather_information", "strong_hit"), 2 },
        { ("gather_information", "weak_hit"), 1 },
        { ("compel", "strong_hit"), 1 },
        { ("compel", "weak_hit"), 1 },
        { ("draw_the_circle", "strong_hit"), 1 },
        { ("forge_a_bond", "strong_hit"), 1 },
        { ("swear_an_iron_vow", "strong_hit"), 2 },
        { ("swear_an_iron_vow", "weak_hit"), 1 },
        { ("enter_the_fray", "strong_hit"), 2 },
        { ("strike", "strong_hit"), 1 },
        { ("battle", "strong_hit"), 2 },
        { ("check_your_gear", "strong_hit"), 1 },
        { ("check_your_gear", "weak_hit"), 1 },
        { ("escape_the_depths", "strong_hit"), 1 },
        { ("endure_harm", "miss"), -1 },
        { ("endure_stress", "miss"), -1 },
    };

    public string? Apply(GameSession session, StateChangeBlock block)
    {
        if (block.MoveTriggered == null || block.MoveOutcome == null)
            return null;

        var moveId = block.MoveTriggered.ToLower().Replace(" ", "_");
        string? toast = null;

        // Handle combat start
        if (block.NarrativeFlags.CombatStarted)
        {
            session.ActiveCombat.Add(new ProgressTrack
            {
                Name = block.NarrativeFlags.FoeName ?? "Unknown Foe",
                Rank = (block.NarrativeFlags.FoeRank ?? "formidable").ToLower(),
                Progress = 0
            });
        }

        // Auto-mark combat progress on Strike and Clash — applies to first incomplete combat track
        var targetFoe = session.ActiveCombat.FirstOrDefault(t => t.Progress < 40);
        if (CombatProgressMoves.Contains(moveId) && targetFoe != null)
        {
            if (block.MoveOutcome is "strong_hit" or "weak_hit")
            {
                var ticksPerHarm = ProgressTrack.TicksPerHit(targetFoe.Rank);
                var harm = (moveId == "strike" && block.MoveOutcome == "strong_hit") ? 3 : 2;
                var actualTicks = harm * ticksPerHarm;
                targetFoe.Progress = Math.Min(40, targetFoe.Progress + actualTicks);
                toast = BuildCombatToast(targetFoe);
            }
        }

        // Auto-mark journey progress on Undertake a Journey
        if (JourneyProgressMoves.Contains(moveId) && session.ActiveJourney != null)
        {
            if (block.MoveOutcome is "strong_hit" or "weak_hit")
            {
                var ticks = ProgressTrack.TicksPerHit(session.ActiveJourney.Rank);
                session.ActiveJourney.Progress = Math.Min(40, session.ActiveJourney.Progress + ticks);
                var boxes = session.ActiveJourney.Progress / 4;
                var filled = new string('█', boxes);
                var empty = new string('░', 10 - boxes);
                toast = $"🗺 Waypoint reached — {session.ActiveJourney.Name} [{filled}{empty}] {boxes}/10";
            }
        }

        // Auto-mark delve site progress on Delve the Depths
        if (DelveProgressMoves.Contains(moveId) && session.ActiveDelve != null)
        {
            if (block.MoveOutcome is "strong_hit" or "weak_hit")
            {
                var ticks = ProgressTrack.TicksPerHit(session.ActiveDelve.Rank);
                session.ActiveDelve.Progress = Math.Min(40, session.ActiveDelve.Progress + ticks);
                var boxes = session.ActiveDelve.Progress / 4;
                var filled = new string('█', boxes);
                var empty = new string('░', 10 - boxes);
                toast = $"Site progress — {session.ActiveDelve.Name} [{filled}{empty}] {boxes}/10";
            }
        }

        // Track initiative during combat
        if (session.ActiveCombat.Count > 0 && InitiativeMoves.Contains(moveId))
        {
            session.PlayerHasInitiative = moveId switch
            {
                "enter_the_fray" => block.MoveOutcome == "strong_hit",
                "strike" => block.MoveOutcome is "strong_hit" or "weak_hit",
                "clash" => block.MoveOutcome == "strong_hit",
                "secure_an_advantage" => block.MoveOutcome == "strong_hit",
                "face_danger" => block.MoveOutcome == "strong_hit",
                _ => session.PlayerHasInitiative
            };
            if (block.MoveOutcome == "miss") session.PlayerHasInitiative = false;
        }

        // Handle combat end — clear all combat tracks
        if (block.NarrativeFlags.CombatEnded)
        {
            session.ActiveCombat.Clear();
            session.PlayerHasInitiative = null;
        }

        // Mark failure track on miss (Delve only)
        if (session.IncludeDelve && block.MoveOutcome == "miss")
        {
            var ticks = ProgressMoves.Contains(moveId) ? 2 : 1;
            session.Character.FailureProgress = Math.Min(40, session.Character.FailureProgress + ticks);
        }

        // Apply momentum reward based on move + outcome (app-owned, not Claude)
        if (MomentumRewards.TryGetValue((moveId, block.MoveOutcome), out var momentumDelta) && momentumDelta != 0)
        {
            session.Character.Momentum = Math.Clamp(
                session.Character.Momentum + momentumDelta,
                -6,
                session.Character.MomentumMax);
        }

        return toast;
    }

    private static string BuildCombatToast(ProgressTrack track)
    {
        var boxes = track.Progress / 4;
        var filled = new string('█', boxes);
        var empty = new string('░', 10 - boxes);
        return $"⚔ Progress marked — {track.Name} [{filled}{empty}] {boxes}/10";
    }
}
