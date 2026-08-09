# Project Structure

```
scripts/                          # Global scripts — usable by any bot
├── skilling/
│   ├── rune_essence.ts           # Mine essence at Aubury's mine
│   ├── combat_grind.ts           # Universal combat (any NPC, loot, bury, style modes)
│   └── woodcutting_fm.ts         # Chop trees + firemaking
├── quests/
│   └── rune_mysteries.ts         # Automated quest completion
├── travel/
│   └── walk_to.ts                # Universal travel (named destinations + raw coords)
├── utility/
│   ├── create-bot.ts             # Create new bot account
│   ├── skip_tutorial.ts          # Skip tutorial island
│   ├── drop_trade.ts             # Transfer items between bots
│   ├── compact_lab_log.ts        # Compact long lab logs
│   └── search_banks.ts           # Search all bot banks for an item
├── combat-trainer/               # Full combat pipeline with gear upgrades
├── thieving/ + thieving-gp/      # Pickpocketing / stall stealing
├── fishing-speedrun/             # Multi-method fishing
├── mining-trainer/               # Mining with banking
├── woodcutting/ + firemaking/    # WC and FM trainers
├── cooking/                      # Cooking trainer
├── crafting/ + smithing/         # Crafting and smithing
├── fletching/ + fletching-gp/    # Fletching trainers
├── magic/ + ranged/ + prayer/    # Combat skill trainers
├── agility/                      # Agility course trainer
└── cowhide-banking/              # Farm + bank cowhides for GP

bots/
└── {username}/
    ├── bot.env                   # Credentials (BOT_USERNAME, PASSWORD, SERVER)
    ├── lab_log.md                # Session notes and observations
    └── bank.md                   # Bank inventory snapshot

sdk/
├── index.ts                      # BotSDK (low-level)
├── actions.ts                    # BotActions (high-level)
├── runner.ts                     # Script execution framework
├── quest-helpers.ts              # Quest utilities (driveDialog, walkWaypoints)
├── API.md                        # Auto-generated method reference
├── cli.ts                        # CLI for checking state
└── types.ts                      # Type definitions

game-data/
├── locations.ts                  # Typed coordinates (banks, shops, training, enclosures)
├── routes.ts                     # Verified waypoint arrays for common journeys
└── chat.ts                       # In-game chat system

learnings/                        # Game knowledge (grep by topic)
├── actions.md                    # ACTION COOKBOOK — proven MCP burst patterns
├── combat.md, walking.md, banking.md, shops.md, thieving.md, dialogs.md, quests.md, ...

docs/                             # Reference docs (read on demand)
├── script-runner.md              # runScript() API
└── project-structure.md          # This file
```
