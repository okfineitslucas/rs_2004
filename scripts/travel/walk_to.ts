/**
 * Universal Travel Script — Robust multi-strategy pathfinding
 *
 * Usage: bun scripts/travel/walk_to.ts <botname> <destination>
 *
 * Features:
 *   - Multi-attempt with stuck detection
 *   - Automatic door/gate opening via collision tools
 *   - Known route overrides for tricky paths (toll gates, obstacles)
 *   - Offset retries when direct path fails
 *   - Progressive waypoint walking for long distances
 *
 * Examples:
 *   bun scripts/travel/walk_to.ts snake0 draynor
 *   bun scripts/travel/walk_to.ts snake0 varrock-east
 *   bun scripts/travel/walk_to.ts snake0 3253,3420
 *   bun scripts/travel/walk_to.ts snake0 list
 */

import { runScript } from '../../sdk/runner';
import { BANKS, SHOPS, TRAINING, FISHING, MINING, LANDMARKS } from '../../game-data/locations';

type Coord = { x: number; z: number };

// ============ Destinations ============

const DESTINATIONS: Record<string, Coord> = {
  'draynor-bank': BANKS.DRAYNOR, 'draynor': BANKS.DRAYNOR,
  'varrock-west': BANKS.VARROCK_WEST, 'varrock-east': BANKS.VARROCK_EAST,
  'al-kharid-bank': BANKS.AL_KHARID, 'falador-east': BANKS.FALADOR_EAST,
  'falador-west': BANKS.FALADOR_WEST,
  'varrock-swords': SHOPS.VARROCK_SWORDS, 'lowes-archery': SHOPS.LOWES_ARCHERY,
  'aubury': SHOPS.AUBURY_RUNES, 'lumbridge-shop': SHOPS.LUMBRIDGE_GENERAL,
  'bobs-axes': SHOPS.BOBS_AXES, 'al-kharid-scim': SHOPS.AL_KHARID_SCIMITAR,
  'cows': TRAINING.LUMBRIDGE_COWS, 'chickens': TRAINING.LUMBRIDGE_CHICKENS,
  'barbarians': TRAINING.BARBARIAN_VILLAGE, 'guards': TRAINING.VARROCK_GUARDS,
  'draynor-fish': FISHING.DRAYNOR_NET, 'barbarian-fish': FISHING.BARBARIAN_FLY,
  'varrock-mine': MINING.SE_VARROCK,
  'lumbridge': LANDMARKS.LUMBRIDGE_SPAWN, 'wizards-tower': LANDMARKS.WIZARDS_TOWER,
};

// ============ Known Route Overrides ============
// For paths that cross obstacles the pathfinder can't handle alone.
// Each override: if travelling from region A to region B, use these waypoints.

interface RouteOverride {
  fromRegion: (pos: Coord) => boolean;
  toRegion: (pos: Coord) => boolean;
  waypoints: Coord[];
  note: string;
}

const ROUTE_OVERRIDES: RouteOverride[] = [
  {
    // Al Kharid → Lumbridge/Draynor: go north ABOVE cow field, then west
    fromRegion: (p) => p.x >= 3270 && p.z < 3250,  // Inside Al Kharid
    toRegion: (p) => p.x < 3270,                      // West of Al Kharid border
    waypoints: [
      { x: 3280, z: 3260 },  // North out of Al Kharid
      { x: 3270, z: 3300 },  // Northwest — ABOVE cow field fencing
      { x: 3240, z: 3310 },  // West — clear of all fences
      // From here, normal pathfinding takes over to destination
    ],
    note: 'Al Kharid → West (north above cow field, avoid toll)',
  },
  {
    // Anywhere west of Al Kharid border → Al Kharid: go north ABOVE cow field
    fromRegion: (p) => p.x < 3270,                    // West of Al Kharid border
    toRegion: (p) => p.x >= 3270 && p.z < 3250,
    waypoints: [
      { x: 3240, z: 3310 },  // Northeast — above cow field fencing
      { x: 3270, z: 3300 },  // East — well north of cow field & toll gate
      { x: 3280, z: 3260 },  // Southeast — descend toward Al Kharid
    ],
    note: 'West → Al Kharid (north above cow field, avoid toll)',
  },
];

// ============ Parse CLI ============

const args = process.argv.slice(2);
const QUIET = args.includes('--quiet');
const destArg = args.find(a => !a.startsWith('--') && a !== args[0])?.toLowerCase();

if (!destArg || destArg === 'list') {
  console.log('Available destinations:');
  for (const [name, coord] of Object.entries(DESTINATIONS)) {
    console.log(`  ${name.padEnd(20)} (${coord.x}, ${coord.z})`);
  }
  process.exit(0);
}

let destX: number, destZ: number, destName: string;
const coordMatch = destArg.match(/^(\d+),(\d+)$/);
if (coordMatch) {
  destX = parseInt(coordMatch[1]!);
  destZ = parseInt(coordMatch[2]!);
  destName = `(${destX},${destZ})`;
} else if (DESTINATIONS[destArg]) {
  destX = DESTINATIONS[destArg]!.x;
  destZ = DESTINATIONS[destArg]!.z;
  destName = destArg;
} else {
  const match = Object.keys(DESTINATIONS).find(k => k.includes(destArg));
  if (match) {
    destX = DESTINATIONS[match]!.x;
    destZ = DESTINATIONS[match]!.z;
    destName = match;
  } else {
    console.error(`Unknown destination: "${destArg}". Run with "list" to see options.`);
    process.exit(1);
  }
}

console.log(`[Travel] Destination: ${destName} (${destX}, ${destZ})`);

// ============ Main Script ============

await runScript(async (ctx) => {
  const { bot, sdk, log } = ctx;
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

  function getPos(): Coord {
    const p = sdk.getState()?.player;
    return { x: p?.worldX ?? 0, z: p?.worldZ ?? 0 };
  }

  function distTo(target: Coord): number {
    const p = getPos();
    return Math.sqrt((p.x - target.x) ** 2 + (p.z - target.z) ** 2);
  }

  function distBetween(a: Coord, b: Coord): number {
    return Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
  }

  /** Try to open any doors/gates blocking the path to a target */
  async function openBlockingDoors(target: Coord): Promise<boolean> {
    const blockers = sdk.findBlockingDoors(target.x, target.z);
    if (blockers.length === 0) return false;
    for (const door of blockers) {
      const openOp = door.optionsWithIndex.find(o => /open/i.test(o.text));
      if (openOp) {
        log(`  Opening ${door.name} at (${door.x},${door.z})`);
        await sdk.sendInteractLoc(door.x, door.z, door.id, openOp.opIndex);
        await sleep(1500);
      }
    }
    return true;
  }

  /** Escape to Draynor bank via safe hardcoded steps if completely stuck */
  async function returnToSafety(): Promise<boolean> {
    const pos = getPos();
    log(`  ESCAPE: Retreating to Draynor from (${pos.x},${pos.z})`);

    // Step 1: Go south to clear any walls (south is almost always open)
    for (let i = 0; i < 3; i++) {
      const p = getPos();
      await sdk.sendWalk(p.x, p.z - 5);
      await sleep(2000);
    }

    // Step 2: Go west toward Draynor
    const p2 = getPos();
    await bot.walkTo(3092, 3245);
    await sleep(2000);

    const final = getPos();
    const atDraynor = distBetween(final, { x: 3092, z: 3245 }) <= 10;
    log(`  ESCAPE: ${atDraynor ? 'Reached Draynor safely' : `Ended at (${final.x},${final.z})`}`);
    return atDraynor;
  }

  /** Walk to a single waypoint with retries, door opening, and stuck detection */
  async function walkToPoint(target: Coord, maxAttempts = 3): Promise<boolean> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await bot.dismissBlockingUI();
      const before = getPos();

      // Try opening doors first
      await openBlockingDoors(target);

      // Walk
      await bot.walkTo(target.x, target.z);
      await sleep(300);

      const after = getPos();
      const dist = distTo(target);

      if (dist <= 5) return true;

      // Stuck detection — didn't move
      if (Math.abs(after.x - before.x) < 2 && Math.abs(after.z - before.z) < 2) {
        log(`  Stuck at (${after.x},${after.z}), attempt ${attempt + 1}/${maxAttempts}`);

        // Use spatial tools: check which directions are actually clear
        const clearDirs: Coord[] = [];
        for (const [dx, dz] of [[0,-5],[0,5],[-5,0],[5,0]]) {
          if (sdk.hasLineOfWalk(after.x + dx, after.z + dz)) {
            clearDirs.push({ x: after.x + dx, z: after.z + dz });
          }
        }

        if (clearDirs.length > 0) {
          // Walk toward the clear direction closest to our target
          clearDirs.sort((a, b) => distBetween(a, target) - distBetween(b, target));
          await bot.walkTo(clearDirs[0]!.x, clearDirs[0]!.z);
          await sleep(1500);
          const moved = getPos();
          if (distBetween(moved, before) > 2) {
            log(`  Unstuck via clear direction (${clearDirs[0]!.x},${clearDirs[0]!.z})`);
            continue; // Retry from new position
          }
        }

        // If still stuck after last attempt, escape to safety
        if (attempt === maxAttempts - 1) {
          log(`  All attempts exhausted — escaping to safety`);
          await returnToSafety();
          return false;
        }
      }
    }
    return distTo(target) <= 10;
  }

  /** Try to pay the Al Kharid toll gate (10gp) via Border Guard dialog */
  async function tryPayToll(): Promise<boolean> {
    const coins = sdk.findInventoryItem(/^coins$/i);
    if (!coins || coins.quantity < 10) return false;

    // Walk to toll gate via safe waypoints (avoid Lumbridge church/castle wall)
    const pos = getPos();
    if (pos.x < 3200) {
      // Coming from far west (Draynor etc) — need intermediate waypoints
      log(`  Approaching toll gate from west via safe route...`);
      await walkToPoint({ x: 3200, z: 3260 }); // NE, north of dark wizards
      await walkToPoint({ x: 3250, z: 3250 }); // East along road
    }
    await bot.walkTo(3268, 3228);
    await sleep(600);

    // Find Border Guard
    const guard = sdk.findNearbyNpc(/border guard/i);
    if (!guard) return false;

    log(`  Paying toll gate (10gp)...`);
    await sdk.sendInteractNpc(guard.serverIndex, 0); // Talk-to
    await sleep(1500);

    // Dialog: "Can I come through?" → Continue
    try { await sdk.waitForCondition(s => !!s.dialog, 5000); } catch { return false; }
    await sdk.sendClickDialog(0); // Continue
    await sleep(800);

    // "Pay 10 gold" → Continue
    await sdk.sendClickDialog(0); // Continue
    await sleep(800);

    // Select "Yes, ok." — option index 3
    await sdk.sendClickDialog(3);
    await sleep(800);

    // Final continue
    await sdk.sendClickDialog(0);
    await sleep(1000);

    // Dismiss any remaining dialog
    await bot.dismissBlockingUI();
    await sleep(500);

    // Walk through the now-open gate
    const afterToll = getPos();
    if (afterToll.x < 3270) {
      // Going east into Al Kharid
      await bot.walkTo(3277, 3227);
    } else {
      // Going west out of Al Kharid
      await bot.walkTo(3265, 3227);
    }
    await sleep(600);

    log(`  Toll paid! Now at (${getPos().x},${getPos().z})`);
    return true;
  }

  // ============ Execute ============

  await bot.dismissBlockingUI();
  const start = getPos();
  log(`Start: (${start.x},${start.z})`);

  const dest: Coord = { x: destX, z: destZ };
  if (distTo(dest) <= 5) {
    log('Already there!');
    return;
  }

  // Check for route overrides (Al Kharid border crossing)
  const override = ROUTE_OVERRIDES.find(r => r.fromRegion(start) && r.toRegion(dest));
  if (override) {
    // If we have 10gp, pay the toll — it's faster than the northern detour
    const coins = sdk.findInventoryItem(/^coins$/i);
    if (coins && coins.quantity >= 10) {
      log(`Have ${coins.quantity}gp — paying toll gate instead of detour`);
      const paid = await tryPayToll();
      if (paid) {
        // Toll worked, skip the override waypoints
        log(`Toll paid, continuing direct to ${destName}`);
      } else {
        log(`Toll failed, falling back to route override`);
        for (const wp of override.waypoints) {
          const ok = await walkToPoint(wp);
          if (!ok) log(`  Warning: didn't reach waypoint (${wp.x},${wp.z}), continuing...`);
          if (distTo(dest) <= 10) break;
        }
      }
    } else {
      log(`Using route override: ${override.note}`);
      for (const wp of override.waypoints) {
        const ok = await walkToPoint(wp);
        if (!ok) log(`  Warning: didn't reach waypoint (${wp.x},${wp.z}), continuing...`);
        if (distTo(dest) <= 10) break;
      }
    }
  }

  // Final walk to destination (may be the only walk if no override matched)
  if (distTo(dest) > 5) {
    const ok = await walkToPoint(dest, 5);
    if (!ok) {
      // Last resort: try intermediate waypoints
      const cur = getPos();
      const midX = Math.round((cur.x + destX) / 2);
      const midZ = Math.round((cur.z + destZ) / 2);
      log(`Direct path failed. Trying midpoint (${midX},${midZ})`);
      await walkToPoint({ x: midX, z: midZ }, 2);
      await walkToPoint(dest, 3);
    }
  }

  // Report result
  const final = getPos();
  const finalDist = distTo(dest);
  if (finalDist <= 10) {
    log(`Arrived at ${destName}: (${final.x},${final.z})`);
  } else {
    log(`WARNING: Ended at (${final.x},${final.z}) — ${finalDist.toFixed(0)} tiles from target`);
  }
}, {
  timeout: 3 * 60_000,
  onDisconnect: 'wait',
});
