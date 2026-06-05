using System.Text.Json;
using IronMind.Api.Models.Domain;

namespace IronMind.Api.Services;

public class OracleService
{
    private readonly List<OracleTable> _tables;
    private static readonly Random Rng = new();

    public OracleService(IWebHostEnvironment env)
    {
        var opts = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        var dataDir = Path.Combine(env.ContentRootPath, "data");
        if (!Directory.Exists(dataDir))
            dataDir = Path.Combine(env.ContentRootPath, "..", "..", "data");

        var corePath = Path.Combine(dataDir, "oracles-core.json");
        var core = File.Exists(corePath)
            ? JsonSerializer.Deserialize<List<OracleTable>>(File.ReadAllText(corePath), opts) ?? []
            : [];

        var delvePath = Path.Combine(dataDir, "oracles-delve.json");
        var delve = File.Exists(delvePath)
            ? JsonSerializer.Deserialize<List<OracleTable>>(File.ReadAllText(delvePath), opts) ?? []
            : [];

        _tables = [.. core, .. delve];
    }

    public List<OracleTable> GetAll(bool includeDelve) =>
        includeDelve ? _tables : _tables.Where(t => !t.IsDelve).ToList();

    public OracleTable? GetById(string id) =>
        _tables.FirstOrDefault(t => t.Id == id);

    public OracleRollResult? Roll(string tableId)
    {
        var table = GetById(tableId);
        if (table == null) return null;

        var max = table.Entries.Max(e => e.Ceiling);
        var roll = Rng.Next(1, max + 1);
        var entry = table.Entries.FirstOrDefault(e => roll >= e.Floor && roll <= e.Ceiling);

        return new OracleRollResult
        {
            TableId = table.Id,
            TableName = table.Name,
            Roll = roll,
            Result = entry?.Result ?? "No result"
        };
    }

    public AskOracleResult AskTheOracle(string likelihood)
    {
        var threshold = likelihood.ToLower() switch
        {
            "almost_certain" => 11,
            "likely" => 26,
            "fifty_fifty" => 51,
            "unlikely" => 76,
            "small_chance" => 91,
            _ => 51
        };

        var roll = Rng.Next(1, 101);
        return new AskOracleResult
        {
            Roll = roll,
            Threshold = threshold,
            Likelihood = likelihood,
            Answer = roll >= threshold
        };
    }
}

public class OracleRollResult
{
    public string TableId { get; set; } = string.Empty;
    public string TableName { get; set; } = string.Empty;
    public int Roll { get; set; }
    public string Result { get; set; } = string.Empty;
}

public class AskOracleResult
{
    public int Roll { get; set; }
    public int Threshold { get; set; }
    public string Likelihood { get; set; } = string.Empty;
    public bool Answer { get; set; }
}
