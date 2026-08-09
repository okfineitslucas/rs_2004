# Quests — Verified Working

## Rune Mysteries (COMPLETED)

**Rewards:** Air Talisman, access to Rune Essence mine, Runecrafting skill unlocked

### Walkthrough

1. **Talk to Duke Horacio** — Lumbridge Castle Level 1
   - **CRITICAL:** South staircase (3204,3207) is WALLED OFF from ground floor! Tower ladders go to isolated towers.
   - **Correct route:** Enter castle main hall → door at (3207,3225) → north staircase at (3204,3229) → climb up → door at (3207,3222) → Duke's hall
   - Choose "Have you any quests for me?" → "Sure, no problem."
   - Receive: Air Talisman

2. **Talk to Archmage Sedridor** — Wizards' Tower basement (3102, 9572)
   - Tower entrance: south door at (3109, 3166)
   - MUST open internal door at (3107, 3162) to reach ladder at (3104, 3162)
   - Basement: open door at (3108, 9570) to reach Sedridor
   - Choose "I'm looking for the head wizard." (NOT "What are you doing?")
   - Character auto-mentions talisman from Duke
   - Sedridor takes talisman, gives Research Package

3. **Deliver package to Aubury** — Varrock rune shop (3253, 3401)
   - Talk-to just opens his shop! Must USE package ON Aubury: `sdk.sendUseItemOnNpc(pkg.slot, aubury.index)`
   - Aubury reads it, says "talk to me again"
   - Talk again → receives Notes (research notes)

4. **Return Notes to Sedridor** — Wizards' Tower basement
   - Just Talk-to (quest auto-detects notes in inventory)
   - Massive lore dump about Runecrafting history
   - "Congratulations! Quest complete!"

### Key Learnings for Quest Bots

- **Read dialog text from `allComponents`**: `dialog.allComponents.filter(c => c.type === 4).map(c => c.text)` — the `options` array only shows buttons, not NPC speech
- **Some quest NPCs need items used ON them** (`sendUseItemOnNpc`), not just Talk-to
- **Internal doors block everything** — always check for and open closed doors between you and NPCs
- **isWaiting flag**: When `dialog.isWaiting` is true, the server hasn't processed your last click yet — don't double-click
- **Multi-floor buildings**: Use interior staircases (not exterior tower ladders) for quest NPCs
- **Underground Z offset**: +6414 from surface coordinate

### NPCs

| NPC | Location | Options | Notes |
|-----|----------|---------|-------|
| Duke Horacio | Lumbridge Castle L1 (3211, 3220) | Talk-to | Quest start |
| Sedridor | Wizards' Tower basement (3102, 9572) | Talk-to, Teleport | Teleport = Rune Essence mine |
| Aubury | Varrock (3253, 3401) | Talk-to, Trade, Teleport | Trade = rune shop, Teleport = Rune Essence |

## Cook's Assistant (COMPLETED)

**Rewards:** 300 Cooking XP (3,000 at 10x) → Cooking 51→54, 1 QP

### Walkthrough

1. **Talk to Cook** — Lumbridge Castle kitchen (3207, 3215)
   - **CRITICAL ROUTE:** Approach from east courtyard (3222,3218) → Large doors (3213,3220) → walk inside to (3210,3219) → open kitchen door at (3207,3217) → Cook is inside
   - **NEVER approach from west** — you'll get trapped in the garden behind the kitchen wall
   - Choose "What's wrong?" → "I'll get right on it"

2. **Get Egg** — Chicken coop north of Lumbridge (3235, 3295)
   - Eggs spawn on ground near chickens — walk around coop and look for ground items

3. **Get Bucket of Milk** — Cow field east of Lumbridge (3253, 3270)
   - Open cow field gate if closed
   - Dairy cow is an **NPC** (not a loc!): `sdk.sendUseItemOnNpc(bucket.slot, dairyCow.index)`
   - Need empty Bucket in inventory

4. **Get Pot of Flour** — Wheat field (3160, 3295) + Windmill (3166, 3306)
   - **Wheat field has fence** — open gate at (3163, 3291) before entering
   - Pick wheat: `sdk.sendInteractLoc(wheat.x, wheat.z, wheat.id, pickOp.opIndex)` — Pick opIndex found via `optionsWithIndex`
   - Walk to windmill (3166, 3306), open door if closed
   - Climb ladder UP twice (to top floor)
   - Use grain on hopper: `sdk.sendUseItemOnLoc(grain.slot, hopper.x, hopper.z, hopper.id)`
   - Operate hopper controls (find "Operate" option via `optionsWithIndex`)
   - Climb ladder DOWN twice (to ground floor)
   - Use pot on flour bin: `sdk.sendUseItemOnLoc(pot.slot, flourBin.x, flourBin.z, flourBin.id)`

5. **Return to Cook** — Navigate back to kitchen (same route as step 1)
   - Talk to Cook with items in inventory → quest auto-completes
   - Dismiss quest complete modal with `sdk.sendCloseModal()`

### Key Learnings

- **Lumbridge Castle has a trap zone** — the western garden/courtyard is enclosed and you can't reach the kitchen from there
- **`optionsWithIndex` is mandatory** — never hardcode opIndex values. Talk-to is often 1, Pick is often 2, but always check
- **Dairy cow = NPC interaction** — use `sendUseItemOnNpc`, not `sendUseItemOnLoc`
- **`climbFloor()` helper works great** for windmill ladders

### Script
`scripts/quests/cooks_assistant.ts` — fully working, handles resume from any step

## Approaching a New Quest (Methodology)

**MCP-first. Never script a quest you haven't probed.**

### Phase 1: Research (MCP bursts, ~5 min)
1. Look up the quest on a wiki/guide to understand the flow
2. Walk to the starting NPC via MCP
3. Talk to them and capture the FULL dialog transcript:
   ```typescript
   const r = await talkToNpcWithChoices(bot, sdk, /npc/i, [/yes|sure|certainly|quest/i]);
   return JSON.stringify(r.transcript.filter(t => t.selectedOption));
   ```
4. Note: what items are needed? Where do you go next? What dialog choices matter?

### Phase 2: Step-by-step testing (MCP bursts, ~10 min)
1. Navigate to each quest location one at a time
2. Test each NPC interaction, item use, door/stair navigation
3. Record exact coordinates, NPC names, door positions, dialog choice text
4. Log everything in the bot's `lab_log.md`

### Phase 3: Build script from verified steps
1. Every line in the script comes from a tested MCP command
2. Use `withCheckpoint(ctx, name, budgetMs, fn)` for per-step timeouts
3. Add quest progress detection (check inventory for quest items at start)
4. **ALWAYS include affirmative patterns** in dialog choices: `/yes|sure|certainly|of course|no problem/i`
5. Log dialog transcripts for debugging
6. Add `snapshot()` calls after major steps for state visibility

### Common quest patterns
- **Item-on-NPC**: Some NPCs need `sdk.sendUseItemOnNpc(slot, index)` not Talk-to
- **Multi-floor buildings**: Map the door/stair route explicitly, don't trust pathfinder
- **Underground**: Use `sdk.sendWalk()` only (no collision data)
- **Quest detection**: Check inventory for quest items to determine which step to resume from
- **Safety checks**: Eat food between long walks, avoid dark wizards at low combat

## Quest Scripting Patterns

### Using `sdk/quest-helpers.ts`

The quest-helpers module provides reusable utilities for quest automation:

```typescript
import {
    driveDialog,
    climbFloor,
    talkToNpcWithChoices,
    walkWaypoints,
} from '../../sdk/quest-helpers';
```

**`driveDialog(sdk, choices, options)`** — Click through multi-step dialogs
- Handles "click to continue" (clicks 0) vs option selection (matches by regex)
- Respects `isWaiting` to avoid double-clicks
- Extracts NPC text from `allComponents` (type=4) into a transcript
- Returns `{ success, transcript, pages }`

```typescript
const result = await driveDialog(sdk, [/quest/i, /sure/i]);
// Check transcript for quest text:
const allText = result.transcript.flatMap(t => t.npcText).join(' ');
```

**`talkToNpcWithChoices(bot, sdk, npc, choices)`** — Talk + drive combo
```typescript
await talkToNpcWithChoices(bot, sdk, /duke horacio/i, [/quest/i, /sure/i]);
```

**`climbFloor(bot, sdk, target, direction)`** — Climb stairs/ladders
```typescript
await climbFloor(bot, sdk, /staircase/i, 'up');
await climbFloor(bot, sdk, /ladder/i, 'down');
```

**`walkWaypoints(bot, waypoints)`** — Walk a series of coordinates
```typescript
await walkWaypoints(bot, [
    { x: 3222, z: 3218 },
    { x: 3200, z: 3200 },
    { x: 3109, z: 3168 },
]);
```

### Quest Script Template

```typescript
import { runScript } from '../../sdk/runner';
import { talkToNpcWithChoices, climbFloor, walkWaypoints } from '../../sdk/quest-helpers';

await runScript(async ({ bot, sdk, log }) => {
    // 1. Walk to quest NPC
    await walkWaypoints(bot, [{ x: ..., z: ... }]);

    // 2. Talk with dialog choices
    const result = await talkToNpcWithChoices(bot, sdk, /npc name/i, [
        /dialog choice 1/i,
        /dialog choice 2/i,
    ]);

    // 3. Check inventory for quest items
    const inv = sdk.getState()?.inventory;
    const hasItem = inv?.some(i => /quest item/i.test(i.name));

    // 4. Use item on NPC if needed
    await bot.useItemOnNpc(/item/i, /npc/i);
}, { timeout: 10 * 60_000 });
```

### Tips (Hard-Won)
- **NEVER use `bot.useItemOnNpc()` on shop NPCs** — it walks to NPC which triggers combat. Use `sdk.sendUseItemOnNpc(slot, index)` directly after walking close first.
- **Use `talkToNpcWithChoices()` not `bot.talkTo()`** near chests/crates — `talkTo()` uses `tryOpenBlockingDoor` which grabs ANY nearest "Open" object (including chests!)
- **Per-step timeouts, not global** — wrap each quest step in `withCheckpoint(ctx, name, budgetMs, fn)` using `Promise.race`. Typical budgets: walks 60-90s, NPC interactions 45s, basement nav 30s. Global 5 min max.
- **Ladder/stair race condition** — always check Z at TOP of retry loop. A climb may succeed but stale "can't reach" messages make the function think it failed. Next iteration finds no matching ladder (wrong floor).
- **Always check inventory after item-use** — the action may report failure but the item was consumed. Check `hasItem()` before throwing.
- Space waypoints 20-30 tiles apart for reliable long-distance pathing
- Always verify quest items in inventory after dialog steps
- **Underground has NO collision data** — `bot.walkTo()` fails in basements. Use `sdk.sendWalk()` only.
