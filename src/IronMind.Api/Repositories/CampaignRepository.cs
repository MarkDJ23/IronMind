using System.Data;
using Dapper;
using IronMind.Api.Models.Domain;
using IronMind.Api.Models.Dto;
using Npgsql;

namespace IronMind.Api.Repositories;

public class CampaignRepository(IConfiguration config)
{
    private IDbConnection Open() =>
        new NpgsqlConnection(config.GetConnectionString("Default"));

    public async Task<List<CampaignSummaryDto>> GetCampaignsAsync(Guid userId)
    {
        using var db = Open();
        var rows = await db.QueryAsync<CampaignSummaryDto>(
            @"SELECT c.Id, c.Name, ch.Name AS CharacterName, c.UpdatedAt
              FROM Campaigns c
              JOIN Characters ch ON ch.CampaignId = c.Id
              WHERE c.UserId = @userId AND c.IsActive = TRUE
              ORDER BY c.UpdatedAt DESC",
            new { userId });
        return rows.ToList();
    }

    public async Task DeleteAsync(Guid campaignId, Guid userId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Campaigns SET IsActive = FALSE, UpdatedAt = NOW() WHERE Id = @id AND UserId = @userId",
            new { id = campaignId, userId });
    }

    public async Task<Guid> CreateAsync(CreateCampaignRequest req, Guid userId)
    {
        using var db = Open();
        db.Open();
        using var tx = db.BeginTransaction();

        var campaignId = Guid.NewGuid();
        var now = DateTime.UtcNow;

        await db.ExecuteAsync(
            @"INSERT INTO Campaigns (Id, UserId, Name, WorldTruths, IsActive, IncludeDelve, NarrativePerspective, CreatedAt, UpdatedAt)
              VALUES (@Id, @UserId, @Name, @WorldTruths, TRUE, @IncludeDelve, @NarrativePerspective, @Now, @Now)",
            new { Id = campaignId, UserId = userId, Name = req.CampaignName, req.WorldTruths, req.IncludeDelve, req.NarrativePerspective, Now = now },
            tx);

        var assetsJson = "[]";
        if (req.StartingAssets is { Count: > 0 })
        {
            var assetObjects = req.StartingAssets.Select(name =>
                new CharacterAsset { Name = name, Abilities = [true, false, false] }).ToList();
            assetsJson = System.Text.Json.JsonSerializer.Serialize(assetObjects);
        }

        var bondsJson = "[]";
        if (req.StartingBonds is { Count: > 0 })
        {
            var bondObjects = req.StartingBonds.Select(name =>
                new Bond { Name = name, Bonded = true }).ToList();
            bondsJson = System.Text.Json.JsonSerializer.Serialize(bondObjects);
        }

        await db.ExecuteAsync(
            @"INSERT INTO Characters
                (Id, CampaignId, Name, Description, Inventory, Edge, Heart, Iron, Shadow, Wits,
                 Health, Spirit, Supply, Momentum, MomentumMax, MomentumReset,
                 Assets, Bonds, Conditions, ExperienceEarned, ExperienceSpent)
              VALUES
                (gen_random_uuid(), @CampaignId, @Name, @Description, @Inventory, @Edge, @Heart, @Iron, @Shadow, @Wits,
                 5, 5, 5, 2, 10, 2,
                 @Assets, @Bonds, '[]', 0, 0)",
            new
            {
                CampaignId = campaignId,
                Name = req.CharacterName,
                Description = req.CharacterDescription,
                Inventory = req.CharacterInventory,
                req.Edge, req.Heart, req.Iron, req.Shadow, req.Wits,
                Assets = assetsJson,
                Bonds = bondsJson
            },
            tx);

        if (!string.IsNullOrWhiteSpace(req.StartingVow))
        {
            await db.ExecuteAsync(
                @"INSERT INTO ProgressTracks (Id, CampaignId, Type, Name, Rank, Progress, IsComplete)
                  VALUES (gen_random_uuid(), @CampaignId, 'vow', @Name, @Rank, 0, FALSE)",
                new
                {
                    CampaignId = campaignId,
                    Name = req.StartingVow,
                    Rank = req.StartingVowRank ?? "dangerous"
                },
                tx);
        }

        tx.Commit();
        return campaignId;
    }
}
