namespace IronMind.Api.Models.Domain;

public class Npc
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string? Role { get; set; }
    public string? Disposition { get; set; }
    public string? Notes { get; set; }
    public string? FirstSeen { get; set; }
    public bool IsAlive { get; set; } = true;
    public DateTime? LastSeenAt { get; set; }
}
