/**
 * Quick shop buy script — buy items from whatever shop NPC is nearby
 * Usage: bun scripts/utility/shop_buy.ts <bot> <item> <qty>
 */
import { runScript } from '../../sdk/runner';

const itemName = process.argv[3] ?? 'mind rune';
const qty = parseInt(process.argv[4] ?? '100');

await runScript(async ({ bot, sdk, log }) => {
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    log(`Buying ${qty} "${itemName}" from nearby shop...`);

    // Open shop from nearest shopkeeper/trade NPC
    const result = await bot.openShop(/aubury|shop/i);
    if (!result.success) {
        log('Failed to open shop: ' + result.message);
        return { error: result.message };
    }
    await sleep(500);

    const shop = sdk.getState().shop;
    log('Shop items: ' + shop.shopItems?.map(i => `${i.name}(${i.quantity})`).join(', '));

    const pattern = new RegExp(itemName, 'i');
    let bought = 0;
    while (bought < qty) {
        const batch = Math.min(10, qty - bought);
        const buyResult = await bot.buyFromShop(pattern, batch);
        if (!buyResult.success) {
            log('Buy failed: ' + buyResult.message);
            break;
        }
        bought += batch;
        if (bought % 50 === 0) log(`Bought ${bought}/${qty}...`);
        await sleep(100);
    }

    await bot.closeShop();
    await sleep(200);

    const inv = sdk.getState().inventory;
    const runeItem = inv.find(i => pattern.test(i.name));
    const coins = inv.find(i => /coins/i.test(i.name));

    return {
        bought: runeItem?.quantity ?? 0,
        coinsLeft: coins?.quantity ?? 0,
    };
}, { botName: process.argv[2], timeout: 60_000 });
