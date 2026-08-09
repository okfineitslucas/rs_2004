# Lab Log: snektest

## Session 1 — 2026-02-07

### Quest: Rune Mysteries — COMPLETE

**Timeline:**
- Created bot, skipped tutorial. Spawned at Lumbridge (3222, 3222)
- **Step 1 (Duke Horacio):** Script failed — pathfinder routes OUTSIDE castle walls. Fixed by adding castle interior navigation via `castleWalkThrough()` helper. Completed step manually via MCP.
- **Step 2 (Wizards Tower → Sedridor):** Script walked to tower but 60s budget too tight. Bot arrived at tower, entered basement, talked to Sedridor (28 pages). Air Talisman consumed but Research Package not received — dialog choices may have gone wrong. Re-talked manually to get Research Package.
- **Step 3 (Aubury Delivery):** Walk to Varrock budget timed out (150s). Bot made it to Aubury. Script stalled on `sendUseItemOnNpc` — needed better dialog wait handling. Completed manually via MCP. Got Research Notes.
- **Step 4 (Return to Sedridor):** Walk budget timed out twice at same spot (~3159, 3217). Third run started already at tower — completed in 52s. Quest complete!

### Script Fixes Applied
1. **Castle navigation:** Added `enterCastleToStaircase()`, `exitCastleFromStaircase()`, `castleWalkThrough()`, `resetToLumbridge()` helpers
2. **Walk budgets:** All increased to 300s for cross-map walks
3. **Aubury delivery:** Added `waitForCondition` after `sendUseItemOnNpc`, immediate dialog driving
4. **Quest complete screen:** Now stays visible for 60 seconds before closing
5. **Routes:** Added extra waypoints near (3160, 3218) to avoid potential stuck spot

### Current State
- Position: Varrock East Bank (3253, 3420)
- Inventory: Air Talisman + starter gear (Bronze axe, Tinderbox, etc.)
- Quest: Rune Mysteries COMPLETE
- Runecrafting: Unlocked
- All skills level 1 (fresh bot, quest-only so far)

### Mining Run — 30 min Rune Essence
- Drop traded bronze pickaxe from qfoPt13HD (bank withdraw broken, creative fix!)
- 13 trips, 342 essence, Mining 1 → 53 (42,750 XP)
- Rate: 684 essence/hr
- Trip time improved from ~188s (Mining 1) to ~137s (Mining 50+) as level increased
- All essence banked at Varrock East Bank

### Current State
- Position: Varrock East Bank (3253, 3420)
- Equipment: Bronze pickaxe wielded
- Mining: 53 (42,750 XP)
- Bank: 342 rune essence + starter gear + Air Talisman
- Quest: Rune Mysteries COMPLETE

## Session 2 — 2026-02-08 (First Orchestrator Sessions)

### Session 2a — 45 min (aborted early due to bugs)
- Started at Wizards Tower basement, escaped via `walk_to_varrock_bank.ts`
- Woodcutting: WC 1→49 (trees near Lumbridge)
- **Spider killed snektest** (HP 1, no weapon equipped, no food)
- Recovered all dropped items at death spot
- Thieving: 37 (pickpocketed ~300 men)
- Died AGAIN from pickpocket stun damage (no HP check)
- Lost progress, respawned Lumbridge

**Bugs found:** No HP safety in thieving, no weapon equip before combat, activities were disconnected/random

### Session 2b — 30 min (fixes applied, much better)
- Fixed: weapon equip before combat, HP safety in thieving, strategic sequencing
- Thieving: SKIPPED (gate at (3236,3287) blocked path to Lumbridge men)
- Chickens (Def training): 222 kills, Def 1→33
- Cows (Str training): 306 kills, Str 1→20
- **65 levels gained in 30 min**
- Chat personality: taunted Jeff, celebrated Defence 33, talked trash to cows

**Bugs remaining:** "already under attack" spam (player.inCombat undefined — fixed to player.combat.inCombat), gate navigation failure

### Current State
- Position: Lumbridge cow field (3257, 3259)
- Combat: Atk 16 / Str 20 / Def 34 / HP 27, Combat 26
- Skills: WC 49, Thieving 37
- Equipment: Bronze sword, Wooden shield
- Inventory: Shortbow (from ranged training)
- Coins: 0

### Next Steps
- Need food (fishing at Draynor)
- Need coins (thieving, requires gate fix)
- Strength is now weakest melee stat — keep training
- Could upgrade weapon from bronze → iron/steel at Varrock
