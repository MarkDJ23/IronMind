using System.Security.Claims;

namespace IronMind.Api.Extensions;

public static class ClaimsExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal principal)
    {
        var claim = principal.FindFirst(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("No user ID claim");
        return Guid.Parse(claim.Value);
    }

    public static bool IsAdmin(this ClaimsPrincipal principal)
    {
        var claim = principal.FindFirst("isAdmin");
        return claim != null && bool.TryParse(claim.Value, out var v) && v;
    }

    public static string GetTier(this ClaimsPrincipal principal)
    {
        return principal.FindFirst("tier")?.Value ?? "free";
    }
}
