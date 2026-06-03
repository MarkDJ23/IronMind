namespace IronMind.Api.Models.Domain;

public class Threat
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public int Menace { get; set; }
    public bool IsResolved { get; set; }
}
