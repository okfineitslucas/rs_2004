/**
 * Fish-Cook-Bank Loop — Draynor
 *
 * Setup: Opens bank, deposits all, withdraws fishing net + bronze axe + tinderbox.
 * Loop: Fish until nearly full -> chop 1 tree -> make fire -> cook all fish -> bank cooked fish.
 *
 * Usage: bun scripts/skilling/fish_cook_bank.ts <bot> [duration] [--cycles=N]
 *
 * Examples:
 *   bun scripts/skilling/fish_cook_bank.ts TotalSnake 8m --cycles=4
 *   bun scripts/skilling/fish_cook_bank.ts TotalSnake 15m
 */
import { runScript } from '../../sdk/runner';

const args = process.argv.slice(2);
const cycleFlag = args.find(a => a.startsWith('--cycles='));
const MAX_CYCLES = cycleFlag ? parseInt(cycleFlag.split('=')[1]!) : 5;
const durationArg = args.find(a => /^\d+m$/.test(a));
const DURATION = durationArg ? parseInt(durationArg) * 60_000 : 10 * 60_000;

const DRAYNOR_BANK = { x: 3092, z: 3245 };
const DRAYNOR_FISH = { x: 3087, z: 3230 };
const TOOLS = [/small fishing net/i, /bronze axe/i, /tinderbox/i];
const TOOL_KEEP = [/net/i, /axe/i, /tinderbox/i];

console.log(`[Fish-Cook-Bank] Cycles: ${MAX_CYCLES} | Duration: ${DURATION / 60000}m`);

await runScript(async (ctx) => {
  const { bot, sdk, log } = ctx;
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
  const endTime = Date.now() + DURATION;

  let totalFished = 0, totalCooked = 0, totalBurnt = 0, cycles = 0;

  const startState = sdk.getState()!;
  const startSkills = {
    fish: startState.skills.find(s => s.name === 'Fishing')?.experience ?? 0,
    cook: startState.skills.find(s => s.name === 'Cooking')?.experience ?? 0,
    fm: startState.skills.find(s => s.name === 'Firemaking')?.experience ?? 0,
    wc: startState.skills.find(s => s.name === 'Woodcutting')?.experience ?? 0,
  };

  log(`Starting at (${startState.player!.worldX}, ${startState.player!.worldZ})`);

  // === SETUP: Bank swap — deposit all, withdraw tools ===
  log('=== SETUP: Bank swap ===');
  await bot.walkTo(DRAYNOR_BANK.x, DRAYNOR_BANK.z);
  await sleep(1000);

  const bankOpen = await bot.openBank();
  if (!bankOpen.success) throw new Error(`Bank failed: ${bankOpen.message}`);
  await sleep(800);

  // Show bank contents
  const bankItems = sdk.getState()?.bank?.items ?? [];
  log(`Bank has ${bankItems.length} items:`);
  for (const item of bankItems) {
    log(`  [${item.slot}] ${item.name} x${item.count}`);
  }

  // Deposit everything EXCEPT tools
  const inv = sdk.getInventory();
  for (const item of inv) {
    if (TOOL_KEEP.some(p => p.test(item.name))) continue;
    await bot.depositItem(new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), -1);
    await sleep(300);
  }
  log('Deposited non-tool inventory items');

  // Withdraw any missing tools
  for (const tool of TOOLS) {
    const have = sdk.getInventory().find(i => tool.test(i.name));
    if (!have) {
      await (bot as any).withdrawItemByName(tool, 1);
      await sleep(300);
    }
  }

  const setupInv = sdk.getInventory();
  log(`Inventory after setup: ${setupInv.map(i => i.name).join(', ')}`);

  await bot.closeBank();
  await sleep(500);

  // === MAIN LOOP ===
  while (cycles < MAX_CYCLES && Date.now() < endTime) {
    cycles++;
    log(`\n--- Cycle ${cycles}/${MAX_CYCLES} ---`);
    await bot.dismissBlockingUI();

    // Phase 1: Fish until nearly full (leave 1 slot for logs)
    log('Phase 1: Fishing...');
    await bot.walkTo(DRAYNOR_FISH.x, DRAYNOR_FISH.z);
    await sleep(1500);

    const toolCount = sdk.getInventory().filter(i => TOOL_KEEP.some(p => p.test(i.name))).length;
    const targetFish = 28 - toolCount - 2; // -2: 1 for logs + 1 buffer for overshoot
    let lastReported = 0;
    const fishStart = Date.now();

    while (Date.now() < endTime) {
      await bot.dismissBlockingUI();

      const rawCount = sdk.getInventory().filter(i => /^raw /i.test(i.name)).length;
      if (rawCount >= targetFish) break;

      if (rawCount > 0 && rawCount % 5 === 0 && rawCount !== lastReported) {
        log(`  Fished: ${rawCount}/${targetFish}`);
        lastReported = rawCount;
      }

      // Start fishing if idle
      if (sdk.isIdle()) {
        const spot = sdk.findNearbyNpc(/fishing spot/i);
        if (spot) {
          const netOp = spot.optionsWithIndex.find(o => /net/i.test(o.text));
          if (netOp) {
            await sdk.sendInteractNpc(spot.index, netOp.opIndex);
          }
        } else {
          // Fishing spot moved — walk back
          await bot.walkTo(DRAYNOR_FISH.x, DRAYNOR_FISH.z);
        }
      }

      await sleep(2000);
    }

    const fished = sdk.getInventory().filter(i => /^raw /i.test(i.name)).length;
    totalFished += fished;
    log(`Caught ${fished} fish in ${((Date.now() - fishStart) / 1000).toFixed(0)}s`);

    if (fished === 0) { log('No fish caught, skipping cycle'); continue; }

    // Phase 2: Chop 1 tree
    log('Phase 2: Chopping tree...');
    const tree = sdk.findNearbyLoc(/^tree$/i);
    if (tree) {
      const chopOp = tree.optionsWithIndex.find(o => /chop/i.test(o.text));
      if (chopOp) {
        await sdk.sendInteractLoc(tree.x, tree.z, tree.id, chopOp.opIndex);
        try {
          await sdk.waitForCondition(() => !!sdk.findInventoryItem(/^logs$/i), 15000);
          log('Got logs!');
        } catch {
          log('Chop timed out, trying bot.chopTree()...');
          await bot.chopTree();
        }
      }
    } else {
      await bot.chopTree();
    }
    await bot.dismissBlockingUI();
    await sleep(600);

    // Phase 3: Make fire
    log('Phase 3: Making fire...');
    const burnResult = await bot.burnLogs();
    log(burnResult.success ? 'Fire lit!' : `Burn failed: ${burnResult.message}`);
    await bot.dismissBlockingUI();
    await sleep(1000);

    // Phase 4: Cook all fish on fire
    log('Phase 4: Cooking...');
    let cooked = 0;

    while (sdk.findInventoryItem(/^raw /i) && Date.now() < endTime) {
      await bot.dismissBlockingUI();

      // Find fire (relight if gone)
      let fire = sdk.findNearbyLoc(/^fire$/i);
      if (!fire) {
        log('Fire went out, relighting...');
        if (!sdk.findInventoryItem(/^logs$/i)) {
          // Drop 1 raw fish to make room for logs
          const drop = sdk.findInventoryItem(/^raw /i);
          if (drop) { await sdk.sendDropItem(drop.slot); totalBurnt++; await sleep(300); }
          await bot.chopTree();
          await bot.dismissBlockingUI();
          await sleep(600);
        }
        await bot.burnLogs();
        await bot.dismissBlockingUI();
        await sleep(1000);
        fire = sdk.findNearbyLoc(/^fire$/i);
        if (!fire) { log('Cannot make fire, giving up cooking'); break; }
      }

      const rawFish = sdk.findInventoryItem(/^raw /i);
      if (!rawFish) break;

      // Use raw fish on fire
      await sdk.sendUseItemOnLoc(rawFish.slot, fire.x, fire.z, fire.id);
      await sleep(2500);

      // Handle any cooking interface
      const iface = sdk.getState()?.interface;
      if (iface?.isOpen) {
        await sdk.sendClickInterfaceOption(0);
        // Wait for batch cooking
        let stale = 0;
        let prevRaw = sdk.getInventory().filter(i => /^raw /i.test(i.name)).length;
        while (stale < 8 && sdk.findInventoryItem(/^raw /i) && Date.now() < endTime) {
          await sleep(800);
          await bot.dismissBlockingUI();
          const nowRaw = sdk.getInventory().filter(i => /^raw /i.test(i.name)).length;
          if (nowRaw === prevRaw) stale++;
          else { cooked += prevRaw - nowRaw; stale = 0; }
          prevRaw = nowRaw;
        }
        continue;
      }

      // Handle dialog
      const dialog = sdk.getState()?.dialog;
      if (dialog?.isOpen) {
        await sdk.sendClickDialog(0);
        await sleep(500);
      }

      // Wait for idle
      try { await sdk.waitForCondition(() => sdk.isIdle(), 5000); } catch {}
      await bot.dismissBlockingUI();
      cooked++;
    }

    totalCooked += cooked;
    log(`Cooked: ${cooked} fish`);

    // Drop burnt fish
    let burnt = 0;
    while (sdk.findInventoryItem(/^burnt/i)) {
      const b = sdk.findInventoryItem(/^burnt/i)!;
      await sdk.sendDropItem(b.slot);
      burnt++;
      totalBurnt++;
      await sleep(200);
    }
    if (burnt > 0) log(`Dropped ${burnt} burnt fish`);

    // Phase 5: Bank cooked fish (keep tools)
    log('Phase 5: Banking cooked fish...');
    await bot.walkTo(DRAYNOR_BANK.x, DRAYNOR_BANK.z);
    await sleep(1000);

    const bankRes = await bot.openBank();
    if (bankRes.success) {
      await sleep(500);
      const invItems = sdk.getInventory();
      for (const item of invItems) {
        if (TOOL_KEEP.some(p => p.test(item.name))) continue;
        await bot.depositItem(new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), -1);
        await sleep(300);
      }
      await bot.closeBank();
    } else {
      log(`Bank failed: ${bankRes.message}`);
    }
    await sleep(500);

    log(`Cycle ${cycles} done! Total: ${totalFished} fished, ${totalCooked} cooked`);
  }

  // === FINAL: Deposit tools ===
  log('\n=== Depositing tools ===');
  const finalBankRes = await bot.openBank();
  if (finalBankRes.success) {
    await sleep(500);
    const invItems = sdk.getInventory();
    for (const item of invItems) {
      await bot.depositItem(new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), -1);
      await sleep(300);
    }

    // Show final bank
    const finalBankItems = sdk.getState()?.bank?.items ?? [];
    log(`\nFinal bank (${finalBankItems.length} items):`);
    for (const item of finalBankItems) {
      log(`  ${item.name} x${item.count}`);
    }

    await bot.closeBank();
  }

  // Summary
  const final = sdk.getState()!;
  const fishXp = (final.skills.find(s => s.name === 'Fishing')?.experience ?? 0) - startSkills.fish;
  const cookXp = (final.skills.find(s => s.name === 'Cooking')?.experience ?? 0) - startSkills.cook;
  const fmXp = (final.skills.find(s => s.name === 'Firemaking')?.experience ?? 0) - startSkills.fm;
  const wcXp = (final.skills.find(s => s.name === 'Woodcutting')?.experience ?? 0) - startSkills.wc;

  log(`\n=== FISH-COOK-BANK COMPLETE ===`);
  log(`Cycles: ${cycles} | Fished: ${totalFished} | Cooked: ${totalCooked} | Burnt: ${totalBurnt}`);
  log(`XP — Fish:+${fishXp} Cook:+${cookXp} FM:+${fmXp} WC:+${wcXp}`);
  log(`Levels — Fish:${final.skills.find(s => s.name === 'Fishing')?.baseLevel} Cook:${final.skills.find(s => s.name === 'Cooking')?.baseLevel} FM:${final.skills.find(s => s.name === 'Firemaking')?.baseLevel} WC:${final.skills.find(s => s.name === 'Woodcutting')?.baseLevel}`);

  return { cycles, totalFished, totalCooked, totalBurnt, fishXp, cookXp, fmXp, wcXp };
}, {
  timeout: DURATION + 60_000,
  onDisconnect: 'wait',
});
