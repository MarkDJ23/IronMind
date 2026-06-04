namespace IronMind.Api.Models.Domain;

public class Message
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Role { get; set; } = string.Empty;  // user / assistant
    public string Content { get; set; } = string.Empty;
    public string? MoveTriggered { get; set; }
    public RollResult? RollResult { get; set; }
    public bool IsOoc { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class RollResult
{
    public string MoveName { get; set; } = string.Empty;
    public string StatUsed { get; set; } = string.Empty;
    public int StatValue { get; set; }
    public int Bonus { get; set; }
    public int ActionDie { get; set; }
    public int[] ChallengeDice { get; set; } = [];
    public string Outcome { get; set; } = string.Empty;  // strong_hit / weak_hit / miss
    public bool IsMatch { get; set; }
    public bool IsRarity { get; set; }
    public string? RarityEffect { get; set; }
}
