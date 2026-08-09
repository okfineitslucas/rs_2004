# Walking & Navigation

Successful patterns for movement and pathfinding.

## Basic Walking

For short distances (<30 tiles), `bot.walkTo()` works directly:

```typescript
await ctx.bot.walkTo(3222, 3218);  // Walk to Lumbridge
```

## Long Distance Walking

For distances >30 tiles, use waypoints with 20-25 tile segments:

```typescript
const WAYPOINTS_TO_BANK = [
    { x: 3270, z: 3380 },  // Step 1
    { x: 3250, z: 3395 },  // Step 2
    { x: 3230, z: 3410 },  // Step 3
    { x: 3210, z: 3425 },  // Step 4
    { x: 3185, z: 3436 },  // Final destination
];

async function walkWaypoints(ctx, waypoints) {
    for (const wp of waypoints) {
        // Try up to 3 times per waypoint
        for (let attempt = 0; attempt < 3; attempt++) {
            await ctx.bot.walkTo(wp.x, wp.z);
            await new Promise(r => setTimeout(r, 500));

            const player = ctx.sdk.getState()?.player;
            const dist = Math.sqrt(
                Math.pow(player.worldX - wp.x, 2) +
                Math.pow(player.worldZ - wp.z, 2)
            );

            if (dist <= 5) break;  // Close enough
        }
    }
}
```

## Verifying Arrival

Always check if you actually arrived:

```typescript
const result = await ctx.bot.walkTo(targetX, targetZ);

const player = ctx.sdk.getState()?.player;
const dist = Math.sqrt(
    Math.pow(player.worldX - targetX, 2) +
    Math.pow(player.worldZ - targetZ, 2)
);

if (dist > 5) {
    console.warn(`Walk failed: still ${dist.toFixed(0)} tiles away`);
}
```

## Known Routes

All verified routes are in `game-data/routes.ts` as importable constants.
Available routes: Lumbridge↔Draynor, Lumbridge↔Wizards Tower, Wizards Tower↔Varrock, Varrock Mine↔Bank, Lumbridge↔Cow Field, Cow Field↔Draynor Bank.

## CRITICAL: Door State Reading

**Object options describe available ACTIONS, not current state!**

| Options contain | Door is actually | Meaning |
|----------------|-----------------|---------|
| `[Open]` | **CLOSED** | You CAN open it (it's closed) |
| `[Close]` | **OPEN** | You CAN close it (it's open) |

This is counterintuitive but consistent across all interactable objects.

### Doors Close On Their Own
Always re-check and re-open doors RIGHT BEFORE walking through. A door you opened 3 seconds ago may already be closed.

## MOVE_OPCLICK — Let the Game Walk You There

**Most interactions auto-walk.** `sendInteractLoc(x, z, id, opIndex)` and `sendInteractNpc(idx, op)` both use MOVE_OPCLICK — the game walks you to the target and performs the action. You do NOT need to manually walk to a door before opening it.

**Pattern for blocked paths:**
1. Try to interact with your target (staircase, NPC, etc.)
2. If "I can't reach that!" → there's a door/gate between you and the target
3. Use `sendInteractLoc` on the door with its Open option — game walks you to it and opens it
4. Now retry the original interaction

**This is simpler than manual pathfinding.** Don't use complex `ensureDoorOpen` + `sendWalk` sequences when a single MOVE_OPCLICK will do.

### Lumbridge Castle Layout

**Floor 0 — Kitchen Access (Cook's Assistant):**
- **CORRECT route:** East courtyard (3222,3218) → Large doors at (3213,3220) → open if closed → walk inside to (3210,3219) → open kitchen door at (3207,3217) → Cook is at ~(3208,3215)
- **TRAP ZONE:** The western garden (x < 3207) is enclosed — approaching from here puts you behind the kitchen wall with no way in. If stuck, use `bot.walkTo(3222, 3218)` to pathfind back to the courtyard.
- **Door sequence:** Large doors (entrance) → kitchen door (3207,3217). Both use opIndex from `optionsWithIndex`.

**Floor 1 — Duke's Room (Rune Mysteries):**
- Cabinets at (3208,3224-3225) block east-west movement
- To exit Duke's room to staircase: go south around cabinets to (3208,3222), MOVE_OPCLICK on door at (3207,3222), then MOVE_OPCLICK on staircase Climb-down

## Spatial Reasoning — Collision Detection

The SDK exposes tile-level collision data from rsmod-pathfinder. All local (no server round-trip).

```typescript
// Can I walk in a straight line to that tile? (walls/obstacles block)
sdk.hasLineOfWalk(destX, destZ)  // returns boolean

// Can I see that tile? (ignores walk-only blockers like fences)
sdk.hasLineOfSight(destX, destZ) // returns boolean

// Can I step one tile in this direction? (-1, 0, or 1)
sdk.canTravel(0, 1)  // can I step north?

// What collision flags are on this tile?
sdk.isFlagged(x, z, CollisionFlag.WALL_NORTH)

// Find closed doors/gates blocking path to destination (sorted by distance)
sdk.findBlockingDoors(destX, destZ)  // returns NearbyLoc[] or [] if path clear
```

**Smart door-opening pattern:**
```typescript
// Instead of blindly opening nearest door, find the RIGHT door:
const blockers = sdk.findBlockingDoors(targetX, targetZ);
if (blockers.length > 0) {
  const door = blockers[0]; // closest blocking door
  const openOp = door.optionsWithIndex.find(o => /open/i.test(o.text));
  await sdk.sendInteractLoc(door.x, door.z, door.id, openOp.opIndex);
}
```

## Auto Door-Opening

`bot.walkTo()` has built-in door detection with `MAX_DOOR_RETRIES=3`. When the pathfinder gets stuck, it tries to open nearby doors/gates before re-pathing.

**WARNING:** `bot.walkTo()`'s door retry uses `tryOpenBlockingDoor` which grabs the NEAREST object with an "Open" option — this can be chests or crates instead of the actual door! For quest buildings with interactable furniture, use `sdk.findBlockingDoors()` or explicit `ensureDoorOpen()` targeting specific coordinates.

```typescript
// Simple outdoor walking — auto door-opening works fine:
await ctx.bot.walkTo(3250, 3260);

// Inside buildings — use spatial reasoning:
const doors = sdk.findBlockingDoors(3104, 3162);
for (const door of doors) {
  const op = door.optionsWithIndex.find(o => /open/i.test(o.text));
  if (op) await sdk.sendInteractLoc(door.x, door.z, door.id, op.opIndex);
}
await bot.walkTo(3104, 3162);
```





## Stuck Recovery Pattern

**When "I can't reach that!" repeats: STOP and diagnose, don't keep clicking.**

1. `findBlockingDoors(targetX, targetZ)` — is there a closed door/gate in the way?
2. `hasLineOfWalk(x, z)` in all 4 cardinal directions — which directions are ACTUALLY clear?
3. Walk toward a clear direction AWAY from the obstacle, then route around it
4. If truly stuck after 3 attempts, retreat to safety (Draynor bank) and restart

**Common trap:** Clicking into a wall/fence from the wrong side. Collision tools may show `canTravel=true` for immediate neighbors but the pathfinder routes into the wall for longer walks. Always check `hasLineOfWalk` to the ACTUAL target, not just 1 tile.

**Lumbridge church/graveyard wall:** Walking east from Draynor toward Al Kharid, the pathfinder can route through the south side of Lumbridge and get trapped below the church wall. Fix: use intermediate waypoints that go north first (3200, 3260) → (3250, 3250) before heading to the toll gate. The `walk_to.ts` script handles this now.

**2004scape: NO south path from Lumbridge Church to swamp!** The path south of the church/graveyard was added in a later version of the game. In 2004scape, to reach Lumbridge Swamp (Father Urhney's shack ~3147,3175), you must go WEST to Draynor first, then SOUTH from the Draynor area. Route: Lumbridge → Draynor (3092,3245) → south to swamp (3100,3200) → east to Urhney (3147,3175).

**Return to safety:** `bot.walkTo(3092, 3245)` from almost anywhere south/central works — the pathfinder handles it well going west. When in doubt, go south first (almost always clear), then west.

## Multi-Bot Coordination

When coordinating multiple bots at the same location:

1. **Gates/walls silently split pathing** — `walkTo` can route bots to opposite sides of a barrier. Two bots 1 tile apart but completely unreachable to each other.
2. **Always verify same-tile after walking** — Compare `player.worldX/worldZ` between bots before doing anything position-dependent (drop trading, etc).
3. **Use explicit coordinates in open areas** — Don't let scripts auto-pick meeting points near fences, gates, or buildings. Bank tiles like (3253, 3420) Varrock East are safe.
4. **`sendPickup` returns success on empty tiles** — Can't trust return value alone. Compare inventory counts before/after to verify actual pickup.

## Cow Field to Draynor Bank

Draynor Bank (3092, 3243) is the closest bank to Lumbridge cow field.

### DANGER: Dark Wizards
**AVOID** the area around (3220, 3220) - aggressive Dark Wizards here will attack and likely kill characters under combat level 20.

### Safe Route Strategy
Stay **north of z=3240** when walking west from cow field to Draynor. Use `walkTo` with intermediate points that curve north around the danger zone rather than walking in a straight line.

```typescript
// Safe: curve north around Dark Wizards
await ctx.bot.walkTo(3230, 3270);  // Go west, stay north
await ctx.bot.walkTo(3150, 3250);  // Continue west
await ctx.bot.walkTo(3092, 3243);  // Draynor Bank

// DANGEROUS: straight line cuts through wizard area!
await ctx.bot.walkTo(3092, 3243);  // May path through (3220, 3220)
```

## Key Coordinates

| Location | Coordinates |
|----------|-------------|
| Lumbridge spawn | (3222, 3218) |
| Lumbridge cows (field center) | (3253, 3290) |
| Cow field gate | (3253, 3270) |
| Draynor fishing | (3087, 3230) |
| Varrock West bank | (3185, 3436) |
| SE Varrock mine | (3285, 3365) |
| Lumbridge general store | (3212, 3247) |
| Lumbridge castle (thieving) | (3222, 3218) |

### Al Kharid Coordinates

| Location | Coordinates | Notes |
|----------|-------------|-------|
| Toll gate (Lumbridge side) | (3268, 3228) | Pay 10gp to enter |
| Toll gate (Al Kharid side) | (3277, 3227) | Walk here after paying |
| Al Kharid bank | (3269, 3167) | x=3269 is 1 tile west of typical "in Al Kharid" check |
| Kebab seller (Karim) | (3273, 3180) | Dialog-based shop, 1gp per kebab |
| Scimitar shop (Zeke) | (3287, 3186) | Bronze to Mithril scimitars |
| Warriors/Men (palace) | (3293, 3175) | Good thieving/combat training |
| Fishing spots | (3267, 3148) | Safe shrimp fishing (there is a lvl 14 scorpion)

### Al Kharid Toll Gate Dialog
Talk to Border Guard → "Can I come through?" → Continue → "Pay 10 gold" → Continue → select "Yes, ok." (option index 3) → Continue → gate opens. Costs 10gp. Confirmed working.

### Al Kharid Detection

```typescript
// Simple check: x >= 3270 means inside Al Kharid
// BUT note the bank is at x=3269, so use x >= 3267 for safety
function isInAlKharid(ctx): boolean {
    const player = ctx.sdk.getState()?.player;
    if (!player) return false;
    return player.worldX >= 3267 && player.worldZ < 3220;
}
```
