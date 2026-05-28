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
            return new ExchangeEvaluation(false, ClaudeService.DefaultModel, false, "User not found.");

        if (user.IsAdmin)
            return new ExchangeEvaluation(true, requestedModel, false, null);

        var isOpus = requestedModel.Contains("opus");
        var sonnetModel = ClaudeService.DefaultModel;

        switch (user.Tier)
        {
            case "free":
                if (user.FreeExchangesUsed >= FreeLimit)
                    return new ExchangeEvaluation(false, sonnetModel, false,
                        "Free tier limit reached (30 exchanges). Upgrade to continue playing.");
                return new ExchangeEvaluation(true, isOpus ? sonnetModel : requestedModel, isOpus, null);

            case "adventurer":
                return new ExchangeEvaluation(true, isOpus ? sonnetModel : requestedModel, isOpus, null);

            case "storyteller":
                if (isOpus)
                {
                    if (user.MonthlyResetAt == null ||
                        DateTime.UtcNow - user.MonthlyResetAt.Value > MonthlyResetInterval)
                    {
                        await userRepo.ResetMonthlyOpusAsync(userId, StorytellerMonthlyOpus);
                    }

                    var consumed = await userRepo.TryConsumeOpusExchangeAsync(userId);
                    if (consumed)
                        return new ExchangeEvaluation(true, requestedModel, false, null);

                    return new ExchangeEvaluation(true, sonnetModel, true, null);
                }
                return new ExchangeEvaluation(true, requestedModel, false, null);

            default:
                return new ExchangeEvaluation(true, requestedModel, false, null);
        }
    }

    public async Task RecordExchangeAsync(Guid userId, string tier, bool isAdmin)
    {
        if (!isAdmin && tier == "free")
            await userRepo.IncrementFreeExchangesAsync(userId);
    }
}
