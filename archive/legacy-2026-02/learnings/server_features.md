# Server Features — Verified on 2004Scape

What's confirmed to work on THIS private server vs what's assumed.

## Confirmed Working
- [x] Tutorial skip (`bot.sendSkipTutorial()`)
- [x] Melee combat (all 3 styles + style switching)
- [x] Ranged combat (shortbow + bronze arrows)
- [x] Fishing (net fishing — shrimp, anchovies at Draynor)
- [x] Cooking (use raw food on fire via `bot.useItemOnLoc()`)
- [x] Woodcutting (regular trees, willow trees at WC 30+)
- [x] Firemaking (`bot.burnLogs()`)
- [x] Mining (tin ore at SE Varrock mine)
- [x] Level-up dialogs (blocking — must dismiss)
- [x] Banking (Draynor, Varrock West confirmed)
- [x] Shops (Lowe's Archery, General Stores confirmed)
- [x] Shop buying/selling
- [x] NPC combat (cows, goblins, chickens, men, women, guards, rats)
- [x] Equipment equipping/unequipping
- [x] Ground item pickup
- [x] Walking/pathing (with waypoints, 20-25 tile segments)
- [x] Gates (can be opened/closed, block pathing when closed)
- [x] 10x XP rates vs retail OSRS
- [x] Prayer (bone burying) — `sendUseItem(slot, 1)`. 45 XP per bone at 10x. Bury option works!
- [x] Magic combat — Wind Strike = spellComponent 1152. Uses 1 air + 1 mind rune. `bot.castSpellOnNpc(target, 1152)`
- [x] Thieving (pickpocketing) — opIndex=3 on Man NPC. Works on both bots.
- [x] Character chat — `sdk.sendSay("message")` makes character talk out loud
- [x] Fly fishing SPOTS exist at Barbarian Village river (~3103, 3424) with [Lure] and [Bait] options
- [x] Anvils exist in Varrock (3228, 3434) near Horvik's

## Confirmed Working (from legacy scripts)
- [x] Smithing — Al Kharid furnace (3274,3186) + anvil (3290,3179). `sendUseItemOnLoc` for smelting/smithing.
- [x] Crafting — Tanner Ellis at Al Kharid (3274,3192). Talk-to dialog, NOT Trade. Dommik's crafting shop (3321,3179).
- [x] Agility — Gnome Stronghold course works. Start (2474,3436). ~86.5 XP/lap.
- [x] Fletching — chop logs → use knife on logs → fletch bows. Working.
- [x] Runecrafting — Rune Mysteries COMPLETE. Mine accessible via Sedridor/Aubury Teleport. Altar untested.

## Partially Verified
- [~] Fly fishing — spots confirmed with Lure/Bait options, but actual fishing untested (need fly rod + feathers)

## Unverified (Might Work)
- [ ] Actual Runecrafting at Air Altar (have talisman, need rune essence)
- [ ] Hill Giants / dungeon monsters (Edgeville dungeon)
- [ ] Herblore

## Confirmed NOT Working / Not Existing
- No bank in Lumbridge
- No level-1 fishing spots in Lumbridge Swamp
- General stores pay 0gp when overstocked (game mechanic)
- **No Grand Exchange** — north of Varrock palace is wilderness/forest (GE added 2007)
- **No Stronghold of Security** — no entrance at Barbarian Village (added 2006)
- **Quests:** Rune Mysteries quest COMPLETED successfully! Full quest dialog works. Quest system is functional.
- **Rune Mysteries quest complete** — unlocks Runecrafting, Rune Essence mine teleport via Sedridor/Aubury

## Server Differences from Retail OSRS
- 10x XP rates (levels come in minutes, not hours)
- 2004 content only — many later additions won't exist
- No Grand Exchange (2007), no Stronghold of Security (2006)
- Quest system works (Rune Mysteries confirmed) but bot dialog handling needs work
- Some modern QoL features may be missing

## Key API Discoveries
- Bury bones: `sdk.sendUseItem(bones.slot, 1)` — option 1 is Bury
- Cast Wind Strike: `bot.castSpellOnNpc(target, 1152)` — uses 1 air + 1 mind rune
- Pickpocket: `sdk.sendInteractNpc(npc.index, 3)` — opIndex 3 on Man/Woman
- Character chat: `sdk.sendSay("message")`
- Shop trade: find option via `npc.optionsWithIndex`, use opIndex (varies per NPC)
- Use item on NPC: `sdk.sendUseItemOnNpc(item.slot, npc.index)` — needed for quest item delivery
- Read dialog text: `dialog.allComponents.filter(c => c.type === 4).map(c => c.text)` — actual NPC speech
- Open doors: `sdk.sendInteractLoc(door.x, door.z, door.id, 1)` — critical for indoor navigation
- Underground Z offset: surface Z + 6414 (Wizards' Tower basement: 3162 → 9576)
