using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class GameSessionStore
{
    private readonly GameSession _session = new();
    private const int MaxMessages = 20;

    public GameSession Session => _session;

    public void AddMessage(Message message)
    {
        _session.Messages.Add(message);
        if (_session.Messages.Count > MaxMessages)
            _session.Messages.RemoveAt(0);
    }

    public List<Message> GetRecentMessages() => _session.Messages;
}
