# Script Runner Reference

## runScript()

```typescript
import { runScript } from '../sdk/runner';

await runScript(async (ctx) => {
  const { bot, sdk, log, warn, error } = ctx;
  // ... your logic
}, options);
```

## ScriptContext

| Property | Description |
|----------|-------------|
| `bot` | BotActions instance (high-level: chopTree, walkTo, attackNpc, openBank, etc.) |
| `sdk` | BotSDK instance (low-level: getState, sendWalk, findNearbyNpc, etc.) |
| `log` | Captured logging (like console.log) |
| `warn` | Captured warnings |
| `error` | Captured errors |

## RunOptions

| Option | Default | Description |
|--------|---------|-------------|
| `timeout` | none | Overall timeout in ms |
| `autoConnect` | true | Connect if not connected |
| `disconnectAfter` | false | Disconnect when done |
| `connection` | auto | Use existing `{ bot, sdk }` connection |
| `printState` | true | Print world state after execution |

## RunResult

```typescript
interface RunResult {
  success: boolean;
  result?: any;           // Return value from script
  error?: Error;          // If failed
  duration: number;       // Total ms
  logs: LogEntry[];       // Captured logs
  finalState: BotWorldState;
}
```

## Credential Resolution

The runner resolves bot credentials in this order:
1. CLI arg: `bun script.ts <botname>` → loads `bots/{botname}/bot.env`
2. Sibling `bot.env` in same folder as script
3. Explicit: `bun --env-file=bots/{name}/bot.env script.ts`

## Global-First Scripts

Always prefer global scripts. Every script works with `bun scripts/category/name.ts {botname}`. Bot folders hold only credentials and logs.

```bash
bun scripts/skilling/rune_essence.ts Snakegame00
bun scripts/skilling/combat_grind.ts snake0 "dark wizard" 10 --bury --style=balanced
bun scripts/travel/walk_to.ts snake0 draynor-bank
bun scripts/utility/drop_trade.ts Snakegame00 qfoPt13HD "Rune essence" all
```
