using System.Text.Json;
using System.Text.Json.Serialization;

namespace IronMind.Api.Models.Claude;

public class StateChangeBlock
{
    [JsonPropertyName("stateChanges")]
    public Dictionary<string, int> StateChanges { get; set; } = [];

    [JsonPropertyName("moveTriggered")]
    public string? MoveTriggered { get; set; }

    [JsonPropertyName("moveOutcome")]
    public string? MoveOutcome { get; set; }

    [JsonPropertyName("rollRequired")]
    public RollRequired? RollRequired { get; set; }

    [JsonPropertyName("followUpMove")]
    public FollowUpMove? FollowUpMove { get; set; }

    [JsonPropertyName("addCondition")]
    public string? AddCondition { get; set; }

    [JsonPropertyName("removeCondition")]
    public string? RemoveCondition { get; set; }

    [JsonPropertyName("narrativeFlags")]
    public NarrativeFlags NarrativeFlags { get; set; } = new();
}

public class FollowUpMove
{
    [JsonPropertyName("moveId")]
    public string MoveId { get; set; } = string.Empty;

    [JsonPropertyName("stat")]
    public string Stat { get; set; } = string.Empty;
}

public class RollRequired
{
    [JsonPropertyName("moveId")]
    public string MoveId { get; set; } = string.Empty;

    [JsonPropertyName("stat")]
    public string Stat { get; set; } = string.Empty;
}

public class NarrativeFlags
{
    [JsonPropertyName("sceneEnd")]
    public bool SceneEnd { get; set; }

    [JsonPropertyName("newNpc")]
    [JsonConverter(typeof(NewNpcInfoConverter))]
    public NewNpcInfo? NewNpc { get; set; }

    [JsonPropertyName("locationChange")]
    public string? LocationChange { get; set; }

    [JsonPropertyName("combatStarted")]
    public bool CombatStarted { get; set; }

    [JsonPropertyName("combatEnded")]
    public bool CombatEnded { get; set; }

    [JsonPropertyName("foeName")]
    public string? FoeName { get; set; }

    [JsonPropertyName("foeRank")]
    public string? FoeRank { get; set; }
}

public class NewNpcInfo
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("role")]
    public string? Role { get; set; }
}

public class NewNpcInfoConverter : JsonConverter<NewNpcInfo?>
{
    public override NewNpcInfo? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null)
            return null;

        if (reader.TokenType == JsonTokenType.String)
        {
            var name = reader.GetString();
            return string.IsNullOrWhiteSpace(name) ? null : new NewNpcInfo { Name = name };
        }

        if (reader.TokenType == JsonTokenType.StartObject)
            return JsonSerializer.Deserialize<NewNpcInfo>(ref reader, options);

        reader.Skip();
        return null;
    }

    public override void Write(Utf8JsonWriter writer, NewNpcInfo? value, JsonSerializerOptions options)
    {
        if (value == null)
            writer.WriteNullValue();
        else
            JsonSerializer.Serialize(writer, value, options);
    }
}
