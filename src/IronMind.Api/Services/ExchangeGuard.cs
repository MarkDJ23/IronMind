using IronMind.Api.Repositories;

namespace IronMind.Api.Services;

public record ExchangeEvaluation(
    bool Allowed,
    string Model,
    bool WasDowngraded,
    string? DenialReason,
    string? SpendWarning = null);

public record EditEvaluation(bool Allowed, string? DenialReason);

public class ExchangeGuard(UserRepository userRepo)
{
    private const int FreeDailyExchanges = 30;
    private const int FreeDailyEdits = 5;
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
                await userRepo.ResetDailyExchangesIfNeededAsync(userId);
                var freshUser = await userRepo.GetByIdAsync(userId);
                if (freshUser!.FreeExchangesUsed >= FreeDailyExchanges)
                    return new ExchangeEvaluation(false, sonnetModel, false,
                        $"Daily limit reached ({FreeDailyExchanges} exchanges). Come back tomorrow or upgrade.");
                var remaining = FreeDailyExchanges - freshUser.FreeExchangesUsed;
                var freeWarning = remaining <= 5 ? $"{remaining} of {FreeDailyExchanges} free exchanges remaining today" : null;
                return new ExchangeEvaluation(true, isOpus ? sonnetModel : requestedModel, isOpus, null, freeWarning);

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

    public async Task<EditEvaluation> EvaluateEditAsync(Guid userId)
    {
        var user = await userRepo.GetByIdAsync(userId);
        if (user == null)
            return new EditEvaluation(false, "User not found.");

        if (user.IsAdmin || user.Tier != "free")
            return new EditEvaluation(true, null);

        await userRepo.ResetDailyExchangesIfNeededAsync(userId);
        await userRepo.ResetDailyEditsIfNeededAsync(userId);
        var fresh = await userRepo.GetByIdAsync(userId);

        if (fresh!.FreeExchangesUsed >= FreeDailyExchanges)
            return new EditEvaluation(false, "Daily exchange limit reached. Edits cost an exchange, so they're unavailable until tomorrow.");

        if (fresh.FreeEditsUsed >= FreeDailyEdits)
            return new EditEvaluation(false, $"Daily edit limit reached ({FreeDailyEdits} edits). Come back tomorrow or upgrade.");

        return new EditEvaluation(true, null);
    }

    public async Task RecordExchangeAsync(Guid userId, string tier, bool isAdmin)
    {
        if (!isAdmin && tier == "free")
            await userRepo.IncrementFreeExchangesAsync(userId);
    }

    public async Task RecordEditAsync(Guid userId, string tier, bool isAdmin)
    {
        if (!isAdmin && tier == "free")
            await userRepo.IncrementFreeEditsAsync(userId);
    }
}
