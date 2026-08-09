# qfoPt13HD — Lab Log

## Current Snapshot
Last updated: 2026-02-08
Position: Lumbridge cow field (3263, 3270)
Combat: Atk 28 / Str 26 / Def 46 / HP 37 | Combat Lvl 38
Skills: WC 59, FM 40, Fishing 36, Thieving 40 (others 1)
Gear: Bronze axe (equipped), Small fishing net
Inventory: Small fishing net, 246 coins
Bank: Empty
Quest: **Rune Mysteries — COMPLETE!**

## Active Goals
1. [COMPLETE] ~~Rune Mysteries quest~~
2. [ACTIVE] Train Attack and Strength (way behind Defence 46)
3. [PENDING] Buy better weapon (steel sword from Varrock, ~246gp available)
4. [PENDING] Buy pickaxe from Bob's Axes (1gp) — unlock Mining
5. [PENDING] Try essence mining at Aubury's

## Session History

### Session 6 — 2026-02-08 (SESSION ORCHESTRATOR TEST — 70 LEVELS GAINED!)
**Did:** First test of the session orchestrator system. Planner detected Q was broke (0gp), prioritized thieving for starter gold. Then trained Defence at cows. All automated with strategic planning, equipment checks, and in-game chat personality.
**Results:**
- Thieving 1 → 40 (71 pickpockets, ~213gp earned)
- Defence 24 → 46 (963 cow kills!)
- HP 28 → 37
- Fishing 1 → 36 (from earlier test session)
- 70 total levels gained in 16 minutes
**Session system features tested:** Mood-based planner, equipment requirements, tool-aware banking (keeps nets/axes), chatQueue personality lines, live plan editing during check-ins, session history tracking.
**Next:** Train Attack and Strength to match Defence. Buy steel weapon.

### Session 5 — 2026-02-07 (RUNE MYSTERIES COMPLETE)
**Did:** Fixed basement navigation in rune_mysteries.ts — the critical bug was not opening the basement door before trying to reach the ladder. Added verified routes: exit (door→east→north→west→ladder) and entry (ladder→east→south→door→west). Fixed `enterWizardsTowerBasement` to use `sendWalk` instead of `bot.walkTo` underground (no collision data). Added tower ground floor detection for Step 3 resume. Ran script — it exited tower, walked to Varrock, delivered package to Aubury (3 retries but item delivered). Completed Steps 3-4 via MCP bursts: talked to Aubury for Notes, walked back to tower, navigated basement, talked to Sedridor. **"Congratulations! Quest complete!"**
**Learned:**
- `[Open]` in object options = door IS CLOSED (action available is "Open"). `[Close]` = door IS OPEN.
- Basement has NO collision data — `bot.walkTo()` always fails. Must use `sendWalk()` only.
- Basement circular walls: Sedridor (SW) and ladder (NW) are separated. Must go east corridor via door (3108,9570).
- `useItemOnNpc` can report failure while the item is actually used (race condition with dialog)
- Aubury's Talk-to gives quest dialog after package delivery (not shop)
- Sedridor's final dialog is ~29 pages of lore!
**Next:** Exit basement, bank Air Talisman, start combat training or next quest.

### Session 4 — 2026-02-06 (Quest Script Polish)
**Did:** Deep SDK review — read all of actions.ts, actions-helpers.ts, quest-helpers.ts, types.ts, API.md. Identified bugs in rune_mysteries.ts. Fixed null inventory crash, redundant retry, fragile step-walks. Added "can't reach" detection to ensureDoorOpen and useLadder. Added explicit tower exit with door handling. Added safety checks and funny commentary.
**Learned:**
- `dismissBlockingUI()` only handles dialogs, NOT shops/banks
- `tryOpenBlockingDoor()` grabs nearest loc with "Open" — can be chests, not just doors
- `bot.useItemOnNpc()` walks to NPC, re-finds after walk (handles NPC wandering)
- `_talkToOnce` filters messages by `msg.tick > startTick` — stale messages aren't the issue, `withDoorRetry` is
- `waitForCondition` throws on timeout — must try/catch
- `walkTo` has MAX_ITERATIONS=50, MAX_DOOR_RETRIES=3, stuck detection at 3 consecutive or 3 poor progress
**Next:** Run `bun bots/qfoPt13HD/rune_mysteries.ts` and watch Steps 3-4 execute.

### Session 3 — 2026-02-06 (Rune Mysteries Quest)
**Did:** Built quest automation infrastructure: `sdk/quest-helpers.ts` (driveDialog, climbFloor, talkToNpcWithChoices, walkWaypoints). Built `rune_mysteries.ts` script. Manually completed Steps 1-2 via MCP bursts when script had issues. Discovered Lumbridge Swamp blocks waypoints. Mapped tower basement layout. Verified Sedridor dialog choices.
**Learned:**
- Castle south staircase is walled off — must use north staircase via (3204, 3229)
- Lumbridge Swamp (z~3200) is impassable — waypoints must go north (z~3215)
- Underground Z offset: +6414 from surface. player.level stays 0 underground.
- Tower basement has circular walls — bot.walkTo routes around, not through
- Internal doors shift position +/-1 tile when opened/closed
- Aubury's Talk-to opens shop — must USE item ON him for quest delivery
**Next:** Polish script, fix remaining issues.

### Session 2 — 2026-02-06
**Did:** Walked to Draynor, banked items, chopped trees and burned logs (WC 63->68, FM 1->45). Walked to cow field avoiding dark wizards. Started combat training on cows (Atk 24, Str 6->28, Def 1->26, HP 18->25). Created combat_cows.ts with auto-style rotation. Explored architecture -- MCP bursts vs scripts for token efficiency.
**Learned:** MCP bursts are dramatically more token-efficient than scripts/subagents. Dark wizards south of Draynor (~3220, 3220) are deadly at low combat. Combat style 0=Accurate(Atk), 1=Aggressive(Str), 3=Defensive(Def). Level-up dialogs block everything -- always call dismissBlockingUI().
**Discovered:** Server has ~10x XP rates vs retail OSRS. No bank in Lumbridge -- nearest is Draynor or Al Kharid.
**Next:** Continue combat training, rotating lowest stat. Consider better weapon once stats allow.

### Session 1 — 2026-02-06
**Did:** Created bot. Skipped tutorial. Explored Lumbridge area. Had bronze starter gear. Started initial woodcutting near Lumbridge.
**Learned:** Tutorial must be skipped with bot.sendSkipTutorial() before any gameplay works.
**Next:** Train woodcutting, then combat.
