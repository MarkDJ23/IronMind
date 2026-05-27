using IronMind.Api.Extensions;
using IronMind.Api.Models.Dto;
using IronMind.Api.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace IronMind.Api.Controllers;

[ApiController]
[Route("api/campaigns")]
[Authorize]
public class CampaignsController(CampaignRepository repo) : ControllerBase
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
}
