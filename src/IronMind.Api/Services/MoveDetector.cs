using System.Text.Json;
using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class MoveDetector
{
    private readonly List<MoveInfo> _moves;

    public MoveDetector(IWebHostEnvironment env)
    {
        var dataPath = Path.Combine(env.ContentRootPath, "..", "..", "data", "moves.json");
        var json = File.ReadAllText(dataPath);
        _moves = JsonSerializer.Deserialize<List<MoveInfo>>(json, new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true
        }) ?? [];
    }

    public MoveInfo? Detect(string playerText, bool includeDelve = false)
    {
        var lower = playerText.ToLower();
        foreach (var move in _moves)
        {
            if (move.IsDelve && !includeDelve) continue;
            if (move.Keywords.Any(kw => lower.Contains(kw)))
                return move;
        }
        return null;
    }

    public MoveInfo? GetById(string id) =>
        _moves.FirstOrDefault(m => m.Id == id);

    public List<MoveInfo> All => _moves;
}
