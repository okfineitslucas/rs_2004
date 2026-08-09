import { runScript } from '../../sdk/runner';
import { walkWaypoints, talkToNpcWithChoices } from '../../sdk/quest-helpers';

/**
 * The Restless Ghost Quest
 * Reward: 1,125 Prayer XP (11,250 at 10x) — Prayer 1→31 or 31→51
 * Requirements: None
 *
 * Steps:
 * 1. Talk to Father Aereck in Lumbridge Church
 * 2. Talk to Father Urhney in Lumbridge Swamp → get Ghostspeak amulet
 * 3. Equip amulet, open coffin in Lumbridge graveyard
 * 4. Talk to ghost → skull is in Wizards' Tower basement
 * 5. Go to Wizards' Tower basement, pick up skull (skeleton spawns, harmless)
 * 6. Return skull to coffin → quest complete
 *
 * CRITICAL MAP NOTES (2004scape):
 * - Father Urhney is at (3230, 3149) near the Lumbridge Swamp MINE, NOT (3147,3175)
 * - No path from Lumbridge to swamp going south — must go via Draynor
 * - No path through graveyard wall — must approach from Lumbridge (north/east) side
 * - Underground has no collision data — use sdk.sendWalk() only
 */

const BOT_NAME = process.argv[2] || 'TotalSnake';

// Waypoints
const DRAYNOR_BANK = { x: 3092, z: 3245 };
const FATHER_AERECK = { x: 3243, z: 3208 }; // Lumbridge Church area
const TO_SWAMP = [
    { x: 3100, z: 3200 },  // South from Draynor
    { x: 3130, z: 3190 },  // East through swamp
    { x: 3220, z: 3155 },  // Near swamp mine
    { x: 3230, z: 3149 },  // Father Urhney's hut
];
const TO_GRAVEYARD_FROM_DRAYNOR = [
    { x: 3200, z: 3250 },  // East from Draynor
    { x: 3240, z: 3220 },  // Lumbridge area
    { x: 3246, z: 3198 },  // Graveyard approach (from north/Lumbridge side)
];
const TO_WIZARDS_TOWER = [
    { x: 3200, z: 3230 },  // West from Lumbridge
    { x: 3150, z: 3240 },  // Past Draynor
    { x: 3115, z: 3210 },  // South toward tower
    { x: 3109, z: 3168 },  // Tower entrance
];
const TO_LUMBRIDGE_FROM_TOWER = [
    { x: 3115, z: 3210 },  // North from tower
    { x: 3150, z: 3240 },  // NE toward Draynor
    { x: 3200, z: 3250 },  // East
    { x: 3240, z: 3220 },  // Lumbridge
    { x: 3246, z: 3198 },  // Graveyard
];

await runScript(async ({ bot, sdk, log }) => {
    // Check quest progress — do we already have the amulet or skull?
    const hasAmulet = sdk.findInventoryItem(/ghostspeak/i) || sdk.findEquipmentItem(/ghostspeak/i);
    const hasSkull = sdk.findInventoryItem(/skull/i);

    // === STEP 1: Talk to Father Aereck (skip if we have amulet already) ===
    if (!hasAmulet && !hasSkull) {
        log('Step 1: Talking to Father Aereck...');
        await walkWaypoints(bot, [FATHER_AERECK]);
        await talkToNpcWithChoices(bot, sdk, /aereck/i, [
            /ghost|restless|graveyard/i,
            /yes|sure|certainly|of course|no problem/i,
        ]);
        log('Step 1 complete — sent to Father Urhney');
    }

    // === STEP 2: Get Ghostspeak amulet from Father Urhney ===
    if (!hasAmulet && !hasSkull) {
        log('Step 2: Walking to Father Urhney in Lumbridge Swamp...');
        await walkWaypoints(bot, TO_SWAMP);

        // Talk to Urhney — he's inside a hut, may need door
        const urhney = sdk.findNearbyNpc(/urhney/i);
        if (!urhney) {
            log('Urhney not found — trying to open door');
            await bot.openDoor(/door/i);
            await new Promise(r => setTimeout(r, 600));
        }

        const talkOpt = sdk.findNearbyNpc(/urhney/i);
        if (talkOpt) {
            sdk.sendInteractNpc(talkOpt.index, talkOpt.optionsWithIndex.find(o => /talk/i.test(o.text)).opIndex);
            await new Promise(r => setTimeout(r, 2000));
        }

        // Drive dialog
        for (let i = 0; i < 30; i++) {
            const s = sdk.getState();
            if (!s.dialog?.isOpen) { await new Promise(r => setTimeout(r, 300)); continue; }
            if (s.dialog.isWaiting) { await new Promise(r => setTimeout(r, 200)); continue; }
            const opts = s.dialog.options || [];
            const questOpt = opts.find(o => /ghost|aereck|restless|amulet|graveyard|father/i.test(o.text));
            if (questOpt) {
                await sdk.sendClickDialog(questOpt.index);
            } else {
                await sdk.sendClickDialog(0);
            }
            await new Promise(r => setTimeout(r, 600));
        }

        const amulet = sdk.findInventoryItem(/ghostspeak/i);
        if (!amulet) throw new Error('Failed to get Ghostspeak amulet!');
        log('Got Ghostspeak amulet!');
    }

    // === Equip amulet ===
    const invAmulet = sdk.findInventoryItem(/ghostspeak/i);
    if (invAmulet) {
        const wearOpt = invAmulet.optionsWithIndex.find(o => /wear/i.test(o.text));
        if (wearOpt) await sdk.sendUseItem(invAmulet.slot, wearOpt.opIndex);
        await new Promise(r => setTimeout(r, 600));
        log('Equipped Ghostspeak amulet');
    }

    // === STEP 3: Open coffin and talk to ghost ===
    if (!hasSkull) {
        log('Step 3: Walking to Lumbridge graveyard...');
        // Route depends on where we are — go via Draynor if coming from swamp
        const p = sdk.getState().player;
        if (p.worldX < 3150) {
            // Coming from swamp/west — go north to Draynor then east
            await bot.walkTo(3092, 3245);
            await walkWaypoints(bot, TO_GRAVEYARD_FROM_DRAYNOR);
        } else {
            await walkWaypoints(bot, TO_GRAVEYARD_FROM_DRAYNOR);
        }

        // Open coffin (need to open graveyard door first)
        await bot.dismissBlockingUI();
        const coffin = sdk.findNearbyLoc(/coffin/i);
        if (coffin) {
            // Open coffin
            const openOp = coffin.optionsWithIndex.find(o => /^open$/i.test(o.text));
            if (openOp) {
                sdk.sendInteractLoc(coffin.x, coffin.z, coffin.id, openOp.opIndex);
                await new Promise(r => setTimeout(r, 2000));
            }
            // Click through "You open the coffin" dialog
            for (let i = 0; i < 5; i++) {
                const s = sdk.getState();
                if (s.dialog?.isOpen) await sdk.sendClickDialog(0);
                await new Promise(r => setTimeout(r, 600));
            }
        }

        // Talk to ghost
        await new Promise(r => setTimeout(r, 1000));
        const ghost = sdk.findNearbyNpc(/ghost/i);
        if (ghost) {
            sdk.sendInteractNpc(ghost.index, ghost.optionsWithIndex.find(o => /talk/i.test(o.text)).opIndex);
            await new Promise(r => setTimeout(r, 2000));

            for (let i = 0; i < 25; i++) {
                const s = sdk.getState();
                if (!s.dialog?.isOpen) { await new Promise(r => setTimeout(r, 300)); continue; }
                if (s.dialog.isWaiting) { await new Promise(r => setTimeout(r, 200)); continue; }
                const opts = s.dialog.options || [];
                const questOpt = opts.find(o => /yes|yep|skull|head|help|what|where/i.test(o.text));
                if (questOpt) await sdk.sendClickDialog(questOpt.index);
                else await sdk.sendClickDialog(0);
                await new Promise(r => setTimeout(r, 600));
            }
            log('Ghost says skull is in Wizards Tower basement');
        }
    }

    // === STEP 4: Get skull from Wizards' Tower basement ===
    if (!hasSkull && !sdk.findInventoryItem(/skull/i)) {
        log('Step 4: Walking to Wizards Tower...');
        await walkWaypoints(bot, TO_WIZARDS_TOWER);

        // Enter tower — open door
        await bot.openDoor(/door/i);
        await new Promise(r => setTimeout(r, 600));
        sdk.sendWalk(3109, 3164);
        await new Promise(r => setTimeout(r, 1500));

        // Open internal door
        const intDoor = sdk.getState().nearbyLocs.find(l =>
            /door/i.test(l.name) && l.options?.includes('Open') && l.x >= 3106 && l.x <= 3108
        );
        if (intDoor) {
            const op = intDoor.optionsWithIndex.find(o => /open/i.test(o.text));
            sdk.sendInteractLoc(intDoor.x, intDoor.z, intDoor.id, op.opIndex);
            await new Promise(r => setTimeout(r, 1000));
        }

        // Climb ladder down
        const ladder = sdk.findNearbyLoc(/ladder/i);
        if (ladder) {
            const op = ladder.optionsWithIndex.find(o => /climb/i.test(o.text));
            sdk.sendInteractLoc(ladder.x, ladder.z, ladder.id, op.opIndex);
            await new Promise(r => setTimeout(r, 2500));
        }

        log('In basement — looking for skull...');

        // Open door at (3108, 9570) if needed
        const baseDoor = sdk.getState().nearbyLocs.find(l =>
            /door/i.test(l.name) && l.options?.includes('Open')
        );
        if (baseDoor) {
            const op = baseDoor.optionsWithIndex.find(o => /open/i.test(o.text));
            sdk.sendInteractLoc(baseDoor.x, baseDoor.z, baseDoor.id, op.opIndex);
            await new Promise(r => setTimeout(r, 1000));
        }

        // Walk toward skull area (underground = sendWalk)
        sdk.sendWalk(3110, 9568);
        await new Promise(r => setTimeout(r, 2000));

        // Open second door if needed
        const door2 = sdk.getState().nearbyLocs.find(l =>
            /door/i.test(l.name) && l.options?.includes('Open')
        );
        if (door2) {
            const op = door2.optionsWithIndex.find(o => /open/i.test(o.text));
            sdk.sendInteractLoc(door2.x, door2.z, door2.id, op.opIndex);
            await new Promise(r => setTimeout(r, 1000));
        }

        sdk.sendWalk(3120, 9567);
        await new Promise(r => setTimeout(r, 3000));

        // Pick up skull
        const skull = sdk.getGroundItems().find(g => /skull/i.test(g.name));
        if (skull) {
            await bot.pickupItem(skull);
            await new Promise(r => setTimeout(r, 1500));
        }

        // Skeleton spawns — ignore it, run to ladder
        await bot.dismissBlockingUI();
        sdk.sendWalk(3103, 9576);
        await new Promise(r => setTimeout(r, 3000));

        // Climb ladder up
        const ladderUp = sdk.findNearbyLoc(/ladder/i);
        if (ladderUp) {
            const op = ladderUp.optionsWithIndex.find(o => /climb/i.test(o.text));
            sdk.sendInteractLoc(ladderUp.x, ladderUp.z, ladderUp.id, op.opIndex);
            await new Promise(r => setTimeout(r, 2500));
        }

        if (!sdk.findInventoryItem(/skull/i)) throw new Error('Failed to get skull!');
        log('Got skull! Heading back to graveyard...');
    }

    // === STEP 5: Return skull to coffin ===
    log('Step 5: Returning skull to coffin...');
    await walkWaypoints(bot, TO_LUMBRIDGE_FROM_TOWER);

    await bot.dismissBlockingUI();

    // Open coffin
    const finalCoffin = sdk.findNearbyLoc(/coffin/i);
    if (finalCoffin) {
        const openOp = finalCoffin.optionsWithIndex.find(o => /^open$/i.test(o.text));
        if (openOp) {
            sdk.sendInteractLoc(finalCoffin.x, finalCoffin.z, finalCoffin.id, openOp.opIndex);
            await new Promise(r => setTimeout(r, 2000));
            // Dismiss "You open the coffin" dialog
            for (let i = 0; i < 5; i++) {
                const s = sdk.getState();
                if (s.dialog?.isOpen) await sdk.sendClickDialog(0);
                await new Promise(r => setTimeout(r, 600));
            }
        }
    }

    // Use skull on coffin
    const skull = sdk.findInventoryItem(/skull/i);
    const coffin = sdk.findNearbyLoc(/coffin/i);
    if (skull && coffin) {
        await sdk.sendUseItemOnLoc(skull.slot, coffin.x, coffin.z, coffin.id);
        await new Promise(r => setTimeout(r, 3000));
    }

    // Click through quest complete dialog
    for (let i = 0; i < 15; i++) {
        const s = sdk.getState();
        if (!s.dialog?.isOpen) { await new Promise(r => setTimeout(r, 500)); continue; }
        if (s.dialog.isWaiting) { await new Promise(r => setTimeout(r, 200)); continue; }
        await sdk.sendClickDialog(0);
        await new Promise(r => setTimeout(r, 600));
    }
    await bot.dismissBlockingUI();
    await sdk.sendCloseModal();

    const prayer = sdk.getState().skills[5];
    log(`Quest complete! Prayer: ${prayer.level}`);

}, { botName: BOT_NAME, timeout: 10 * 60_000 });
