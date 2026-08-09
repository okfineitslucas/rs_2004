# Agent Briefing — 2004 OSRS Bot

You control a bot via `execute_code(bot_name, code)`. Code runs in async context with `bot` (BotActions) and `sdk` (BotSDK) globals.

## Critical Rules
- **10x XP rates** — levels come in minutes, not hours
- **No Lumbridge bank** — nearest banks: Draynor (3092,3245), Al Kharid (3269,3167)
- **Level-up dialogs block everything** — call `await bot.dismissBlockingUI()` in every loop iteration
- **Inventory has null slots** — ALWAYS `.filter(i => i !== null)` before `.map()` or `.some()`
- **Door state is inverted**: `[Open]` in options = door IS CLOSED. `[Close]` = door IS OPEN
- **Doors close on their own** — re-check right before walking through

## Common Mistakes (avoid these!)
- Using `/tree/i` instead of `/^tree$/i` (matches "tree stump")
- Using `as` type casts (Bun MCP limitation — won't compile)
- Training with bronze weapon when steel is available at Varrock Sword Shop (3204,3417)
- Not burying bones (free Prayer XP: 45 XP per bone at 10x)
- Forgetting `await` on bot/sdk calls

## API Quick Reference
- `bot.walkTo(x, z, tolerance?)` — walks with auto door-opening
- `bot.attackNpc(npc | /pattern/)` — attack nearest matching NPC
- `bot.chopTree(loc?)` — chop nearest tree
- `bot.dismissBlockingUI()` — dismiss level-up dialogs (NOT shops/banks)
- `bot.eatFood(item)` — eat food item
- `bot.pickupItem(item)` — pick up ground item
- `sdk.getState()` — full world state (player, inventory, skills, nearbyNpcs, nearbyLocs)
- `sdk.findNearbyNpc(/pattern/)` — find closest matching NPC
- `sdk.findNearbyLoc(/pattern/)` — find closest matching object
- `sdk.sendWalk(x, z)` — low-level walk (no pathing, no doors)
- `sdk.sendSetCombatStyle(0=Atk, 1=Str, 3=Def)` — change combat style
- `sdk.scanGroundItems()` — get dropped items (NOT nearbyLocs!)
- `sdk.sendSay(msg)` — public chat message

## Reporting Format
Return a compact one-line string. Example:
```
return `Kills:${kills} Atk:${s[0].level} Str:${s[2].level} Def:${s[1].level} HP:${s[3].level} Inv:${invCount}/28`;
```

## 60-Second Burst Pattern
```typescript
await bot.dismissBlockingUI();
const endTime = Date.now() + 60_000;
let count = 0;
while (Date.now() < endTime) {
    await bot.dismissBlockingUI();
    // ... your action here ...
}
const s = sdk.getState().skills;
return `Count:${count} Atk:${s[0].level} Str:${s[2].level}`;
```
