using System.Data;
using Dapper;
using IronMind.Api.Models.Domain;
using Npgsql;

namespace IronMind.Api.Repositories;

public class UserRepository(IConfiguration config)
{
    private IDbConnection Open() =>
        new NpgsqlConnection(config.GetConnectionString("Default"));

    private const string SafeColumns =
        "Id, Email, DisplayName, Tier, IsAdmin, FreeExchangesUsed, FreeExchangeResetAt, FreeEditsUsed, FreeEditResetAt, OpusExchangesBalance, MonthlyResetAt, CreatedAt";

    private const string AuthColumns =
        SafeColumns + ", PasswordHash, RefreshToken, RefreshTokenExpiry";

    public async Task<User?> GetByEmailAsync(string email)
    {
        using var db = Open();
        return await db.QuerySingleOrDefaultAsync<User>(
            $"SELECT {AuthColumns} FROM Users WHERE Email = @email",
            new { email });
    }

    public async Task<User?> GetByIdAsync(Guid id)
    {
        using var db = Open();
        return await db.QuerySingleOrDefaultAsync<User>(
            $"SELECT {SafeColumns} FROM Users WHERE Id = @id",
            new { id });
    }

    public async Task CreateAsync(User user)
    {
        using var db = Open();

        var realUserCount = await db.QuerySingleAsync<int>(
            "SELECT COUNT(1) FROM Users WHERE Email != 'dev@ironmind.local'");
        if (realUserCount == 0)
            user.IsAdmin = true;

        await db.ExecuteAsync(
            @"INSERT INTO Users (Id, Email, PasswordHash, DisplayName, Tier, IsAdmin, CreatedAt)
              VALUES (@Id, @Email, @PasswordHash, @DisplayName, @Tier, @IsAdmin, NOW())",
            user);
    }

    public async Task SaveRefreshTokenAsync(Guid userId, string refreshToken, DateTime expiry)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET RefreshToken = @refreshToken, RefreshTokenExpiry = @expiry WHERE Id = @userId",
            new { userId, refreshToken, expiry });
    }

    public async Task<User?> GetByRefreshTokenAsync(string refreshToken)
    {
        using var db = Open();
        return await db.QuerySingleOrDefaultAsync<User>(
            $"SELECT {AuthColumns} FROM Users WHERE RefreshToken = @refreshToken AND RefreshTokenExpiry > NOW()",
            new { refreshToken });
    }

    public async Task RevokeRefreshTokenAsync(Guid userId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET RefreshToken = NULL, RefreshTokenExpiry = NULL WHERE Id = @userId",
            new { userId });
    }

    public async Task ResetDailyExchangesIfNeededAsync(Guid userId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            @"UPDATE Users SET FreeExchangesUsed = 0, FreeExchangeResetAt = NOW()
              WHERE Id = @userId AND (FreeExchangeResetAt IS NULL OR FreeExchangeResetAt < NOW() - INTERVAL '1 day')",
            new { userId });
    }

    public async Task ResetDailyEditsIfNeededAsync(Guid userId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            @"UPDATE Users SET FreeEditsUsed = 0, FreeEditResetAt = NOW()
              WHERE Id = @userId AND (FreeEditResetAt IS NULL OR FreeEditResetAt < NOW() - INTERVAL '1 day')",
            new { userId });
    }

    public async Task IncrementFreeExchangesAsync(Guid userId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET FreeExchangesUsed = FreeExchangesUsed + 1 WHERE Id = @userId",
            new { userId });
    }

    public async Task IncrementFreeEditsAsync(Guid userId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET FreeEditsUsed = FreeEditsUsed + 1 WHERE Id = @userId",
            new { userId });
    }

    public async Task<bool> TryConsumeOpusExchangeAsync(Guid userId)
    {
        using var db = Open();
        var rows = await db.ExecuteAsync(
            "UPDATE Users SET OpusExchangesBalance = OpusExchangesBalance - 1 WHERE Id = @userId AND OpusExchangesBalance > 0",
            new { userId });
        return rows > 0;
    }

    public async Task ResetMonthlyOpusAsync(Guid userId, int allowance)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET OpusExchangesBalance = @allowance, MonthlyResetAt = NOW() WHERE Id = @userId",
            new { userId, allowance });
    }

    public async Task<List<User>> GetAllUsersAsync()
    {
        using var db = Open();
        var rows = await db.QueryAsync<User>(
            $"SELECT {SafeColumns} FROM Users WHERE Email != 'dev@ironmind.local' ORDER BY CreatedAt DESC");
        return rows.ToList();
    }

    public async Task SetTierAsync(Guid userId, string tier)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET Tier = @tier, IsAdmin = @isAdmin WHERE Id = @userId",
            new { userId, tier, isAdmin = tier == "admin" });
    }

    public async Task AdjustOpusBalanceAsync(Guid userId, int delta)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET OpusExchangesBalance = OpusExchangesBalance + @delta WHERE Id = @userId",
            new { userId, delta });
    }

    public async Task UpdatePasswordAsync(Guid userId, string passwordHash)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET PasswordHash = @passwordHash WHERE Id = @userId",
            new { userId, passwordHash });
    }

    public async Task UpdateEmailAsync(Guid userId, string email)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET Email = @email WHERE Id = @userId",
            new { userId, email });
    }

    public async Task UpdateDisplayNameAsync(Guid userId, string? displayName)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET DisplayName = @displayName WHERE Id = @userId",
            new { userId, displayName });
    }

    public async Task SetAdminAsync(Guid userId, bool isAdmin)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET IsAdmin = @isAdmin WHERE Id = @userId",
            new { userId, isAdmin });
    }

    public async Task SaveResetTokenAsync(Guid userId, string tokenHash, DateTime expiry)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET ResetTokenHash = @tokenHash, ResetTokenExpiry = @expiry WHERE Id = @userId",
            new { userId, tokenHash, expiry });
    }

    public async Task<(string? TokenHash, DateTime? Expiry)> GetResetTokenAsync(string email)
    {
        using var db = Open();
        var row = await db.QuerySingleOrDefaultAsync<dynamic>(
            "SELECT ResetTokenHash, ResetTokenExpiry FROM Users WHERE Email = @email",
            new { email });
        if (row == null) return (null, null);
        return ((string?)row.resettokenhash, (DateTime?)row.resettokenexpiry);
    }

    public async Task ClearResetTokenAsync(string email)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Users SET ResetTokenHash = NULL, ResetTokenExpiry = NULL WHERE Email = @email",
            new { email });
    }
}
