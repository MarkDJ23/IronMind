using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using IronMind.Api.Models.Domain;
using IronMind.Api.Models.Dto;
using IronMind.Api.Repositories;
using Microsoft.IdentityModel.Tokens;

namespace IronMind.Api.Services;

public class AuthService(UserRepository userRepo, IConfiguration config)
{
    public async Task<AuthResponse?> RegisterAsync(RegisterRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var existing = await userRepo.GetByEmailAsync(email);
        if (existing != null) return null;

        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            DisplayName = req.DisplayName,
            Tier = "free",
        };

        await userRepo.CreateAsync(user);
        return await BuildAuthResponse(user);
    }

    public async Task<AuthResponse?> LoginAsync(LoginRequest req)
    {
        var user = await userRepo.GetByEmailAsync(req.Email.Trim().ToLowerInvariant());
        if (user == null) return null;

        if (!BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return null;

        return await BuildAuthResponse(user);
    }

    public async Task<AuthResponse?> RefreshAsync(string refreshToken)
    {
        var user = await userRepo.GetByRefreshTokenAsync(HashToken(refreshToken));
        if (user == null) return null;

        return await BuildAuthResponse(user);
    }

    public async Task<bool> ChangePasswordAsync(Guid userId, string currentPassword, string newPassword)
    {
        var user = await userRepo.GetByEmailAsync(
            (await userRepo.GetByIdAsync(userId))?.Email ?? "");
        if (user == null || !BCrypt.Net.BCrypt.Verify(currentPassword, user.PasswordHash))
            return false;

        await userRepo.UpdatePasswordAsync(userId, BCrypt.Net.BCrypt.HashPassword(newPassword));
        return true;
    }

    public async Task<string?> ChangeEmailAsync(Guid userId, string newEmail, string password)
    {
        var email = newEmail.Trim().ToLowerInvariant();

        var user = await userRepo.GetByEmailAsync(
            (await userRepo.GetByIdAsync(userId))?.Email ?? "");
        if (user == null || !BCrypt.Net.BCrypt.Verify(password, user.PasswordHash))
            return null;

        var existing = await userRepo.GetByEmailAsync(email);
        if (existing != null && existing.Id != userId)
            return "conflict";

        await userRepo.UpdateEmailAsync(userId, email);
        return "ok";
    }

    public async Task RevokeAsync(Guid userId)
    {
        await userRepo.RevokeRefreshTokenAsync(userId);
    }

    private async Task<AuthResponse> BuildAuthResponse(User user)
    {
        var expiryMinutes = config.GetValue("Jwt:AccessTokenExpiryMinutes", 15);
        var expiresAt = DateTime.UtcNow.AddMinutes(expiryMinutes);
        var jwt = GenerateJwt(user, expiresAt);
        var rawRefresh = GenerateRefreshToken();
        var refreshDays = config.GetValue("Jwt:RefreshTokenExpiryDays", 7);

        await userRepo.SaveRefreshTokenAsync(user.Id, HashToken(rawRefresh), DateTime.UtcNow.AddDays(refreshDays));

        return new AuthResponse(
            jwt,
            rawRefresh,
            expiresAt,
            new UserInfoDto(
                user.Id, user.Email, user.DisplayName, user.Tier,
                user.IsAdmin, user.FreeExchangesUsed, user.OpusExchangesBalance));
    }

    private string GenerateJwt(User user, DateTime expiresAt)
    {
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim("tier", user.Tier),
            new Claim("isAdmin", user.IsAdmin.ToString()),
            new Claim("displayName", user.DisplayName ?? user.Email),
        };

        var token = new JwtSecurityToken(
            issuer: config["Jwt:Issuer"],
            audience: config["Jwt:Audience"],
            claims: claims,
            expires: expiresAt,
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private static string GenerateRefreshToken()
    {
        var bytes = new byte[64];
        RandomNumberGenerator.Fill(bytes);
        return Convert.ToBase64String(bytes);
    }

    private static string HashToken(string token)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToBase64String(bytes);
    }
}
