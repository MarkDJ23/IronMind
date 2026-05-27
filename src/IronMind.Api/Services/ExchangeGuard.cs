using IronMind.Api.Repositories;

namespace IronMind.Api.Services;

public record ExchangeEvaluation(
    bool Allowed,
    string Model,
    bool WasDowngraded,
    string? DenialReason);

public class ExchangeGuard(UserRepository userRepo)
{
    private const int FreeLimit = 30;
    private const int StorytellerMonthlyOpus = 150;
    private static readonly TimeSpan MonthlyResetInterval = TimeSpan.FromDays(30);

    public async Task<ExchangeEvaluation> EvaluateAsync(Guid userId, string requestedModel)
    {
        var user = await userRepo.GetByIdAsync(userId);
        if (user == null)
            return new ExchangeEvaluation(false, "sonnet", false, "User not found.");

        switch (user.Tier)
        {
            case "free":
                if (user.FreeExchangesUsed >= FreeLimit)
                    return new ExchangeEvaluation(false, "sonnet", false,
                        "Free tier limit reached (30 exchanges). Upgrade to continue playing.");
                return new ExchangeEvaluation(true, "sonnet", requestedModel != "sonnet", null);

            case "adventurer":
                return new ExchangeEvaluation(true, "sonnet", requestedModel != "sonnet", null);

            case "storyteller":
                if (requestedModel is "opus" or "claude-opus-4-20250514")
                {
                    if (user.MonthlyResetAt == null ||
                        DateTime.UtcNow - user.MonthlyResetAt.Value > MonthlyResetInterval)
                    {
                        await userRepo.ResetMonthlyOpusAsync(userId, StorytellerMonthlyOpus);
                    }

                    var consumed = await userRepo.TryConsumeOpusExchangeAsync(userId);
                    if (consumed)
                        return new ExchangeEvaluation(true, requestedModel, false, null);

                    return new ExchangeEvaluation(true, "sonnet", true, null);
                }
                return new ExchangeEvaluation(true, "sonnet", false, null);

            default:
                return new ExchangeEvaluation(true, "sonnet", false, null);
        }
    }

    public async Task RecordExchangeAsync(Guid userId, string tier)
    {
        if (tier == "free")
            await userRepo.IncrementFreeExchangesAsync(userId);
    }
}
