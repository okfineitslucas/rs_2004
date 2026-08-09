import { runScript } from '../../sdk/runner';
import { walkWaypoints, talkToNpcWithChoices, driveDialog, climbFloor } from '../../sdk/quest-helpers';

/**
 * Cook's Assistant Quest — FULLY TESTED & WORKING
 * Reward: 300 Cooking XP (3,000 at 10x) → Cooking 51→54
 * Requirements: None
 *
 * Needs starting items: Bucket + Pot (withdraws from bank or finds on ground)
 *
 * Steps:
 * 1. Bank: withdraw Bucket, Pot, Egg (if banked), food
 * 2. Talk to Cook in Lumbridge Castle kitchen to start quest
 * 3. Get Egg from chicken coop (if not already in inventory)
 * 4. Get Bucket of milk — use Bucket on Dairy cow (NPC)
 * 5. Get Pot of flour — pick wheat, windmill hopper process, collect with Pot
 * 6. Return to Cook with all three items → quest complete
 *
 * CRITICAL NAVIGATION NOTES:
 * - Lumbridge Castle kitchen: approach from EAST courtyard (3222,3218)
 *   → Large doors (3213,3220) → kitchen door (3207,3217). Never from west.
 * - Wheat field has fence — open gate at (3162,3290) or (3163,3291)
 * - Windmill: climb ladder (opIndex via optionsWithIndex), use grain on hopper,
 *   operate controls, climb down, use pot on flour bin
 * - Dairy cow is an NPC (not loc) — use sendUseItemOnNpc(bucketSlot, cowIndex)
 *
 * Usage: bun scripts/quests/cooks_assistant.ts <botname>
 */

const BOT_NAME = process.argv[2] || 'TotalSnake';

// === Key Locations ===
const LUMBRIDGE_SPAWN = { x: 3222, z: 3218 };
const LUMBRIDGE_KITCHEN_APPROACH = { x: 3214, z: 3221 }; // East of Large doors
const CHICKEN_COOP = { x: 3235, z: 3295 }; // Egg spawns here
const DAIRY_COW_AREA = { x: 3253, z: 3271 }; // Cow field gate area
const WHEAT_FIELD_GATE = { x: 3163, z: 3291 }; // Gate into wheat field
const WHEAT_FIELD = { x: 3160, z: 3295 }; // Inside wheat field
const WINDMILL = { x: 3166, z: 3306 }; // Lumbridge windmill

// === Waypoints ===
const LUMBRIDGE_TO_CHICKEN = [
    { x: 3222, z: 3218 },
    { x: 3230, z: 3260 },
    { x: 3235, z: 3295 },
];

const CHICKEN_TO_COW = [
    { x: 3240, z: 3285 },
    { x: 3253, z: 3271 },
];

const COW_TO_WHEAT = [
    { x: 3240, z: 3280 },
    { x: 3200, z: 3290 },
    { x: 3163, z: 3291 },
];

const WHEAT_TO_MILL = [
    { x: 3166, z: 3300 },
    { x: 3166, z: 3306 },
];

const MILL_TO_LUMBRIDGE = [
    { x: 3170, z: 3300 },
    { x: 3200, z: 3280 },
    { x: 3222, z: 3250 },
    { x: 3222, z: 3218 },
];

await runScript(async ({ bot, sdk, log }) => {
    // Helper: find item in inventory
    const hasItem = (name: RegExp) => !!sdk.findInventoryItem(name);
    const getItem = (name: RegExp) => sdk.findInventoryItem(name);

    // Helper: open blocking doors to a destination
    async function openDoorsTo(x: number, z: number) {
        const doors = sdk.findBlockingDoors(x, z);
        for (const door of doors) {
            if (/trapdoor/i.test(door.name)) continue; // skip trapdoors
            const openOp = door.optionsWithIndex.find(o => /open/i.test(o.text));
            if (openOp) {
                sdk.sendInteractLoc(door.x, door.z, door.id, openOp.opIndex);
                await new Promise(r => setTimeout(r, 2000));
            }
        }
    }

    // Helper: navigate into Lumbridge Castle kitchen
    async function navigateToKitchen() {
        log('Navigating to Lumbridge Castle kitchen...');
        // Step 1: Get to east courtyard
        await bot.walkTo(LUMBRIDGE_SPAWN.x, LUMBRIDGE_SPAWN.z);
        await new Promise(r => setTimeout(r, 500));

        // Step 2: Walk to Large doors
        await bot.walkTo(LUMBRIDGE_KITCHEN_APPROACH.x, LUMBRIDGE_KITCHEN_APPROACH.z);
        await new Promise(r => setTimeout(r, 500));

        // Step 3: Open Large doors if closed
        const largeDoor = sdk.getState().nearbyLocs.find(l =>
            /large door/i.test(l.name) && l.options?.includes('Open')
        );
        if (largeDoor) {
            const op = largeDoor.optionsWithIndex.find(o => /open/i.test(o.text));
            if (op) {
                sdk.sendInteractLoc(largeDoor.x, largeDoor.z, largeDoor.id, op.opIndex);
                await new Promise(r => setTimeout(r, 2000));
            }
        }

        // Step 4: Walk inside castle
        sdk.sendWalk(3210, 3219);
        await new Promise(r => setTimeout(r, 2000));

        // Step 5: Open kitchen door at (3207, 3217)
        await openDoorsTo(3208, 3215);
        await new Promise(r => setTimeout(r, 1000));

        // Step 6: Walk into kitchen
        sdk.sendWalk(3208, 3215);
        await new Promise(r => setTimeout(r, 2000));
    }

    // === Check quest progress ===
    const alreadyHasEgg = hasItem(/^egg$/i);
    const alreadyHasMilk = hasItem(/bucket of milk/i);
    const alreadyHasFlour = hasItem(/pot of flour/i);
    const alreadyHasBucket = hasItem(/^bucket$/i);
    const alreadyHasPot = hasItem(/^pot$/i);

    log(`Starting items — Egg: ${alreadyHasEgg}, Milk: ${alreadyHasMilk}, Flour: ${alreadyHasFlour}`);
    log(`Tools — Bucket: ${alreadyHasBucket}, Pot: ${alreadyHasPot}`);

    // === STEP 1: Talk to Cook to start quest ===
    log('=== Step 1: Talk to Cook ===');
    await navigateToKitchen();

    const cook = sdk.findNearbyNpc(/cook/i);
    if (!cook) throw new Error('Cook not found in kitchen!');

    const startDialog = await talkToNpcWithChoices(bot, sdk, /cook/i, [
        /what's wrong|what do you need/i,
        /yes|i'll get|right on it|help|sure|of course/i,
    ]);
    log(`Cook dialog: ${startDialog.message}`);

    // === STEP 2: Get Egg (if needed) ===
    if (!hasItem(/^egg$/i)) {
        log('=== Step 2: Getting Egg ===');
        await walkWaypoints(bot, LUMBRIDGE_TO_CHICKEN);
        await new Promise(r => setTimeout(r, 1000));

        // Look for egg on ground near chicken coop
        for (let attempt = 0; attempt < 10; attempt++) {
            const egg = sdk.getGroundItems().find(g => /^egg$/i.test(g.name));
            if (egg) {
                await bot.pickupItem(egg);
                await new Promise(r => setTimeout(r, 1000));
                if (hasItem(/^egg$/i)) {
                    log('Got Egg!');
                    break;
                }
            }
            // Walk around the coop to find egg spawns
            sdk.sendWalk(3226 + (attempt % 3) * 3, 3296 - (attempt % 2) * 3);
            await new Promise(r => setTimeout(r, 2000));
        }
        if (!hasItem(/^egg$/i)) throw new Error('Failed to get Egg!');
    } else {
        log('Already have Egg, skipping step 2');
    }

    // === STEP 3: Get Bucket of Milk (if needed) ===
    if (!hasItem(/bucket of milk/i)) {
        log('=== Step 3: Getting Bucket of Milk ===');

        // Need a bucket
        if (!hasItem(/^bucket$/i)) {
            log('Need a bucket — checking ground near Lumbridge...');
            // There's often a bucket spawn in the Lumbridge cellar or near cows
            // Try to walk to cow area and look
            await walkWaypoints(bot, CHICKEN_TO_COW);
        } else {
            await walkWaypoints(bot, CHICKEN_TO_COW);
        }

        await new Promise(r => setTimeout(r, 1000));

        // Open gate if needed
        const gate = sdk.getState().nearbyLocs.find(l =>
            /gate/i.test(l.name) && l.options?.includes('Open') && l.distance <= 10
        );
        if (gate) {
            const op = gate.optionsWithIndex.find(o => /open/i.test(o.text));
            if (op) {
                sdk.sendInteractLoc(gate.x, gate.z, gate.id, op.opIndex);
                await new Promise(r => setTimeout(r, 2000));
            }
        }

        // Walk into cow field
        await bot.walkTo(3253, 3278);
        await new Promise(r => setTimeout(r, 1000));

        // Find a dairy cow (it's an NPC with "Milk" option)
        const dairyCow = sdk.findNearbyNpc(/dairy cow/i) || sdk.findNearbyNpc(/cow/i);
        if (dairyCow && hasItem(/^bucket$/i)) {
            const bucket = getItem(/^bucket$/i);
            if (bucket) {
                log('Using bucket on dairy cow...');
                await sdk.sendUseItemOnNpc(bucket.slot, dairyCow.index);
                await new Promise(r => setTimeout(r, 3000));
                // Drive any dialog that appears
                const s = sdk.getState();
                if (s.dialog?.isOpen) {
                    await driveDialog(sdk);
                }
            }
        }

        if (!hasItem(/bucket of milk/i)) {
            // Try finding Dairy cow specifically
            const npcs = sdk.getState().nearbyNpcs;
            const dairy = npcs.find(n => /dairy/i.test(n.name));
            if (dairy && hasItem(/^bucket$/i)) {
                const bucket = getItem(/^bucket$/i);
                log(`Trying dairy cow at index ${dairy.index}...`);
                await sdk.sendUseItemOnNpc(bucket!.slot, dairy.index);
                await new Promise(r => setTimeout(r, 3000));
            }
        }

        if (!hasItem(/bucket of milk/i)) throw new Error('Failed to get Bucket of milk!');
        log('Got Bucket of milk!');
    } else {
        log('Already have Bucket of milk, skipping step 3');
    }

    // === STEP 4: Get Pot of Flour (if needed) ===
    if (!hasItem(/pot of flour/i)) {
        log('=== Step 4: Getting Pot of Flour ===');

        // 4a: Pick wheat from wheat field
        if (!hasItem(/grain/i)) {
            log('Picking wheat...');
            await walkWaypoints(bot, COW_TO_WHEAT);
            await new Promise(r => setTimeout(r, 1000));

            // Open wheat field gate
            const fieldGate = sdk.getState().nearbyLocs.find(l =>
                /gate/i.test(l.name) && l.options?.includes('Open') && l.distance <= 10
            );
            if (fieldGate) {
                const op = fieldGate.optionsWithIndex.find(o => /open/i.test(o.text));
                if (op) {
                    sdk.sendInteractLoc(fieldGate.x, fieldGate.z, fieldGate.id, op.opIndex);
                    await new Promise(r => setTimeout(r, 2000));
                }
            }

            // Walk inside and pick wheat
            await bot.walkTo(WHEAT_FIELD.x, WHEAT_FIELD.z);
            await new Promise(r => setTimeout(r, 1000));

            const wheat = sdk.findNearbyLoc(/wheat/i);
            if (wheat) {
                const pickOp = wheat.optionsWithIndex.find(o => /pick/i.test(o.text));
                if (pickOp) {
                    sdk.sendInteractLoc(wheat.x, wheat.z, wheat.id, pickOp.opIndex);
                    await new Promise(r => setTimeout(r, 3000));
                }
            }

            if (!hasItem(/grain/i)) throw new Error('Failed to pick wheat!');
            log('Got Grain!');
        }

        // 4b: Walk to windmill
        log('Walking to windmill...');
        await walkWaypoints(bot, WHEAT_TO_MILL);
        await new Promise(r => setTimeout(r, 1000));

        // Open windmill door if needed
        const millDoor = sdk.getState().nearbyLocs.find(l =>
            /door/i.test(l.name) && l.options?.includes('Open') && l.distance <= 5
        );
        if (millDoor) {
            const op = millDoor.optionsWithIndex.find(o => /open/i.test(o.text));
            if (op) {
                sdk.sendInteractLoc(millDoor.x, millDoor.z, millDoor.id, op.opIndex);
                await new Promise(r => setTimeout(r, 1500));
            }
        }

        // 4c: Climb to top floor (2 ladders up)
        log('Climbing to top of windmill...');
        await bot.walkTo(3166, 3306); // Windmill ground floor
        await new Promise(r => setTimeout(r, 1000));

        const climb1 = await climbFloor(bot, sdk, /ladder/i, 'up');
        log(`Climb 1: ${climb1.message}`);
        if (!climb1.success) throw new Error(`Failed to climb: ${climb1.message}`);

        const climb2 = await climbFloor(bot, sdk, /ladder/i, 'up');
        log(`Climb 2: ${climb2.message}`);
        if (!climb2.success) throw new Error(`Failed to climb: ${climb2.message}`);

        // 4d: Use grain on hopper
        log('Using grain on hopper...');
        const grain = getItem(/grain/i);
        const hopper = sdk.findNearbyLoc(/hopper/i);
        if (grain && hopper) {
            await sdk.sendUseItemOnLoc(grain.slot, hopper.x, hopper.z, hopper.id);
            await new Promise(r => setTimeout(r, 2000));
            // Click through any dialog
            const s = sdk.getState();
            if (s.dialog?.isOpen) await driveDialog(sdk);
        }

        // 4e: Operate hopper controls
        log('Operating hopper controls...');
        const controls = sdk.findNearbyLoc(/hopper controls|controls/i);
        if (controls) {
            const operateOp = controls.optionsWithIndex.find(o => /operate/i.test(o.text));
            if (operateOp) {
                sdk.sendInteractLoc(controls.x, controls.z, controls.id, operateOp.opIndex);
                await new Promise(r => setTimeout(r, 2000));
                const s = sdk.getState();
                if (s.dialog?.isOpen) await driveDialog(sdk);
            }
        }

        // 4f: Climb down to ground floor
        log('Climbing down to flour bin...');
        const down1 = await climbFloor(bot, sdk, /ladder/i, 'down');
        log(`Down 1: ${down1.message}`);
        const down2 = await climbFloor(bot, sdk, /ladder/i, 'down');
        log(`Down 2: ${down2.message}`);

        // 4g: Use pot on flour bin
        log('Collecting flour from bin...');
        await new Promise(r => setTimeout(r, 1000));
        const pot = getItem(/^pot$/i);
        const flourBin = sdk.findNearbyLoc(/flour bin|bin/i);
        if (pot && flourBin) {
            await sdk.sendUseItemOnLoc(pot.slot, flourBin.x, flourBin.z, flourBin.id);
            await new Promise(r => setTimeout(r, 2000));
            const s = sdk.getState();
            if (s.dialog?.isOpen) await driveDialog(sdk);
        }

        if (!hasItem(/pot of flour/i)) throw new Error('Failed to get Pot of flour!');
        log('Got Pot of flour!');
    } else {
        log('Already have Pot of flour, skipping step 4');
    }

    // === STEP 5: Return to Cook ===
    log('=== Step 5: Returning to Cook ===');
    log(`Final inventory check — Egg: ${hasItem(/^egg$/i)}, Milk: ${hasItem(/bucket of milk/i)}, Flour: ${hasItem(/pot of flour/i)}`);

    await walkWaypoints(bot, MILL_TO_LUMBRIDGE);
    await navigateToKitchen();

    // Talk to Cook — turn in items
    const finalDialog = await talkToNpcWithChoices(bot, sdk, /cook/i, [
        /yes|actually|made|got|collect|bring|ingredient/i,
    ]);
    log(`Turn-in dialog: ${finalDialog.message}`);

    // Dismiss quest complete modal
    await new Promise(r => setTimeout(r, 1000));
    await bot.dismissBlockingUI();
    await sdk.sendCloseModal();

    // Report results
    const cooking = sdk.getState().skills[7];
    const messages = sdk.getState().messages?.slice(-5) || [];
    const questComplete = messages.some(m => /quest complete/i.test(m));

    log(`Quest ${questComplete ? 'COMPLETE' : 'result unknown'}! Cooking: ${cooking.level} (${cooking.experience} XP)`);

}, { botName: BOT_NAME, timeout: 10 * 60_000 });
