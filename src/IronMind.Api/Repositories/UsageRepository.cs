using System.Data;
using Dapper;
using Npgsql;

namespace IronMind.Api.Repositories;

public class UsageRepository(IConfiguration config)
{
    private IDbConnection Open() =>
        new NpgsqlConnection(config.GetConnectionString("Default"));

    public async Task<UsageInfo> LoadUsageAsync(Guid campaignId)
    {
        using var db = Open();

        var campaign = await db.QuerySingleOrDefaultAsync<CampaignUsageRow>(
            "SELECT Tier, OpusExchangesBalance FROM Campaigns WHERE Id = @id",
            new { id = campaignId });

        var counts = await db.QueryAsync<ExchangeCountRow>(
            @"SELECT
                SUM(CASE WHEN Model LIKE 'claude-opus%' THEN 1 ELSE 0 END) AS OpusCount,
                SUM(CASE WHEN Model NOT LIKE 'claude-opus%' THEN 1 ELSE 0 END) AS OtherCount,
                SUM(InputTokens) AS TotalInput,
                SUM(OutputTokens) AS TotalOutput
              FROM ExchangeLog
              WHERE CampaignId = @id",
            new { id = campaignId });

        var row = counts.FirstOrDefault();
        return new UsageInfo
        {
            Tier = campaign?.Tier ?? "sonnet",
            OpusBalance = campaign?.OpusExchangesBalance ?? 0,
            OpusExchangesUsed = (int)(row?.OpusCount ?? 0),
            SonnetExchangesUsed = (int)(row?.OtherCount ?? 0),
            TotalInputTokens = row?.TotalInput ?? 0,
            TotalOutputTokens = row?.TotalOutput ?? 0,
        };
    }

    public async Task<bool> TryConsumeOpusExchangeAsync(Guid campaignId)
    {
        using var db = Open();
        var affected = await db.ExecuteAsync(
            @"UPDATE Campaigns
              SET OpusExchangesBalance = OpusExchangesBalance - 1
              WHERE Id = @id AND OpusExchangesBalance > 0",
            new { id = campaignId });
        return affected > 0;
    }

    public async Task LogExchangeAsync(Guid campaignId, string model, string exchangeType, int inputTokens, int outputTokens)
    {
        using var db = Open();
        await db.ExecuteAsync(
            @"INSERT INTO ExchangeLog (Id, CampaignId, Model, ExchangeType, InputTokens, OutputTokens)
              VALUES (@Id, @CampaignId, @Model, @Type, @Input, @Output)",
            new
            {
                Id = Guid.NewGuid(),
                CampaignId = campaignId,
                Model = model,
                Type = exchangeType,
                Input = inputTokens,
                Output = outputTokens
            });
    }

    public async Task AddOpusExchangesAsync(Guid campaignId, int count)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Campaigns SET OpusExchangesBalance = OpusExchangesBalance + @Count WHERE Id = @id",
            new { id = campaignId, Count = count });
    }

    public async Task SetTierAsync(Guid campaignId, string tier)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Campaigns SET Tier = @Tier WHERE Id = @id",
            new { id = campaignId, Tier = tier });
    }

    private record CampaignUsageRow(string Tier, int OpusExchangesBalance);
    private record ExchangeCountRow(long? OpusCount, long? OtherCount, long? TotalInput, long? TotalOutput);
}

public class UsageInfo
{
    public string Tier { get; set; } = "sonnet";
    public int OpusBalance { get; set; }
    public int OpusExchangesUsed { get; set; }
    public int SonnetExchangesUsed { get; set; }
    public long TotalInputTokens { get; set; }
    public long TotalOutputTokens { get; set; }
}
