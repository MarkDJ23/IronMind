# ironmind-client

The React + TypeScript front end for IronMind, built with Vite.

See the [main README](../../README.md) for what IronMind is and how to run it. In development the API starts this app for you through the SPA proxy; to run it on its own:

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check and build to dist/
npm run lint
```

- `src/components/`: chat feed, dice and roll UI, character, progress, combat, oracle, map, journal, showcase and admin panels
- `src/services/`: API client, auth, slash commands, showcase, browser-side map storage
- `src/data/`: assets, move outcomes and world truths
- `src/types/game.ts`: shared game types
