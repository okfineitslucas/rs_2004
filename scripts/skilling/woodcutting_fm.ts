/**
 * Woodcutting + Firemaking Training Script
 *
 * Goal: Train Woodcutting while burning all logs for Firemaking XP
 *
 * Usage: bun scripts/skilling/woodcutting_fm.ts <botname> [--target=N]
 */

import { runScript } from '../../sdk/runner';

await runScript(async (ctx) => {
    const { bot, sdk, log, warn } = ctx;

    const TARGET_WC = parseInt(process.argv.find(a => a.startsWith('--target='))?.split('=')[1] ?? '75');

    // --- Helpers ---
    const getLevel = (s: string) => sdk.getSkill(s)?.baseLevel ?? 1;
    const getXp = (s: string) => sdk.getSkill(s)?.experience ?? 0;
    const freeSlots = () => 28 - (sdk.getState()?.inventory.length ?? 28);

    function distTo(x: number, z: number) {
        const p = sdk.getState()?.player;
        if (!p) return Infinity;
        return Math.sqrt((p.worldX - x) ** 2 + (p.worldZ - z) ** 2);
    }

    // Tree phases based on FM level
    function currentPhase() {
        const fm = getLevel('Firemaking');
        if (fm >= 30) return {
            treePattern: /^willow/i,
            logPattern: /willow logs/i,
            area: { x: 3087, z: 3235 },
            name: 'Willow',
        };
        if (fm >= 15) return {
            treePattern: /^oak$/i,
            logPattern: /oak logs/i,
            area: { x: 3101, z: 3247 },
            name: 'Oak',
        };
        return {
            treePattern: /^tree$/i,
            logPattern: /^logs$/i,
            area: { x: 3102, z: 3230 },
            name: 'Regular',
        };
    }

    // Safe walk to Draynor - avoids dark wizards at (3220, 3220)
    async function safeWalkToDraynor() {
        if (distTo(3092, 3240) < 30) return;

        log('Walking to Draynor (safe route, avoiding dark wizards)...');
        const p = sdk.getState()?.player;
        if (!p) return;

        // Stay north of z=3240 the whole way
        if (p.worldX > 3200) {
            await bot.walkTo(3200, 3310);
        }
        if (distTo(3150, 3275) > 15) {
            await bot.walkTo(3150, 3275);
        }
        await bot.walkTo(3110, 3258);
        await bot.walkTo(3092, 3243);
    }

    // --- Step 1: Bank items at Draynor ---
    log(`Starting | WC: ${getLevel('Woodcutting')} (${getXp('Woodcutting')} xp) | FM: ${getLevel('Firemaking')} (${getXp('Firemaking')} xp)`);
    log(`Goal: WC ${TARGET_WC}, burn all logs for Firemaking XP`);

    await safeWalkToDraynor();

    log('Banking unnecessary items...');
    const bankResult = await bot.openBank();
    if (bankResult.success) {
        const inv = sdk.getState()?.inventory ?? [];
        for (const item of inv) {
            if (!/axe|tinderbox/i.test(item.name)) {
                await bot.depositItem(new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), -1);
                await sdk.waitForTicks(1);
            }
        }
        await bot.closeBank();
        log(`Banked items. Inventory: axe + tinderbox (${freeSlots()} free slots)`);
    } else {
        warn(`Failed to bank: ${bankResult.message} - continuing anyway`);
    }

    // --- Step 2: Chop & Burn loop ---
    let totalChopped = 0;
    let totalBurned = 0;
    let lastStatus = Date.now();
    let lastPhase = '';

    while (getLevel('Woodcutting') < TARGET_WC) {
        await bot.dismissBlockingUI();

        const phase = currentPhase();

        // Log phase transitions
        if (phase.name !== lastPhase) {
            log(`=== Phase: ${phase.name} trees (FM ${getLevel('Firemaking')}, WC ${getLevel('Woodcutting')}) ===`);
            lastPhase = phase.name;
        }

        // Walk to tree area if too far
        if (distTo(phase.area.x, phase.area.z) > 30) {
            log(`Walking to ${phase.name} area...`);
            await bot.walkTo(phase.area.x, phase.area.z);
        }

        // --- Chop until inventory full ---
        let noTreeCount = 0;
        while (freeSlots() > 0 && noTreeCount < 10) {
            await bot.dismissBlockingUI();

            // Try normal scan first, then wider scan
            let tree = sdk.findNearbyLoc(phase.treePattern);
            if (!tree) {
                const scanResult = await sdk.scanFindNearbyLoc(phase.treePattern, 30);
                if (scanResult.success && scanResult.data) {
                    tree = scanResult.data;
                }
            }

            if (!tree) {
                noTreeCount++;
                if (noTreeCount >= 5) {
                    // If we can't find the tree type (e.g. no oaks near Draynor),
                    // fall back to regular trees
                    if (phase.name === 'Oak') {
                        const fallback = sdk.findNearbyLoc(/^tree$/i);
                        if (fallback) {
                            const r = await bot.chopTree(fallback);
                            if (r.success) totalChopped++;
                            noTreeCount = 0;
                            continue;
                        }
                    }
                    await bot.walkTo(phase.area.x, phase.area.z);
                    noTreeCount = 0;
                }
                await sdk.waitForTicks(3);
                continue;
            }
            noTreeCount = 0;

            const r = await bot.chopTree(tree);
            if (r.success) {
                totalChopped++;
            } else {
                warn(`Chop failed: ${r.message}`);
                await sdk.waitForTicks(2);
            }
        }

        // --- Burn all logs ---
        let burnFails = 0;
        while (sdk.findInventoryItem(/logs/i) && burnFails < 5) {
            await bot.dismissBlockingUI();
            const r = await bot.burnLogs();
            if (r.success) {
                totalBurned++;
                burnFails = 0;
            } else {
                burnFails++;
                // Walk to a clear area and retry
                await bot.walkTo(
                    phase.area.x + (Math.random() * 6 - 3),
                    phase.area.z + (Math.random() * 6 - 3),
                );
                await sdk.waitForTicks(2);
            }
        }

        // If we still have logs we can't burn, drop them
        if (burnFails >= 5) {
            const stuck = sdk.findInventoryItem(/logs/i);
            if (stuck) {
                warn(`Can't burn ${stuck.name}, dropping`);
                await sdk.sendDropItem(stuck.slot);
                await sdk.waitForTicks(1);
            }
        }

        // Periodic status update
        if (Date.now() - lastStatus > 60_000) {
            log(`[Status] WC: ${getLevel('Woodcutting')} (${getXp('Woodcutting')} xp) | FM: ${getLevel('Firemaking')} (${getXp('Firemaking')} xp) | Chopped: ${totalChopped} | Burned: ${totalBurned} | Phase: ${phase.name}`);
            lastStatus = Date.now();
        }
    }

    // --- Done ---
    log(`=== WC ${TARGET_WC} REACHED ===`);
    log(`Final WC: ${getLevel('Woodcutting')} (${getXp('Woodcutting')} xp)`);
    log(`Final FM: ${getLevel('Firemaking')} (${getXp('Firemaking')} xp)`);
    log(`Total chopped: ${totalChopped} | Total burned: ${totalBurned}`);

    return {
        wcLevel: getLevel('Woodcutting'),
        fmLevel: getLevel('Firemaking'),
        wcXp: getXp('Woodcutting'),
        fmXp: getXp('Firemaking'),
        totalChopped,
        totalBurned,
    };
}, {
    timeout: 360 * 60_000, // 6 hours - long grind
    disconnectAfter: true,
});
