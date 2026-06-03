namespace IronMind.Api.Models.Domain;

public class GameSession
{
    public CharacterState Character { get; set; } = new();
    public List<Message> Messages { get; set; } = [];

    // Progress tracks
    public List<ProgressTrack> ActiveCombat { get; set; } = [];
    public ProgressTrack? ActiveJourney { get; set; }
    public ProgressTrack? ActiveDelve { get; set; }
    public List<ProgressTrack> ActiveVows { get; set; } = [];
    public List<ProgressTrack> ActiveConnections { get; set; } = [];
    public List<Threat> ActiveThreats { get; set; } = [];

    // +1 forward from Secure an Advantage
    public int ForwardBonus { get; set; } = 0;

    // Combat initiative — derived from last combat move outcome, not persisted
    public bool? PlayerHasInitiative { get; set; }

    // World truths JSON from campaign setup
    public string? WorldTruths { get; set; }

    // Campaign settings
    public bool IncludeDelve { get; set; }

    // Context memory
    public List<Npc> Npcs { get; set; } = [];
    public string? JournalSummary { get; set; }
    public string? EstablishedLore { get; set; }
    public string? CurrentLocation { get; set; }
}

public class ProgressTrack
{
    public Guid? Id { get; set; }  // null until persisted
    public string Name { get; set; } = string.Empty;
    public string Rank { get; set; } = string.Empty;  // troublesome/dangerous/formidable/extreme/epic
    public int Progress { get; set; } = 0;  // 0–40
    public string? Theme { get; set; }
    public string? Domain { get; set; }
    public string? Outcome { get; set; }
    public DateTime? CompletedAt { get; set; }

    public static int TicksPerHit(string rank) => rank.ToLower() switch
    {
        "troublesome" => 12,
        "dangerous"   => 8,
        "formidable"  => 4,
        "extreme"     => 2,
        "epic"        => 1,
        _ => 4
    };
}
