namespace IronMind.Api.Models.Domain;

public class CharacterAsset
{
    public string Name { get; set; } = string.Empty;
    public bool[] Abilities { get; set; } = [true, false, false];
    public int Essence { get; set; }
}

public class Bond
{
    public string Name { get; set; } = string.Empty;
    public bool Bonded { get; set; }
}

public class CharacterState
{
    public string Name { get; set; } = "Kael";

    // Core stats (1–3)
    public int Edge { get; set; } = 2;
    public int Heart { get; set; } = 1;
    public int Iron { get; set; } = 3;
    public int Shadow { get; set; } = 1;
    public int Wits { get; set; } = 2;

    // Condition meters
    public int Health { get; set; } = 5;
    public int Spirit { get; set; } = 5;
    public int Supply { get; set; } = 5;
    public int Momentum { get; set; } = 2;
    public int MomentumMax { get; set; } = 10;
    public int MomentumReset { get; set; } = 2;

    public List<CharacterAsset> Assets { get; set; } = [];
    public List<string> Conditions { get; set; } = [];

    public int ExperienceEarned { get; set; }
    public int ExperienceSpent { get; set; }
    public int ExperienceAvailable => ExperienceEarned - ExperienceSpent;

    public List<Bond> Bonds { get; set; } = [];

    public int FailureProgress { get; set; }

    public string? Inventory { get; set; }
    public string? Description { get; set; }
    public string? Notes { get; set; }

    public int GetStat(string statName) => statName.ToLower() switch
    {
        "edge" => Edge,
        "heart" => Heart,
        "iron" => Iron,
        "shadow" => Shadow,
        "wits" => Wits,
        _ => 0
    };

    public void ApplyChanges(Dictionary<string, int> changes)
    {
        foreach (var (key, delta) in changes)
        {
            switch (key.ToLower())
            {
                case "health": Health = Math.Clamp(Health + delta, 0, 5); break;
                case "spirit": Spirit = Math.Clamp(Spirit + delta, 0, 5); break;
                case "supply": Supply = Math.Clamp(Supply + delta, 0, 5); break;
                case "momentum": Momentum = Math.Clamp(Momentum + delta, -6, MomentumMax); break;
            }
        }
    }

    private static readonly HashSet<string> AllDebilities = new(StringComparer.OrdinalIgnoreCase)
    {
        "wounded", "shaken", "unprepared",
        "encumbered", "maimed",
        "cursed", "tormented", "corrupted"
    };

    public void ApplyCondition(string? add, string? remove)
    {
        if (!string.IsNullOrWhiteSpace(remove))
            Conditions.Remove(remove);
        if (!string.IsNullOrWhiteSpace(add) && !Conditions.Contains(add))
            Conditions.Add(add);
        RecalcMomentumLimits();
    }

    public void SetConditions(List<string> conditions)
    {
        Conditions = conditions;
        RecalcMomentumLimits();
    }

    private void RecalcMomentumLimits()
    {
        var debilityCount = Conditions.Count(c => AllDebilities.Contains(c));
        MomentumMax = 10 - debilityCount;
        MomentumReset = debilityCount switch
        {
            0 => 2,
            1 => 1,
            _ => 0
        };
        if (Momentum > MomentumMax)
            Momentum = MomentumMax;
    }
}
