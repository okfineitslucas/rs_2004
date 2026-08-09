import { runScript } from '../../sdk/runner';

await runScript(async (ctx) => {
    const { bot, sdk, log, warn } = ctx;

    // Keep this script purely focused on woodcutting.
    // No tutorial automation.
    await bot.dismissBlockingUI();

    log('Starting woodcut loop...');
    log('Goal: chop nearby trees and drop logs when inventory is full.');

    let chops = 0;
    let lastXp = sdk.getSkill('Woodcutting')?.experience ?? 0;
    let noTreeChecks = 0;

    while (true) {
        await bot.dismissBlockingUI();

        const state = sdk.getState();
        if (!state?.inGame) {
            warn('Not in game yet, waiting...');
            await sdk.waitForTicks(2);
            continue;
        }

        // Free inventory space by dropping logs.
        if (state.inventory.length >= 28) {
            const logs = state.inventory.filter((item) => /logs/i.test(item.name));
            if (logs.length === 0) {
                warn('Inventory full but no logs found. Waiting...');
                await sdk.waitForTicks(2);
                continue;
            }

            log(`Inventory full, dropping ${logs.length} logs...`);
            for (const item of logs) {
                await sdk.sendDropItem(item.slot);
                await sdk.waitForTicks(1);
            }
            continue;
        }

        const tree = sdk.findNearbyLoc(/^tree$/i);
        if (!tree) {
            noTreeChecks++;
            if (noTreeChecks >= 4) {
                log('No trees nearby for a while, walking to Lumbridge trees...');
                await bot.walkTo(3200, 3230);
                noTreeChecks = 0;
                continue;
            }
            warn('No nearby tree found, waiting...');
            await sdk.waitForTicks(2);
            continue;
        }
        noTreeChecks = 0;

        const result = await bot.chopTree(tree);
        if (!result.success) {
            warn(`Chop failed: ${result.message}`);
            await sdk.waitForTicks(2);
            continue;
        }

        chops++;
        const xp = sdk.getSkill('Woodcutting')?.experience ?? lastXp;
        const gained = xp - lastXp;
        const level = sdk.getSkill('Woodcutting')?.baseLevel ?? 1;
        const logCount = (sdk.getInventory() ?? []).filter((item) => /logs/i.test(item.name)).length;
        if (gained > 0) {
            lastXp = xp;
        }
        log(`Chop #${chops} | WC level ${level} | +${Math.max(0, gained)} xp | logs in bag: ${logCount}`);
    }
}, {
    timeout: 10 * 60_000, // Auto-stop after 10 minutes
    disconnectAfter: true
});
