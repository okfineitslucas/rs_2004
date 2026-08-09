/**
 * Varrock Shopping Trip — walk to Zaff, buy air staff, walk to Aubury, buy mind runes
 */
import { runScript } from '../../sdk/runner';

const step = process.argv[3] ?? 'zaff'; // zaff | aubury

await runScript(async ({ bot, sdk, log }) => {
    const pos = sdk.getState().player;
    log(`At (${pos.worldX}, ${pos.worldZ}), coins: ${sdk.findInventoryItem(/coins/i)?.count ?? 0}`);

    if (step === 'zaff') {
        // Walk to Zaff's Superior Staffs
        log('Walking to Zaff (3202, 3434)...');
        const walkRes = await bot.walkTo(3202, 3434, { timeout: 60000 });
        log(`Walk: ${walkRes.success ? 'OK' : walkRes.message}`);
        if (!walkRes.success) return { error: 'walk failed' };

        await new Promise(r => setTimeout(r, 1000));

        // Find Zaff NPC
        const zaff = sdk.findNearbyNpc(/zaff/i);
        if (!zaff) {
            log('Zaff not found! NPCs: ' + sdk.getState().nearbyNpcs.slice(0, 5).map(n => n.name).join(', '));
            return { error: 'zaff not found' };
        }
        log(`Found Zaff at idx ${zaff.index}, options: ${zaff.optionsWithIndex.map(o => o.text).join(', ')}`);

        // Open shop via Trade option
        const tradeOp = zaff.optionsWithIndex.find(o => /trade/i.test(o.text));
        if (!tradeOp) {
            log('No Trade option on Zaff!');
            return { error: 'no trade' };
        }
        sdk.sendInteractNpc(zaff.index, tradeOp.opIndex);
        await new Promise(r => setTimeout(r, 2000));

        // Buy Staff of air
        log('Buying Staff of air...');
        const buyRes = await bot.buyFromShop(/staff of air/i, 1);
        log(`Buy: ${JSON.stringify(buyRes)}`);
        await bot.closeShop();
        await new Promise(r => setTimeout(r, 500));

        // Equip it
        const staff = sdk.findInventoryItem(/staff of air/i);
        if (staff) {
            const wield = staff.optionsWithIndex.find(o => /wield/i.test(o.text));
            if (wield) {
                log('Equipping Staff of air...');
                sdk.sendUseInventoryItem(staff.slot, wield.opIndex);
                await new Promise(r => setTimeout(r, 800));
            }
        }

        // Drop old plain Staff if still in inventory
        const oldStaff = sdk.findInventoryItem(/^staff$/i);
        if (oldStaff) {
            const dropOp = oldStaff.optionsWithIndex.find(o => /drop/i.test(o.text));
            if (dropOp) {
                log('Dropping old Staff');
                sdk.sendUseInventoryItem(oldStaff.slot, dropOp.opIndex);
                await new Promise(r => setTimeout(r, 500));
            }
        }

        const equip = sdk.getState().equipment.map(e => e.name).join(', ');
        log(`Equipment: ${equip}`);
        log(`Coins left: ${sdk.findInventoryItem(/coins/i)?.count ?? 0}`);

    } else if (step === 'aubury') {
        // Open Aubury's shop and buy mind runes
        log('Opening Aubury shop...');
        const shopRes = await bot.openShop(/aubury/i);
        log(`Shop: ${shopRes.success ? 'OK' : shopRes.message}`);
        if (!shopRes.success) return { error: 'shop failed' };

        const coins = sdk.findInventoryItem(/coins/i)?.count ?? 0;
        const mindToBuy = Math.floor(coins / 3);
        log(`Buying ${mindToBuy} mind runes (${coins} coins / 3gp each)...`);

        let bought = 0;
        while (bought < mindToBuy) {
            const batch = Math.min(10, mindToBuy - bought);
            const res = await bot.buyFromShop(/mind rune/i, batch);
            if (!res.success) {
                log(`Buy failed at ${bought}: ${res.message}`);
                break;
            }
            bought += batch;
        }
        log(`Bought ${bought} mind runes`);
        await bot.closeShop();

        const mind = sdk.findInventoryItem(/mind rune/i)?.count ?? 0;
        const coinsLeft = sdk.findInventoryItem(/coins/i)?.count ?? 0;
        log(`Mind runes: ${mind}, Coins left: ${coinsLeft}`);
    }

    return { step, done: true };
}, { botName: 'TotalSnake', timeout: 3 * 60_000 });
