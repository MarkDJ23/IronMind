namespace IronMind.Api.Models.Domain;

public class User
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string? DisplayName { get; set; }
    public string Tier { get; set; } = "free";
    public bool IsAdmin { get; set; }
    public int FreeExchangesUsed { get; set; }
    public DateTime? FreeExchangeResetAt { get; set; }
    public int FreeEditsUsed { get; set; }
    public DateTime? FreeEditResetAt { get; set; }
    public int OpusExchangesBalance { get; set; }
    public DateTime? MonthlyResetAt { get; set; }
    public string? RefreshToken { get; set; }
    public DateTime? RefreshTokenExpiry { get; set; }
    public DateTime CreatedAt { get; set; }
}
