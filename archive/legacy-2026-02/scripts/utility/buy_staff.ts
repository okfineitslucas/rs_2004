/**
 * Buy air staff from Zaff (must be standing next to him)
 */
import { runScript } from '../../sdk/runner';

await runScript(async ({ bot, sdk, log }) => {
    // Find Zaff
    const zaff = sdk.findNearbyNpc(/zaff/i);
    if (!zaff) {
        log('Zaff not found!');
        return { error: 'zaff not found' };
    }
    log(`Zaff at idx ${zaff.index}, distance ${zaff.distance}`);

    // Open shop via Trade
    const tradeOp = zaff.optionsWithIndex.find(o => /trade/i.test(o.text));
    if (!tradeOp) return { error: 'no trade option' };

    log('Opening Zaff shop...');
    sdk.sendInteractNpc(zaff.index, tradeOp.opIndex);

    // Wait for shop to open
    for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, 500));
        const iface = sdk.getState().interface;
        if (iface?.isShopOpen) break;
    }

    // Buy staff of air
    log('Buying Staff of air...');
    const buyRes = await bot.buyFromShop(/staff of air/i, 1);
    log(`Buy result: ${JSON.stringify(buyRes)}`);

    await bot.closeShop();
    await new Promise(r => setTimeout(r, 500));

    // Equip it
    const staff = sdk.findInventoryItem(/staff of air/i);
    if (staff) {
        const wield = staff.optionsWithIndex.find(o => /wield/i.test(o.text));
        if (wield) {
            log('Equipping Staff of air...');
            sdk.sendUseInventoryItem(staff.slot, wield.opIndex);
            await new Promise(r => setTimeout(r, 1000));
        }
    } else {
        log('No Staff of air in inventory after buy!');
    }

    const equip = sdk.getState().equipment.map(e => e.name).join(', ');
    const coins = sdk.findInventoryItem(/coins/i)?.count ?? 0;
    log(`Equipment: ${equip}`);
    log(`Coins: ${coins}`);
    return { equip, coins };
}, { botName: 'TotalSnake', timeout: 60_000 });
