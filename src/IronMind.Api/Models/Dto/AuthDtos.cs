namespace IronMind.Api.Models.Dto;

public record RegisterRequest(string Email, string Password, string? DisplayName);

public record LoginRequest(string Email, string Password);

public record RefreshRequest(string RefreshToken);

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public record ChangeEmailRequest(string NewEmail, string Password);

public record ChangeDisplayNameRequest(string DisplayName);

public record ForgotPasswordRequest(string Email);

public record ResetPasswordRequest(string Email, string Token, string NewPassword);

public record FeedbackRequest(string Message, string Category);

public record AuthResponse(
    string AccessToken,
    string RefreshToken,
    DateTime ExpiresAt,
    UserInfoDto User);

public record UserInfoDto(
    Guid Id,
    string Email,
    string? DisplayName,
    string Tier,
    bool IsAdmin,
    int FreeExchangesUsed,
    int OpusExchangesBalance);
