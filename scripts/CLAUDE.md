# Script Methodology

## Core Principles

1. **Fail Fast** — Short timeouts first, extend as confidence builds.
2. **Inspectable Runs** — Output must answer: what happened, why it failed, what to improve.
3. **Autonomous Testing** — Scripts aren't done until they run successfully. Write → run → observe → fix → repeat.
4. **One change at a time** — Easier to attribute improvements/regressions.

## Iteration Cycle

```
Define Goal → Write Script → Run (short timeout) → Analyze Output → Record in lab_log → Fix → Repeat
```

## Script Structure

```typescript
import { runScript } from '../../sdk/runner';

await runScript(async (ctx) => {
  const { bot, sdk, log } = ctx;
  // ctx.bot = high-level actions | ctx.sdk = low-level SDK | ctx.log = captured logging

  while (/* goal not met */) {
    await bot.dismissBlockingUI();
    // ... your logic
  }
  log('Done!');
}, { timeout: 2 * 60_000 });
```

Runner resolves credentials: `bun scripts/category/script.ts <botname>` → loads `bots/{botname}/bot.env`.

## Timeouts

| Duration | Use When |
|----------|----------|
| **1-2m** | New/untested/debugging |
| **5m** | Validated approach |
| **10m+** | Proven strategy |

## Lab Log Format

Each script folder gets a `lab_log.md`. Record: **Outcome** (success/fail/stall), **Duration**, **What Happened**, **Root Cause** (if failed), **Fix Applied**. After 5+ cycles, add a **Learnings** section (Strategic Findings, Process Reflections, SDK Issues).

## Reference

- **Full RunOptions/RunResult API:** `docs/script-runner.md`
- **Best practices & common pitfalls:** `scripts/script_best_practices.md`
- **SDK methods:** `sdk/API.md`
