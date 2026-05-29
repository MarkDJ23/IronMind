using System.Data;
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
            @"SELECT c.PublicSlug AS Slug, c.Name AS Title, ch.Name AS CharacterName,
                     c.PublicSummary AS Summary, c.UpdatedAt,
                     LEFT(c.PublicExcerpt, 200) AS ExcerptPreview
              FROM Campaigns c
              JOIN Characters ch ON ch.CampaignId = c.Id
              WHERE c.Visibility = 'public' AND c.IsActive = TRUE
              ORDER BY c.UpdatedAt DESC
              LIMIT @pageSize OFFSET @offset",
            new { pageSize, offset = (page - 1) * pageSize });
        return rows.ToList();
    }

    public async Task<List<ShowcaseCampaignDto>> GetFeaturedCampaignsAsync()
    {
        using var db = Open();
        var rows = await db.QueryAsync<ShowcaseCampaignDto>(
            @"SELECT c.PublicSlug AS Slug, c.Name AS Title, ch.Name AS CharacterName,
                     c.PublicSummary AS Summary, c.UpdatedAt,
                     LEFT(c.PublicExcerpt, 200) AS ExcerptPreview
              FROM Campaigns c
              JOIN Characters ch ON ch.CampaignId = c.Id
              WHERE c.IsFeatured = TRUE AND c.Visibility = 'public' AND c.IsActive = TRUE
              ORDER BY c.UpdatedAt DESC
              LIMIT 6");
        return rows.ToList();
    }

    public async Task<ChronicleDetailDto?> GetChronicleBySlugAsync(string slug)
    {
        using var db = Open();

        var campaign = await db.QueryFirstOrDefaultAsync<dynamic>(
            @"SELECT c.PublicSlug AS Slug, c.Name AS Title, c.PublicSummary AS Summary,
                     c.PublicExcerpt AS Excerpt, ch.Name AS CharacterName,
                     c.WorldTruths, c.PublishedAt, c.UpdatedAt
              FROM Campaigns c
              JOIN Characters ch ON ch.CampaignId = c.Id
              WHERE c.PublicSlug = @slug AND c.Visibility IN ('public', 'unlisted') AND c.IsActive = TRUE",
            new { slug });

        if (campaign is null) return null;

        var campaignId = await db.QueryFirstAsync<Guid>(
            "SELECT Id FROM Campaigns WHERE PublicSlug = @slug", new { slug });

        var npcs = (await db.QueryAsync<ChronicleNpcDto>(
            @"SELECT Name, Role FROM Npcs
              WHERE CampaignId = @campaignId AND IsAlive = TRUE
              ORDER BY Name",
            new { campaignId })).ToList();

        var vows = (await db.QueryAsync<ChronicleVowDto>(
            @"SELECT Name, Rank, Progress FROM ProgressTracks
              WHERE CampaignId = @campaignId AND Type = 'vow' AND IsComplete = FALSE
              ORDER BY Name",
            new { campaignId })).ToList();

        return new ChronicleDetailDto(
            (string)campaign.slug, (string)campaign.title,
            (string?)campaign.summary, (string?)campaign.excerpt,
            (string)campaign.charactername, (string?)campaign.worldtruths,
            npcs, vows,
            (DateTime?)campaign.publishedat, (DateTime)campaign.updatedat);
    }

    public async Task<PublishSettingsDto?> GetPublishSettingsAsync(Guid campaignId)
    {
        using var db = Open();
        return await db.QueryFirstOrDefaultAsync<PublishSettingsDto>(
            @"SELECT Visibility, PublicSlug AS Slug, PublicSummary AS Summary,
                     PublicExcerpt AS Excerpt, PublishedAt
              FROM Campaigns WHERE Id = @campaignId",
            new { campaignId });
    }

    public async Task UpdatePublishSettingsAsync(Guid campaignId, Guid userId,
        string visibility, string? slug, string? summary, string? excerpt)
    {
        using var db = Open();
        await db.ExecuteAsync(
            @"UPDATE Campaigns
              SET Visibility = @visibility,
                  PublicSlug = @slug,
                  PublicSummary = @summary,
                  PublicExcerpt = @excerpt,
                  PublishedAt = CASE WHEN PublishedAt IS NULL AND @visibility != 'private'
                                     THEN NOW() ELSE PublishedAt END,
                  UpdatedAt = NOW()
              WHERE Id = @campaignId AND UserId = @userId",
            new { campaignId, userId, visibility, slug, summary, excerpt });
    }

    public async Task<bool> IsSlugAvailableAsync(string slug, Guid? excludeCampaignId = null)
    {
        using var db = Open();
        var count = await db.ExecuteScalarAsync<int>(
            @"SELECT COUNT(*) FROM Campaigns
              WHERE PublicSlug = @slug AND (@excludeId IS NULL OR Id != @excludeId)",
            new { slug, excludeId = excludeCampaignId });
        return count == 0;
    }
}
