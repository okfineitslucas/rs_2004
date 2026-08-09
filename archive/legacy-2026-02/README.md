# Legacy archive — February 2026

Everything here is **history, not code**. It does not compile against the
current SDK, it is not maintained, and nothing in the live tree imports it.
It is kept because it is worth reading and worth mining.

This is the output of ~15 agent sessions between 6 and 21 February 2026, run
against the SDK as it existed then. In August 2026 the project re-forked onto
current upstream, which had moved substantially in the interim.

## Don't run any of this

Legacy scripts were written against the Feb 2026 SDK. Known renames:

| Legacy | Current |
|---|---|
| `bot.attackNpc(target)` | `bot.attack(target)` |
| `bot.castSpellOnNpc(target, spell)` | `bot.castSpell(target, spell)` |

The result contracts changed too — `reachable` on nearby entities,
`state.opFeedback` for server rejections — so porting is a rewrite with a live
bot, not a find-and-replace. See `PATCHES.md` at the repo root.

## What's in here

| Path | What it is | Worth mining for |
|---|---|---|
| `bots/` | 7 legacy accounts. `TotalSnake` was the main — CB79, Magic 67, Thieving 84, 3 quests | `TotalSnake/strategy_codex.md` — an agent theorising about its own long game. Genuinely interesting. |
| `scripts/skilling/`, `scripts/travel/` | Gen-2: parameterized, CLI-flag driven | `combat_grind.ts` — the best thing built here. The reference to port first. |
| `scripts/quests/` | Rune Mysteries, Restless Ghost, Cook's Assistant | Route data and dialog sequences. The map knowledge is still true. |
| `scripts/<skill>/` | Gen-1: 17 hardcoded single-purpose scripts | Coordinates and gotchas in the header comments. |
| `scripts/*/lab_log.md` | 3,826 lines of debugging diaries | Failure modes worth not rediscovering. |
| `learnings/` | 2,450 lines of topic notes | Superseded where upstream has the same topic. Unique: `progression.md`, `quests.md`, `world_map.md`, `server_features.md`, `actions.md`. |
| `game-data/routes.ts` | Verified multi-waypoint journeys | Still accurate if the map hasn't changed. |
| `sdk/*-helpers.ts` | `bankRun`, `driveDialog`, `climbFloor`, `walkWaypoints` | Check against the current SDK first — some are now redundant. |
| `claude.md`, `docs/`, `agents/` | The old agent protocol | Mostly a cautionary tale; see below. |

## Already carried forward

Don't re-port these — they're live:

- `game-data/locations.ts` → repo root. Verified coordinates plus the
  `ENCLOSURES` bounds/gate model. Kept because upstream's generated `wiki/`
  still has empty `## Locations` sections.
- Session 14–15 magic auto-cast findings → `learnings/magic.md`.

## The cautionary tale

The old `claude.md` told the agent *"your system prompt (MEMORY.md) has
everything you need"* and `scripts/utility/pregame.sh` opened with
*"YOU KNOW HOW TO PLAY. DO NOT READ DOCS."*

`MEMORY.md` never existed in the repo — it lived in that agent's system prompt.
So the written protocol forbade reading the docs and pointed at a file that
wasn't there. Every session's knowledge was routed into a file the next session
couldn't open.

That is the specific failure this rebuild exists to prevent: **nothing
load-bearing lives outside the repo.**
