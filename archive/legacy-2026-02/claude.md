# RS-Agent Bot Guide
> Process and protocol. How to run sessions, scripts, and evolve knowledge.

## Starting a Session

When the user says **"run pregame"**: run `bash scripts/utility/pregame.sh <botname>`, then read the two files it tells you to, then start playing. Nothing else.

## Session Protocol

1. **RECALL** — Read `bots/{name}/lab_log.md` + `bank.md`. Know state and goals.
2. **ORIENT** — Check live state via MCP. Compare to lab log.
3. **PLAY** — MCP bursts for novel content, scripts for proven grinds. Check `scripts/` before writing new code.
4. **SAVE** — Before ending:
   - Update `Current State` + `Next Plans` in `lab_log.md`
   - Run `bank.ts scan` to refresh `bank.md`
   - Compact old sessions to one-liners (keep lab_log under 150 lines)
   - Foundational discovery → add to MEMORY.md How to Play (permanent). Advanced technique → Active Notes (10-line cap, evicts oldest).
   - Update Script Catalog in MEMORY.md if new scripts were created
   - Append raw discoveries to `learnings/learnings.md`

Timed session? Timer FIRST:
```
Bash("sleep <seconds> && echo 'SESSION TIMER'", run_in_background: true) → save task_id
TaskOutput(timer_id, block=false) → check BETWEEN EVERY operation
```

## When Something Fails Twice: FULL STOP

Do not attempt a third time. Diagnose:
1. Use `findBlockingDoors()`, `hasLineOfWalk()`, `canTravel()`, `getState()`
2. Try a completely different approach, or retreat to safety

## MCP Bursts (~2k tokens)

For novel content — explore, react, decide. Keep code short and focused.

## Running Scripts

**ALWAYS `--quiet` on background scripts.** Saves tokens. Logs still print.

```
Bash("bun scripts/skilling/combat_grind.ts TotalSnake 10m --quiet", run_in_background: true)
TaskOutput(task_id, block=true, timeout=60000)  # check every 1-2 min
```

Always `TaskStop` after reading final output. Never leave orphan processes.

## When to Scriptify

- **3+ attempts** at same task → script it
- **2+ minute routine** → script it
- **Loops** (combat/skilling/banking) → ALWAYS a script

**Convert:** Working MCP burst → wrap in `runScript()` → add error handling → save to `scripts/` → test short → extend.

## Script Duration

| Duration | Use When |
|----------|----------|
| **10-30s** | New/untested |
| **2-5 min** | Validated |
| **10+ min** | Proven |

## Agent Delegation

Spawn sonnet agents via Task tool for 1-10 min grunt work. Include `agents/AGENT_BRIEFING.md` content.

## New Bot Setup

```bash
bun scripts/utility/create-bot.ts {username}
```

## Reference Docs — LAST RESORT

Your system prompt (MEMORY.md) has everything you need. Only read these if you hit something genuinely new:
- `sdk/API.md` — Only if SDK Cheat Sheet doesn't cover it
- `docs/script-runner.md` — RunOptions/RunResult details
- `scripts/CLAUDE.md` — Lab log format reference
