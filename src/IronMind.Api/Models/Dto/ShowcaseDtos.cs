namespace IronMind.Api.Models.Dto;

public record ShowcaseCampaignDto(
    string Slug, string Title, string CharacterName,
    string? Summary, DateTime UpdatedAt, string? ExcerptPreview,
    Guid UserId);

public record ChronicleDetailDto(
    string Slug, string Title, string? Summary, string? Excerpt,
    string CharacterName, string? CharacterDescription, string? CharacterInventory,
    string? WorldTruths,
    List<ChronicleNpcDto> NotableNpcs,
    List<ChronicleVowDto> ActiveVows,
    List<string> Assets,
    List<string> Bonds,
    bool IncludeDelve,
    int Edge, int Heart, int Iron, int Shadow, int Wits,
    string MapLabelsJson, string? MapStartingLabelId,
    DateTime? PublishedAt, DateTime UpdatedAt);

public record ChronicleNpcDto(string Name, string? Role);

public record ChronicleVowDto(string Name, string Rank, int Progress);

public record PublishRequest(string Visibility, string? Slug, string? Summary, string? Excerpt,
    string? MapLabelsJson = null, string? MapStartingLabelId = null);

public record PublishSettingsDto(string Visibility, string? Slug, string? Summary, string? Excerpt, DateTime? PublishedAt);
