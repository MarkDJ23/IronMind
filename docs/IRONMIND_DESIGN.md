# IronMind — Design Document
*AI-Powered Ironsworn Solo Play Companion*
*v0.2 — Internal Reference*

---

## 1. Product Overview

IronMind is a web-based solo play companion for the Ironsworn tabletop RPG. It combines a rules enforcement layer, persistent campaign state, and a Claude-powered AI narrator to deliver a coherent, mechanically honest solo RPG experience.

**The core problem it solves:** General-purpose AI assistants make capable narrative GMs but drift on rules, forget campaign state across sessions, and cannot enforce dice rolls or move triggers. IronMind separates concerns cleanly — the app owns the numbers, Claude owns the prose.

> **Design principle:** Claude touches fiction. The app touches state. The seam between them should be invisible to the player.

---

## 2. Licensing

Ironsworn uses a split Creative Commons license:

| Content | License |
|---|---|
| Full rulebook text, asset cards, handouts | CC BY-NC-SA 4.0 — non-commercial only |
| Ironsworn SRD (Ch.1-3: Basics, Character, Moves) | CC BY 4.0 — commercial use permitted |
| Starforged Reference Guide (moves, oracles, rules summaries) | CC BY 4.0 — commercial use permitted |
| Ironsworn: Delve moves and theme/domain cards | CC BY 4.0 — commercial use permitted |
| Game mechanics (not expressed text) | Not copyrightable — freely usable |

IronMind builds on the SRD and Reference Guide content (CC BY), which covers all moves, oracle tables, and core rules needed for a functional app. Attribution to Shawn Tomkin required. Full rulebook prose is not reproduced.

**Source:** https://tomkinpress.com/pages/licensing

---

## 3. Target User

Solo RPG players who want a mechanically rigorous Ironsworn experience without a human GM:

- Players who have tried using ChatGPT or Claude as a GM and found it inconsistent or rules-loose
- Ironsworn fans without a regular play group
- Players who want persistent campaigns, not one-shots
- People already paying for Foundry VTT or DMs Guild supplements — proven willingness to spend on tooling

**Market size context:** r/Ironsworn has 30,000+ members. The solo RPG community has grown significantly post-COVID. These are reachable directly via Reddit, Discord, and itch.io. Even 1% conversion = 300 users.

---

## 4. System Architecture

### 4.1 Tech Stack

| Layer | Technology |
|---|---|
| Backend | ASP.NET Core Web API (C#) |
| Frontend | React (Vite) — TypeScript |
| Database | SQL Server — EF Core for ORM, managed via SSMS |
| AI Layer | Anthropic API — claude-sonnet-4 via direct REST calls from backend |
| Auth | ASP.NET Core Identity + JWT |
| Payments | Stripe — subscription billing |
| Hosting | Azure App Service + Azure SQL |

### 4.2 Solution Structure

```
IronMind/
├── IronMind.sln
├── src/
│   ├── IronMind.Api/              # ASP.NET Core Web API
│   │   ├── Controllers/
│   │   │   ├── AuthController.cs
│   │   │   ├── CampaignController.cs
│   │   │   ├── GameController.cs       # IC chat + move resolution
│   │   │   ├── CharacterController.cs
│   │   │   ├── FoeController.cs
│   │   │   ├── OracleController.cs
│   │   │   └── BillingController.cs
│   │   ├── Services/
│   │   │   ├── ClaudeService.cs        # Anthropic API integration
│   │   │   ├── ContextBuilder.cs       # Assembles context package
│   │   │   ├── MoveDetector.cs         # Rules engine — detects triggered moves
│   │   │   ├── ProgressEngine.cs       # Auto-marks progress from outcomes
│   │   │   ├── StateParser.cs          # Parses Claude's JSON state block
│   │   │   ├── JournalService.cs       # Manages journal summary lifecycle
│   │   │   └── DiceService.cs          # Roll generation + outcome resolution
│   │   ├── Models/
│   │   │   ├── Domain/                 # EF Core entities
│   │   │   ├── Dto/                    # Request/response DTOs
│   │   │   └── Claude/                 # Claude request/response models
│   │   ├── Data/
│   │   │   ├── IronMindDbContext.cs
│   │   │   └── Migrations/
│   │   └── Middleware/
│   │       └── UsageTrackingMiddleware.cs
│   │
│   └── ironmind-client/               # React frontend (Vite + TypeScript)
│       ├── src/
│       │   ├── components/
│       │   │   ├── ic/                 # In-Character panel
│       │   │   │   ├── ChatFeed.tsx
│       │   │   │   ├── MessageBubble.tsx
│       │   │   │   ├── DiceOverlay.tsx
│       │   │   │   ├── ProgressToast.tsx
│       │   │   │   └── PlayerInput.tsx
│       │   │   ├── ooc/                # Out-of-Character panel
│       │   │   │   ├── CharacterSheet.tsx
│       │   │   │   ├── VowTracker.tsx
│       │   │   │   ├── ProgressGrid.tsx
│       │   │   │   ├── FoeGenerator.tsx
│       │   │   │   ├── OracleRoller.tsx
│       │   │   │   ├── MoveReference.tsx
│       │   │   │   ├── Bestiary.tsx
│       │   │   │   └── JournalViewer.tsx
│       │   │   └── layout/
│       │   │       ├── SplitPanel.tsx
│       │   │       └── TopBar.tsx
│       │   ├── hooks/
│       │   │   ├── useGameSession.ts
│       │   │   └── useWebSocket.ts     # Optional — for streaming responses
│       │   ├── services/
│       │   │   └── api.ts
│       │   └── types/
│       │       └── game.ts
│       └── index.html
│
├── data/
│   ├── moves.json                     # All Ironsworn moves (from SRD)
│   ├── oracles.json                   # Oracle tables (from SRD)
│   ├── foes.json                      # Built-in foes (from SRD)
│   └── assets.json                    # Asset cards (from SRD)
│
└── docs/
    ├── IRONMIND_DESIGN.md             # This document
    └── SYSTEM_PROMPT.md               # Claude GM system prompt (versioned)
```

### 4.3 Separation of Concerns

**The fundamental rule:** The app owns all mechanical state. Claude is a stateless narrator that reads a context package and returns prose plus a structured state-change block. It never decides outcomes — it only describes them.

```
Request flow:

  Player types action in IC panel
    → Frontend sends to GameController
    → MoveDetector checks: does this trigger a move?
        If yes → return move info + stat to frontend
        → Frontend shows DiceOverlay, player rolls
        → Roll result sent back to GameController
    → ContextBuilder assembles full context package from DB
    → ClaudeService sends context + roll result to Anthropic API
    → Claude returns: [narrative prose]```json\n{state block}\n```
    → StateParser extracts JSON, validates against game rules
    → ProgressEngine auto-marks progress based on move + outcome
    → DB updated (character state, progress tracks, new message logged)
    → Frontend receives: prose (for ChatFeed) + state diff (for OOC panel)
```

### 4.4 Context Package Structure

Every Claude API call includes the following, assembled by `ContextBuilder`:

```
[SYSTEM PROMPT]         — GM persona, rules enforcement instructions, output format
[WORLD TRUTHS]          — Player-defined setting parameters
[CHARACTER STATE]       — Full stat block, assets, active conditions
[ACTIVE VOWS]           — Name, rank, progress value for each vow
[ACTIVE FOES]           — Name, rank, moves, harm, special, current progress track
[NAMED NPCs]            — Name, relationship, last interaction, disposition
[JOURNAL SUMMARY]       — Compressed narrative history (structured, auto-updated)
[LAST N MESSAGES]       — Recent exchange for immediate context (~20 messages)
[ROLL RESULT]           — Stat used, bonus, action die, challenge dice, outcome
[PLAYER MESSAGE]        — Current input
```

The journal summary is the key to coherence across long campaigns. It is regenerated by Claude at the end of each scene and stored in the database — not the raw transcript. This keeps token usage bounded regardless of campaign length.

**Journal summary format (structured, not free prose):**
```
LOCATION: Thornwall garrison, eastern Hinterlands
NAMED NPCs:
  - Aldric (garrison sergeant, hostile, hiding corruption)
  - Mira (healer, bonded ally, traveling with Kael)
RECENT EVENTS: Discovered Aldric is corrupted. Mira's brother last seen here 3 months ago.
ESTABLISHED FACTS: Hollow King has agents inside the garrison. Iron gate bears his mark.
ACTIVE TENSION: Aldric knows Kael is suspicious. Night patrol doubled since arrival.
UNRESOLVED THREADS: Missing villagers from the Darkwood. Strange lights on the ridge.
TONE NOTE: Kael is pragmatic, not heroic. Grim register. No banter.
```

### 4.5 State Change Protocol

Claude appends a structured JSON block to every response, fenced as a code block. The app parses and strips this before displaying prose to the player:

```json
{
  "stateChanges": {
    "health": -1,
    "spirit": 0,
    "supply": 0,
    "momentum": 2
  },
  "moveTriggered": "Strike",
  "moveOutcome": "strong_hit",
  "rollRequired": null,
  "narrativeFlags": {
    "sceneEnd": false,
    "newNpc": null,
    "locationChange": null,
    "combatStarted": false,
    "combatEnded": false
  }
}
```

**Key behaviors:**

- If `rollRequired` is not null, the app surfaces the dice UI before Claude generates the outcome. Claude waits — it never resolves a roll that hasn't happened.
- `moveTriggered` + `moveOutcome` are consumed by `ProgressEngine` to auto-mark progress. Claude does not mark progress.
- `narrativeFlags` lets the app react to story events: track new NPCs, update location, prompt vow progress on scene end, create/close combat tracks.
- The JSON block is always the last thing in Claude's response, fenced as ` ```json `. `StateParser` finds and strips it via regex before the prose reaches the frontend.

### 4.6 Error Handling & Validation

Claude is not trusted as a source of mechanical truth. `StateParser` validates every JSON block:

- State changes are clamped to legal ranges (health 0–5, momentum -6 to +10, etc.)
- `moveTriggered` is checked against the canonical move list in `moves.json`
- `moveOutcome` must match the roll result the app already knows
- If the JSON block is missing, malformed, or contradicts the roll, the app logs the discrepancy and falls back to app-side resolution — it never shows the player incorrect state
- If Claude claims a different outcome than the dice produced, the app overrides silently and logs a drift event for monitoring

---

## 5. Database Schema

```sql
Users
  Id               UNIQUEIDENTIFIER PK DEFAULT NEWSEQUENTIALID()
  Email            NVARCHAR(256) UNIQUE NOT NULL
  PasswordHash     NVARCHAR(MAX) NOT NULL
  StripeCustomerId NVARCHAR(100) NULL
  Tier             NVARCHAR(20) DEFAULT 'free'   -- free / pro
  TokensUsedMonth  INT DEFAULT 0                 -- reset monthly
  CreatedAt        DATETIME2 DEFAULT SYSUTCDATETIME()

Campaigns
  Id               UNIQUEIDENTIFIER PK DEFAULT NEWSEQUENTIALID()
  UserId           UNIQUEIDENTIFIER FK NOT NULL
  Name             NVARCHAR(100) NOT NULL
  WorldTruths      NVARCHAR(MAX)    -- JSON blob
  JournalSummary   NVARCHAR(MAX)    -- Compressed narrative history
  IsActive         BIT DEFAULT 1
  CreatedAt        DATETIME2 DEFAULT SYSUTCDATETIME()
  UpdatedAt        DATETIME2 DEFAULT SYSUTCDATETIME()

Characters
  Id               UNIQUEIDENTIFIER PK DEFAULT NEWSEQUENTIALID()
  CampaignId       UNIQUEIDENTIFIER FK NOT NULL
  Name             NVARCHAR(100) NOT NULL
  Edge             INT NOT NULL       -- 1-3
  Heart            INT NOT NULL       -- 1-3
  Iron             INT NOT NULL       -- 1-3
  Shadow           INT NOT NULL       -- 1-3
  Wits             INT NOT NULL       -- 1-3
  Health           INT DEFAULT 5      -- 0-5
  Spirit           INT DEFAULT 5      -- 0-5
  Supply           INT DEFAULT 5      -- 0-5
  Momentum         INT DEFAULT 2      -- -6 to +10
  MomentumMax      INT DEFAULT 10     -- reduced by Wounded/Shaken
  MomentumReset    INT DEFAULT 2      -- reduced by debilities
  Assets           NVARCHAR(MAX)      -- JSON array of asset objects
  Conditions       NVARCHAR(MAX)      -- JSON array: ["Wounded", "Unprepared"]
  ExperienceEarned INT DEFAULT 0
  ExperienceSpent  INT DEFAULT 0

ProgressTracks
  Id               UNIQUEIDENTIFIER PK DEFAULT NEWSEQUENTIALID()
  CampaignId       UNIQUEIDENTIFIER FK NOT NULL
  Type             NVARCHAR(50) NOT NULL  -- vow / journey / combat / connection
  Name             NVARCHAR(200) NOT NULL
  Rank             NVARCHAR(20) NOT NULL  -- troublesome/dangerous/formidable/extreme/epic
  Progress         INT DEFAULT 0          -- 0-40 (10 boxes x 4 ticks)
  IsComplete       BIT DEFAULT 0
  CreatedAt        DATETIME2 DEFAULT SYSUTCDATETIME()

Npcs
  Id               UNIQUEIDENTIFIER PK DEFAULT NEWSEQUENTIALID()
  CampaignId       UNIQUEIDENTIFIER FK NOT NULL
  Name             NVARCHAR(200) NOT NULL
  Role             NVARCHAR(200)      -- "garrison sergeant", "traveling merchant"
  Disposition      NVARCHAR(50)       -- hostile / wary / neutral / friendly / bonded
  Notes            NVARCHAR(MAX)      -- free text, updated by app from narrative flags
  FirstSeen        NVARCHAR(200)      -- location/scene where introduced
  IsAlive          BIT DEFAULT 1

Messages
  Id               UNIQUEIDENTIFIER PK DEFAULT NEWSEQUENTIALID()
  CampaignId       UNIQUEIDENTIFIER FK NOT NULL
  Role             NVARCHAR(20) NOT NULL  -- user / assistant / system
  Content          NVARCHAR(MAX) NOT NULL
  MoveTriggered    NVARCHAR(50) NULL
  RollResult       NVARCHAR(MAX) NULL     -- JSON: {stat, bonus, actionDie, challengeDice, outcome}
  CreatedAt        DATETIME2 DEFAULT SYSUTCDATETIME()

Foes
  Id               UNIQUEIDENTIFIER PK DEFAULT NEWSEQUENTIALID()
  CampaignId       UNIQUEIDENTIFIER FK NULL    -- NULL = built-in system foe
  Name             NVARCHAR(200) NOT NULL
  Rank             NVARCHAR(20) NOT NULL
  Moves            NVARCHAR(MAX)               -- JSON array of strings
  Harm             INT DEFAULT 1
  Special          NVARCHAR(MAX)
  FlavorText       NVARCHAR(MAX)
  IsCustom         BIT DEFAULT 0

ApiUsageLog
  Id               UNIQUEIDENTIFIER PK DEFAULT NEWSEQUENTIALID()
  UserId           UNIQUEIDENTIFIER FK NOT NULL
  CampaignId       UNIQUEIDENTIFIER FK NOT NULL
  InputTokens      INT NOT NULL
  OutputTokens     INT NOT NULL
  Model            NVARCHAR(50) NOT NULL
  DriftDetected    BIT DEFAULT 0               -- true if StateParser overrode Claude
  CreatedAt        DATETIME2 DEFAULT SYSUTCDATETIME()
```

### 5.1 Indexes

```sql
CREATE INDEX IX_Campaigns_UserId ON Campaigns(UserId);
CREATE INDEX IX_Characters_CampaignId ON Characters(CampaignId);
CREATE INDEX IX_ProgressTracks_CampaignId ON ProgressTracks(CampaignId) WHERE IsComplete = 0;
CREATE INDEX IX_Messages_CampaignId ON Messages(CampaignId, CreatedAt DESC);
CREATE INDEX IX_Foes_CampaignId ON Foes(CampaignId);
CREATE INDEX IX_Npcs_CampaignId ON Npcs(CampaignId);
CREATE INDEX IX_ApiUsageLog_UserId ON ApiUsageLog(UserId, CreatedAt DESC);
```

### 5.2 Message Pruning

The app retains the last 20 messages for context. When `sceneEnd: true`:

1. Claude generates a journal summary update (separate API call with current summary + recent messages, returns updated summary)
2. Updated summary replaces the old one in `Campaigns.JournalSummary`
3. Messages older than the last 20 are soft-deleted or archived
4. Any new NPCs flagged in `narrativeFlags` are upserted into `Npcs`

The journal summary is long-term memory — not the transcript.

---

## 6. UI Design

### 6.1 Split Panel Layout

| Panel | Purpose |
|---|---|
| **IC Panel** (In-Character) | Main play surface. Claude's narrative prose, player input, inline roll results and progress notifications. No mechanical clutter. Full width on mobile. |
| **OOC Panel** (Out-of-Character) | Utility sidebar. Character sheet, vow/progress trackers, bond list, foe generator, oracle roller, move reference, campaign journal. Collapsible. |

The OOC panel can be collapsed on smaller screens. The IC panel is always primary — the player should feel like they are reading a story, not operating software.

**Mobile:** OOC panel becomes a bottom drawer with tabs. IC panel fills the screen.

### 6.2 Dice UI

When a roll is required, an overlay appears in the IC panel showing:

- The move being triggered (name + one-line summary from `moves.json`)
- Which stat is used and current value
- Applicable asset bonuses pre-calculated
- Any adds from the move or situation
- Current momentum (with burn option highlighted if burning would improve the outcome)
- A roll button that generates: 1 action die (d6) + 2 challenge dice (d10)
- Outcome displayed (strong hit / weak hit / miss / match) before Claude narrates

Manual roll entry supported for physical dice users.

**Match handling:** When both challenge dice show the same number, the result is a match — either a strong hit with a match (opportunity) or a miss with a match (complication). The app flags this in the roll result sent to Claude so it can narrate accordingly.

### 6.3 OOC Foe Generator

Player describes a foe in natural language. App sends to Claude with a structured output prompt requesting JSON only. Returned stat block is displayed for player review/edit, then saved to the campaign bestiary.

```
Player: "a corrupted forest spirit that moves through trees and drains warmth"

Claude returns:
{
  "name": "The Hollow Grove",
  "rank": "Formidable",
  "harm": 2,
  "moves": ["Phase Through Trees", "Drain Warmth", "Splinter Form"],
  "special": "Immune to fire. Vulnerable to iron.",
  "flavor": "An ancient spirit twisted by the Cursed Lands..."
}
```

The player can edit rank, harm, and moves before saving. Custom foes are treated identically to built-in foes from that point forward.

### 6.4 Oracle Roller

Direct access to all Ironsworn oracle tables from the SRD. Player selects a table, app rolls and displays the result. No Claude call needed — this is pure client-side randomization from `oracles.json`.

Oracle results can optionally be injected into the IC chat as context for Claude's next response (e.g., "Oracle says: Theme — Corruption. Focus — Community").

---

## 7. AI Layer

### 7.1 System Prompt Design

The system prompt is the most critical piece of engineering in the product. It must accomplish:

- **GM persona** — grounded, atmospheric, Ironsworn-flavored prose; terse and evocative, not flowery
- **Move trigger enforcement** — never narrate an outcome requiring a roll without requesting it first; when uncertain whether a move triggers, ask the player rather than assuming
- **Roll outcome enforcement** — strong hit / weak hit / miss outcomes applied strictly per the move text
- **Output format** — prose followed by JSON state block fenced as ```json, every response, no exceptions
- **Tone** — match Ironsworn's grim, mythic register; avoid generic fantasy
- **Progress constraint** — never announce progress marks, never tell the player to mark progress; the app handles this entirely
- **Mechanical constraint** — never invent mechanical outcomes; only describe what the dice determined
- **NPC consistency** — reference NPCs by name and maintain their established dispositions; flag new NPCs in `narrativeFlags.newNpc` with name and role
- **Player agency** — never act for the player character; describe the situation, consequences, and options, then wait for the player's response

### 7.2 System Prompt Template (Draft)

```
You are the GM for an Ironsworn solo RPG campaign. You narrate the world, voice NPCs,
and adjudicate the fiction. You do NOT own the rules or dice — the app handles all
mechanical resolution.

RULES:
- Never narrate the outcome of a move before a roll has been provided to you.
- When a player's action would trigger a move, signal it in your JSON block via
  rollRequired — do NOT resolve it yourself.
- When you receive a roll result, narrate the fiction for that specific outcome
  (strong hit / weak hit / miss) per the Ironsworn move text.
- Never tell the player to mark progress, mark momentum, or adjust any stat.
  The app does this. Your job is fiction only.
- Never act for the player character. Describe what happens around them, to them,
  or what NPCs do — then wait.
- On a miss with a match, introduce a dramatic complication.
- On a strong hit with a match, introduce an unexpected opportunity.

TONE:
- Grim, low-fantasy, mythic. Terse prose. Short paragraphs.
- NPCs speak in character. Use names. No "the stranger" when you know their name.
- Do not summarize what the player already knows. Advance the scene.

OUTPUT FORMAT:
Every response must end with a fenced JSON block:
```json
{ ... state change block ... }
```
This is mandatory even if no state changes occurred (use zeroes/nulls).
Never put narrative text after the JSON block.

CONTEXT:
The app provides you with the character's current state, active vows, known NPCs,
a journal summary of the campaign so far, and recent messages. Trust this context
as ground truth. Do not contradict it.
```

### 7.3 Token Budget

Estimated per exchange at steady-state campaign:

| Component | Estimated Tokens |
|---|---|
| System prompt | ~800 |
| World truths + character state | ~400 |
| Active vows + foes + NPCs | ~500 |
| Journal summary | ~600 |
| Last 20 messages | ~3,000 |
| Player input + roll result | ~100 |
| Claude response (prose + JSON) | ~600 |
| **Total per exchange** | **~6,000** |

At claude-sonnet-4 pricing (~$3/M input, $15/M output), a heavy session of 50 exchanges costs ~$0.20–0.30 in API costs.

**Journal summary update** (scene end): separate API call, ~2,000 tokens input + ~400 output = ~$0.01.

### 7.4 Streaming

Use the Anthropic streaming API (`stream: true`) to deliver Claude's prose to the IC panel incrementally. This masks latency — the player starts reading immediately. The JSON block appears at the end of the stream; `StateParser` processes it once the stream closes.

---

## 8. Progress Tracking & Milestones

One of the most consistent failure modes of AI-based Ironsworn GMing is missed progress marks. Claude narrates a combat outcome or journey waypoint and continues without marking anything. This is a **responsibility problem, not a prompt engineering problem.** Progress tracking must be owned entirely by the app.

### 8.1 Automatic Progress Marking

`ProgressEngine` consumes `moveTriggered` + `moveOutcome` from Claude's JSON and applies the correct progress per the rules:

```
Progress per rank (ticks per hit):
  Troublesome:  12 ticks (3 boxes)
  Dangerous:     8 ticks (2 boxes)
  Formidable:    4 ticks (1 box)
  Extreme:       2 ticks (half box)
  Epic:          1 tick  (quarter box)

Move: Strike
  Strong hit → mark progress per foe rank (above)
  Weak hit   → mark progress per foe rank, Pay the Price (foe retaliates)
  Miss       → no progress, Pay the Price

Move: Clash
  Strong hit → mark progress per foe rank
  Weak hit   → mark progress per foe rank, but choose: lose initiative or Pay the Price
  Miss       → no progress, Pay the Price

Move: Reach a Waypoint
  Strong/weak hit → mark progress on active journey track

Move: Develop Your Relationship
  Strong/weak hit → mark progress on connection track
```

The app surfaces a non-intrusive toast notification in the IC panel:
`⚔ Progress marked — Hollow Grove [████░░░░░░] 4/10`

> **System prompt rule:** Claude never announces progress marks and never tells the player to mark progress. The app owns this entirely.

### 8.2 Vow Progress — Player-Judged

Vow progress is intentionally subjective in Ironsworn — the player decides when a moment feels like meaningful progress. When Claude signals `sceneEnd: true`, the app prompts:

```
╔══════════════════════════════════════════════════╗
║  Did this scene represent progress toward a vow? ║
╠══════════════════════════════════════════════════╣
║  Slay the Hollow King [Extreme — 6/10]           ║
║  [ +1 ] [ +2 ] [ +3 ] [ Skip ]                  ║
║                                                  ║
║  Find Mira's Brother  [Dangerous — 2/8]          ║
║  [ +1 ] [ +2 ] [ +3 ] [ Skip ]                  ║
╚══════════════════════════════════════════════════╝
```

### 8.3 Combat Track Lifecycle

- **Creation:** When `narrativeFlags.combatStarted: true`, app auto-creates a combat progress track with the active foe's rank.
- **Marking:** Auto-marked by `ProgressEngine` on Strike, Clash, or other combat moves.
- **Completion prompt:** When progress track is high enough to reasonably attempt End the Fight (suggested: 6+/10 for most ranks), the app surfaces an option: *"End the Fight?"* with a roll button. Player chooses when to attempt it.
- **Closure:** When `narrativeFlags.combatEnded: true` or End the Fight succeeds, the track is marked complete.

### 8.4 Progress Track UI (OOC Panel)

All active tracks visible at all times: vows, journeys, combat (when active), connections. Each shows:
- Name and rank
- Visual progress as a 10-box grid with tick marks
- Manual +/- for edge cases or corrections
- "Fulfill" button (for vows) / "Complete" button (for journeys/fights) when progress is sufficient

---

## 9. Monetization

### 9.1 Pricing

| Tier | Details |
|---|---|
| Free | 1 active campaign, 15 exchanges/day, built-in foes only |
| **IronMind Pro — $7.99/month** | Unlimited campaigns, unlimited exchanges, custom foe generator, NPC tracker, campaign export |

**Why exchanges/day instead of sessions/month:** "Session" is ambiguous and hard to define programmatically. Daily exchange limit is simple to enforce, easy for the user to understand, and resets naturally.

### 9.2 Unit Economics

| Metric | Value |
|---|---|
| Monthly revenue per Pro user | $7.99 |
| API cost — heavy user (200 exchanges/month) | ~$1.20 |
| API cost — moderate user (80 exchanges/month) | ~$0.50 |
| Gross margin per user | $6.79 – $7.49 |
| Break-even (hosting + Stripe fees ~$30/month) | ~5 paying users |
| 100 users revenue | ~$770/month net |
| 200 users revenue | ~$1,310/month net |

### 9.3 Usage Tracking

`UsageTrackingMiddleware` logs every API call to `ApiUsageLog` with input/output token counts. Monthly aggregation per user updates `Users.TokensUsedMonth`. This enables:

- Free tier enforcement (daily exchange cap)
- Cost monitoring dashboards
- Drift detection trending (how often does `StateParser` override Claude?)

---

## 10. Development Phases

| Phase | Scope | Timeline |
|---|---|---|
| **Phase 1 — Core loop** | Character creation, IC chat with Claude, dice UI, health/spirit/supply/momentum tracking. Hardcoded test character, no persistence. Move detection for Strike, Face Danger, Secure an Advantage. Prove the core experience is fun. | 3–4 weeks |
| **Phase 2 — Persistence & rules** | User accounts (ASP.NET Identity), campaign save/resume, full move list in MoveDetector, journal summary system, vow/progress tracks, bond tracking. | 3–4 weeks |
| **Phase 3 — OOC Toolbox** | Foe generator, oracle roller, move reference panel, NPC tracker, campaign journal viewer, character sheet editor. | 2–3 weeks |
| **Phase 4 — Monetization & launch** | Stripe integration, usage tracking, free tier enforcement, Pro unlock. Landing page. Soft launch on r/Ironsworn and Discord. | 1–2 weeks |

**Total estimated solo dev time: 9–13 weeks to a chargeable product.**

### 10.1 Phase 1 Deliverables (Detailed)

Phase 1 is the proof of concept. If the core loop isn't fun, nothing else matters.

```
Must have:
  ✓ React frontend with IC chat panel (single panel, no OOC yet)
  ✓ ASP.NET Core API with GameController
  ✓ ClaudeService calling Anthropic API with system prompt
  ✓ ContextBuilder assembling character state + messages
  ✓ StateParser extracting and validating JSON state block
  ✓ DiceOverlay with d6 + 2d10 roll UI
  ✓ Health, Spirit, Supply, Momentum displayed and updated
  ✓ 3 moves implemented in MoveDetector: Strike, Face Danger, Secure an Advantage
  ✓ ProgressEngine auto-marking combat progress
  ✓ Streaming response rendering

Do not build:
  ✗ User accounts
  ✗ Campaign persistence (in-memory only, lost on reload — that's fine)
  ✗ OOC panel
  ✗ Foe generator
  ✗ Oracle roller
  ✗ Payments
```

---

## 11. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Claude prompt drift over long campaigns | Journal summary bounds context. `StateParser` validates every response. App overrides incorrect outcomes. Drift logged for monitoring. |
| Claude stops producing valid JSON | Fallback: retry once with a targeted prompt. If still malformed, app resolves state from move + outcome alone and logs error. |
| API cost overrun from heavy users | Per-user token tracking via `ApiUsageLog`. Daily exchange cap on free tier. Alert threshold for Pro users exceeding 500 exchanges/month. |
| Anthropic API outage or rate limiting | Graceful error in IC panel: "The mists obscure your path... (service temporarily unavailable, retrying)." Exponential backoff with 3 retries. |
| Licensing ambiguity | Build on CC BY SRD content only. Clear attribution in footer: "Based on Ironsworn by Shawn Tomkin." Legal review before launch. |
| Scope creep | Ironsworn only for v1. Hard scope freeze until paying customers exist. No Starforged, no Delve, no 5e. |
| Low discoverability | Target r/Ironsworn (30k members), r/Solo_Roleplaying, Ironsworn Discord, solo RPG content creators. Demo video showing progress tracking working correctly = primary marketing asset. |
| Player tries to bypass move system | System prompt instructs Claude to defer to app. Even if player writes "I kill the dragon," Claude responds narratively and signals `rollRequired` for the appropriate move. |

---

## 12. Future Scope (Post-Launch)

- Ironsworn: Starforged — same architecture, sci-fi skin, uses same CC BY licensed reference guide
- Ironsworn: Delve — dungeon delving moves and theme/domain system
- Sundered Isles — nautical expansion, same engine
- Campaign export — full journal as formatted PDF or markdown
- Voice input — speech-to-text for player actions, speak to your GM
- Simple hex/region map tied to journey tracks
- Multiplayer co-op — two players, shared campaign state, turn-based
- Mobile app (React Native or PWA) — the IC/OOC drawer pattern already suits mobile
- Community bestiary — share custom foes publicly

> **v1 ships Ironsworn only. Everything above is locked until there are paying customers.**
