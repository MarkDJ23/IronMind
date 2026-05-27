namespace IronMind.Api.Models.Dto;

public record CampaignSummaryDto(Guid Id, string Name, string CharacterName, DateTime UpdatedAt);

public record PatchCharacterRequest(int? Health, int? Spirit, int? Supply, int? Momentum);

public record CreateCampaignRequest(
    string CampaignName,
    string CharacterName,
    int Edge, int Heart, int Iron, int Shadow, int Wits,
    string? WorldTruths,
    string? StartingVow,
    string? StartingVowRank,
    bool IncludeDelve = false
);
