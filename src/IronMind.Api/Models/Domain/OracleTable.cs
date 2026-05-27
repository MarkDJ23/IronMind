namespace IronMind.Api.Models.Domain;

public class OracleTable
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public bool IsDelve { get; set; }
    public List<OracleEntry> Entries { get; set; } = [];
}

public class OracleEntry
{
    public int Floor { get; set; }
    public int Ceiling { get; set; }
    public string Result { get; set; } = string.Empty;
}
