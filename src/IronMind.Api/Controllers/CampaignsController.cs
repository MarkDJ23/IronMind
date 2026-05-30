using System.Text.RegularExpressions;
using IronMind.Api.Extensions;
using IronMind.Api.Models.Dto;
using IronMind.Api.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace IronMind.Api.Controllers;

[ApiController]
[Route("api/campaigns")]
[Authorize]
public partial class CampaignsController(CampaignRepository repo, ShowcaseRepository showcaseRepo) : ControllerBase
{
    [HttpGet]
    public async Task<List<CampaignSummaryDto>> GetCampaigns() =>
        await repo.GetCampaignsAsync(User.GetUserId());

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteCampaign(Guid id)
    {
        await repo.DeleteAsync(id, User.GetUserId());
        return Ok();
    }

    [HttpPost]
    public async Task<IActionResult> CreateCampaign([FromBody] CreateCampaignRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.CampaignName))
            return BadRequest("CampaignName is required");
        if (string.IsNullOrWhiteSpace(req.CharacterName))
            return BadRequest("CharacterName is required");

        var id = await repo.CreateAsync(req, User.GetUserId());
        return Ok(new { id });
    }

    [HttpDelete("{id}/publish")]
    public async Task<IActionResult> DeleteChronicle(Guid id)
    {
        await showcaseRepo.DeleteChronicleAsync(id, User.GetUserId());
        return Ok();
    }

    [HttpGet("{id}/publish")]
    public async Task<IActionResult> GetPublishSettings(Guid id)
    {
        var settings = await showcaseRepo.GetPublishSettingsAsync(id);
        if (settings is null) return NotFound();
        return Ok(settings);
    }

    [HttpPut("{id}/publish")]
    public async Task<IActionResult> UpdatePublishSettings(Guid id, [FromBody] PublishRequest req)
    {
        if (req.Visibility is not ("private" or "unlisted" or "public"))
            return BadRequest("Visibility must be private, unlisted, or public");

        string? slug = req.Slug;
        if (req.Visibility != "private")
        {
            if (string.IsNullOrWhiteSpace(slug))
            {
                var campaigns = await repo.GetCampaignsAsync(User.GetUserId());
                var campaign = campaigns.FirstOrDefault(c => c.Id == id);
                slug = GenerateSlug(campaign?.Name ?? "chronicle");
            }
            else
            {
                slug = GenerateSlug(slug);
            }

            if (!await showcaseRepo.IsSlugAvailableAsync(slug, id))
                slug += "-" + Guid.NewGuid().ToString()[..4];
        }
        else
        {
            slug = null;
        }

        if (req.Visibility == "private")
        {
            await showcaseRepo.UnpublishChronicleAsync(id);
        }
        else
        {
            await showcaseRepo.PublishChronicleAsync(id, User.GetUserId(),
                req.Visibility, slug!, req.Summary, req.Excerpt,
                req.MapLabelsJson, req.MapStartingLabelId);
        }

        var updated = await showcaseRepo.GetPublishSettingsAsync(id);
        return Ok(updated);
    }

    private static string GenerateSlug(string input)
    {
        var slug = input.ToLowerInvariant().Trim();
        slug = SlugRegex().Replace(slug, "-");
        slug = MultiDashRegex().Replace(slug, "-");
        slug = slug.Trim('-');
        if (slug.Length > 120) slug = slug[..120].TrimEnd('-');
        return slug;
    }

    [GeneratedRegex(@"[^a-z0-9\-]")]
    private static partial Regex SlugRegex();

    [GeneratedRegex(@"-{2,}")]
    private static partial Regex MultiDashRegex();
}
