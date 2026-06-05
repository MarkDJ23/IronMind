using System.Text.Json;
using System.Text.RegularExpressions;
using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class MoveDetector
{
    private readonly List<MoveInfo> _moves;

    public MoveDetector(IWebHostEnvironment env)
    {
        var dataPath = Path.Combine(env.ContentRootPath, "data", "moves.json");
        if (!File.Exists(dataPath))
            dataPath = Path.Combine(env.ContentRootPath, "..", "..", "data", "moves.json");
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
            if (move.Keywords.Any(kw => IsWordMatch(lower, kw)))
                return move;
        }
        return null;
    }

    private static bool IsWordMatch(string text, string keyword)
    {
        if (keyword.Contains(' '))
            return text.Contains(keyword);
        return Regex.IsMatch(text, @$"\b{Regex.Escape(keyword)}\b");
    }

    public MoveInfo? GetById(string id) =>
        _moves.FirstOrDefault(m => m.Id == id);

    public List<MoveInfo> All => _moves;
}
