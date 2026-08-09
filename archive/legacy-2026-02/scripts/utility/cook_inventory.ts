/**
 * Cook all raw food in inventory on the nearest range
 *
 * Usage: bun scripts/utility/cook_inventory.ts <botname>
 *
 * Finds the nearest Range object, then cooks all raw food items.
 * Works at any location with a range (Lumbridge Castle, Al Kharid, etc.)
 */
import { runScript } from '../../sdk/runner';

const RAW_FOOD = /^raw /i;

await runScript(async (ctx) => {
  const { bot, sdk, log } = ctx;
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

  await bot.dismissBlockingUI();

  // Count raw food
  let rawCount = sdk.getInventory().filter(i => RAW_FOOD.test(i.name)).length;
  if (rawCount === 0) {
    log('No raw food in inventory.');
    return { cooked: 0 };
  }
  log(`Found ${rawCount} raw food items to cook.`);

  // Find nearest range
  const range = sdk.findNearbyLoc(/^range$/i);
  if (!range) {
    log('No range found nearby. Walk closer to a range first.');
    return { cooked: 0 };
  }
  log(`Range found at (${range.x}, ${range.z}) — ${range.distance} tiles away`);

  // Walk to range if far
  if (range.distance > 3) {
    await bot.walkTo(range.x, range.z);
    await sleep(1500);
  }

  let cooked = 0;
  let burnt = 0;

  // Cook each raw food item
  while (true) {
    await bot.dismissBlockingUI();

    const rawFood = sdk.findInventoryItem(RAW_FOOD);
    if (!rawFood) break;

    // Use raw food on range: sendUseItemOnLoc
    const useOp = rawFood.optionsWithIndex.find(o => /use/i.test(o.text));
    if (!useOp) {
      log(`Can't find Use option on ${rawFood.name}, skipping`);
      break;
    }

    // Select the item first (Use), then click range
    await sdk.sendUseItem(rawFood.slot, useOp.opIndex);
    await sleep(300);

    // Now interact with range
    const rangeNow = sdk.findNearbyLoc(/^range$/i);
    if (!rangeNow) break;
    const rangeOp = rangeNow.optionsWithIndex.find(o => /use/i.test(o.text));
    if (rangeOp) {
      await sdk.sendInteractLoc(rangeNow.x, rangeNow.z, rangeNow.id, rangeOp.opIndex);
    } else {
      // Fallback: just interact with first option
      await sdk.sendInteractLoc(rangeNow.x, rangeNow.z, rangeNow.id, 0);
    }
    await sleep(2000);

    // Check if cooking dialog appeared and click through it
    const dialog = sdk.getState()?.dialog;
    if (dialog?.isOpen) {
      await sdk.sendClickDialog(0);
      await sleep(500);
    }

    // Wait for cooking animation to finish
    try {
      await sdk.waitForCondition(() => sdk.isIdle(), 5000);
    } catch (e) { /* timeout ok */ }

    await bot.dismissBlockingUI();
    cooked++;

    if (cooked % 5 === 0) {
      const remaining = sdk.getInventory().filter(i => RAW_FOOD.test(i.name)).length;
      log(`Cooked ${cooked} | ${remaining} remaining`);
    }
  }

  const inv = sdk.getInventory();
  const cookedFood = inv.filter(i => /shrimp|anchov|chicken|meat|trout|salmon|tuna|lobster|swordfish/i.test(i.name) && !RAW_FOOD.test(i.name));
  log(`\n=== COOKING COMPLETE ===`);
  log(`Cooked: ${cooked} | Burnt: ${burnt}`);
  log(`Edible food in inventory: ${cookedFood.map(i => `${i.name} x${i.count}`).join(', ') || 'none'}`);

  return { cooked, burnt };
}, { timeout: 120_000 });
