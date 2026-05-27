namespace IronMind.Api.Models.Domain;

public class MoveInfo
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Trigger { get; set; } = string.Empty;
    public string Stat { get; set; } = string.Empty;
    public bool IsDelve { get; set; }
    public Dictionary<string, string> Outcomes { get; set; } = [];
    public List<string> Keywords { get; set; } = [];
}
