/**
 * Bank Helpers — Shared banking utilities for any script
 *
 * Usage:
 *   import { bankRun, findNearestBank } from '../sdk/bank-helpers';
 *
 *   // Mid-grind bank run: deposit loot, restock food, return to position
 *   await bankRun(ctx, {
 *     bank: 'draynor',
 *     deposit: [/rune/i, /bone/i, /hide/i],
 *     withdraw: [{ name: /shrimp/i, amount: 10 }],
 *   });
 */

import type { ScriptContext } from './runner';

export type Coord = { x: number; z: number };

export const BANK_COORDS: Record<string, Coord> = {
  draynor: { x: 3092, z: 3245 },
  'varrock-west': { x: 3185, z: 3436 },
  'varrock-east': { x: 3253, z: 3420 },
  'al-kharid': { x: 3269, z: 3167 },
  'falador-east': { x: 3013, z: 3355 },
  'falador-west': { x: 2946, z: 3368 },
};

export interface BankRunOptions {
  /** Bank location name or coords */
  bank: string | Coord;
  /** Patterns of items to deposit (-1 = all). Omit to deposit nothing. */
  deposit?: RegExp[];
  /** Items to withdraw from bank. */
  withdraw?: { name: RegExp; amount: number }[];
  /** If true, deposit everything except withdraw targets + equipment-like items */
  depositAll?: boolean;
  /** Items to keep when using depositAll */
  keep?: RegExp[];
}

export interface BankRunResult {
  success: boolean;
  deposited: string[];
  withdrawn: string[];
  error?: string;
}

/**
 * Find the nearest bank to the player's current position
 */
export function findNearestBank(ctx: ScriptContext): { name: string; coord: Coord; distance: number } {
  const state = ctx.sdk.getState();
  if (!state?.player) throw new Error('No player state');
  const px = state.player.worldX;
  const pz = state.player.worldZ;

  let best = { name: 'draynor', coord: BANK_COORDS['draynor']!, distance: Infinity };
  for (const [name, coord] of Object.entries(BANK_COORDS)) {
    const dist = Math.abs(coord.x - px) + Math.abs(coord.z - pz);
    if (dist < best.distance) {
      best = { name, coord, distance: dist };
    }
  }
  return best;
}

/**
 * Perform a bank run: walk to bank, deposit, withdraw, walk back
 * Returns to the player's position before the bank run.
 */
export async function bankRun(ctx: ScriptContext, options: BankRunOptions): Promise<BankRunResult> {
  const { bot, sdk, log } = ctx;
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

  const result: BankRunResult = { success: false, deposited: [], withdrawn: [] };

  // Remember current position to return to
  const state = sdk.getState();
  if (!state?.player) return { ...result, error: 'No player state' };
  const returnX = state.player.worldX;
  const returnZ = state.player.worldZ;

  // Resolve bank coords
  let bankCoord: Coord;
  if (typeof options.bank === 'string') {
    const coord = BANK_COORDS[options.bank.toLowerCase()];
    if (!coord) return { ...result, error: `Unknown bank: ${options.bank}` };
    bankCoord = coord;
  } else {
    bankCoord = options.bank;
  }

  // Walk to bank
  log(`[Bank Run] Walking to bank (${bankCoord.x}, ${bankCoord.z})...`);
  await bot.walkTo(bankCoord.x, bankCoord.z);
  await sleep(1000);

  // Open bank
  const bankRes = await bot.openBank();
  if (!bankRes.success) {
    log(`[Bank Run] Failed to open bank: ${bankRes.message}`);
    return { ...result, error: `Bank open failed: ${bankRes.message}` };
  }
  await sleep(500);

  // Deposit items
  if (options.depositAll) {
    // Deposit everything except items matching keep patterns
    const inv = sdk.getInventory();
    for (const item of inv) {
      const shouldKeep = options.keep?.some(p => p.test(item.name));
      if (!shouldKeep) {
        await bot.depositItem(new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), -1);
        result.deposited.push(item.name);
        await sleep(300);
      }
    }
  } else if (options.deposit) {
    for (const pattern of options.deposit) {
      const item = sdk.findInventoryItem(pattern);
      if (item) {
        await bot.depositItem(pattern, -1);
        result.deposited.push(item.name);
        await sleep(300);
      }
    }
  }

  // Withdraw items
  if (options.withdraw) {
    for (const req of options.withdraw) {
      const bankState = sdk.getState();
      const bankItems = bankState?.bank?.items ?? [];
      const match = bankItems.find((i: any) => req.name.test(i.name));
      if (match) {
        // Pass -1 directly to SDK for withdraw-all (don't convert to count — webclient needs -1)
        const withdrawAmount = req.amount === -1 ? -1 : Math.min(req.amount, match.count);
        await (bot as any).withdrawItemByName(req.name, withdrawAmount);
        result.withdrawn.push(`${match.name} x${withdrawAmount}`);
        await sleep(300);
      } else {
        log(`[Bank Run] ${req.name} not found in bank`);
      }
    }
  }

  // Close bank
  await bot.closeBank();
  await sleep(500);

  // Log summary
  if (result.deposited.length > 0) log(`[Bank Run] Deposited: ${result.deposited.join(', ')}`);
  if (result.withdrawn.length > 0) log(`[Bank Run] Withdrew: ${result.withdrawn.join(', ')}`);

  // Walk back to original position
  log(`[Bank Run] Returning to (${returnX}, ${returnZ})...`);
  await bot.walkTo(returnX, returnZ);
  await sleep(500);

  result.success = true;
  return result;
}
