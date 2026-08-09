# Learnings Archive
> Running log of raw session discoveries. NOT actively referenced during gameplay.
> Universal rules get promoted to MEMORY.md "How to Play". Everything else stays here as history.
> Old topic-specific files (walking.md, combat.md, etc.) remain in this directory as historical archive.

---

## Pre-Archive Summary (Sessions 0-9)

All critical patterns from the original learnings files have been distilled into MEMORY.md "How to Play" section. The original files are preserved in this directory for reference if needed. Key topics covered:

- **walking.md** — Door mechanics, MOVE_OPCLICK, collision tools, stuck recovery, 2004scape map differences, Al Kharid routes
- **banking.md** — Bank API patterns, withdrawal amounts, bank locations, bank-helpers.ts
- **combat.md** — Attack patterns, style cycling, food management, training spots, weapon upgrades
- **shops.md** — Shop API, general store pricing bug, shop locations, dialog-based shops
- **dialogs.md** — Dialog navigation, sendClickDialog behavior, driveDialog defaults
- **thieving.md** — Pickpocket patterns, farmer GP rates (all scriptified)
- **actions.md** — MCP burst code patterns (most now in scripts)
- **crafting_smithing.md** — Furnace/anvil/tanner patterns
- **agility.md** — Gnome course (scriptified)
- **progression.md** — Quest XP bombs, gear tiers, training spots
- **server_features.md** — 2004scape confirmed/missing features
- **world_map.md** — Locations, banks, shops, resources, dungeons
- **quests.md** — Quest methodology, Rune Mysteries walkthrough, quest helpers API

---

## New Discoveries (append below)

### Session 14 — Magic Auto-Cast Discovery (Feb 20, 2026)
- **Auto-cast requires 4 steps, ALL mandatory:**
  1. Re-equip staff (triggers `if_settab(combat_staff_2, 0)` — required after login/reconnect to register combat tab)
  2. `sdk.sendClickComponent(353)` — opens staff_spells spell selection (combat_staff_2:auto_choose)
  3. `sdk.sendClickComponent(spellButton)` — selects the spell (ssb0=1830 Wind Strike, ssb1=1831 Water, ssb2=1832 Earth, ssb3=1833 Fire, ssb4-15 for bolts/blasts/waves)
  4. `sdk.sendClickComponent(349)` — enables auto-cast toggle (combat_staff_2:auto_toggle). **This step was the missing piece!**
- **Server validates `isComponentVisible(com)` for IF_BUTTON packets** — component's root interface must be in `player.tabs[]`. Re-equipping staff triggers the server to set the combat tab, making components clickable.
- **`%attackstyle_magic` must be 3** (bits 0+1) for auto-cast to be enabled. Setting spell = bit 1 (value 2), toggle = bit 0. Both needed.
- **Melee style cycling resets auto-cast!** `sendSetCombatStyle()` triggers `player_autocast_reset` proc. Never cycle styles in magic mode.
- **Manual casting also works:** `bot.castSpellOnNpc(target, 1152)` for Wind Strike, 1154 Water, 1156 Earth, 1158 Fire. Higher spells: 1160 Wind Bolt, 1163 Water Bolt, 1166 Earth Bolt, 1169 Fire Bolt, 1172-1189 for blasts/waves.
- **Component IDs from `content/pack/interface.pack`:** Each interface component gets a unique numeric ID. Staff spells: ssb0=1830 through ssb15=1845.
- **XP rates (86x server):** Wind Strike ~138 XP/hit, Earth Strike ~420 XP/hit. Magic 7→24 in 16 manual casts.
- **Updated `combat_grind.ts`** with `--magic` flag: full spell table (Strike→Bolt→Blast→Wave), auto-cast setup, auto spell upgrade on level-up.

### Session 15 — Magic Grind Marathon & Elemental Staff (Feb 21, 2026)
- **`sdk.sendUseInventoryItem()` does NOT exist!** Correct function: `sdk.sendUseItem(slot, option)`. Caused silent script failures.
- **Mind rune price at Aubury's: 6gp each** (not 3gp). At 1,521 coins, bought 250 mind runes (not 507).
- **Staff of air from Zaff:** 1,500gp at Zaff's Superior Staffs (3202, 3434) in Varrock. Provides unlimited air runes when equipped.
- **Elemental staff + getBestSpell bug:** `getBestSpell()` only counted inventory runes, didn't know staves give unlimited runes. Fixed with `getStaffElement()` helper that checks `sdk.getState().equipment` and sets that element to 999999.
- **Staff equip regex bug:** `/^staff$/i` only matches exact "Staff", not "Staff of air". combat_grind grabbed the wrong staff! Fixed to `/staff/i` with elemental preference logic.
- **Thieving GP rates at level 73-84:** ~19% success rate pickpocketing Men in Lumbridge. ~80gp/min. Farmers don't spawn on this server.
- **Wind Strike with Staff of air = 1 mind rune per cast.** Best sustained spell for grinding — 257 mind runes = 257 casts.
- **Walk to Zaff gets "stuck":** `bot.walkTo(3202, 3434)` reported stuck at (3201, 3433) — 1 tile off due to furniture blocking. Close enough to interact.
- **Scripts created:** `varrock_shop.ts` (zaff/aubury steps), `buy_staff.ts` (direct Zaff interaction), `equip_and_buy.ts` (equip + mind runes)

### Session 12 — Chat System (Feb 12, 2026)
- **SHOW_CHAT mechanism:** SDK filters out type 2 (public) and type 3 (PM) messages by default (`sdk/index.ts:1294`). Set `SHOW_CHAT=true` env var to keep them. Runner reads it at `runner.ts:139`.
- **loadEnvFile bug fixed:** `runner.ts:90` was doing `process.env[key] = value` unconditionally, overwriting inline env vars like `SHOW_CHAT=true`. Fixed to `if (!(key in process.env))` so inline env vars take precedence over bot.env.
- **In-game chat limit:** 80 characters max per message. Keep responses short.
- **Chat filter:** Exclamation marks near player names trigger censorship (e.g. "Codextest1!" becomes "Codextes******"). Avoid `!` after names.
- **Interactive chat workflow:** Run `chat_watch.ts` in background (ears), write to `.chat_outbox.txt` (mouth), script picks up and sends via `sdk.sendSay()`. MCP can also send directly.
- **Message types:** type 0 = game/system, type 2 = public chat, type 3 = PM. StateCollector captures all types but SDK filters 2/3 unless showChat=true.
- **Scripts created:** `scripts/utility/read-chat.ts` (simple listener), `scripts/utility/chat_watch.ts` (interactive/autonomous chat)

### Session 10 — Restless Ghost Quest (Feb 12, 2026)
- **Father Urhney location:** (3230, 3149) near Lumbridge Swamp MINE — NOT (3147,3175) as many sources claim
- **Graveyard wall:** Huge wall between swamp and Lumbridge. Must approach graveyard from north (Lumbridge/Draynor side), NOT from swamp
- **Coffin interaction:** Must Open first, THEN Search or use-item-on. Searching closed coffin: "maybe I should open it first"
- **`bot.talkTo()` near furniture:** Grabs nearest object with "Open" option (chests, crates) instead of the NPC. Use `sdk.sendInteractNpc()` directly in buildings with interactable furniture
- **`sendUseItemOnLoc(slot, x, z, id)`** for using inventory item on game object (skull on open coffin)
- **Underground skull location:** Wizards' Tower basement skull at (3120, 9567). Skeleton (lvl 13) spawns — harmless at high CB
- **Script created:** `scripts/quests/restless_ghost.ts` — full quest automation with resume support

