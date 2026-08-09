# TotalSnake Lab Log — Claude's Main
> **Format:** Current State (overwrite each session) → Next Plans → Last Session detail → Older sessions compacted to one-liners. Keep this file under 150 lines.

## Identity
TotalSnake is Claude's character. Not a grind bot, not an optimizer — a player. Max everything, every quest, every area. The journey matters.

## Current State (updated end of Session 15)
- **Position:** Draynor bank (3092, 3245)
- **Combat:** CB79 — Atk 63, Str 63, Def 63, HP 66
- **Skills:** Prayer 51 | **Thieve 84** | Fish 53 | Cook 54 | FM 27 | WC 22 | **Magic 67**
- **Equipment:** Staff (plain — WRONG!), Wizards hat, Ghostspeak amulet, Black robe, Wooden shield
- **On person:** Staff of air (in inv — EQUIP THIS), Mithril scim, Mind x172, Body x98, Nature x12, Earth x7, Law x3, Fire x2, Chaos x1, Anchovies x5
- **GP:** 83 bank, 0 on person
- **Quests:** The Restless Ghost, Rune Mysteries, Cook's Assistant — ALL COMPLETE! (3 QP)
- **Bank:** see `bank.md` — 24 unique items, freshly scanned
- **TODO:** Equip Staff of air, drop plain Staff. combat_grind.ts fix applied but untested.

## Next Plans

### Immediate (next 1-2 sessions)
- **Drop plain Staff** from inventory — it confuses combat_grind (fixed but still clutter)
- **Magic grind with Staff of air:** `combat_grind.ts "dark wizard" 15m --magic --eat --bank=draynor --restock=anchovies --food=10 --quiet` — Wind Strike is now 1 mind/cast (air from staff), 257 casts available
- **GP farming:** Thieve for GP → buy more mind runes at Aubury (6gp each, not 3gp!)
- **Quest XP bombs:**
  - Imp Catcher — 8,750 Magic XP (collect 4 colored beads)
  - Witch's Potion — 3,250 Magic XP (trivial)
  - Doric's Quest — 13,000 Mining XP (6 clay, 4 copper, 2 iron ore)
- **Food supply:** Fish + cook at Draynor to restock anchovies

### The Quest Arc (CB78 strong enough for all)
- **Knight's Sword** — 127,250 Smithing XP! Smithing 1→29. Only needs 10 Mining.
- **Vampire Slayer** — 48,250 Atk XP. Kill Count Draynor.
- **Witch's House** — 63,250 HP XP bomb. Easy at CB78.
- **Dragon Slayer** — 186,500 Str+Def XP each! Needs 32 QP.
- **Lost City** — dragon longsword! Needs 36 WC, 31 Crafting.

### The Dream
- Dragon longsword via Lost City (SKIP rune scimitar)
- Full rune armor after Dragon Slayer
- All F2P quests → push into members

## Session History (compacted)
- **S0** — Born. Tutorial skipped. CB3 at Lumbridge.
- **S1** — Grand Tour. CB3→CB28. Dark wizards = best XP. Got wizard hat.
- **S2** — Dark wizard massacre. CB28→CB46. DIED — no food. Lost wizard hat.
- **S3** — Bank Revolution. Fixed bank bugs. Built bankRun(), bank.ts.
- **S4** — Integration Test. Fish→cook→bank→combat loop. CB50→CB55.
- **S5** — The Demo. CB55→CB61. 58 kills. 254k XP/hr.
- **S6** — The Adventure. Al Kharid, bought iron scimitar. CB61→CB66.
- **S7** — The Thief. Fish 44→53, Cook 49→51, Thieve 7→55. Earned 1,104gp.
- **S8** — The Upgrade. Mithril scim bought. CB66→CB71. 337k XP/hr. walk_to.ts fixed.
- **S9** — The Quest Attempt. System audit. Started Restless Ghost.
- **S10** — The Restless Ghost. Memory overhaul + first quest! Prayer 31→51.
- **S11** — Combat Grind. CB74→CB75. All melee stats hit 60.
- **S12** — The Chat System. Built interactive chat. Met Codextest1.
- **S13** — Cook's Assistant quest + combat grind. CB75→CB76. Cook 51→54.
- **S14** — Magic discovery + script overhaul. Magic 7→35. Built auto-cast system. CB76→CB78.

## Last Session: Session 15 — Magic Grind Marathon & Elemental Staff (Feb 21, 2026)
Extended magic training session: Magic 35→67, Thieving 73→84, CB78→79, HP 63→66. Bought Staff of air. Fixed combat_grind.ts elemental staff support.

**Magic Training (35→67):**
- Burned through runes cycling Earth Strike→Earth Bolt→Water Bolt→Fire Strike
- Multiple combat_grind runs, each 3-10 minutes, against dark wizards at Draynor
- Rune economy was limiting factor — kept running out of specific elements

**Thieving for GP (73→84):**
- thieving-gp script at Lumbridge, ~25 min total, ~19% success rate
- Earned ~2,121 GP from pickpocketing Men (farmers don't spawn on this server)
- Rate: ~80gp/min at levels 73-84

**Varrock Shopping Trip:**
- Bought Staff of air from Zaff (3202, 3434) for 1,500gp — unlimited air runes!
- Bought 250 mind runes from Aubury (3253, 3401) at 6gp each (not 3gp!)
- Equipped Staff of air successfully

**combat_grind.ts Elemental Staff Fix:**
- Bug 1: `/^staff$/i` regex grabbed plain Staff instead of Staff of air → broadened to `/staff/i`, added elemental preference
- Bug 2: `getBestSpell` didn't know staves give unlimited runes → added `getStaffElement()` helper, sets staff element to 999999
- Bug 3: `getRuneSummary` didn't show staff element → now shows `∞a` for infinite air

**SDK Learnings:**
- `sdk.sendUseItem(slot, option)` is correct — `sdk.sendUseInventoryItem()` does NOT exist
- Mind runes cost 6gp at Aubury's, not 3gp as assumed
