using System.Data;
using System.Text.Json;
using Dapper;
using IronMind.Api.Models.Domain;
using Npgsql;

namespace IronMind.Api.Repositories;

public class GameRepository(IConfiguration config)
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    private IDbConnection Open() =>
        new NpgsqlConnection(config.GetConnectionString("Default"));

    public async Task<GameSession> LoadSessionAsync(Guid campaignId)
    {
        using var db = Open();

        var character = await db.QuerySingleOrDefaultAsync<CharacterRow>(
            "SELECT * FROM Characters WHERE CampaignId = @id",
            new { id = campaignId });

        var messageRows = await db.QueryAsync<MessageRow>(
            @"SELECT Id, Role, Content, MoveTriggered, RollResult, CreatedAt
              FROM Messages WHERE CampaignId = @id AND IsOoc = FALSE ORDER BY CreatedAt ASC",
            new { id = campaignId });

        var trackRows = await db.QueryAsync<TrackRow>(
            "SELECT * FROM ProgressTracks WHERE CampaignId = @id AND IsComplete = FALSE",
            new { id = campaignId });

        var campaignRow = await db.QuerySingleOrDefaultAsync<CampaignRow>(
            "SELECT WorldTruths, JournalSummary, EstablishedLore, CurrentLocation, IncludeDelve, NarrativePerspective FROM Campaigns WHERE Id = @id",
            new { id = campaignId });

        var npcRows = await db.QueryAsync<NpcRow>(
            @"SELECT Id, Name, Role, Disposition, Notes, FirstSeen, IsAlive, LastSeenAt
              FROM Npcs
              WHERE CampaignId = @id AND IsAlive = TRUE
                AND (LastSeenAt IS NULL OR LastSeenAt >= NOW() - INTERVAL '7 days')
              ORDER BY LastSeenAt DESC",
            new { id = campaignId });

        var session = new GameSession
        {
            WorldTruths = campaignRow?.WorldTruths,
            JournalSummary = campaignRow?.JournalSummary,
            EstablishedLore = campaignRow?.EstablishedLore,
            CurrentLocation = campaignRow?.CurrentLocation,
            IncludeDelve = campaignRow?.IncludeDelve ?? false,
            NarrativePerspective = campaignRow?.NarrativePerspective ?? "second"
        };

        if (character != null)
            session.Character = MapCharacter(character);

        session.Messages = messageRows
            .Select(MapMessage)
            .ToList();

        foreach (var row in trackRows)
        {
            var track = new ProgressTrack
            {
                Id = row.Id,
                Name = row.Name,
                Rank = row.Rank,
                Progress = row.Progress,
                Theme = row.Theme,
                Domain = row.Domain,
                DenizenMatrix = row.DenizenMatrix != null
                    ? JsonSerializer.Deserialize<List<DenizenSlot>>(row.DenizenMatrix, JsonOpts)
                    : null
            };
            switch (row.Type)
            {
                case "combat":     session.ActiveCombat.Add(track); break;
                case "journey":    session.ActiveJourney = track; break;
                case "delve":      session.ActiveDelve = track; break;
                case "vow":        session.ActiveVows.Add(track); break;
                case "connection": session.ActiveConnections.Add(track); break;
            }
        }

        var threatRows = await db.QueryAsync<ThreatRow>(
            "SELECT Id, Name, Category, Menace FROM Threats WHERE CampaignId = @id AND IsResolved = FALSE",
            new { id = campaignId });
        session.ActiveThreats = threatRows.Select(r => new Threat
        {
            Id = r.Id, Name = r.Name, Category = r.Category, Menace = r.Menace
        }).ToList();

        session.Npcs = npcRows.Select(MapNpc).ToList();

        if (session.ActiveCombat.Count > 0)
        {
            var lastCombatMove = session.Messages
                .Where(m => m.MoveTriggered != null)
                .Select(m => m.MoveTriggered!.ToLower().Replace(" ", "_"))
                .LastOrDefault(id => id is "enter_the_fray" or "strike" or "clash"
                    or "secure_an_advantage" or "face_danger");

            if (lastCombatMove != null)
            {
                var lastOutcome = session.Messages
                    .Where(m => m.MoveTriggered?.ToLower().Replace(" ", "_") == lastCombatMove && m.RollResult != null)
                    .Select(m => m.RollResult!.Outcome)
                    .LastOrDefault();

                if (lastOutcome != null)
                {
                    session.PlayerHasInitiative = lastCombatMove switch
                    {
                        "strike" => lastOutcome is "strong_hit" or "weak_hit",
                        "clash" => lastOutcome == "strong_hit",
                        "enter_the_fray" => lastOutcome == "strong_hit",
                        "secure_an_advantage" => lastOutcome == "strong_hit",
                        "face_danger" => lastOutcome == "strong_hit",
                        _ => null
                    };
                    if (lastOutcome == "miss") session.PlayerHasInitiative = false;
                }
            }
        }

        return session;
    }

    public async Task AddMessageAsync(Guid campaignId, Message msg)
    {
        using var db = Open();
        await db.ExecuteAsync(
            @"INSERT INTO Messages (Id, CampaignId, Role, Content, MoveTriggered, RollResult, IsOoc, CreatedAt)
              VALUES (@Id, @CampaignId, @Role, @Content, @MoveTriggered, @RollResult, @IsOoc, @CreatedAt)",
            new
            {
                msg.Id,
                CampaignId = campaignId,
                msg.Role,
                msg.Content,
                msg.MoveTriggered,
                RollResult = msg.RollResult != null
                    ? JsonSerializer.Serialize(msg.RollResult)
                    : null,
                msg.IsOoc,
                msg.CreatedAt
            });
    }

    public async Task DeleteNewestMessagesAsync(Guid campaignId, int count)
    {
        using var db = Open();
        await db.ExecuteAsync(
            @"DELETE FROM Messages WHERE Id IN (
                SELECT Id FROM Messages
                WHERE CampaignId = @id AND IsOoc = FALSE
                ORDER BY CreatedAt DESC
                LIMIT @count
              )",
            new { id = campaignId, count });
    }

    public async Task ClearCampaignAsync(Guid campaignId)
    {
        using var db = Open();
        await db.ExecuteAsync("DELETE FROM Messages WHERE CampaignId = @id", new { id = campaignId });
        await db.ExecuteAsync("UPDATE Campaigns SET JournalSummary = NULL, EstablishedLore = NULL, LastJournalMessageCount = 0 WHERE Id = @id", new { id = campaignId });
    }

    public async Task<List<Message>> LoadOocMessagesAsync(Guid campaignId)
    {
        using var db = Open();
        var rows = await db.QueryAsync<MessageRow>(
            @"SELECT Id, Role, Content, MoveTriggered, RollResult, CreatedAt
              FROM Messages WHERE CampaignId = @id AND IsOoc = TRUE ORDER BY CreatedAt ASC",
            new { id = campaignId });
        return rows.Select(MapMessage).ToList();
    }

    public async Task SaveCharacterAsync(Guid campaignId, CharacterState c)
    {
        using var db = Open();
        await db.ExecuteAsync(
            @"UPDATE Characters SET
                Health = @Health, Spirit = @Spirit, Supply = @Supply,
                Momentum = @Momentum, MomentumMax = @MomentumMax, MomentumReset = @MomentumReset,
                Conditions = @Conditions, Assets = @Assets, Bonds = @Bonds,
                ExperienceEarned = @ExperienceEarned, ExperienceSpent = @ExperienceSpent,
                FailureProgress = @FailureProgress,
                Inventory = @Inventory, Description = @Description, Notes = @Notes
              WHERE CampaignId = @CampaignId",
            new
            {
                c.Health, c.Spirit, c.Supply, c.Momentum, c.MomentumMax, c.MomentumReset,
                Conditions = JsonSerializer.Serialize(c.Conditions),
                Assets = JsonSerializer.Serialize(c.Assets),
                Bonds = JsonSerializer.Serialize(c.Bonds),
                c.ExperienceEarned, c.ExperienceSpent,
                c.FailureProgress,
                c.Inventory, c.Description, c.Notes,
                CampaignId = campaignId
            });
    }

    public async Task SaveProgressTracksAsync(Guid campaignId, GameSession session)
    {
        using var db = Open();

        foreach (var combat in session.ActiveCombat)
            await SyncTrack(db, campaignId, combat, "combat");

        await SyncTrack(db, campaignId, session.ActiveJourney, "journey");
        await SyncTrack(db, campaignId, session.ActiveDelve, "delve");

        foreach (var vow in session.ActiveVows)
            await SyncTrack(db, campaignId, vow, "vow");

        foreach (var conn in session.ActiveConnections)
            await SyncTrack(db, campaignId, conn, "connection");

        var activeCombatIds = session.ActiveCombat.Where(c => c.Id.HasValue).Select(c => c.Id!.Value).ToList();
        if (activeCombatIds.Count > 0)
        {
            await db.ExecuteAsync(
                @"UPDATE ProgressTracks SET IsComplete = TRUE
                  WHERE CampaignId = @CampaignId AND Type = 'combat' AND IsComplete = FALSE
                    AND Id != ALL(@ActiveIds)",
                new { CampaignId = campaignId, ActiveIds = activeCombatIds });
        }
        else
        {
            await db.ExecuteAsync(
                @"UPDATE ProgressTracks SET IsComplete = TRUE
                  WHERE CampaignId = @CampaignId AND Type = 'combat' AND IsComplete = FALSE",
                new { CampaignId = campaignId });
        }

        await db.ExecuteAsync(
            @"UPDATE ProgressTracks SET IsComplete = TRUE
              WHERE CampaignId = @CampaignId AND Type = @Type AND IsComplete = FALSE
                AND (@ActiveId IS NULL OR Id != @ActiveId)",
            new { CampaignId = campaignId, Type = "journey", ActiveId = session.ActiveJourney?.Id });
    }

    public async Task CompleteTrackAsync(Guid trackId, string? outcome = null)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE ProgressTracks SET IsComplete = TRUE, Outcome = @Outcome, CompletedAt = NOW() WHERE Id = @Id",
            new { Id = trackId, Outcome = outcome });
    }

    public async Task<List<ProgressTrack>> GetCompletedVowsAsync(Guid campaignId)
    {
        using var db = Open();
        var rows = await db.QueryAsync<dynamic>(
            @"SELECT Id, Name, Rank, Progress, Outcome, CompletedAt
              FROM ProgressTracks
              WHERE CampaignId = @campaignId AND Type = 'vow' AND IsComplete = TRUE
              ORDER BY CompletedAt DESC NULLS LAST",
            new { campaignId });
        return rows.Select(r => new ProgressTrack
        {
            Id = r.id,
            Name = r.name,
            Rank = r.rank,
            Progress = r.progress,
            Outcome = (string?)r.outcome,
            CompletedAt = (DateTime?)r.completedat,
        }).ToList();
    }

    public async Task DeleteProgressTrackAsync(Guid campaignId, Guid trackId)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "DELETE FROM ProgressTracks WHERE Id = @Id AND CampaignId = @CampaignId",
            new { Id = trackId, CampaignId = campaignId });
    }

    // ── NPC methods ──────────────────────────────────────────

    public async Task UpsertNpcAsync(Guid campaignId, string name, string? role, string? firstSeen)
    {
        using var db = Open();
        var existing = await db.QuerySingleOrDefaultAsync<Guid?>(
            "SELECT Id FROM Npcs WHERE CampaignId = @CampaignId AND Name = @Name",
            new { CampaignId = campaignId, Name = name });

        if (existing != null)
        {
            await db.ExecuteAsync(
                @"UPDATE Npcs SET LastSeenAt = NOW(),
                    Role = COALESCE(@Role, Role)
                  WHERE Id = @Id",
                new { Id = existing, Role = role });
        }
        else
        {
            await db.ExecuteAsync(
                @"INSERT INTO Npcs (Id, CampaignId, Name, Role, FirstSeen, IsAlive, LastSeenAt)
                  VALUES (@Id, @CampaignId, @Name, @Role, @FirstSeen, TRUE, NOW())",
                new
                {
                    Id = Guid.NewGuid(),
                    CampaignId = campaignId,
                    Name = name,
                    Role = role,
                    FirstSeen = firstSeen
                });
        }
    }

    // ── Threat methods ────────────────────────────────────────

    public async Task<Threat> CreateThreatAsync(Guid campaignId, string name, string category)
    {
        using var db = Open();
        var threat = new Threat { Id = Guid.NewGuid(), Name = name, Category = category, Menace = 0 };
        await db.ExecuteAsync(
            "INSERT INTO Threats (Id, CampaignId, Name, Category, Menace, IsResolved) VALUES (@Id, @CampaignId, @Name, @Category, 0, FALSE)",
            new { threat.Id, CampaignId = campaignId, threat.Name, threat.Category });
        return threat;
    }

    public async Task SaveThreatMenaceAsync(Guid threatId, int menace)
    {
        using var db = Open();
        await db.ExecuteAsync("UPDATE Threats SET Menace = @Menace WHERE Id = @Id", new { Id = threatId, Menace = menace });
    }

    public async Task ResolveThreatAsync(Guid threatId)
    {
        using var db = Open();
        await db.ExecuteAsync("UPDATE Threats SET IsResolved = TRUE WHERE Id = @Id", new { Id = threatId });
    }

    public async Task SaveDenizenMatrixAsync(Guid trackId, List<DenizenSlot> matrix)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE ProgressTracks SET DenizenMatrix = @Matrix WHERE Id = @Id",
            new { Id = trackId, Matrix = JsonSerializer.Serialize(matrix) });
    }

    // ── Journal update tracking ────────────────────────────────

    public async Task<int> GetIcMessageCountAsync(Guid campaignId)
    {
        using var db = Open();
        return await db.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM Messages WHERE CampaignId = @id AND IsOoc = FALSE",
            new { id = campaignId });
    }

    public async Task<int> LoadLastJournalMessageCountAsync(Guid campaignId)
    {
        using var db = Open();
        return await db.QuerySingleOrDefaultAsync<int>(
            "SELECT LastJournalMessageCount FROM Campaigns WHERE Id = @id",
            new { id = campaignId });
    }

    public async Task SaveLastJournalMessageCountAsync(Guid campaignId, int count)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Campaigns SET LastJournalMessageCount = @Count WHERE Id = @Id",
            new { Id = campaignId, Count = count });
    }

    public async Task<List<Message>> LoadMessagesForJournalAsync(Guid campaignId, int limit = 30)
    {
        using var db = Open();
        var rows = await db.QueryAsync<MessageRow>(
            @"SELECT Id, Role, Content, MoveTriggered, RollResult, CreatedAt
              FROM Messages WHERE CampaignId = @id AND IsOoc = FALSE
              ORDER BY CreatedAt DESC LIMIT @limit",
            new { id = campaignId, limit });
        return rows.Reverse().Select(MapMessage).ToList();
    }

    // ── Journal / Lore / Location ────────────────────────────

    public async Task<string?> LoadJournalSummaryAsync(Guid campaignId)
    {
        using var db = Open();
        return await db.QuerySingleOrDefaultAsync<string?>(
            "SELECT JournalSummary FROM Campaigns WHERE Id = @id",
            new { id = campaignId });
    }

    public async Task<string?> LoadEstablishedLoreAsync(Guid campaignId)
    {
        using var db = Open();
        return await db.QuerySingleOrDefaultAsync<string?>(
            "SELECT EstablishedLore FROM Campaigns WHERE Id = @id",
            new { id = campaignId });
    }

    public async Task SaveJournalAsync(Guid campaignId, string? recentRecap, string? establishedLore)
    {
        using var db = Open();
        await db.ExecuteAsync(
            @"UPDATE Campaigns SET
                JournalSummary = @Recap,
                EstablishedLore = @Lore,
                UpdatedAt = NOW()
              WHERE Id = @Id",
            new { Id = campaignId, Recap = recentRecap, Lore = establishedLore });
    }

    public async Task SaveCurrentLocationAsync(Guid campaignId, string location)
    {
        using var db = Open();
        await db.ExecuteAsync(
            "UPDATE Campaigns SET CurrentLocation = @Location, UpdatedAt = NOW() WHERE Id = @Id",
            new { Id = campaignId, Location = location });
    }

    public async Task<dynamic?> LoadCampaignExportAsync(Guid campaignId)
    {
        using var db = Open();

        var campaign = await db.QuerySingleOrDefaultAsync<dynamic>(
            "SELECT Id, Name, WorldTruths, JournalSummary, EstablishedLore, CurrentLocation, IncludeDelve, CreatedAt, UpdatedAt FROM Campaigns WHERE Id = @id",
            new { id = campaignId });
        if (campaign == null) return null;

        var character = await db.QuerySingleOrDefaultAsync<dynamic>(
            "SELECT * FROM Characters WHERE CampaignId = @id", new { id = campaignId });

        var messages = await db.QueryAsync<dynamic>(
            "SELECT Role, Content, MoveTriggered, RollResult, IsOoc, CreatedAt FROM Messages WHERE CampaignId = @id ORDER BY CreatedAt",
            new { id = campaignId });

        var tracks = await db.QueryAsync<dynamic>(
            "SELECT Type, Name, Rank, Progress, Theme, Domain, IsComplete, Outcome, CompletedAt, CreatedAt FROM ProgressTracks WHERE CampaignId = @id ORDER BY CreatedAt",
            new { id = campaignId });

        var threats = await db.QueryAsync<dynamic>(
            "SELECT Name, Category, Menace, IsResolved, CreatedAt FROM Threats WHERE CampaignId = @id ORDER BY CreatedAt",
            new { id = campaignId });

        var npcs = await db.QueryAsync<dynamic>(
            "SELECT Name, Role, Disposition, Notes, FirstSeen, IsAlive, LastSeenAt FROM Npcs WHERE CampaignId = @id ORDER BY LastSeenAt DESC",
            new { id = campaignId });

        return new
        {
            CampaignName = (string?)campaign.name,
            ExportedAt = DateTime.UtcNow,
            Campaign = campaign,
            Character = character,
            Messages = messages,
            ProgressTracks = tracks,
            Threats = threats,
            Npcs = npcs
        };
    }

    public async Task<bool> UserOwnsCampaignAsync(Guid campaignId, Guid userId)
    {
        using var db = Open();
        return await db.QuerySingleOrDefaultAsync<bool>(
            "SELECT EXISTS(SELECT 1 FROM Campaigns WHERE Id = @id AND UserId = @userId AND IsActive = TRUE)",
            new { id = campaignId, userId });
    }

    // ── Private helpers ──────────────────────────────────────

    private static async Task SyncTrack(IDbConnection db, Guid campaignId, ProgressTrack? track, string type)
    {
        if (track == null) return;

        if (track.Id == null)
        {
            track.Id = Guid.NewGuid();
            await db.ExecuteAsync(
                @"INSERT INTO ProgressTracks (Id, CampaignId, Type, Name, Rank, Progress, IsComplete, Theme, Domain, DenizenMatrix)
                  VALUES (@Id, @CampaignId, @Type, @Name, @Rank, @Progress, FALSE, @Theme, @Domain, @DenizenMatrix)",
                new
                {
                    track.Id,
                    CampaignId = campaignId,
                    Type = type,
                    track.Name,
                    track.Rank,
                    track.Progress,
                    track.Theme,
                    track.Domain,
                    DenizenMatrix = track.DenizenMatrix != null
                        ? JsonSerializer.Serialize(track.DenizenMatrix)
                        : null
                });
        }
        else
        {
            await db.ExecuteAsync(
                "UPDATE ProgressTracks SET Progress = @Progress WHERE Id = @Id",
                new { track.Progress, track.Id });
        }
    }

    private static CharacterState MapCharacter(CharacterRow r) => new()
    {
        Name = r.Name,
        Edge = r.Edge, Heart = r.Heart, Iron = r.Iron, Shadow = r.Shadow, Wits = r.Wits,
        Health = r.Health, Spirit = r.Spirit, Supply = r.Supply,
        Momentum = r.Momentum, MomentumMax = r.MomentumMax, MomentumReset = r.MomentumReset,
        Assets = DeserializeAssets(r.Assets),
        Conditions = r.Conditions != null
            ? JsonSerializer.Deserialize<List<string>>(r.Conditions, JsonOpts) ?? []
            : [],
        Bonds = r.Bonds != null
            ? JsonSerializer.Deserialize<List<Bond>>(r.Bonds, JsonOpts) ?? []
            : [],
        ExperienceEarned = r.ExperienceEarned,
        ExperienceSpent = r.ExperienceSpent,
        FailureProgress = r.FailureProgress,
        Inventory = r.Inventory,
        Description = r.Description,
        Notes = r.Notes
    };

    private static List<CharacterAsset> DeserializeAssets(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        var doc = JsonDocument.Parse(json);
        if (doc.RootElement.ValueKind != JsonValueKind.Array || doc.RootElement.GetArrayLength() == 0)
            return [];
        var first = doc.RootElement[0];
        if (first.ValueKind == JsonValueKind.String)
            return doc.RootElement.EnumerateArray()
                .Select(e => new CharacterAsset { Name = e.GetString() ?? "", Abilities = [true, false, false] })
                .ToList();
        return JsonSerializer.Deserialize<List<CharacterAsset>>(json, JsonOpts) ?? [];
    }

    private static Message MapMessage(MessageRow r) => new()
    {
        Id = r.Id,
        Role = r.Role,
        Content = r.Content,
        MoveTriggered = r.MoveTriggered,
        RollResult = r.RollResult != null
            ? JsonSerializer.Deserialize<RollResult>(r.RollResult, JsonOpts)
            : null,
        CreatedAt = r.CreatedAt
    };

    private static Npc MapNpc(NpcRow r) => new()
    {
        Id = r.Id,
        Name = r.Name,
        Role = r.Role,
        Disposition = r.Disposition,
        Notes = r.Notes,
        FirstSeen = r.FirstSeen,
        IsAlive = r.IsAlive,
        LastSeenAt = r.LastSeenAt
    };

    // Raw DB row types
    private record CharacterRow(
        Guid Id, Guid CampaignId, string Name,
        int Edge, int Heart, int Iron, int Shadow, int Wits,
        int Health, int Spirit, int Supply, int Momentum, int MomentumMax, int MomentumReset,
        string? Assets, string? Conditions,
        int ExperienceEarned, int ExperienceSpent,
        string? Inventory, string? Description, string? Bonds, string? Notes,
        int FailureProgress = 0);

    private record MessageRow(
        Guid Id, string Role, string Content,
        string? MoveTriggered, string? RollResult, DateTime CreatedAt);

    private record TrackRow(
        Guid Id, Guid CampaignId, string Type, string Name, string Rank, int Progress, bool IsComplete, DateTime CreatedAt,
        string? Outcome = null, DateTime? CompletedAt = null, string? Theme = null, string? Domain = null, string? DenizenMatrix = null);

    private record CampaignRow(string? WorldTruths, string? JournalSummary, string? EstablishedLore, string? CurrentLocation, bool IncludeDelve, string? NarrativePerspective);

    private record NpcRow(
        Guid Id, string Name, string? Role, string? Disposition,
        string? Notes, string? FirstSeen, bool IsAlive, DateTime? LastSeenAt);

    private record ThreatRow(Guid Id, string Name, string Category, int Menace);
}
