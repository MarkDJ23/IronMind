using System.Collections.Concurrent;

namespace IronMind.Api.Services;

public class LoginThrottle
{
    private const int MaxAttempts = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);

    private readonly ConcurrentDictionary<string, (int attempts, DateTime? lockedUntil)> _tracker = new();

    public bool IsLockedOut(string email)
    {
        var key = email.ToLowerInvariant();
        if (!_tracker.TryGetValue(key, out var entry)) return false;
        if (entry.lockedUntil == null) return false;
        if (DateTime.UtcNow >= entry.lockedUntil.Value)
        {
            _tracker.TryRemove(key, out _);
            return false;
        }
        return true;
    }

    public TimeSpan? GetRemainingLockout(string email)
    {
        var key = email.ToLowerInvariant();
        if (!_tracker.TryGetValue(key, out var entry) || entry.lockedUntil == null) return null;
        var remaining = entry.lockedUntil.Value - DateTime.UtcNow;
        return remaining > TimeSpan.Zero ? remaining : null;
    }

    public void RecordFailure(string email)
    {
        var key = email.ToLowerInvariant();
        _tracker.AddOrUpdate(key,
            _ => (1, null),
            (_, existing) =>
            {
                var newCount = existing.attempts + 1;
                return newCount >= MaxAttempts
                    ? (newCount, DateTime.UtcNow + LockoutDuration)
                    : (newCount, null);
            });
    }

    public void RecordSuccess(string email)
    {
        _tracker.TryRemove(email.ToLowerInvariant(), out _);
    }
}
