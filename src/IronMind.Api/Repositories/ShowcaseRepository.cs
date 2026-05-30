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
                     LEFT(Excerpt, 200) AS ExcerptPreview,
                     UserId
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
                     LEFT(Excerpt, 200) AS ExcerptPreview,
                     UserId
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
                     CharacterDescription, CharacterInventory,
                     WorldTruths, NpcsJson, VowsJson, AssetsJson, BondsJson,
                     IncludeDelve, StatEdge, StatHeart, StatIron, StatShadow, StatWits,
                     MapLabelsJson, MapStartingLabelId, PublishedAt, UpdatedAt
              FROM Chronicles
              WHERE Slug = @slug AND Visibility IN ('public', 'unlisted')",
            new { slug });

        if (row is null) return null;

        var npcs = new List<ChronicleNpcDto>();
        var vows = new List<ChronicleVowDto>();
        var assets = new List<string>();
        var bonds = new List<string>();
        try { npcs = JsonSerializer.Deserialize<List<ChronicleNpcDto>>((string)row.npcsjson, JsonOpts) ?? []; } catch { }
        try { vows = JsonSerializer.Deserialize<List<ChronicleVowDto>>((string)row.vowsjson, JsonOpts) ?? []; } catch { }
        try { assets = JsonSerializer.Deserialize<List<string>>((string)row.assetsjson, JsonOpts) ?? []; } catch { }
        try { bonds = JsonSerializer.Deserialize<List<string>>((string)row.bondsjson, JsonOpts) ?? []; } catch { }

        return new ChronicleDetailDto(
            (string)row.slug, (string)row.title,
            (string?)row.summary, (string?)row.excerpt,
            (string)row.charactername, (string?)row.characterdescription, (string?)row.characterinventory,
            (string?)row.worldtruths,
            npcs, vows, assets, bonds,
            (bool)row.includedelve,
            (int)row.statedge, (int)row.statheart, (int)row.statiron, (int)row.statshadow, (int)row.statwits,
            (string)row.maplabelsjson, (string?)row.mapstartinglabelid,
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
        string visibility, string slug, string? summary, string? excerpt,
        string? mapLabelsJson = null, string? mapStartingLabelId = null)
    {
        using var db = Open();

        var campaign = await db.QueryFirstOrDefaultAsync<dynamic>(
            @"SELECT c.Name AS Title, ch.Name AS CharacterName,
                     ch.Description AS CharacterDescription, ch.Inventory AS CharacterInventory,
                     ch.Assets, ch.Bonds,
                     ch.Edge, ch.Heart, ch.Iron, ch.Shadow, ch.Wits,
                     c.WorldTruths, c.IncludeDelve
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

        var assetNames = new List<string>();
        try
        {
            var rawAssets = (string?)campaign.assets;
            if (rawAssets != null)
            {
                using var doc = JsonDocument.Parse(rawAssets);
                foreach (var el in doc.RootElement.EnumerateArray())
                    assetNames.Add(el.GetProperty("Name").GetString()!);
            }
        }
        catch { }
        var assetsJson = JsonSerializer.Serialize(assetNames, JsonOpts);

        var bondNames = new List<string>();
        try
        {
            var rawBonds = (string?)campaign.bonds;
            if (rawBonds != null)
            {
                using var doc = JsonDocument.Parse(rawBonds);
                foreach (var el in doc.RootElement.EnumerateArray())
                    bondNames.Add(el.GetProperty("Name").GetString()!);
            }
        }
        catch { }
        var bondsJson = JsonSerializer.Serialize(bondNames, JsonOpts);

        var existing = await db.QueryFirstOrDefaultAsync<Guid?>(
            "SELECT Id FROM Chronicles WHERE SourceCampaignId = @campaignId",
            new { campaignId });

        if (existing.HasValue)
        {
            await db.ExecuteAsync(
                @"UPDATE Chronicles SET
                    Slug = @slug, Title = @title, CharacterName = @characterName,
                    CharacterDescription = @charDesc, CharacterInventory = @charInv,
                    Summary = @summary, Excerpt = @excerpt, WorldTruths = @worldTruths,
                    NpcsJson = @npcsJson, VowsJson = @vowsJson,
                    AssetsJson = @assetsJson, BondsJson = @bondsJson,
                    IncludeDelve = @includeDelve,
                    StatEdge = @edge, StatHeart = @heart, StatIron = @iron, StatShadow = @shadow, StatWits = @wits,
                    MapLabelsJson = @mapLabels, MapStartingLabelId = @mapStart,
                    Visibility = @visibility, UpdatedAt = NOW()
                  WHERE Id = @id",
                new { id = existing.Value, slug, title = (string)campaign.title,
                    characterName = (string)campaign.charactername,
                    charDesc = (string?)campaign.characterdescription,
                    charInv = (string?)campaign.characterinventory,
                    summary, excerpt, worldTruths = (string?)campaign.worldtruths,
                    npcsJson, vowsJson, assetsJson, bondsJson,
                    includeDelve = (bool)campaign.includedelve,
                    edge = (int)campaign.edge, heart = (int)campaign.heart,
                    iron = (int)campaign.iron, shadow = (int)campaign.shadow, wits = (int)campaign.wits,
                    mapLabels = mapLabelsJson ?? "[]", mapStart = mapStartingLabelId,
                    visibility });
        }
        else
        {
            await db.ExecuteAsync(
                @"INSERT INTO Chronicles (UserId, SourceCampaignId, Slug, Title, CharacterName,
                    CharacterDescription, CharacterInventory,
                    Summary, Excerpt, WorldTruths, NpcsJson, VowsJson,
                    AssetsJson, BondsJson, IncludeDelve,
                    StatEdge, StatHeart, StatIron, StatShadow, StatWits,
                    MapLabelsJson, MapStartingLabelId,
                    Visibility, PublishedAt, UpdatedAt)
                  VALUES (@userId, @campaignId, @slug, @title, @characterName,
                    @charDesc, @charInv,
                    @summary, @excerpt, @worldTruths, @npcsJson, @vowsJson,
                    @assetsJson, @bondsJson, @includeDelve,
                    @edge, @heart, @iron, @shadow, @wits,
                    @mapLabels, @mapStart,
                    @visibility, NOW(), NOW())",
                new { userId, campaignId, slug, title = (string)campaign.title,
                    characterName = (string)campaign.charactername,
                    charDesc = (string?)campaign.characterdescription,
                    charInv = (string?)campaign.characterinventory,
                    summary, excerpt, worldTruths = (string?)campaign.worldtruths,
                    npcsJson, vowsJson, assetsJson, bondsJson,
                    includeDelve = (bool)campaign.includedelve,
                    edge = (int)campaign.edge, heart = (int)campaign.heart,
                    iron = (int)campaign.iron, shadow = (int)campaign.shadow, wits = (int)campaign.wits,
                    mapLabels = mapLabelsJson ?? "[]", mapStart = mapStartingLabelId,
                    visibility });
        }
    }

    public async Task UnpublishChronicleAsync(Guid campaignId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Chronicles SET Visibility = 'private' WHERE SourceCampaignId = @campaignId",
            new { campaignId });
    }

    public async Task DeleteChronicleAsync(Guid campaignId, Guid userId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "DELETE FROM Chronicles WHERE SourceCampaignId = @campaignId AND UserId = @userId",
            new { campaignId, userId });
    }

    public async Task<Guid?> GetChronicleOwnerBySlugAsync(string slug)
    {
        using var db = Open();
        return await db.QueryFirstOrDefaultAsync<Guid?>(
            "SELECT UserId FROM Chronicles WHERE Slug = @slug", new { slug });
    }

    public async Task DeleteBySlugAsync(string slug)
    {
        using var db = Open();
        await db.ExecuteAsync("DELETE FROM Chronicles WHERE Slug = @slug", new { slug });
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
