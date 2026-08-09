# Lab Log: snake0

## Current Snapshot
Last updated: 2026-02-09
Position: Wizards' Tower basement (3102, 9570)
Combat: Atk61/Str61/Def61/HP61/Prayer26 | Combat 73
Skills: Thief65, Fish54, all others 1
Gear: Mithril scimitar (equipped)
Coins: 21 (on hand)
Inventory: Coins, Air Talisman
Bank: See bank.md (19 items incl 6 cowhides, bronze axe, starter gear, runes)
Quests: Rune Mysteries COMPLETE

## Goals
1. ~~Buy a real weapon~~ DONE
2. ~~Push melee to 60+~~ DONE — all stats 61
3. Get basic tools: net, tinderbox, pickaxe (need GP first — thieve or sell hides)
4. ~~Rune Mysteries quest~~ DONE — Runecrafting unlocked, Air Talisman
5. Earn GP — sell cowhides or thieve
6. Upgrade weapon (adamant or rune scimitar)
7. Mine rune essence (Sedridor/Aubury teleport now available)

## Session 1 — 2026-02-08 (orchestrator, ~70 min active)
Fishing 1→54 (88 fish, 4 bank trips at Draynor). Attack 1→51 on chickens (but combat style bug meant ALL xp went to Attack — Str/Def stayed 1). Thieving 1→44 (~309gp). Died to cows with Def 1. Lost most gear.

**Critical bug found**: `sendSetCombatStyle(3)` silently fails on unarmed (only has styles 0-2). Fixed: `findStyleForSkill()` now reads `combatStyle.styles[].trainedSkill` dynamically.

## Session 2 — 2026-02-09 (orchestrator, ~70 min active)
With combat style fix: Def 1→45 (150 chickens, 20min), Str 1→52 (377 chickens, 20min). Auto-switching between Atk/Str/Def worked perfectly. Cows: all melee balanced to 54. Fishing/WC skipped (no net, no money). WebSocket disconnect mid-session but auto-reconnected.

**Fixes applied**: combat style dynamic lookup, gate retry filters to gate/door/fence only, lumbridge_trees coord updated.

## Session 3 — 2026-02-09 (orchestrator + MCP bursts)
**Orchestrator phase** (~20 min, 2 sessions): Thieving 59→65 (+6 levels, ~468gp earned). Str56→57, HP55→56 from brief cow combat. Tested V3 control plane — directives and live_state.json work, but sub-agents too expensive (25k tokens each for simple reads). Barbarian Village nav failed (Lumbridge Castle wall pathfinder bug).

**MCP burst phase** (~20 min): Traveled to Al-Kharid through toll gate (10gp), bought **mithril scimitar** (1040gp) from Zeke's shop. Struggled to path back through toll gate (paid 3x tolls before getting through). Killed 17 cows with new scimitar — Atk55→56, Def56→58, HP56→57. Picked up and buried 6 bones — Prayer 1→7. Combat level 63→66.

**Key learnings**:
- Toll gate: interact with gate from east side, game auto-walks through after toll dialog. Don't send manual walk commands.
- `sendUseItem(slot, opIndex)` for bones — must pass bury opIndex from `optionsWithIndex`, default option 1 happens to be correct for Bury.
- Mithril scimitar is huge upgrade: ~10 kills/min vs much slower with bronze axe.

## Session 4 — 2026-02-09 (pure MCP bursts, ~10 min)
Post-cleanup test session. All melee stats 56-58 → balanced to 58/58/58. Prayer 7→13 from burying cow bones. HP→58, CB 66→68. Killed ~28 cows total with mithril scimitar. Banked 6 cowhides + junk at Draynor. Inventory clean.

**Banking note**: `sdk.sendBankDeposit()` silently fails — use `bot.depositItem()` instead (high-level method works correctly). Bank quantities show as `undefined` in state — created `bank.md` to track manually.

**Learnings**: `bot.walkTo()` handles long pathfinding well (Lumbridge→Draynor in one call). `bot.openBank()` + `bot.depositItem(/pattern/i, -1)` is the reliable banking combo.

## Session 5 — 2026-02-09 (MCP bursts → script, ~10 min)
MCP bursts first: 42 cow kills, got all melee from 58→59, Prayer 13→21. Then upgraded `combat_cows.ts` script: added dynamic combat style lookup (weapon-independent), bone burying with correct opIndex, `/^cow$/i` regex, CLI duration arg. Ran script for 7min: 48 kills, 17 bones buried. All melee 59→61, Prayer 21→26, CB 69→73. Goal #2 (60+ melee) complete.

**Script improvements**: `combat_cows.ts` now properly rotates styles via `combatStyle.styles[].trainedSkill` instead of hardcoded indices, buries bones between kills for free Prayer XP, accepts `Xm` CLI arg for duration.

## Session 6 — 2026-02-09 (script + MCP debugging, ~18 min)
**Rune Mysteries quest COMPLETE.** Ran quest script — failed at Lumbridge Castle doors (ensureDoorOpen too slow, doors close before walk). MCP-diagnosed the issue: need to walk adjacent → open door → immediately sendWalk through (<1s gap). Fixed `enterCastleToStaircase` in script. Also fixed `useLadder` — was over-detecting "can't reach" messages from stale sendWalk commands; simplified to pure MOVE_OPCLICK + Z wait.

Script ran steps 2-3 successfully: walked to Wizards' Tower, talked to Sedridor (got Research Package), walked to Varrock, delivered to Aubury (got Notes), walked back. Timed out on step 4 entry (5min global timeout too tight for all the walking). Finished final step via MCP burst — talked to Sedridor, quest complete.

**Key learning: MOVE_OPCLICK is fundamental.** `sendInteractLoc`/`sendInteractNpc` auto-walk to target and perform action. Don't manually path to objects. "Can't reach" = door/gate in the way → open it, retry. This simplifies ALL navigation code.

**Script bugs to still fix**: `exitWizardsTowerBasement` still uses old `ensureDoorOpen` (worked but slow), quest script timeout should be 8-10 min not 5.
