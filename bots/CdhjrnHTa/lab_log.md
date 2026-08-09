# CdhjrnHTa — Lab Log

## Current Snapshot
Last updated: 2026-02-07
Position: Wizards' Tower basement (3102, 9572) — just completed Rune Mysteries quest!
Combat: Atk 62 / Str 60 / Def 60 / HP 61 | Combat Lvl 70
Ranged: 19 | Fishing: 46 | Cooking: 31 | Mining: 15 | WC: 21 | FM: 24
Prayer: 3 | Magic: 3 | Thieving: 3 | Runecraft: 1
Gear: Bronze sword + Bronze arrows (equipped)
Inventory: Bronze axe, Tinderbox, Small fishing net, Shortbow, Bronze pickaxe, Air talisman, Bread, Wooden shield, Bronze dagger, Cooked meat, Anchovies x3, runes (24air/14mind/6water/4earth/2body), 489 coins, Shrimps x5
Bank: Empty
Quest Points: 1 (Rune Mysteries)
Role: EXPERIMENT BOT — testing server features and exploring the world

## Active Goals
1. [DONE] Skip tutorial and get oriented
2. [DONE] Creative survival loop: chop tree -> fire -> kill cow -> cook meat -> eat
3. [DONE] Train melee combat to 60 (Atk 61, Str 60, Def 60, HP 60)
4. [DONE] Fish to 45 (got 46!)
5. [DONE] Cook to 15 (got 31! — cooked 85 fish on a fire near Draynor)
6. [DONE] Mine to 15 (mined tin at SE Varrock mine)
7. [DONE] Ranged to 15 (got 19! — bought arrows from Lowe's, shot men in Varrock)
8. [DONE] Summary and analysis

## Session History

### Earlier Sessions (compacted)
- Session 1 — 2026-02-06: Full adventure run. Combat 60, Fishing 46, Cooking 31, Mining 15, Ranged 19.

### Session 2 — 2026-02-07
**Plan:** Server feature exploration speedrun. Test everything in server_features.md "Unverified" list.

**Tested at Blue Moon Inn, Varrock (MCP bursts):**
- **Prayer: WORKS!** Killed men, picked up bones, buried with `sendUseItem(slot, 1)`. Prayer 0→3 (225 XP). Character yelled "Time for SCIENCE!"
- **Magic: WORKS!** Wind Strike (component 1152) on a man. Magic 0→3 (237 XP). Uses 1 air + 1 mind rune.
- **Thieving: WORKS!** Pickpocketed man (opIndex=3). Thieving 0→3 (200 XP). Got 3gp per successful pick.
- **sendSay: WORKS!** Character talks out loud. Used for narrating the adventure.

**Sonnet agent exploration tour:**
- **Quests: WORK** — Agent fumbled the dialog interaction, but user confirms Rune Mysteries works. Need better dialog handling.
- **Grand Exchange: MISSING** — North of Varrock palace is wilderness/forest. GE is 2007 content.
- **Smithing: PARTIAL** — Anvils at (3228, 3434). No furnace found in Varrock or Al Kharid.
- **Stronghold of Security: MISSING** — No entrance at Barbarian Village. 2006 content.
- **Fly fishing spots: EXIST!** — Barbarian Village river (~3103, 3424) has [Lure] and [Bait] fishing spots.
- **Furnace: NOT FOUND** — Checked Varrock and Al Kharid. Try Lumbridge or Falador next.
- **Tanner NPC:** Agent claimed to find it but never actually reached Al Kharid (stuck at toll gate). Unverified.
- **Another player spotted!** "Bird (Combat 33)" near Varrock.

**Still untested:** Runecrafting (have talisman now!), Hill Giants/dungeons, Agility, Herblore, actual fly fishing (need rod+feathers)

### Session 3 — 2026-02-07
**Plan:** Complete Rune Mysteries quest.

**Phase 1 — Duke Horacio dialog (continued from Session 2)**
- Resumed dialog with Duke on Lumbridge Castle Level 1
- Chose "Have you any quests for me?" → "Sure, no problem." → received **Air Talisman**
- Duke mentioned a mysterious talisman found in his kingdom, asked us to show it to the head wizard

**Phase 2 — Journey to Wizards' Tower**
- Navigated out of Lumbridge Castle (interior staircases, not tower ladders!)
- Walked west through Lumbridge, then south past Draynor to Wizards' Tower (~3109, 3162)
- Tower has circular layout with internal doors blocking passage — needed to open door at (3107, 3162) to reach basement ladder
- Climbed down ladder at (3104, 3162) → basement at (3104, 9576) (Z offset +6414 for underground)

**Phase 3 — Sedridor dialog (Wizards' Tower basement)**
- Found Sedridor (idx 365) with options [Talk-to, Teleport]
- Navigation was tricky — internal door at (3108, 9570) blocks access to Sedridor's area
- KEY DISCOVERY: Must read dialog text from `allComponents` (type 4 entries), not just `options`
- Dialog: "I'm looking for the head wizard" → character auto-mentions the talisman and Duke
- Sedridor: "HmmmMMMMMmmmmm... Th-this talisman! It is the last of the puzzle!"
- "You hand the Talisman to the wizard." → Received **Research Package**
- Sedridor asks us to take it to Aubury's rune shop in Varrock

**Phase 4 — Aubury in Varrock**
- Walked from Tower → Draynor → Varrock (long trek!)
- Found Aubury at (~3252, 3402) with options [Talk-to, Trade, Teleport]
- Talk-to opens his rune SHOP (not quest dialog!) — need to use item on NPC
- `sdk.sendUseItemOnNpc(pkg.slot, aubury.index)` delivered the package
- Aubury: "This... is incredible." → gave us **Notes** (research notes)

**Phase 5 — Return to Sedridor**
- Walked all the way back to Wizards' Tower basement
- Leveled up Attack 62 / Combat 70 from fighting a jail guard en route!
- Talked to Sedridor with Notes in inventory
- MASSIVE lore dump about Runecrafting history, Rune Essence mine, elemental altars
- "You hand the head wizard the research notes. He hands you back the Air Talisman."
- **"Congratulations! Quest complete!"**

**Key Discoveries:**
- Dialog text lives in `allComponents` array, entries with `type: 4` contain the actual text lines
- Quest NPCs sometimes need items used ON them (`sendUseItemOnNpc`) rather than just Talk-to
- Wizards' Tower basement Z coordinate: surface Z + 6414 (e.g., 3162 → 9576)
- Internal doors in buildings MUST be opened — they block pathing and NPC interaction
- Aubury has [Teleport] option — teleports to Rune Essence mine (now unlocked!)
- Sedridor also has [Teleport] — same destination
- Aubury's Rune Shop sells: Fire/Water/Air/Earth runes (4gp), Mind/Body (3gp), Chaos (15gp), Death (30gp)
- Combat 70 achieved as bonus from incidental fighting during quest travel
