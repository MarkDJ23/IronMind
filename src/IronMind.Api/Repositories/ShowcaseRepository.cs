using System.Data;
using System.Text.Json;
using Dapper;
using IronMind.Api.Models.Dto;
using Npgsql;

namespace IronMind.Api.Repositories;

public class ShowcaseRepository(IConfiguration config)
{
    private IDbConnection Open() =>
        new NpgsqlConnection(config.GetConnectionString("Default"));

    public async Task<List<ShowcaseCampaignDto>> GetPublicCampaignsAsync(int page, int pageSize)
    {
        using var db = Open();
        var rows = await db.QueryAsync<ShowcaseCampaignDto>(
            @"SELECT Slug, Title, CharacterName,
                     Summary, UpdatedAt,
                     LEFT(Excerpt, 200) AS ExcerptPreview
              FROM Chronicles
              WHERE Visibility = 'public'
              ORDER BY UpdatedAt DESC
              LIMIT @pageSize OFFSET @offset",
            new { pageSize, offset = (page - 1) * pageSize });
        return rows.ToList();
    }

    public async Task<List<ShowcaseCampaignDto>> GetFeaturedCampaignsAsync()
    {
        using var db = Open();
        var rows = await db.QueryAsync<ShowcaseCampaignDto>(
            @"SELECT Slug, Title, CharacterName,
                     Summary, UpdatedAt,
                     LEFT(Excerpt, 200) AS ExcerptPreview
              FROM Chronicles
              WHERE IsFeatured = TRUE AND Visibility = 'public'
              ORDER BY UpdatedAt DESC
              LIMIT 6");
        return rows.ToList();
    }

    public async Task<ChronicleDetailDto?> GetChronicleBySlugAsync(string slug)
    {
        using var db = Open();
        var row = await db.QueryFirstOrDefaultAsync<dynamic>(
            @"SELECT Slug, Title, Summary, Excerpt, CharacterName,
                     WorldTruths, NpcsJson, VowsJson, PublishedAt, UpdatedAt
              FROM Chronicles
              WHERE Slug = @slug AND Visibility IN ('public', 'unlisted')",
            new { slug });

        if (row is null) return null;

        var npcs = new List<ChronicleNpcDto>();
        var vows = new List<ChronicleVowDto>();
        try { npcs = JsonSerializer.Deserialize<List<ChronicleNpcDto>>((string)row.npcsjson, JsonOpts) ?? []; } catch { }
        try { vows = JsonSerializer.Deserialize<List<ChronicleVowDto>>((string)row.vowsjson, JsonOpts) ?? []; } catch { }

        return new ChronicleDetailDto(
            (string)row.slug, (string)row.title,
            (string?)row.summary, (string?)row.excerpt,
            (string)row.charactername, (string?)row.worldtruths,
            npcs, vows,
            (DateTime?)row.publishedat, (DateTime)row.updatedat);
    }

    public async Task<PublishSettingsDto?> GetPublishSettingsAsync(Guid campaignId)
    {
        using var db = Open();
        var chronicle = await db.QueryFirstOrDefaultAsync<PublishSettingsDto>(
            @"SELECT Visibility, Slug, Summary, Excerpt, PublishedAt
              FROM Chronicles WHERE SourceCampaignId = @campaignId",
            new { campaignId });

        if (chronicle != null) return chronicle;

        return new PublishSettingsDto("private", null, null, null, null);
    }

    public async Task PublishChronicleAsync(Guid campaignId, Guid userId,
        string visibility, string slug, string? summary, string? excerpt)
    {
        using var db = Open();

        var campaign = await db.QueryFirstOrDefaultAsync<dynamic>(
            @"SELECT c.Name AS Title, ch.Name AS CharacterName, c.WorldTruths
              FROM Campaigns c
              JOIN Characters ch ON ch.CampaignId = c.Id
              WHERE c.Id = @campaignId AND c.UserId = @userId",
            new { campaignId, userId });

        if (campaign is null) return;

        var npcs = (await db.QueryAsync<ChronicleNpcDto>(
            "SELECT Name, Role FROM Npcs WHERE CampaignId = @campaignId AND IsAlive = TRUE ORDER BY Name",
            new { campaignId })).ToList();

        var vows = (await db.QueryAsync<ChronicleVowDto>(
            "SELECT Name, Rank, Progress FROM ProgressTracks WHERE CampaignId = @campaignId AND Type = 'vow' AND IsComplete = FALSE ORDER BY Name",
            new { campaignId })).ToList();

        var npcsJson = JsonSerializer.Serialize(npcs, JsonOpts);
        var vowsJson = JsonSerializer.Serialize(vows, JsonOpts);

        var existing = await db.QueryFirstOrDefaultAsync<Guid?>(
            "SELECT Id FROM Chronicles WHERE SourceCampaignId = @campaignId",
            new { campaignId });

        if (existing.HasValue)
        {
            await db.ExecuteAsync(
                @"UPDATE Chronicles SET
                    Slug = @slug, Title = @title, CharacterName = @characterName,
                    Summary = @summary, Excerpt = @excerpt, WorldTruths = @worldTruths,
                    NpcsJson = @npcsJson, VowsJson = @vowsJson,
                    Visibility = @visibility, UpdatedAt = NOW()
                  WHERE Id = @id",
                new { id = existing.Value, slug, title = (string)campaign.title,
                    characterName = (string)campaign.charactername,
                    summary, excerpt, worldTruths = (string?)campaign.worldtruths,
                    npcsJson, vowsJson, visibility });
        }
        else
        {
            await db.ExecuteAsync(
                @"INSERT INTO Chronicles (UserId, SourceCampaignId, Slug, Title, CharacterName,
                    Summary, Excerpt, WorldTruths, NpcsJson, VowsJson, Visibility, PublishedAt, UpdatedAt)
                  VALUES (@userId, @campaignId, @slug, @title, @characterName,
                    @summary, @excerpt, @worldTruths, @npcsJson, @vowsJson, @visibility, NOW(), NOW())",
                new { userId, campaignId, slug, title = (string)campaign.title,
                    characterName = (string)campaign.charactername,
                    summary, excerpt, worldTruths = (string?)campaign.worldtruths,
                    npcsJson, vowsJson, visibility });
        }
    }

    public async Task UnpublishChronicleAsync(Guid campaignId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Chronicles SET Visibility = 'private' WHERE SourceCampaignId = @campaignId",
            new { campaignId });
    }

    public async Task<bool> IsSlugAvailableAsync(string slug, Guid? excludeCampaignId = null)
    {
        using var db = Open();
        var count = await db.ExecuteScalarAsync<int>(
            @"SELECT COUNT(*) FROM Chronicles
              WHERE Slug = @slug AND (@excludeId IS NULL OR SourceCampaignId != @excludeId)",
            new { slug, excludeId = excludeCampaignId });
        return count == 0;
    }

    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };
}
