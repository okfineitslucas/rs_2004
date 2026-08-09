# Progression Guide

Optimal early-game strategy for this 2004scape server (10x XP rates).
NOTE: Not all OSRS content may exist on this server. Verify before relying on anything.

## Optimal New Character Sequence

### Phase 0: Setup (2 min)
1. Skip tutorial (`bot.sendSkipTutorial()`)
2. Check starter inventory (should have: bronze sword, shield, axe, pickaxe, bow, arrows, runes, net, tinderbox)
3. Orient — where are we? What's nearby?

### Phase 1: Quick Money (5 min)
**Goal: Get enough gold to buy real gear**
- [x] ~~Stronghold of Security~~ — DOES NOT EXIST (added 2006, not in 2004scape)
- [ ] Kill chickens: collect feathers (sell or use for fly fishing later)
- [ ] Kill cows: collect cowhides (sell to specialized buyer, NOT general store — pays 0gp)
- [ ] Pick up any coin drops from combat

### Phase 2: Gear Up (5 min)
**Goal: Don't train with bronze equipment**
- [ ] Buy a steel/mithril scimitar from Varrock Sword Shop (3204, 3417)
- [ ] Buy an amulet of power if available
- [ ] Buy better arrows (iron 3gp, steel 12gp) from Lowe's (3233, 3421)

### Phase 3: Quest Progression (2004scape has 57 quests!)
**Quest system confirmed working (Rune Mysteries completed). TEST each quest with MCP bursts first.**

**Quest XP Bombs (at 10x rates — do these ASAP):**
| Quest | XP Reward (at 10x) | Requirements | Priority |
|-------|-------------------|-------------|----------|
| The Restless Ghost | 11,250 Prayer XP | None (dialog) | DO FIRST |
| Imp Catcher | 8,750 Magic XP | 4 colored beads from imps | HIGH |
| Witch's Potion | 3,250 Magic XP | None (trivial) | HIGH |
| Doric's Quest | 13,000 Mining XP | 6 clay, 4 copper, 2 iron ore | HIGH |
| Knight's Sword | 127,250 Smithing XP | 10 Mining | HIGHEST — Smithing 1→29 |
| Vampire Slayer | 48,250 Attack XP | ~CB30+ | HIGH |
| Witch's House | 63,250 HP XP | CB40+ survival | HIGH |
| Dragon Slayer | 186,500 Str+Def XP each | 32 QP, CB50+ | MASSIVE |

**Tier 1 — Easy wins (no/low combat):**
- **Cook's Assistant** — egg + flour + milk. 1 QP. Trivial.
- **The Restless Ghost** — dialog only. 11,250 Prayer XP FREE. Ghostspeak amulet.
- **Imp Catcher** — collect 4 colored beads from imps. 8,750 Magic XP.
- **Witch's Potion** — trivial. 3,250 Magic XP.
- **Sheep Shearer** — 20 wool. 1 QP. Tedious but easy.
- **Romeo & Juliet** — dialog-only. 5 QP!
- **Doric's Quest** — 6 clay, 4 copper, 2 iron ore. 13,000 Mining XP.
- **Rune Mysteries** — DONE. Unlocked Runecrafting.
- **Goblin Diplomacy** — 3 colored goblin mails. Crafting XP.

**Tier 2 — Combat quests (CB40+ recommended, TotalSnake is CB71):**
- **Vampire Slayer** — 4,825 Atk XP. Kill Count Draynor (need garlic + stake from Draynor).
- **Witch's House** — 6,325 HP XP. Survival fight.
- **Demon Slayer** — kill Delrith with Silverlight. Fun.
- **The Knight's Sword** — 12,725 Smithing XP at 10x! Smithing 1→29 instantly. No combat.
- **Ernest the Chicken** — puzzle quest in Draynor Manor. 4 QP.

**Tier 3 — Major rewards:**
- **Prince Ali Rescue** — FREE Al Kharid toll gate forever. 3 QP. Gathering quest.
- **Waterfall Quest** — 13,750 Atk + 13,750 Str XP (at 10x = 137,500 each!!). Members only.
- **Lost City** — unlocks dragon weapons (dragon longsword from Zanaris shop). Members.
- **Tree Gnome Village** — 11,450 Atk XP. Members.
- **Fight Arena** — 12,175 Atk + 2,175 Thieving XP. Members.

**Tier 4 — Endgame:**
- **Dragon Slayer** — rune platebody unlock. 18,650 Str+Def XP. Needs 32 QP + Elvarg fight.
- **Hero's Quest** — 29,000+ total XP. Needs many prereqs.
- **Legends' Quest** — hardest quest in 2004scape. Prestige.

### Phase 4: Efficient Combat Training
With proper gear (steel+ weapon):
| Level Range | Monster | Location | Notes |
|-------------|---------|----------|-------|
| 1-20 | Chickens | Lumbridge | Feathers as bonus |
| 20-40 | Barbarians | Barbarian Village | Near fly fishing |
| 40-60 | Hill Giants | Edgeville Dungeon | Big bones for Prayer |
| 60-70 | Moss Giants | Varrock Sewers (manhole) | Best F2P training. Nats, laws, gems |
| 60-80 | Lesser Demons (lvl 82) | Karamja Volcano top floor | Safespot with ranged. Rune med helm drop |
| 65+ | Fire Giants (lvl 86) | Waterfall Dungeon (members) | RUNE SCIMITAR drop (~1/128). Need quest access |

**Strategy:** Train Str and Atk to 20 before Defence. Higher damage = faster kills.
**Style rotation:** Train lowest stat first. Styles: 0=Accurate(Atk), 1=Aggressive(Str), 3=Defensive(Def)

### Phase 5: Support Skills
| Skill | Method | Location | Notes |
|-------|--------|----------|-------|
| Fishing 1-20 | Shrimp (net) | Draynor (3087, 3230) | Bank raw fish |
| Fishing 20-50 | Fly fishing (trout) | Barbarian Village (3104, 3424) | Need fly rod + feathers |
| Cooking | Cook fish on fire/range | Anywhere with fire | Use `bot.useItemOnLoc(raw, fire)` |
| Mining 1-15 | Tin/Copper | SE Varrock (3285, 3365) | |
| Woodcutting | Trees → Oaks → Willows | Near banks | Willows at WC 30+ |
| Firemaking | Burn logs | Anywhere | `bot.burnLogs()` |
| Prayer | Bury bones | Anywhere | See Prayer section |
| Ranged | Shortbow + arrows | Varrock NPCs | Iron arrows recommended (3gp) |

## Prayer — The Overlooked Skill

**Bones are NOT useless!** Bury them for Prayer XP.

| Bone Type | XP (normal bury) | Source |
|-----------|------------------|--------|
| Bones | 4.5 XP | Almost all monsters |
| Big bones | 15 XP | Hill Giants, Ogres |
| Dragon bones | 72 XP | Dragons (high level) |

At 10x rates: Regular bones = 45 XP, Big bones = 150 XP

**Key Prayer Unlocks:**
| Level | Prayer | Effect |
|-------|--------|--------|
| 1 | Thick Skin | +5% Defence |
| 4 | Burst of Strength | +5% Strength |
| 7 | Clarity of Thought | +5% Attack |
| 10 | Sharp Eye | +5% Ranged |
| 13 | Steel Skin | +15% Defence |
| 16 | Superhuman Strength | +10% Strength |
| 22 | Mystic Might | +15% Magic |
| 25 | Protect from Melee | Blocks melee damage! |
| 31 | Ultimate Strength | +15% Strength |
| 34 | Protect from Missiles | Blocks ranged damage |
| 37 | Protect from Magic | Blocks magic damage |
| 43 | All 3 protection prayers | Full protection suite |

**Training tip:** Bury bones from every kill. At 10x rates, ~100 regular bones = Prayer 31 (Ultimate Strength). Collect big bones from Hill Giants = much faster.

## Gear Progression (Melee)

| Attack Level | Best Weapon | Where to Get |
|-------------|-------------|--------------|
| 1 | Bronze sword/scimitar | Starter / shops |
| 5 | Steel scimitar | Varrock Sword Shop (3204, 3417) |
| 20 | Mithril scimitar | Zeke's in Al Kharid (3287, 3186) — 1,040gp |
| 30 | Adamant scimitar | Smith (75 smithing, 2 adamant bars) or monster drops |
| 40 | Rune scimitar | Fire giant drops, or Champion's Guild shop after Dragon Slayer |
| 60 | Dragon longsword | Lost City quest → buy in Zanaris |

**Scimitars > swords > longswords** for DPS (faster attack speed).

**Upgrade path for TotalSnake (Atk 59):** Currently mithril scim. Can wield rune (40 Atk) or dragon (60 Atk). Options ranked:
1. **BEST: Lost City quest → dragon longsword** — Requires 36 WC, 31 Crafting, defeat Tree Spirit (lvl 101). Buy dragon longsword in Zanaris shop. SKIPS rune tier entirely.
2. **Fire giants** (Waterfall Dungeon) — drop rune scim ~1/128. Need Waterfall Quest access.
3. **Dragon Slayer quest** (32 QP) → Champion's Guild shop may sell rune items.
4. **Smithing 90** with runite bars (very long-term, ignore).
**Best bet: Lost City quest for dragon longsword. It's BETTER than rune scimitar and skips the grind.**

## Ranged Progression

| Ranged Level | Best Bow | Best Arrow | Where |
|-------------|----------|------------|-------|
| 1 | Shortbow | Bronze (1gp) | Lowe's Archery, Varrock |
| 5 | Oak shortbow | Iron (3gp) | Lowe's |
| 20 | Willow shortbow | Steel (12gp) | Lowe's |
| 30 | Maple shortbow | Mithril | Shops/drops |
| 40 | Yew shortbow | Adamant | Best F2P |

## Inventory Management

**Don't be a hoarder!** Bank items you're not actively using.
- Keep: Current weapon, food, key tools for current task
- Bank: Runes (unless maging), spare weapons, pickaxe (unless mining), etc.
- Drop: Bones (unless training prayer), junk drops

**Banking loop pattern:**
1. Fill inventory with resources/loot
2. Walk to nearest bank
3. Deposit all
4. Walk back to training spot
5. Repeat

## Common Mistakes (Learned the Hard Way)

1. Training combat with bronze weapon when shops sell steel
2. Not banking — carrying 20 items of junk everywhere
3. Not burying bones (free Prayer XP from every kill)
4. Not eating food during combat (we had bread/fish and never ate them)
5. Fishing shrimp to 46 when fly fishing unlocks at 20
6. Not upgrading arrows (iron is 3x better for only 3x cost)
7. Assuming all OSRS content exists on 2004 server
