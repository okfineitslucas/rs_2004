// Rune Mysteries Quest — Automated
// Run: bun bots/{botname}/rune_mysteries.ts
//
// Prerequisites: None (free-to-play quest)
// Rewards: Air Talisman, access to Rune Essence mine, Runecrafting unlocked
//
// DYNAMIC ENVIRONMENT RULES:
// - Doors close on their own — ALWAYS check+open right before walking through
// - NPCs wander — re-find fresh before every interaction (SDK handles via MOVE_OPCLICK)
// - Level-up dialogs block everything — dismissBlockingUI before every action
// - "Can't reach" messages persist — use forceTalkToNpc (via talkToNpcWithChoices)
// - Ladders/stairs: use MOVE_OPCLICK (sendInteractLoc) so game walks us there
// - Never assume state persists between actions — always re-check
// - sendTalkToNpc uses MOVE_OPCLICK — game walks to NPC, no manual step-walks needed

import { runScript, type ScriptContext } from '../../sdk/runner';
import {
    driveDialog,
    climbFloor,
    talkToNpcWithChoices,
    walkWaypoints,
} from '../../sdk/quest-helpers';
import type { BotSDK } from '../../sdk/index';
import {
    LUMBRIDGE_TO_WIZARDS_TOWER,
    WIZARDS_TOWER_TO_VARROCK,
    VARROCK_TO_WIZARDS_TOWER,
} from '../../game-data/routes';

// ============ Per-Step Checkpoints ============

const stepTimings: Array<{ name: string; durationMs: number }> = [];

async function withCheckpoint(ctx: ScriptContext, name: string, budgetMs: number, fn: () => Promise<void>) {
    const start = Date.now();
    ctx.log(`\n== ${name} (budget: ${Math.round(budgetMs / 1000)}s) ==`);
    try {
        await Promise.race([
            fn(),
            new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`${name} exceeded ${budgetMs}ms budget`)), budgetMs)),
        ]);
        const elapsed = Date.now() - start;
        stepTimings.push({ name, durationMs: elapsed });
        ctx.log(`[${name}] Done in ${(elapsed / 1000).toFixed(1)}s`);
    } catch (e: any) {
        const elapsed = Date.now() - start;
        stepTimings.push({ name, durationMs: elapsed });
        ctx.error(`[${name}] FAILED after ${(elapsed / 1000).toFixed(1)}s: ${e.message}`);
        throw e;
    }
}

function printTimingReport(log: (msg: string) => void) {
    log('\n=== Quest Timing ===');
    let total = 0;
    for (const step of stepTimings) {
        const secs = (step.durationMs / 1000).toFixed(1);
        log(`${step.name.padEnd(24)} ${secs}s`);
        total += step.durationMs;
    }
    log(`${'TOTAL'.padEnd(24)} ${(total / 1000).toFixed(1)}s`);
}

// ============ Quest Commentary ============

function getPlayerName(ctx: ScriptContext): string {
    return ctx.sdk.getState()?.player?.name ?? 'Adventurer';
}

const COMMENTARY = {
    questStart: [
        (name: string) => `${name} cracks their knuckles. Time to unravel some Rune Mysteries.`,
        (name: string) => `"I've got a good feeling about this," mutters ${name}, who has never been right about that.`,
        (name: string) => `${name} sets out on the noble quest of... running errands for wizards.`,
    ],
    dukeApproach: [
        (name: string) => `${name} approaches the Duke. Act natural. Don't mention the chickens downstairs.`,
        (name: string) => `Nothing says "qualified adventurer" like ${name} barging into a Duke's bedroom.`,
        (name: string) => `${name} adjusts their bronze axe and tries to look respectable. It doesn't work.`,
    ],
    gotTalisman: [
        (name: string) => `${name} pockets the Air Talisman. It's warm. Is it supposed to be warm?`,
        (name: string) => `"Ooh, shiny," says ${name}, shoving a mystical artifact into their pack next to a tinderbox.`,
        (name: string) => `The Duke hands over an ancient talisman like it's junk mail. ${name} accepts graciously.`,
    ],
    towerApproach: [
        (name: string) => `${name} eyes the Wizards' Tower. The last one burned down. Encouraging.`,
        (name: string) => `"Basement of a wizard tower. What could go wrong?" — ${name}, moments before something goes wrong.`,
        (name: string) => `${name} descends into darkness. At least it's not the Lumbridge Swamp.`,
    ],
    gotPackage: [
        (name: string) => `${name} is now a courier. Years of combat training, for this.`,
        (name: string) => `Sedridor hands over a "research package." ${name} resists the urge to open it.`,
        (name: string) => `"Take this to Aubury," says the wizard. ${name} doesn't ask why he can't teleport it himself.`,
    ],
    varrockWalk: [
        (name: string) => `${name} sets off for Varrock. It's a long walk. They should have leveled Agility.`,
        (name: string) => `${name} power-walks past the dark wizards. Nothing to see here, just a delivery person.`,
        (name: string) => `The road to Varrock stretches on. ${name} wonders if this is what "adventure" means.`,
    ],
    auburyDelivery: [
        (name: string) => `${name} hands a mysterious package to a shopkeeper. This is definitely not suspicious.`,
        (name: string) => `Aubury reads the package. ${name} pretends to browse runes and not eavesdrop.`,
        (name: string) => `"Oh it's from Sedridor!" says Aubury. ${name} nods like they understand wizard politics.`,
    ],
    returnTrip: [
        (name: string) => `Back to the tower. ${name} could do this walk blindfolded by now.`,
        (name: string) => `${name} retraces their steps. The dark wizards wave. Wait, that's a spell— RUN.`,
        (name: string) => `"Another trip across the kingdom," sighs ${name}. "At least I'm getting my steps in."`,
    ],
    questComplete: [
        (name: string) => `${name} has unlocked Runecrafting! ...They'll probably never use it.`,
        (name: string) => `Quest complete! ${name} is now slightly more qualified to do wizard errands.`,
        (name: string) => `Sedridor is impressed. ${name} tries not to let the power go to their head.`,
    ],
    doorStuck: [
        (name: string) => `${name} vs. a door. The eternal struggle.`,
        (name: string) => `The door is closed. Again. ${name} wonders who keeps closing these.`,
        (name: string) => `"Who designed this castle?" ${name} mutters, yanking another door open.`,
    ],
    cantReach: [
        (name: string) => `${name} flails at the air. "I can't reach that!" Classic.`,
        (name: string) => `Pathing issues. ${name} takes a deep breath and tries a different angle.`,
    ],
};

type CommentaryKey = keyof typeof COMMENTARY;
let commentaryCounters: Record<string, number> = {};

function quip(ctx: ScriptContext, key: CommentaryKey): string {
    const pool = COMMENTARY[key];
    const idx = (commentaryCounters[key] ?? 0) % pool.length;
    commentaryCounters[key] = idx + 1;
    return pool[idx](getPlayerName(ctx));
}

/** Say a quip in-game AND log it. */
async function sayQuip(ctx: ScriptContext, key: CommentaryKey) {
    const line = quip(ctx, key);
    ctx.log(line);
    await ctx.sdk.sendSay(line);
}

// ============ Inventory Helpers ============

function hasItem(ctx: ScriptContext, pattern: RegExp): boolean {
    return ctx.sdk.getState()?.inventory?.some(i => i && pattern.test(i.name)) ?? false;
}

function listInventory(ctx: ScriptContext): string {
    const items = ctx.sdk.getState()?.inventory?.filter(i => i !== null) ?? [];
    return items.map(i => i.name).join(', ');
}

// ============ Diagnostics ============

function snapshot(ctx: ScriptContext, label: string) {
    const s = ctx.sdk.getState();
    if (!s?.player) { ctx.log(`[${label}] NO STATE`); return; }
    const p = s.player;
    const inv = listInventory(ctx);
    const npcs = s.nearbyNpcs
        .filter(n => !/^(rat|man|woman|butterfly|giant rat|imp|spider)$/i.test(n.name))
        .slice(0, 5)
        .map(n => `${n.name} d=${n.distance}`).join(', ');
    const doors = s.nearbyLocs
        .filter(l => /^(door|large door|gate)$/i.test(l.name) && l.distance <= 8)
        .map(d => `${d.name}@(${d.x},${d.z}) d=${d.distance} [${d.options}]`).join(', ');
    ctx.log(`[${label}] Pos:(${p.worldX},${p.worldZ}) Floor:${p.level} HP:${s.skills[3]?.current ?? '?'}/${s.skills[3]?.level ?? '?'} | Inv:[${inv}] | NPCs:[${npcs}] | Doors:[${doors}]`);
}

// ============ Safety ============

async function safetyCheck(ctx: ScriptContext): Promise<void> {
    const s = ctx.sdk.getState();
    if (!s?.player) return;
    const hp = s.skills[3];
    if (!hp) return;

    if (hp.current > 0 && hp.current < hp.level * 0.5) {
        const food = s.inventory?.find(i =>
            i && i.optionsWithIndex?.some(o => /^eat$/i.test(o.text))
        );
        if (food) {
            ctx.log(`Low HP (${hp.current}/${hp.level}) — eating ${food.name}`);
            await ctx.bot.eatFood(food);
        } else {
            ctx.warn(`Low HP (${hp.current}/${hp.level}) — no food available!`);
        }
    }
}

// ============ Dynamic Door Handling ============

/**
 * Ensure a door near (x, z) is open. Checks +/-1 tile since doors shift position.
 * Uses sendInteractLoc (MOVE_OPCLICK) so the game walks us to the door.
 * On "can't reach": walks TO the door tile (MOVE_OPCLICK lands us adjacent since
 * the door blocks its own tile), then re-finds and retries.
 */
async function ensureDoorOpen(sdk: BotSDK, x: number, z: number, log?: (msg: string) => void): Promise<boolean> {
    for (let attempt = 0; attempt < 4; attempt++) {
        const door = sdk.getNearbyLocs().find(
            l => /door|gate/i.test(l.name)
                && Math.abs(l.x - x) <= 1 && Math.abs(l.z - z) <= 1
        );
        if (!door) return false;

        // Already open? (has "Close" option = door IS OPEN)
        if (door.optionsWithIndex.some(o => /^close$/i.test(o.text))) return true;

        const openOpt = door.optionsWithIndex.find(o => /^open$/i.test(o.text));
        if (!openOpt) return false;

        if (log && attempt === 0) log(`Opening ${door.name} at (${door.x},${door.z})...`);

        const startTick = sdk.getState()?.tick ?? 0;

        // MOVE_OPCLICK: game walks us to the door and opens it
        await sdk.sendInteractLoc(door.x, door.z, door.id, openOpt.opIndex);

        // Wait for door to open OR "can't reach"
        let cantReach = false;
        try {
            await sdk.waitForCondition(s => {
                for (const msg of s.gameMessages) {
                    if (msg.tick > startTick) {
                        const text = msg.text.toLowerCase();
                        if (text.includes("can't reach") || text.includes("cannot reach")) {
                            return true;
                        }
                    }
                }
                const doorNow = s.nearbyLocs.find(
                    l => /door|gate/i.test(l.name)
                        && Math.abs(l.x - x) <= 1 && Math.abs(l.z - z) <= 1
                );
                return !doorNow || doorNow.optionsWithIndex.some(o => /^close$/i.test(o.text));
            }, 4000);
        } catch {
            if (log) log(`Door open timed out (attempt ${attempt + 1})`);
            continue;
        }

        // Check if it was "can't reach"
        const msgs = sdk.getState()?.gameMessages ?? [];
        cantReach = msgs.some(m => m.tick > startTick &&
            (m.text.toLowerCase().includes("can't reach") || m.text.toLowerCase().includes("cannot reach")));

        if (cantReach) {
            if (log) log(`Can't reach door — repositioning (attempt ${attempt + 1})...`);
            // Walk to the door's own tile — we'll end up adjacent since the door blocks it.
            // Then on next attempt MOVE_OPCLICK will work from this closer position.
            await sdk.sendWalk(door.x, door.z);
            await sdk.waitForTicks(3);

            // Re-find door (may have shifted) and try from specific adjacent tiles
            const doorRefresh = sdk.getNearbyLocs().find(
                l => /door|gate/i.test(l.name)
                    && Math.abs(l.x - x) <= 1 && Math.abs(l.z - z) <= 1
            );
            if (doorRefresh) {
                // Try walking to each cardinal direction from the door
                const offsets = [[0, 1], [0, -1], [1, 0], [-1, 0]];
                const [dx, dz] = offsets[attempt % offsets.length];
                await sdk.sendWalk(doorRefresh.x + dx, doorRefresh.z + dz);
                await sdk.waitForTicks(2);
            }
            continue;
        }

        // Verify it actually opened
        const doorAfter = sdk.getNearbyLocs().find(
            l => /door|gate/i.test(l.name)
                && Math.abs(l.x - x) <= 1 && Math.abs(l.z - z) <= 1
        );
        if (!doorAfter || doorAfter.optionsWithIndex.some(o => /^close$/i.test(o.text))) {
            return true;
        }
    }
    return false;
}

/** Retry an action up to maxRetries times with diagnostic logging. */
async function retry<T>(
    ctx: ScriptContext,
    label: string,
    action: () => Promise<T>,
    isSuccess: (result: T) => boolean,
    maxRetries: number = 3
): Promise<T> {
    let lastResult: T | undefined;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        await ctx.bot.dismissBlockingUI();
        await safetyCheck(ctx);
        lastResult = await action();
        if (isSuccess(lastResult)) return lastResult;
        ctx.warn(`[${label}] Attempt ${attempt}/${maxRetries} failed`);
        snapshot(ctx, `${label} retry`);
        if (attempt < maxRetries) await ctx.sdk.waitForTicks(2);
    }
    return lastResult!;
}

// ============ Lumbridge Castle Navigation ============
// The pathfinder routes OUTSIDE castle walls. Interior movement must use
// sendWalk (raw walk) through opened doors. Key layout:
// - East entrance: Large doors at ~(3213, 3220/3221) from courtyard
// - Throne room: ~(3209-3212, 3220-3225) interior
// - North wing door: ~(3207, 3225/3226) leads to staircase room
// - North staircase: (3204, 3229) — Climb-up to Floor 1
// - Floor 1 Duke's door: ~(3207, 3222) — leads to Duke Horacio's room

/**
 * Walk step-by-step through castle interior using sendWalk.
 * Opens doors as needed, verifies position after each step.
 */
async function castleWalkThrough(
    sdk: BotSDK,
    steps: Array<{ x: number; z: number; door?: { x: number; z: number } }>,
    log?: (msg: string) => void,
    tolerance: number = 3
): Promise<boolean> {
    for (const step of steps) {
        // Open door first if specified
        if (step.door) {
            await ensureDoorOpen(sdk, step.door.x, step.door.z, log);
            await sdk.waitForTicks(1);
        }
        await sdk.sendWalk(step.x, step.z);
        await sdk.waitForTicks(4);

        // Verify we moved close enough
        const p = sdk.getState()?.player;
        if (p) {
            const dist = Math.abs(p.worldX - step.x) + Math.abs(p.worldZ - step.z);
            if (dist > tolerance) {
                if (log) log(`Walk to (${step.x},${step.z}) landed at (${p.worldX},${p.worldZ}) d=${dist} — retrying`);
                // Retry once with door re-check
                if (step.door) await ensureDoorOpen(sdk, step.door.x, step.door.z, log);
                await sdk.sendWalk(step.x, step.z);
                await sdk.waitForTicks(4);
            }
        }
    }
    return true;
}

/** Navigate from outside to Lumbridge Castle north staircase room (ground floor). */
async function enterCastleToStaircase(ctx: ScriptContext): Promise<void> {
    const { bot, sdk, log } = ctx;
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    // Walk to courtyard area first (pathfinder can reach this)
    log('Walking to castle courtyard...');
    await bot.walkTo(3214, 3220, 2);

    // MOVE_OPCLICK on each door — game auto-walks and opens
    log('Entering castle interior...');

    // Open inner large doors via MOVE_OPCLICK
    const largeDoor = sdk.getNearbyLocs().find(
        l => /large door/i.test(l.name) && l.optionsWithIndex.some(o => /^open$/i.test(o.text))
    );
    if (largeDoor) {
        const op = largeDoor.optionsWithIndex.find(o => /^open$/i.test(o.text))!;
        await sdk.sendInteractLoc(largeDoor.x, largeDoor.z, largeDoor.id, op.opIndex);
        await sleep(2000);
    }

    // Walk into throne room
    await sdk.sendWalk(3209, 3222);
    await sleep(3000);

    // Walk adjacent to north door, open it, rush through
    await sdk.sendWalk(3208, 3224);
    await sleep(2000);
    const northDoor = sdk.getNearbyLocs().find(
        l => /^door$/i.test(l.name) && l.x === 3207 && l.z >= 3224 && l.z <= 3226
            && l.optionsWithIndex.some(o => /^open$/i.test(o.text))
    );
    if (northDoor) {
        const op = northDoor.optionsWithIndex.find(o => /^open$/i.test(o.text))!;
        await sdk.sendInteractLoc(northDoor.x, northDoor.z, northDoor.id, op.opIndex);
        await sleep(800);
        await sdk.sendWalk(3205, 3228);
        await sleep(3000);
    }
}

/** Navigate from castle interior back to courtyard (ground floor). */
async function exitCastleFromStaircase(ctx: ScriptContext): Promise<void> {
    const { bot, sdk, log } = ctx;
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    log('Exiting castle...');
    // Walk south around cabinets to door at (3207,3222)
    await sdk.sendWalk(3208, 3222);
    await sleep(2000);
    // MOVE_OPCLICK on north wing door
    const northDoor = sdk.getNearbyLocs().find(
        l => /^door$/i.test(l.name) && l.x === 3207 && l.z >= 3224 && l.z <= 3226
            && l.optionsWithIndex.some(o => /^open$/i.test(o.text))
    );
    if (northDoor) {
        const op = northDoor.optionsWithIndex.find(o => /^open$/i.test(o.text))!;
        await sdk.sendInteractLoc(northDoor.x, northDoor.z, northDoor.id, op.opIndex);
        await sleep(800);
    }
    await sdk.sendWalk(3211, 3221);
    await sleep(2000);

    // MOVE_OPCLICK on large door to exit
    const largeDoor = sdk.getNearbyLocs().find(
        l => /large door/i.test(l.name) && l.optionsWithIndex.some(o => /^open$/i.test(o.text))
    );
    if (largeDoor) {
        const op = largeDoor.optionsWithIndex.find(o => /^open$/i.test(o.text))!;
        await sdk.sendInteractLoc(largeDoor.x, largeDoor.z, largeDoor.id, op.opIndex);
        await sleep(800);
    }
    await sdk.sendWalk(3217, 3219);
    await sleep(2000);

    // From courtyard the pathfinder works normally
    await bot.walkTo(3222, 3218, 2);
}

/** Reset bot to Lumbridge spawn area. Safe fallback position. */
async function resetToLumbridge(ctx: ScriptContext): Promise<void> {
    const { bot, sdk, log } = ctx;
    const p = sdk.getState()?.player;
    if (!p) return;

    log(`Resetting from (${p.worldX},${p.worldZ}) floor ${p.level}...`);

    // If underground, climb up first
    if (p.worldZ > 9000) {
        const ladder = sdk.findNearbyLoc(/ladder/i);
        if (ladder) {
            const climbOpt = ladder.optionsWithIndex.find(o => /climb/i.test(o.text));
            if (climbOpt) {
                await sdk.sendInteractLoc(ladder.x, ladder.z, ladder.id, climbOpt.opIndex);
                await new Promise(r => setTimeout(r, 3000));
            }
        }
    }

    // If on upper floor, climb down
    if (sdk.getState()?.player?.level && sdk.getState()!.player.level > 0) {
        const stairDown = sdk.findNearbyLoc(/staircase/i);
        if (stairDown) {
            const downOpt = stairDown.optionsWithIndex.find(o => /climb.?down/i.test(o.text));
            if (downOpt) {
                await sdk.sendInteractLoc(stairDown.x, stairDown.z, stairDown.id, downOpt.opIndex);
                await new Promise(r => setTimeout(r, 3000));
            }
        }
    }

    // Walk to Lumbridge spawn
    await bot.dismissBlockingUI();
    await bot.walkTo(3222, 3218, 5);
    log('Reset to Lumbridge complete');
}

// ============ Waypoint Walking ============

/** Walk waypoints, skipping ones we're already past. */
async function smartWalkWaypoints(ctx: ScriptContext, waypoints: Array<{ x: number; z: number }>) {
    const { bot, sdk, log } = ctx;
    const p = sdk.getState()?.player;
    if (!p) throw new Error('No player state');

    let nearestIdx = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < waypoints.length; i++) {
        const d = Math.abs(p.worldX - waypoints[i].x) + Math.abs(p.worldZ - waypoints[i].z);
        if (d < nearestDist) { nearestDist = d; nearestIdx = i; }
    }
    if (nearestDist <= 10 && nearestIdx < waypoints.length - 1) nearestIdx++;

    const remaining = waypoints.slice(nearestIdx);
    if (remaining.length === 0) return { success: true, message: 'Already there', waypointsReached: 0 };

    log(`Skipping ${nearestIdx}/${waypoints.length} waypoints (already nearby)`);
    return walkWaypoints(bot, remaining);
}

// ============ Wizards' Tower Navigation ============
// The tower is circular with tricky walls. Key facts:
// - DOOR STATE: [Open] in options = door IS CLOSED (action = "Open it"). [Close] = door IS OPEN.
// - Explicitly open each door RIGHT BEFORE walking through (they close on their own)
// - Use MOVE_OPCLICK (sendInteractLoc) for ladders — game handles pathfinding
// - BASEMENT HAS NO COLLISION DATA — bot.walkTo() fails. Use sendWalk() only.
// - Basement layout: Sedridor is south-west, ladder is north-west.
//   Circular walls block direct north/south travel. Must go through east corridor via door.
//   Exit route: door(3108,9570) → east(3109,9571) → north(3109,9576) → west(3104,9575) → ladder
//   Entry route: ladder → east(3109,9576) → south(3109,9571) → door(3108,9570) → west(3106,9573)

async function useLadder(
    ctx: ScriptContext,
    direction: 'up' | 'down',
    waitCondition: (z: number) => boolean,
): Promise<void> {
    const { sdk, log } = ctx;
    const pattern = direction === 'up' ? /climb.?up/i : /climb.?down/i;
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    for (let attempt = 0; attempt < 4; attempt++) {
        await ctx.bot.dismissBlockingUI();

        // Check if we already arrived
        const curZ = sdk.getState()?.player.worldZ ?? 0;
        if (waitCondition(curZ)) {
            log(`Already at target Z=${curZ} — climb succeeded`);
            return;
        }

        const ladder = sdk.getNearbyLocs().find(
            l => /ladder/i.test(l.name) && l.optionsWithIndex.some(o => pattern.test(o.text))
        );
        if (!ladder) throw new Error(`Climb-${direction} ladder not found nearby`);
        const opt = ladder.optionsWithIndex.find(o => pattern.test(o.text))!;

        // MOVE_OPCLICK — game walks to ladder and climbs
        await sdk.sendInteractLoc(ladder.x, ladder.z, ladder.id, opt.opIndex);

        // Wait for Z to change (ignore "can't reach" — may be stale from prior sendWalk)
        try {
            await sdk.waitForCondition(s => waitCondition(s.player.worldZ), 6000);
            log(`Climbed ${direction} — Z=${sdk.getState()?.player.worldZ}`);
            return;
        } catch {
            log(`Climb-${direction} attempt ${attempt + 1} timed out, retrying...`);
        }

        // If still here, try opening nearby doors that might be blocking
        const door = sdk.getNearbyLocs().find(
            l => /door|gate/i.test(l.name) && l.optionsWithIndex.some(o => /^open$/i.test(o.text)) && l.distance <= 5
        );
        if (door) {
            const openOp = door.optionsWithIndex.find(o => /^open$/i.test(o.text))!;
            log(`Opening nearby ${door.name} at (${door.x},${door.z})...`);
            await sdk.sendInteractLoc(door.x, door.z, door.id, openOp.opIndex);
            await sleep(2000);
        }
    }
    throw new Error(`Failed to climb ${direction} after 4 attempts`);
}

async function enterWizardsTowerBasement(ctx: ScriptContext) {
    const { bot, sdk, log } = ctx;

    if ((sdk.getState()?.player.worldZ ?? 0) > 9000) {
        log('Already in basement');
    } else {
        log('Entering Wizards\' Tower...');
        await bot.walkTo(3109, 3168, 2);
        await ensureDoorOpen(sdk, 3109, 3166, log);
        await sdk.waitForTicks(1);
        await bot.walkTo(3108, 3163, 2);
        await ensureDoorOpen(sdk, 3107, 3162, log);
        await sdk.waitForTicks(1);
        await bot.walkTo(3104, 3162, 1);
        log('Climbing down to basement...');
        await useLadder(ctx, 'down', z => z > 9000);
    }

    // No collision data underground — use sendWalk only
    log('Navigating basement to Sedridor...');
    await sdk.sendWalk(3109, 9576);
    await sdk.waitForTicks(2);
    await sdk.sendWalk(3109, 9571);
    await sdk.waitForTicks(2);
    await ensureDoorOpen(sdk, 3108, 9570, log);
    await sdk.waitForTicks(1);
    await sdk.sendWalk(3106, 9573);
    await sdk.waitForTicks(2);
}

async function exitWizardsTowerBasement(ctx: ScriptContext) {
    const { bot, sdk, log } = ctx;
    if ((sdk.getState()?.player.worldZ ?? 0) < 9000) {
        log('Already above ground');
    } else {
        log('Climbing out of basement...');
        log('Navigating to ladder via east corridor...');
        await ensureDoorOpen(sdk, 3108, 9570, log);
        await sdk.waitForTicks(1);
        await sdk.sendWalk(3109, 9571);
        await sdk.waitForTicks(2);
        await sdk.sendWalk(3109, 9576);
        await sdk.waitForTicks(2);
        await sdk.sendWalk(3104, 9575);
        await sdk.waitForTicks(2);
        await useLadder(ctx, 'up', z => z < 9000);
    }

    log('Exiting Wizards\' Tower...');
    await ensureDoorOpen(sdk, 3107, 3162, log);
    await sdk.waitForTicks(1);
    await bot.walkTo(3108, 3164, 2);
    await ensureDoorOpen(sdk, 3109, 3166, log);
    await sdk.waitForTicks(1);
    await bot.walkTo(3109, 3168, 2);
}

// ============ Main Quest ============

await runScript(async (ctx) => {
    const { bot, sdk, log } = ctx;
    log('=== RUNE MYSTERIES QUEST ===');
    await bot.dismissBlockingUI();
    snapshot(ctx, 'START');
    await sayQuip(ctx, 'questStart');

    // -- Quest progress detection (null-safe) --
    const hasAirTalisman = hasItem(ctx, /air talisman/i);
    const hasPackage = hasItem(ctx, /research package|package/i);
    const hasNotes = hasItem(ctx, /notes/i);

    let startStep = 1;
    if (hasNotes) { startStep = 4; log('Detected: Have Notes -> skipping to Step 4'); }
    else if (hasPackage) { startStep = 3; log('Detected: Have Research Package -> skipping to Step 3'); }
    else if (hasAirTalisman) { startStep = 2; log('Detected: Have Air Talisman -> skipping to Step 2'); }

    // ----------------------------------------
    // STEP 1: Duke Horacio — Lumbridge Castle L1
    // ----------------------------------------
    if (startStep <= 1) {
        await withCheckpoint(ctx, 'Duke Horacio', 180_000, async () => {
            await bot.dismissBlockingUI();
            await safetyCheck(ctx);

            // Navigate INSIDE castle — pathfinder routes outside walls
            await enterCastleToStaircase(ctx);

            log('Climbing north staircase...');
            const climbUp = await climbFloor(bot, sdk, /staircase/i, 'up');
            if (!climbUp.success) throw new Error(`Climb failed: ${climbUp.message}`);
            log(`Now on floor ${climbUp.newLevel}`);

            // On floor 1 — walk through door to Duke's room
            await castleWalkThrough(sdk, [
                { x: 3210, z: 3220, door: { x: 3207, z: 3222 } },
            ], log);

            await sayQuip(ctx, 'dukeApproach');
            const dukeResult = await retry(ctx, 'Duke talk', async () => {
                return talkToNpcWithChoices(bot, sdk, /duke horacio/i, [
                    /quest|something else/i,
                    /sure|no problem|yes|certainly|of course/i,
                ]);
            }, r => r.success);

            if (!dukeResult.success) throw new Error(`Duke dialog failed: ${dukeResult.message}`);
            log(`Duke dialog: ${dukeResult.pages} pages`);
            const dukeChoices = dukeResult.transcript.filter(t => t.selectedOption).map(t => t.selectedOption);
            if (dukeChoices.length > 0) log(`Dialog choices: ${dukeChoices.join(' | ')}`);

            await sdk.waitForTicks(2);
            if (hasItem(ctx, /air talisman/i)) {
                await sayQuip(ctx, 'gotTalisman');
            } else {
                log('WARN: No Air Talisman — quest may already be in progress');
            }

            log('Returning to ground floor...');
            // Floor 1: go south around cabinets, MOVE_OPCLICK on door, then staircase
            await sdk.sendWalk(3210, 3222);
            await new Promise(r => setTimeout(r, 2000));
            await sdk.sendWalk(3208, 3222);
            await new Promise(r => setTimeout(r, 2000));
            // MOVE_OPCLICK on door (game walks us there and opens)
            const f1Door = sdk.getNearbyLocs().find(
                l => /^door$/i.test(l.name) && l.x === 3207 && l.z >= 3222 && l.z <= 3227
                    && l.optionsWithIndex.some(o => /^open$/i.test(o.text))
            );
            if (f1Door) {
                const op = f1Door.optionsWithIndex.find(o => /^open$/i.test(o.text))!;
                await sdk.sendInteractLoc(f1Door.x, f1Door.z, f1Door.id, op.opIndex);
                await new Promise(r => setTimeout(r, 1500));
            }
            // MOVE_OPCLICK on staircase climb-down
            const climbDown = await climbFloor(bot, sdk, /staircase/i, 'down');
            if (!climbDown.success) throw new Error(`Climb down failed: ${climbDown.message}`);

            log('Exiting castle...');
            await exitCastleFromStaircase(ctx);
            snapshot(ctx, 'exited castle');
        });
    }

    // ----------------------------------------
    // STEP 2: Sedridor — Wizards' Tower basement
    // ----------------------------------------
    if (startStep <= 2) {
        await withCheckpoint(ctx, 'Walk to Wizards Tower', 300_000, async () => {
            await bot.dismissBlockingUI();
            await safetyCheck(ctx);

            // If stuck inside Lumbridge Castle from a previous failed run, exit first
            const castlePos = sdk.getState()?.player;
            if (castlePos && castlePos.worldX >= 3200 && castlePos.worldX <= 3215
                && castlePos.worldZ >= 3210 && castlePos.worldZ <= 3232 && castlePos.level === 0) {
                log('Inside Lumbridge Castle — exiting first...');
                await exitCastleFromStaircase(ctx);
            }

            await sayQuip(ctx, 'towerApproach');
            const wt1 = await smartWalkWaypoints(ctx, LUMBRIDGE_TO_WIZARDS_TOWER);
            if (!wt1.success) {
                snapshot(ctx, 'walk failed');
                throw new Error(`Walk to tower: ${wt1.message}`);
            }
        });

        await withCheckpoint(ctx, 'Sedridor (first visit)', 90_000, async () => {
            await enterWizardsTowerBasement(ctx);

            log('Talking to Sedridor...');
            const sedResult = await retry(ctx, 'Sedridor talk', async () => {
                await ensureDoorOpen(sdk, 3108, 9570, log);
                return talkToNpcWithChoices(bot, sdk, /sedridor/i, [
                    /head wizard|looking for|sent me/i,
                    /yes|sure|certainly|of course|no problem|i will/i,
                ]);
            }, r => r.success);

            if (!sedResult.success) throw new Error(`Sedridor dialog failed: ${sedResult.message}`);
            log(`Sedridor dialog: ${sedResult.pages} pages`);
            // Log choices for debugging
            const sedChoices = sedResult.transcript.filter(t => t.selectedOption).map(t => t.selectedOption);
            if (sedChoices.length > 0) log(`Dialog choices: ${sedChoices.join(' | ')}`);

            await sdk.waitForTicks(2);
            if (hasItem(ctx, /research package|package/i)) {
                await sayQuip(ctx, 'gotPackage');
            } else {
                log('WARN: No Research Package in inventory');
            }
        });

        await withCheckpoint(ctx, 'Exit Tower', 60_000, async () => {
            await exitWizardsTowerBasement(ctx);
        });
    }

    // ----------------------------------------
    // STEP 3: Aubury — Varrock rune shop
    // ----------------------------------------
    if (startStep <= 3) {
        await withCheckpoint(ctx, 'Walk to Varrock', 300_000, async () => {
            await bot.dismissBlockingUI();
            await safetyCheck(ctx);

            // If still in basement or inside tower (resumed mid-quest), exit
            const playerPos = sdk.getState()?.player;
            const inBasement = (playerPos?.worldZ ?? 0) > 9000;
            const inTower = !inBasement && playerPos &&
                playerPos.worldX >= 3098 && playerPos.worldX <= 3112 &&
                playerPos.worldZ >= 3155 && playerPos.worldZ <= 3170;
            if (inBasement || inTower) {
                log(inBasement ? 'Still in basement — climbing out first...' : 'Inside tower — exiting...');
                await exitWizardsTowerBasement(ctx);
            }

            await sayQuip(ctx, 'varrockWalk');
            const wt2 = await smartWalkWaypoints(ctx, WIZARDS_TOWER_TO_VARROCK);
            if (!wt2.success) {
                snapshot(ctx, 'walk failed');
                throw new Error(`Walk to Varrock: ${wt2.message}`);
            }
            snapshot(ctx, 'at Aubury');
            await safetyCheck(ctx);
        });

        await withCheckpoint(ctx, 'Aubury Delivery', 90_000, async () => {
            // Walk close to Aubury first, then use item directly via SDK
            // bot.useItemOnNpc() has a bug where it triggers combat instead of item-use
            log('Using Research Package on Aubury...');
            await bot.dismissBlockingUI();

            // Walk to Aubury's shop area
            const aubury = sdk.findNearbyNpc(/aubury/i);
            if (!aubury) throw new Error('Aubury not found nearby');
            if (aubury.distance > 3) await bot.walkTo(aubury.x, aubury.z, 1);

            // Find package slot and NPC index, use directly
            for (let attempt = 0; attempt < 3; attempt++) {
                await bot.dismissBlockingUI();
                const inv = sdk.getState()?.inventory;
                const pkg = inv?.find(i => i && /research package/i.test(i.name));
                if (!pkg) {
                    log('Package already consumed — delivery succeeded on prior attempt');
                    break;
                }
                const aub = sdk.findNearbyNpc(/aubury/i);
                if (!aub) throw new Error('Aubury not found');

                // Walk adjacent first so sendUseItemOnNpc doesn't need to path
                if (aub.distance > 2) {
                    await bot.walkTo(aub.x, aub.z, 1);
                    await sdk.waitForTicks(1);
                }

                await sdk.sendUseItemOnNpc(pkg.slot, aub.index);

                // Wait for dialog to open (item-on-NPC triggers walk + interaction)
                try {
                    await sdk.waitForCondition(s => s.dialog.isOpen || !s.inventory?.some(i => i && /research package/i.test(i.name)), 8000);
                } catch {
                    log(`Delivery attempt ${attempt + 1} — timed out waiting, retrying...`);
                    continue;
                }

                // Drive through resulting dialog immediately
                if (sdk.getState()?.dialog.isOpen) {
                    const pkgDialog = await driveDialog(sdk);
                    log(`Package dialog: ${pkgDialog.pages} pages`);
                }

                if (!hasItem(ctx, /research package/i)) {
                    log('Package delivered!');
                    break;
                }
                log(`Delivery attempt ${attempt + 1} — package still in inventory, retrying...`);
            }

            await sayQuip(ctx, 'auburyDelivery');

            // Talk again for research notes
            log('Talking to Aubury again for notes...');
            await sdk.waitForTicks(2);
            await bot.dismissBlockingUI();
            // Close shop if Aubury opened Trade instead of Talk
            if (sdk.getState()?.shop?.isOpen) {
                await sdk.sendCloseModal();
                await sdk.waitForTicks(1);
            }
            const auburyResult = await retry(ctx, 'Aubury talk', async () => {
                await bot.dismissBlockingUI();
                if (sdk.getState()?.shop?.isOpen) {
                    await sdk.sendCloseModal();
                    await sdk.waitForTicks(1);
                }
                return talkToNpcWithChoices(bot, sdk, /aubury/i, []);
            }, r => r.success);
            log(`Aubury dialog: ${auburyResult.pages} pages`);

            await sdk.waitForTicks(1);
            if (hasItem(ctx, /notes/i)) {
                log('Got research Notes!');
            } else {
                log('WARN: No Notes in inventory');
            }
            snapshot(ctx, 'after Aubury');
        });
    }

    // ----------------------------------------
    // STEP 4: Return to Sedridor
    // ----------------------------------------
    await withCheckpoint(ctx, 'Walk back to Tower', 300_000, async () => {
        await bot.dismissBlockingUI();
        await safetyCheck(ctx);

        await sayQuip(ctx, 'returnTrip');
        const wt3 = await smartWalkWaypoints(ctx, VARROCK_TO_WIZARDS_TOWER);
        if (!wt3.success) {
            snapshot(ctx, 'walk failed');
            throw new Error(`Walk back to tower: ${wt3.message}`);
        }
    });

    await withCheckpoint(ctx, 'Sedridor (final)', 180_000, async () => {
        await enterWizardsTowerBasement(ctx);

        log('Talking to Sedridor (final)...');
        const sedFinal = await retry(ctx, 'Sedridor final', async () => {
            await ensureDoorOpen(sdk, 3108, 9570, log);
            return talkToNpcWithChoices(bot, sdk, /sedridor/i, []);
        }, r => r.success);

        log(`Final dialog: ${sedFinal.pages} pages`);

        // "Congratulations! Quest complete!" appears in GAME MESSAGES, not dialog transcript
        await bot.dismissBlockingUI();
        const msgs = sdk.getState()?.gameMessages ?? [];
        const questDone = msgs.some(m => /congratulations|quest complete/i.test(m.text));
        // Also check dialog transcript as fallback
        const allText = sedFinal.transcript.flatMap(t => t.npcText).join(' ');
        const transcriptDone = /congratulations|quest complete/i.test(allText);
        // Also check if Air Talisman returned (Sedridor gives it back on completion)
        const talismanBack = hasItem(ctx, /air talisman/i);

        if (questDone || transcriptDone || talismanBack) {
            log('');
            log('*** QUEST COMPLETE! Rune Mysteries finished! ***');
            await sayQuip(ctx, 'questComplete');

            // Let the quest complete screen stay visible for 60 seconds!
            log('Enjoying the quest complete screen for 60 seconds...');
            await new Promise(r => setTimeout(r, 60_000));
        } else {
            log('Dialog transcript (quest complete not detected):');
            for (const entry of sedFinal.transcript) {
                if (entry.npcText.length > 0) log(`  Page ${entry.page}: ${entry.npcText.join(' | ')}`);
            }
        }

        // Now close the quest-complete modal
        if (sdk.getState()?.modalOpen) {
            await sdk.sendCloseModal();
        }
        await sdk.waitForTicks(2);
    });

    snapshot(ctx, 'DONE');
    printTimingReport(log);
    return `Quest finished! ${getPlayerName(ctx)}'s inventory: ${listInventory(ctx)}`;
}, {
    timeout: 5 * 60_000,
    onDisconnect: 'wait',
});
