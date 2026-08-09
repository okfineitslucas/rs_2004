/**
 * Universal Shop Script — Buy/sell items at any NPC shop from CLI
 *
 * Usage:
 *   bun scripts/utility/shop.ts <bot> buy <npc> <item> [qty]     # Buy from a shop
 *   bun scripts/utility/shop.ts <bot> sell <npc> <item> [qty]    # Sell to a shop
 *   bun scripts/utility/shop.ts <bot> list <npc>                 # List shop inventory + prices
 *   bun scripts/utility/shop.ts <bot> browse <npc>               # Same as list
 *
 * Examples:
 *   bun scripts/utility/shop.ts TotalSnake list "zeke"
 *   bun scripts/utility/shop.ts TotalSnake buy "zeke" "iron scimitar" 1
 *   bun scripts/utility/shop.ts TotalSnake sell "shop assistant" "staff" 5
 *   bun scripts/utility/shop.ts TotalSnake buy "shopkeeper" "bucket" 1
 *
 * Notes:
 *   - NPC name is a regex match (case-insensitive). "zeke", "shop assistant", etc.
 *   - Item name is a regex match. "iron scim" matches "Iron scimitar".
 *   - Quantity defaults to 1 for buy, all for sell.
 *   - Bot must be near the shop NPC (within ~15 tiles).
 */
import { runScript } from '../../sdk/runner';

const args = process.argv.slice(2);
const botName = args[0] ?? 'unknown';
const command = (args[1] ?? 'list').toLowerCase();
const npcPattern = args[2] ?? 'shopkeeper';
const itemPattern = args[3];
const quantity = parseInt(args[4] ?? (command === 'sell' ? '999' : '1'));

await runScript(async (ctx) => {
  const { bot, sdk, log } = ctx;
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

  await bot.dismissBlockingUI();

  // Open shop by NPC name
  const npcRegex = new RegExp(npcPattern, 'i');
  log(`Opening shop: ${npcPattern}...`);
  const openRes = await bot.openShop(npcRegex);
  if (!openRes.success) {
    log(`FAILED to open shop: ${openRes.message}`);
    return { success: false };
  }
  await sleep(800);

  const shop = sdk.getState().shop;
  if (!shop?.isOpen) {
    log('Shop not open after interaction!');
    return { success: false };
  }

  switch (command) {
    case 'list':
    case 'browse': {
      log(`\n=== ${shop.title ?? 'Shop'} ===`);
      log('\nFor sale:');
      for (const item of (shop.shopItems ?? [])) {
        log(`  [${item.slot}] ${item.name} x${item.count} — ${item.price}gp`);
      }
      log('\nYour items (sell prices):');
      for (const item of (shop.sellItems ?? [])) {
        if (item.name && !/^coins$/i.test(item.name)) {
          log(`  [${item.slot}] ${item.name} x${item.count} — ${item.price}gp`);
        }
      }
      break;
    }

    case 'buy': {
      if (!itemPattern) {
        log('ERROR: Must specify item name. Usage: shop.ts <bot> buy <npc> <item> [qty]');
        break;
      }
      const itemRegex = new RegExp(itemPattern, 'i');
      let bought = 0;
      for (let i = 0; i < quantity; i++) {
        const res = await bot.buyFromShop(itemRegex, 1);
        if (!res.success) {
          log(`Buy failed after ${bought}: ${res.message}`);
          break;
        }
        bought++;
        await sleep(400);
      }
      log(`Bought ${bought}x ${itemPattern}`);
      break;
    }

    case 'sell': {
      if (!itemPattern) {
        log('ERROR: Must specify item name. Usage: shop.ts <bot> sell <npc> <item> [qty]');
        break;
      }
      const itemRegex = new RegExp(itemPattern, 'i');
      let sold = 0;
      for (let i = 0; i < quantity; i++) {
        const inv = sdk.getState().inventory.filter(it => it !== null && itemRegex.test(it.name));
        if (inv.length === 0) break;
        const res = await bot.sellToShop(itemRegex, 1);
        if (!res.success) {
          log(`Sell failed after ${sold}: ${res.message}`);
          break;
        }
        sold++;
        await sleep(400);
      }
      log(`Sold ${sold}x ${itemPattern}`);
      break;
    }

    default:
      log(`Unknown command: ${command}. Use: list, buy, sell`);
  }

  // Close shop
  await bot.closeShop();
  await sleep(300);

  // Final inventory state
  const inv = sdk.getState().inventory.filter(i => i !== null);
  log(`\nInventory: ${inv.map(i => `${i.name} x${i.quantity}`).join(', ') || '(empty)'}`);

  return { success: true, command };
}, { timeout: 30_000 });
