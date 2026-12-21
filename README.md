<p align="center">
  <img src="docs/ironmind-banner.png" alt="IronMind" width="776">
</p>

**An AI game master for solo [Ironsworn](https://tomkinpress.com/) campaigns that never cheats on the rules.**

General-purpose chatbots make capable storytellers but poor game masters. They drift on rules, forget what happened three sessions ago, and narrate outcomes without ever rolling the dice. IronMind splits the job in two:

> **The app owns the numbers. Claude owns the prose.**

The server rolls the dice, enforces the moves, tracks every stat and progress box, and remembers the campaign. Claude only narrates what the dice already decided, and it is never trusted as a source of mechanical truth.

![A turn in IronMind: the player rolls Gather Information, gets a miss, the app rolls Pay the Price on the oracle, and Claude narrates the consequence](docs/screenshot-play.png)

*A miss on Gather Information. The app rolled the dice and the Pay the Price oracle; Claude only narrated the result. Stats and momentum sit along the top, move categories and tool panels along the bottom.*

## Features

- **Rules-enforced play.** A move detector spots when an action triggers an Ironsworn move. The app surfaces the roll (1d6 action die + 2d10 challenge dice, with stat, adds and momentum), and Claude narrates the strong hit, weak hit, miss or match it is given.
- **Validated AI output.** Claude ends every reply with a structured JSON state block. The server parses it, clamps it to legal ranges, checks it against the roll it already knows, and overrides and logs any drift.
- **Automatic progress.** Combat, journey, vow and connection tracks are marked by the app from the move and outcome. No missed progress marks.
- **Long-campaign memory.** A rolling journal summary (generated with Claude Haiku) plus recent messages keeps context coherent and token cost bounded, with prompt caching on the static context.
- **Streaming narration.** Responses stream in over server-sent events, so the player reads as Claude writes.
- **Full solo toolkit.** Character creation wizard with world truths and assets, oracle tables and "Ask the Oracle", move palette, combat panel, threats, Ironsworn: Delve sites with denizen matrix, bonds, journal and notes, and a campaign map.
- **Slash commands.** `/combat` to start or end a fight, `/oracle` to roll a table, `/ask` to ask the oracle, typed straight into the chat.
- **Chronicles showcase.** Players can publish a campaign as a public chronicle, with snapshots of the character, stats and map.
- **Accounts and usage limits.** JWT auth with refresh tokens, BCrypt hashing, password reset by email, login throttling, rate limiting, per-user token tracking, a daily free-tier exchange cap, and an admin panel.

## Tech stack

| Layer | Technology |
| --- | --- |
| Backend | ASP.NET Core Web API on .NET 10 (C#) |
| Frontend | React 19 + TypeScript, built with Vite |
| Database | PostgreSQL via Npgsql and Dapper, migrations with DbUp |
| AI | Anthropic Messages API: Claude Sonnet 4.6 by default, Opus selectable, Haiku 4.5 for journal summaries |
| Auth | JWT bearer tokens + refresh tokens, BCrypt |
| Other | Serilog logging, MailKit email, Docker |

## How a turn works

```
Player types an action
  → MoveDetector: does this trigger a move?
      yes → the client shows the roll; DiceService rolls; outcome is fixed
  → ContextBuilder assembles character, tracks, NPCs, journal summary and recent messages
  → ClaudeService streams the narration for that exact outcome
  → StateParser extracts and validates the JSON state block
  → ProgressEngine marks progress from the move and outcome
  → State is saved; the client gets the prose plus a state diff
```

## Project layout

```
data/                     Moves and oracle tables (Ironsworn + Delve) as JSON
docs/                     Design document and feature plans
src/IronMind.Api/         ASP.NET Core API
  Controllers/            Auth, Campaigns, Game, Oracles, Showcase, Admin
  Services/               ClaudeService, ContextBuilder, MoveDetector, DiceService,
                          StateParser, ProgressEngine, JournalService, ...
  Repositories/           Dapper data access
  Scripts/                Numbered SQL migrations, run by DbUp on startup
src/ironmind-client/      React + TypeScript front end
```

## Running locally

**Requirements:** .NET 10 SDK, Node.js 22, PostgreSQL, and an [Anthropic API key](https://console.anthropic.com/).

1. Start PostgreSQL. The default connection string in `appsettings.json` expects `localhost`, user `postgres`, password `postgres`. The database is created and migrated automatically on startup.
2. Set your Anthropic API key with .NET user secrets:

   ```bash
   cd src/IronMind.Api
   dotnet user-secrets set "Anthropic:ApiKey" "<your key>"
   ```

3. Install the front-end packages:

   ```bash
   cd src/ironmind-client
   npm install
   ```

4. Run the API. The SPA proxy starts the Vite dev server for you:

   ```bash
   dotnet run --project src/IronMind.Api --launch-profile http
   ```

   The API listens on `http://localhost:5233` and the app on `http://localhost:5173`.

Password-reset email is optional: without an `Email` section (`SmtpHost`, `SmtpPort`, `SmtpUser`, `SmtpPassword`, `FromAddress`) emails are skipped and logged.

## Docker

The Dockerfile builds the React app and the API into one image that serves both on port 8080:

```bash
docker build -t ironmind .
docker run -p 8080:8080 \
  -e ConnectionStrings__Default="Host=...;Database=ironmind;Username=...;Password=..." \
  -e Anthropic__ApiKey="<your key>" \
  -e Jwt__Key="<a random secret of at least 32 characters>" \
  ironmind
```

Always set your own `Jwt__Key` in production; the one in `appsettings.json` is a development placeholder.

## Credits and licence

This work is based on [Ironsworn](https://www.ironswornrpg.com/) and Ironsworn: Delve, created by Shawn Tomkin, and licensed for use under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/). IronMind builds only on the CC BY reference content (moves, oracles and core rules); full rulebook prose is not reproduced. IronMind is an independent project and is not affiliated with Tomkin Press.
