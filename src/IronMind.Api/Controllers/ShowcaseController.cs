using IronMind.Api.Extensions;
using IronMind.Api.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace IronMind.Api.Controllers;

[ApiController]
[Route("api/showcase")]
[EnableRateLimiting("showcase")]
public class ShowcaseController(ShowcaseRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetShowcase([FromQuery] int page = 1, [FromQuery] int pageSize = 12)
    {
        if (page < 1) page = 1;
        if (pageSize is < 1 or > 50) pageSize = 12;
        var campaigns = await repo.GetPublicCampaignsAsync(page, pageSize);
        return Ok(campaigns);
    }

    [HttpGet("featured")]
    public async Task<IActionResult> GetFeatured()
    {
        var campaigns = await repo.GetFeaturedCampaignsAsync();
        return Ok(campaigns);
    }

    [HttpGet("{slug}")]
    public async Task<IActionResult> GetChronicle(string slug)
    {
        var chronicle = await repo.GetChronicleBySlugAsync(slug);
        if (chronicle is null) return NotFound();
        return Ok(chronicle);
    }

    [HttpDelete("{slug}")]
    [Authorize]
    public async Task<IActionResult> DeleteChronicle(string slug)
    {
        var owner = await repo.GetChronicleOwnerBySlugAsync(slug);
        if (owner is null) return NotFound();

        var userId = User.GetUserId();
        if (userId != owner && !User.IsAdmin())
            return Forbid();

        await repo.DeleteBySlugAsync(slug);
        return Ok();
    }
}
