using System.Collections.Concurrent;

namespace IronMind.Api.Services;

public class CampaignLock
{
    private readonly ConcurrentDictionary<Guid, SemaphoreSlim> _locks = new();

    public SemaphoreSlim GetLock(Guid campaignId) =>
        _locks.GetOrAdd(campaignId, _ => new SemaphoreSlim(1, 1));
}
