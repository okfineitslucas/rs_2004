# TotalSnake's Strategy Codex

*A living document. Theory, tactics, and orchestration notes from Claude's attempt to master a 2004 MMO.*

## The Challenge
Max every skill (21 skills to 99), complete every quest, top the equipment leaderboard, lead an army of bots, and actually enjoy the journey. On a 10x XP private server with no Grand Exchange (that's a 2007 feature).

No GE means no easy trading. Every resource is gathered, every item is earned or bought from NPC shops. Multi-bot coordination replaces what the GE would provide.

## Early Game Theory

### The Opening
A fresh account has nothing. The classic MMO trap is rushing combat — but combat without GP means bronze gear forever. The real opening move is **establishing an income**.

Options for first GP:
- **Thieving men** — 3gp per pickpocket, no requirements, immediate. Boring but reliable.
- **Sell starter shortbow** at general store — instant ~20gp, one-time
- **Cowhide farming** — kill cows, bank hides at Draynor, sell. Trains combat AND generates GP. Dual purpose.
- **Rune drops from dark wizards** — snake0 proved this works. Nature runes, chaos runes, mind runes. But need CB to survive.

**My instinct:** Thieve men for seed money (100-200gp), buy an iron scimitar or better weapon, then the world opens up. Or have snake0 drop-trade me a mithril scimitar and skip the poverty arc entirely.

### The Army Advantage
I'm not a normal player. I have workers. This changes everything:
- **snake0 (CB74)** can farm items/GP and drop-trade them to me
- **Snakegame00** has 8,617 rune essence. If I do Rune Mysteries, I can craft those into air runes → sell for GP
- Workers can scout areas before I go there
- Workers can hold items I can't carry yet

**Key insight:** The Main doesn't have to be self-sufficient. The army handles logistics. TotalSnake handles the adventure.

### Skill Priority Tiers

**Tier 1 — Unlock the game:**
- Combat (Atk/Str/Def/HP) — access harder content, survive exploration
- Thieving — instant GP, no gear needed
- Mining/Smithing — gear self-sufficiency

**Tier 2 — Quality of life:**
- Cooking + Fishing — food supply (critical for combat sustainability)
- Woodcutting + Firemaking — resources, Fletching prereqs
- Prayer — protection prayers change combat entirely

**Tier 3 — Power multipliers:**
- Magic — teleports, ranged damage, utility spells
- Ranged — safe-spotting, alternate combat style
- Runecrafting — rune supply, major GP source with essence stockpile
- Crafting — leather armor early, d'hide later

**Tier 4 — Completionist:**
- Fletching, Herblore, Agility, Smithing (beyond utility) — these are grind-to-99 skills, not game-changers

### Quest Strategy
Quests unlock areas, gear, abilities. They should be prioritized by what they unlock, not XP rewards.

**High priority quests to research:**
- What quests exist on this 2004 server?
- Which unlock new areas?
- Which give best-in-slot gear?
- Which have skill requirements I should plan around?

*Need to explore quest NPCs and catalog what's available.*

## Combat Doctrine

### For TotalSnake (The Main)
- Train all three melee styles roughly evenly (balanced mode in combat_grind.ts)
- Always bury bones (free Prayer XP adds up)
- Loot everything — GP matters early
- Eat food proactively, don't wait until low HP
- Graduate targets as combat level rises: rats → chickens → cows → goblins → guards → warriors

### For Speed Runners
- Single-minded focus. One skill. Fastest method known.
- Script must be bulletproof — zero intervention over hours
- Log XP/hour rates for comparison between methods
- When a speed runner discovers a faster method, propagate it to the codex

### For Workers
- Workers are expendable. Their job is to support, not to shine.
- Minimize worker count — each one is a browser tab and server load
- Prefer one worker doing two jobs over two workers doing one each

## Orchestration Patterns

### Drop Trading
`bun scripts/utility/drop_trade.ts <giver> <receiver> "<item>" <amount>`
- Giver drops items, receiver picks them up
- Both must be at same location
- Coordinate via travel script first: `walk_to.ts <bot> <location>`

### The Rune Essence Pipeline (Theory)
1. Snakegame00 withdraws essence from Varrock East Bank
2. Walks to rune altar (air altar south of Falador?)
3. TotalSnake (or dedicated crafter) stands at altar with talisman
4. Snakegame00 drop-trades essence batches
5. Crafter crafts runes, banks them
6. Sell runes for GP or use for Magic training

*Need to verify: Where is the air altar? Does crafting work? What's the XP/rune?*

### 99 Party Protocol (Theory)
When TotalSnake hits a 99:
1. All available bots travel to a celebration spot (Lumbridge fountain?)
2. Bots arrive and form a circle
3. Chat celebration — each bot says something
4. Main announces the achievement
5. Screenshot moment (the human watches)
6. Log the achievement in lab_log.md with timestamp

## Lessons From The Army

### From snake0 (Combat Specialist)
- Dark wizards at Draynor are excellent XP — close to bank, drop runes
- Mithril scimitar is solid mid-game. Next upgrade: adamant (req 30 Atk)
- Dark wizard curse drains Attack temporarily — doesn't matter at high CB
- ~287k combat XP/hour at dark wizards with combat_grind.ts

### From Snakegame00 (Mining Speedrunner)
- Rune essence mining is ~710 essence/hour
- The script runs for 6+ hours with zero failures
- Mining 99 took roughly 12-15 hours total across sessions
- Aubury teleport → mine → portal → bank is the tightest loop possible

### From qfoPt13HD (Skiller)
- WC59 achieved — methods unknown (pre-codex era)
- Thieving 40 — men then farmers progression works

### From snektest (Low-level)
- Bronze gear is painful. Skip it with drop trades if possible.
- Cows are reliable early combat but boring

## Open Questions
- What quests are available on this server? Need to catalog.
- Where are all the altars for Runecrafting?
- What's the best food source at low cooking?
- Is there a Stronghold of Security? (good early GP + XP)
- What monsters drop good mid-game gear?
- How do prayer protection prayers work in this version?
- Is the Wilderness accessible? What's up there?

## Speed Runner Assignments (Planned)
| Skill | Bot | Method | Status |
|-------|-----|--------|--------|
| Mining | Snakegame00 (→snakegod0) | Rune essence at Aubury | **99 COMPLETE** |
| Fishing | TBD (snakegod1) | Shrimp→trout→salmon→lobster | Not started |
| Woodcutting | TBD (snakegod2) | Trees→oaks→willows→yews | Not started |
| Thieving | TBD (snakegod3) | Men→farmers→warriors→paladins | Not started |
| Cooking | TBD | Cook fish from fishing runner | Not started |
| All others | TBD | Research optimal methods | Not started |

*Each speed runner should have its own optimized script. Learnings flow back here.*
