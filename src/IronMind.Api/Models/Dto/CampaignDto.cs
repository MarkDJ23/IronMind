namespace IronMind.Api.Models.Dto;

public record CampaignSummaryDto(Guid Id, string Name, string CharacterName, DateTime UpdatedAt);

public record PatchCharacterRequest(int? Health, int? Spirit, int? Supply, int? Momentum, List<string>? Conditions, int? FailureProgress = null, int? ExperienceEarned = null);

public record CreateCampaignRequest(
    string CampaignName,
    string CharacterName,
    string? CharacterDescription,
    string? CharacterInventory,
    int Edge, int Heart, int Iron, int Shadow, int Wits,
    string? WorldTruths,
    string? StartingVow,
    string? StartingVowRank,
    List<string>? StartingAssets = null,
    List<string>? StartingBonds = null,
    bool IncludeDelve = false,
    string NarrativePerspective = "second"
);
