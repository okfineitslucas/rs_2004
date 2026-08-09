/**
 * Ultimate Bank Script — Full bank management from CLI
 *
 * Usage:
 *   bun scripts/utility/bank.ts <bot> list                    # List all bank items
 *   bun scripts/utility/bank.ts <bot> scan                    # List + auto-update bank.md
 *   bun scripts/utility/bank.ts <bot> withdraw "fishing net"  # Withdraw 1 item by name
 *   bun scripts/utility/bank.ts <bot> withdraw "shrimp" 10    # Withdraw specific amount
 *   bun scripts/utility/bank.ts <bot> deposit "rune"          # Deposit all matching items
 *   bun scripts/utility/bank.ts <bot> deposit-all             # Deposit entire inventory
 *   bun scripts/utility/bank.ts <bot> swap "fishing net" "bronze axe"  # Withdraw multiple items
 *   bun scripts/utility/bank.ts <bot> search "rune"           # Search bank for items
 */
import { runScript } from '../../sdk/runner';
import { BANK_COORDS, findNearestBank } from '../../sdk/bank-helpers';
import { writeFileSync } from 'fs';
import { join } from 'path';

const args = process.argv.slice(2);
const botName = args[0] ?? 'unknown';
const command = args[1] ?? 'list';
const cmdArgs = args.slice(2);

await runScript(async (ctx) => {
  const { bot, sdk, log } = ctx;
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

  await bot.dismissBlockingUI();

  // Walk to nearest bank if not already there
  const nearest = findNearestBank(ctx);
  if (nearest.distance > 10) {
    log(`Walking to ${nearest.name} bank (${nearest.distance} tiles away)...`);
    await bot.walkTo(nearest.coord.x, nearest.coord.z);
    await sleep(1000);
  }

  // Open bank
  log('Opening bank...');
  const bankRes = await bot.openBank();
  if (!bankRes.success) {
    log(`FAILED: ${bankRes.message}`);
    return { success: false };
  }
  await sleep(800);

  const state = sdk.getState();
  const bankItems = state?.bank?.items ?? [];

  switch (command) {
    case 'list':
    case 'scan': {
      log(`\n=== BANK (${bankItems.length} items) ===`);
      for (const item of bankItems) {
        log(`  [${item.slot}] ${item.name} x${item.count}`);
      }

      if (command === 'scan') {
        const bankMd = [
          `# ${botName} Bank — Draynor (3092, 3245)`,
          '',
          `Last verified: ${new Date().toISOString().split('T')[0]} — auto-scanned`,
          '',
          '## Items',
          '| Slot | Item | Qty |',
          '|------|------|-----|',
          ...bankItems.map((i: any) => `| ${i.slot} | ${i.name} | ${i.count} |`),
          '',
          `Total unique items: ${bankItems.length}`,
        ].join('\n');

        const bankPath = join(process.cwd(), 'bots', botName, 'bank.md');
        writeFileSync(bankPath, bankMd);
        log(`\nUpdated ${bankPath}`);
      }
      break;
    }

    case 'search': {
      const query = cmdArgs[0] ?? '';
      const pattern = new RegExp(query, 'i');
      const matches = bankItems.filter((i: any) => pattern.test(i.name));
      log(`\nSearch "${query}" — ${matches.length} results:`);
      for (const item of matches) {
        log(`  [${item.slot}] ${item.name} x${item.count}`);
      }
      break;
    }

    case 'withdraw': {
      const itemName = cmdArgs[0];
      const amount = cmdArgs[1] ? parseInt(cmdArgs[1]) : 1;
      if (!itemName) {
        log('Usage: withdraw <item_name> [amount]');
        break;
      }
      log(`Withdrawing: "${itemName}" x${amount}`);
      const result = await (bot as any).withdrawItemByName(new RegExp(itemName, 'i'), amount);
      log(`Result: ${result.success ? 'SUCCESS' : 'FAILED'} — ${result.message}`);
      break;
    }

    case 'deposit': {
      const itemName = cmdArgs[0];
      if (!itemName) {
        log('Usage: deposit <item_name>');
        break;
      }
      const pattern = new RegExp(itemName, 'i');
      const item = sdk.findInventoryItem(pattern);
      if (!item) {
        log(`No "${itemName}" in inventory to deposit.`);
        break;
      }
      log(`Depositing: ${item.name}`);
      const result = await bot.depositItem(pattern, -1);
      log(`Result: ${result.success ? 'SUCCESS' : 'FAILED'} — ${result.message}`);
      break;
    }

    case 'deposit-all': {
      const inv = sdk.getInventory();
      log(`Depositing ${inv.length} items...`);
      for (const item of inv) {
        await bot.depositItem(new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), -1);
        log(`  Deposited ${item.name}`);
        await sleep(300);
      }
      break;
    }

    case 'swap': {
      // Deposit everything, then withdraw listed items
      const inv = sdk.getInventory();
      if (inv.length > 0) {
        log(`Depositing ${inv.length} inventory items...`);
        for (const item of inv) {
          await bot.depositItem(new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), -1);
          await sleep(300);
        }
        log('Inventory cleared.');
      }

      // Re-read bank after deposits
      await sleep(500);

      // Withdraw each requested item
      for (const itemName of cmdArgs) {
        log(`Withdrawing: "${itemName}"`);
        const result = await (bot as any).withdrawItemByName(new RegExp(itemName, 'i'), 1);
        log(`  ${result.success ? 'OK' : 'FAILED'}: ${result.message}`);
        await sleep(300);
      }
      break;
    }

    default:
      log(`Unknown command: "${command}"`);
      log('Commands: list, scan, search, withdraw, deposit, deposit-all, swap');
  }

  // Close bank
  await bot.closeBank();
  await sleep(300);

  // Show final inventory
  const finalInv = sdk.getInventory();
  log(`\nInventory: ${finalInv.map(i => `${i.name} x${i.count}`).join(', ') || '(empty)'}`);

  return { success: true };
}, { timeout: 60_000 });
