using IronMind.Api.Models.Claude;
using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class ProgressEngine
{
    private static readonly HashSet<string> CombatProgressMoves = ["strike", "clash"];
    private static readonly HashSet<string> JourneyProgressMoves = ["undertake_a_journey"];

    public string? Apply(GameSession session, StateChangeBlock block)
    {
        if (block.MoveTriggered == null || block.MoveOutcome == null)
            return null;

        var moveId = block.MoveTriggered.ToLower().Replace(" ", "_");
        string? toast = null;

        // Handle combat start
        if (block.NarrativeFlags.CombatStarted && session.ActiveCombat == null)
        {
            session.ActiveCombat = new ProgressTrack
            {
                Name = block.NarrativeFlags.FoeName ?? "Unknown Foe",
                Rank = (block.NarrativeFlags.FoeRank ?? "formidable").ToLower(),
                Progress = 0
            };
        }

        // Auto-mark combat progress on Strike and Clash
        // Assumes deadly weapon: 2 harm on weak hit, 3 harm on Strike strong hit, 2 on Clash strong hit.
        if (CombatProgressMoves.Contains(moveId) && session.ActiveCombat != null)
        {
            if (block.MoveOutcome is "strong_hit" or "weak_hit")
            {
                var ticksPerHarm = ProgressTrack.TicksPerHit(session.ActiveCombat.Rank);
                var harm = (moveId == "strike" && block.MoveOutcome == "strong_hit") ? 3 : 2;
                var actualTicks = harm * ticksPerHarm;
                session.ActiveCombat.Progress = Math.Min(40, session.ActiveCombat.Progress + actualTicks);
                toast = BuildCombatToast(session.ActiveCombat);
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

        // Handle combat end
        if (block.NarrativeFlags.CombatEnded)
        {
            session.ActiveCombat = null;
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
