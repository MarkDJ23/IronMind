using System.Text.Json;
using IronMind.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace IronMind.Api.Controllers;

[ApiController]
[Route("api/oracles")]
[Authorize]
public class OraclesController(OracleService oracleService) : ControllerBase
{
    private static readonly JsonSerializerOptions CamelCase = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    [HttpGet]
    public IActionResult GetAll([FromQuery] bool includeDelve = false)
    {
        var tables = oracleService.GetAll(includeDelve);
        var summaries = tables.Select(t => new
        {
            t.Id,
            t.Name,
            t.Category,
            t.IsDelve,
            EntryCount = t.Entries.Count
        });
        return new JsonResult(summaries, CamelCase);
    }

    [HttpGet("{id}")]
    public IActionResult GetTable(string id)
    {
        var table = oracleService.GetById(id);
        if (table == null) return NotFound();
        return new JsonResult(table, CamelCase);
    }

    [HttpPost("{id}/roll")]
    public IActionResult Roll(string id)
    {
        var result = oracleService.Roll(id);
        if (result == null) return NotFound();
        return new JsonResult(result, CamelCase);
    }

    [HttpPost("ask")]
    public IActionResult AskTheOracle([FromBody] AskOracleRequest req)
    {
        var validLikelihoods = new HashSet<string>
        {
            "almost_certain", "likely", "fifty_fifty", "unlikely", "small_chance"
        };
        if (!validLikelihoods.Contains(req.Likelihood))
            return BadRequest("Invalid likelihood");

        var result = oracleService.AskTheOracle(req.Likelihood);
        return new JsonResult(result, CamelCase);
    }
}

public class AskOracleRequest
{
    public string Likelihood { get; set; } = "fifty_fifty";
}
