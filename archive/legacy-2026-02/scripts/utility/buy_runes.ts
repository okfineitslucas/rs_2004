/**
 * Buy runes from Aubury's Rune Shop in Varrock
 *
 * Usage: bun scripts/utility/buy_runes.ts <bot> [--rune=mind] [--qty=200]
 *
 * Flow: Bank at Draynor → withdraw all coins → walk to Aubury → buy runes → walk back to Draynor
 */

import { runScript } from '../../sdk/runner';
import { walkWaypoints } from '../../sdk/quest-helpers';
import {
    DRAYNOR_TO_LUMBRIDGE,
    LUMBRIDGE_TO_DRAYNOR,
    WIZARDS_TOWER_TO_VARROCK,
} from '../../game-data/routes';

const args = process.argv.slice(2);
const runeFlag = args.find(a => a.startsWith('--rune='));
const RUNE_NAME = runeFlag ? runeFlag.split('=')[1]! : 'mind';
const qtyFlag = args.find(a => a.startsWith('--qty='));
const QTY = qtyFlag ? parseInt(qtyFlag.split('=')[1]!) : 0; // 0 = buy as many as we can afford

// Draynor → Lumbridge → Varrock (Aubury at 3253, 3401)
const DRAYNOR_TO_AUBURY = [
    ...DRAYNOR_TO_LUMBRIDGE,
    // From Lumbridge, use the Varrock portion of the Wizards Tower route
    ...WIZARDS_TOWER_TO_VARROCK.filter(wp => wp.x >= 3222), // Skip the tower waypoints
];

// Aubury → Lumbridge → Draynor
const AUBURY_TO_DRAYNOR = [
    { x: 3250, z: 3360 },
    { x: 3250, z: 3320 },
    { x: 3240, z: 3280 },
    { x: 3240, z: 3245 },
    { x: 3222, z: 3218 }, // Lumbridge
    ...LUMBRIDGE_TO_DRAYNOR.slice(1), // Skip Lumbridge start (already there)
];

await runScript(async ({ bot, sdk, log }) => {
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    // Step 1: Bank at Draynor — deposit inventory, withdraw all coins
    log('Step 1: Banking at Draynor...');
    await bot.openBank();
    await sleep(500);

    // Deposit everything except coins
    const inv = sdk.getState().inventory;
    for (const item of inv) {
        if (!/coins/i.test(item.name)) {
            await bot.depositItem(new RegExp(item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
            await sleep(200);
        }
    }

    // Withdraw all coins
    await bot.withdrawItemByName('Coins', 9999);
    await sleep(300);
    await sdk.sendCloseModal();
    await sleep(300);

    const coins = sdk.findInventoryItem(/coins/i);
    const totalGP = coins?.quantity ?? 0;
    log(`Have ${totalGP} GP for rune shopping`);

    if (totalGP < 3) {
        log('Not enough GP to buy anything!');
        return { error: 'Not enough GP' };
    }

    // Step 2: Walk to Aubury
    log('Step 2: Walking to Aubury in Varrock...');
    await walkWaypoints(bot, DRAYNOR_TO_AUBURY);
    await sleep(500);

    // Step 3: Buy runes
    log('Step 3: Opening Aubury shop...');
    await bot.openShop(/aubury/i);
    await sleep(500);

    const shop = sdk.getState().shop;
    if (!shop?.isOpen) {
        log('Failed to open shop!');
        return { error: 'Shop not open' };
    }

    // Find the rune in shop
    const runePattern = new RegExp(RUNE_NAME, 'i');
    const shopRune = shop.shopItems?.find(i => runePattern.test(i.name));
    if (!shopRune) {
        log(`Can't find ${RUNE_NAME} rune in shop!`);
        await bot.closeShop();
        return { error: 'Rune not found' };
    }

    log(`Found ${shopRune.name} — price: ${shopRune.price ?? '?'}gp, stock: ${shopRune.quantity}`);

    // Calculate how many to buy
    const price = shopRune.price ?? 3;
    const maxAffordable = Math.floor(totalGP / price);
    const toBuy = QTY > 0 ? Math.min(QTY, maxAffordable) : maxAffordable;

    log(`Buying ${toBuy} ${shopRune.name} (${toBuy * price} GP)...`);

    // Buy in batches of 10
    let bought = 0;
    while (bought < toBuy) {
        const batch = Math.min(10, toBuy - bought);
        await bot.buyFromShop(runePattern, batch);
        bought += batch;
        await sleep(200);
    }

    await bot.closeShop();
    await sleep(300);

    const runesInv = sdk.findInventoryItem(runePattern);
    log(`Bought ${runesInv?.quantity ?? 0} ${RUNE_NAME} runes!`);

    // Step 4: Walk back to Draynor
    log('Step 4: Walking back to Draynor...');
    await walkWaypoints(bot, AUBURY_TO_DRAYNOR);

    // Bank the runes for safety
    log('Banking runes...');
    await bot.openBank();
    await sleep(300);
    await bot.depositItem(runePattern);
    await sleep(300);
    await sdk.sendCloseModal();

    return {
        runesBought: runesInv?.quantity ?? 0,
        gpSpent: (runesInv?.quantity ?? 0) * price,
        gpRemaining: totalGP - (runesInv?.quantity ?? 0) * price,
    };
}, { botName: process.argv[2], timeout: 5 * 60_000, onDisconnect: 'wait' });
