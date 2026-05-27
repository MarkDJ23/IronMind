using System.Net.Http.Headers;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;

namespace IronMind.Api.Services;

public class ClaudeService(IHttpClientFactory httpClientFactory, IConfiguration config, ILogger<ClaudeService> logger)
{
    public const string DefaultModel = "claude-sonnet-4-6";
    private const int MaxTokens = 6144;

    public static readonly HashSet<string> AllowedModels =
    [
        "claude-sonnet-4-6",
        "claude-opus-4-5",
        "claude-opus-4-6",
        "claude-opus-4-7",
    ];

    public async IAsyncEnumerable<string> StreamAsync(
        object systemPrompt,
        List<object> messages,
        string model = DefaultModel,
        [EnumeratorCancellation] CancellationToken ct = default)
    {
        var apiKey = config["Anthropic:ApiKey"]
            ?? throw new InvalidOperationException("Anthropic:ApiKey not configured");

        var client = httpClientFactory.CreateClient("anthropic");

        var body = new
        {
            model,
            max_tokens = MaxTokens,
            stream = true,
            system = systemPrompt,
            messages
        };

        var request = new HttpRequestMessage(HttpMethod.Post, "https://api.anthropic.com/v1/messages")
        {
            Content = new StringContent(
                JsonSerializer.Serialize(body),
                Encoding.UTF8,
                "application/json")
        };
        request.Headers.Add("x-api-key", apiKey);
        request.Headers.Add("anthropic-version", "2023-06-01");
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));

        HttpResponseMessage response;
        bool requestFailed = false;
        try
        {
            response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);
            if (!response.IsSuccessStatusCode)
            {
                var errorBody = await response.Content.ReadAsStringAsync(ct);
                logger.LogError("Anthropic API returned {StatusCode}: {Body}", (int)response.StatusCode, errorBody);
                requestFailed = true;
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Anthropic API request failed");
            requestFailed = true;
            response = null!;
        }

        if (requestFailed)
        {
            yield return "[API_ERROR]";
            yield break;
        }

        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var reader = new StreamReader(stream);

        int inputTokens = 0;
        int outputTokens = 0;

        while (!ct.IsCancellationRequested)
        {
            var line = await reader.ReadLineAsync(ct);
            if (line == null) break;
            if (string.IsNullOrWhiteSpace(line)) continue;
            if (!line.StartsWith("data: ")) continue;

            var data = line["data: ".Length..];
            if (data == "[DONE]") break;

            string? textChunk = null;
            try
            {
                using var doc = JsonDocument.Parse(data);
                var root = doc.RootElement;
                if (!root.TryGetProperty("type", out var typeEl)) continue;
                var eventType = typeEl.GetString();

                if (eventType == "message_start" &&
                    root.TryGetProperty("message", out var msg) &&
                    msg.TryGetProperty("usage", out var usage))
                {
                    if (usage.TryGetProperty("input_tokens", out var inTok))
                        inputTokens = inTok.GetInt32();
                    if (usage.TryGetProperty("cache_creation_input_tokens", out var cacheCreate))
                        inputTokens += cacheCreate.GetInt32();
                    if (usage.TryGetProperty("cache_read_input_tokens", out var cacheRead))
                        inputTokens += cacheRead.GetInt32();
                }
                else if (eventType == "message_delta" &&
                    root.TryGetProperty("usage", out var deltaUsage) &&
                    deltaUsage.TryGetProperty("output_tokens", out var outTok))
                {
                    outputTokens = outTok.GetInt32();
                }
                else if (eventType == "content_block_delta" &&
                    root.TryGetProperty("delta", out var delta) &&
                    delta.TryGetProperty("text", out var textEl))
                {
                    textChunk = textEl.GetString();
                }
            }
            catch (JsonException)
            {
                continue;
            }

            if (textChunk != null)
                yield return textChunk;
        }

        yield return $"[USAGE:{{\"input\":{inputTokens},\"output\":{outputTokens}}}]";
    }
}
