/**
 * Equip Staff of air, walk to Aubury, buy mind runes
 */
import { runScript } from '../../sdk/runner';

await runScript(async ({ bot, sdk, log }) => {
    // Step 1: Equip Staff of air
    const airStaff = sdk.findInventoryItem(/staff of air/i);
    if (airStaff) {
        const wield = airStaff.optionsWithIndex.find(o => /wield/i.test(o.text));
        if (wield) {
            log('Equipping Staff of air...');
            await sdk.sendUseItem(airStaff.slot, wield.opIndex);
            await new Promise(r => setTimeout(r, 1000));
        }
    }

    // Verify equipped
    const equip = sdk.getState().equipment;
    const weapon = equip.find(e => /staff/i.test(e.name));
    log(`Weapon equipped: ${weapon?.name ?? 'none'}`);

    // Drop old plain staff from inventory if unequipped
    const oldStaff = sdk.findInventoryItem(/^staff$/i);
    if (oldStaff) {
        const dropOp = oldStaff.optionsWithIndex.find(o => /drop/i.test(o.text));
        if (dropOp) {
            log('Dropping old plain staff');
            await sdk.sendUseItem(oldStaff.slot, dropOp.opIndex);
            await new Promise(r => setTimeout(r, 500));
        }
    }

    // Step 2: Walk to Aubury
    log('Walking to Aubury (3253, 3401)...');
    await bot.walkTo(3253, 3401, { timeout: 60000 });
    await new Promise(r => setTimeout(r, 1000));

    // Step 3: Buy mind runes
    const coins = sdk.findInventoryItem(/coins/i)?.count ?? 0;
    const mindToBuy = Math.floor(coins / 3);
    log(`${coins} coins, buying ${mindToBuy} mind runes at 3gp each`);

    const shopRes = await bot.openShop(/aubury/i);
    if (!shopRes.success) {
        log(`Shop failed: ${shopRes.message}`);
        return { error: shopRes.message };
    }

    let bought = 0;
    while (bought < mindToBuy) {
        const batch = Math.min(10, mindToBuy - bought);
        const res = await bot.buyFromShop(/mind rune/i, batch);
        if (!res.success) {
            log(`Failed at ${bought}: ${res.message}`);
            break;
        }
        bought += batch;
    }
    log(`Bought ${bought} mind runes`);
    await bot.closeShop();

    const mind = sdk.findInventoryItem(/mind rune/i)?.count ?? 0;
    const coinsLeft = sdk.findInventoryItem(/coins/i)?.count ?? 0;
    log(`Final: Mind runes ${mind}, Coins ${coinsLeft}`);
    log(`Equipment: ${sdk.getState().equipment.map(e => e.name).join(', ')}`);
    return { mind, coinsLeft, weapon: weapon?.name };
}, { botName: 'TotalSnake', timeout: 3 * 60_000 });
