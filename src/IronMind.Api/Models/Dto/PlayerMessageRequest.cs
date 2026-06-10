namespace IronMind.Api.Models.Dto;

public class PlayerMessageRequest
{
    public string Content { get; set; } = string.Empty;
}

public class PatchLocationRequest
{
    public string Location { get; set; } = string.Empty;
}

public class RollRequest
{
    public string PendingContent { get; set; } = string.Empty;
    public string MoveId { get; set; } = string.Empty;
    public string StatUsed { get; set; } = string.Empty;
    public int StatValue { get; set; }
    public int Bonus { get; set; }
    public int ActionDie { get; set; }
    public int[] ChallengeDice { get; set; } = [];
    public bool IsRarity { get; set; }
    public int? MomentumBurned { get; set; }
}

public class MoveRequiredResponse
{
    public string MoveId { get; set; } = string.Empty;
    public string MoveName { get; set; } = string.Empty;
    public string Trigger { get; set; } = string.Empty;
    public string Stat { get; set; } = string.Empty;
    public int StatValue { get; set; }
    public string PendingContent { get; set; } = string.Empty;
}

public class GameStateResponse
{
    public CharacterStateDto Character { get; set; } = new();
    public List<MessageDto> Messages { get; set; } = [];
    public List<ProgressTrackDto> ActiveCombat { get; set; } = [];
    public ProgressTrackDto? ActiveJourney { get; set; }
    public ProgressTrackDto? ActiveDelve { get; set; }
    public List<ProgressTrackDto> ActiveVows { get; set; } = [];
    public string? CurrentLocation { get; set; }
    public bool IncludeDelve { get; set; }
    public string NarrativePerspective { get; set; } = "second";
    public int ExchangeCount { get; set; }
    public bool? PlayerHasInitiative { get; set; }
}

public class CharacterStateDto
{
    public string Name { get; set; } = string.Empty;
    public int Edge { get; set; }
    public int Heart { get; set; }
    public int Iron { get; set; }
    public int Shadow { get; set; }
    public int Wits { get; set; }
    public int Health { get; set; }
    public int Spirit { get; set; }
    public int Supply { get; set; }
    public int Momentum { get; set; }
    public int MomentumMax { get; set; }
    public int MomentumReset { get; set; }
    public List<string> Conditions { get; set; } = [];
    public int FailureProgress { get; set; }
}

public class MessageDto
{
    public string Role { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public RollResultDto? RollResult { get; set; }
}

public class RollResultDto
{
    public int ActionDie { get; set; }
    public int[] ChallengeDice { get; set; } = [];
    public int StatValue { get; set; }
    public int Bonus { get; set; }
    public string Outcome { get; set; } = string.Empty;
    public bool IsMatch { get; set; }
    public bool IsRarity { get; set; }
    public string? RarityEffect { get; set; }
}

public class ProgressTrackDto
{
    public Guid? Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Rank { get; set; } = string.Empty;
    public int Progress { get; set; }
    public string? Theme { get; set; }
    public string? Domain { get; set; }
    public List<DenizenSlotDto>? DenizenMatrix { get; set; }
}

public class DenizenSlotDto
{
    public int SlotIndex { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Floor { get; set; }
    public int Ceiling { get; set; }
    public string Label { get; set; } = string.Empty;
}

public class CharacterAssetDto
{
    public string Name { get; set; } = string.Empty;
    public bool[] Abilities { get; set; } = [true, false, false];
    public int Essence { get; set; }
}

public class BondDto
{
    public string Name { get; set; } = string.Empty;
    public bool Bonded { get; set; }
}

public class JournalResponse
{
    public string Description { get; set; } = string.Empty;
    public string Inventory { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public List<CharacterAssetDto> Assets { get; set; } = [];
    public List<BondDto> Bonds { get; set; } = [];
    public int ExperienceEarned { get; set; }
    public int ExperienceSpent { get; set; }
    public List<ProgressTrackDto> ProgressTracks { get; set; } = [];
    public List<CompletedVowDto> CompletedVows { get; set; } = [];
}

public class CompletedVowDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Rank { get; set; } = string.Empty;
    public int Progress { get; set; }
    public string? Outcome { get; set; }
}

public class PatchJournalRequest
{
    public string? Description { get; set; }
    public string? Inventory { get; set; }
    public string? Notes { get; set; }
    public List<CharacterAssetDto>? Assets { get; set; }
    public List<BondDto>? Bonds { get; set; }
    public int? ExperienceEarned { get; set; }
    public int? ExperienceSpent { get; set; }
}

public class CreateProgressTrackRequest
{
    public string Type { get; set; } = "vow";
    public string Name { get; set; } = string.Empty;
    public string Rank { get; set; } = "dangerous";
    public string? Theme { get; set; }
    public string? Domain { get; set; }
}

public class TickProgressRequest
{
    public int Ticks { get; set; } = 0;
}

public class ThreatDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public int Menace { get; set; }
}

public class CreateThreatRequest
{
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
}

public class SetProgressRequest
{
    public int Progress { get; set; }
    public string? Rank { get; set; }
}

public class StateDiffEvent
{
    public CharacterStateDto Character { get; set; } = new();
    public List<ProgressTrackDto> ActiveCombat { get; set; } = [];
    public ProgressTrackDto? ActiveJourney { get; set; }
    public ProgressTrackDto? ActiveDelve { get; set; }
    public List<ProgressTrackDto> ActiveVows { get; set; } = [];
    public string? CurrentLocation { get; set; }
    public string? ProgressToast { get; set; }
    public bool? PlayerHasInitiative { get; set; }
}

public class ContextMemoryResponse
{
    public string EstablishedLore { get; set; } = string.Empty;
    public string RecentRecap { get; set; } = string.Empty;
}

public class PatchContextMemoryRequest
{
    public string? EstablishedLore { get; set; }
    public string? RecentRecap { get; set; }
}

public class UsageInfoResponse
{
    public string Tier { get; set; } = "sonnet";
    public int OpusBalance { get; set; }
    public int OpusExchangesUsed { get; set; }
    public int SonnetExchangesUsed { get; set; }
    public long TotalInputTokens { get; set; }
    public long TotalOutputTokens { get; set; }
}

public class AddOpusExchangesRequest
{
    public int Count { get; set; }
}

public class TruncateMessagesRequest
{
    public int DeleteCount { get; set; }
}

public class CompleteTrackRequest
{
    public string? Outcome { get; set; }
}

public class SetDenizenMatrixRequest
{
    public List<DenizenSlotInput> Denizens { get; set; } = [];
}

public class DenizenSlotInput
{
    public int SlotIndex { get; set; }
    public string Name { get; set; } = string.Empty;
}
