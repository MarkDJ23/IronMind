using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class DiceService
{
    private static readonly Random _rng = Random.Shared;

    public (int actionDie, int[] challengeDice) Roll()
    {
        var actionDie = _rng.Next(1, 7);
        var challengeDice = new[] { _rng.Next(1, 11), _rng.Next(1, 11) };
        return (actionDie, challengeDice);
    }

    public RollResult Resolve(string statUsed, int statValue, int bonus, int actionDie, int[] challengeDice, bool isRarity = false, int? momentumBurned = null)
    {
        var actionScore = momentumBurned ?? Math.Min(10, actionDie + statValue + bonus);
        var beats0 = actionScore > challengeDice[0];
        var beats1 = actionScore > challengeDice[1];
        var isMatch = challengeDice[0] == challengeDice[1];

        var outcome = (beats0, beats1) switch
        {
            (true, true)   => "strong_hit",
            (true, false) or (false, true) => "weak_hit",
            _ => "miss"
        };

        string? rarityEffect = null;
        if (isRarity)
        {
            if (actionDie == 6)
            {
                outcome = "strong_hit";
                rarityEffect = "auto_strong_hit";
            }
            else if (actionDie == 5 && outcome is "strong_hit" or "weak_hit")
            {
                rarityEffect = "momentum_bonus";
            }
            else if (actionDie == 1 && outcome == "miss")
            {
                rarityEffect = "backfire";
            }
        }

        return new RollResult
        {
            StatUsed = statUsed,
            StatValue = statValue,
            Bonus = bonus,
            ActionDie = actionDie,
            ChallengeDice = challengeDice,
            Outcome = outcome,
            IsMatch = isMatch,
            IsRarity = isRarity,
            RarityEffect = rarityEffect
        };
    }
}
