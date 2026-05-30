using IronMind.Api.Repositories;

namespace IronMind.Api.Services;

public class UsageService(UsageRepository usageRepo)
{
    private static readonly HashSet<string> OpusModels =
    [
        "claude-opus-4-6",
        "claude-opus-4-7",
        "claude-opus-4-8",
    ];

    public async Task<ModelResolution> ResolveModelAsync(Guid campaignId, string requestedModel)
    {
        if (!OpusModels.Contains(requestedModel))
            return new ModelResolution(requestedModel, false);

        var consumed = await usageRepo.TryConsumeOpusExchangeAsync(campaignId);
        if (consumed)
            return new ModelResolution(requestedModel, false);

        return new ModelResolution(ClaudeService.DefaultModel, true);
    }

    public Task LogExchangeAsync(Guid campaignId, string model, string exchangeType, int inputTokens, int outputTokens)
        => usageRepo.LogExchangeAsync(campaignId, model, exchangeType, inputTokens, outputTokens);
}

public record ModelResolution(string Model, bool WasDowngraded);
