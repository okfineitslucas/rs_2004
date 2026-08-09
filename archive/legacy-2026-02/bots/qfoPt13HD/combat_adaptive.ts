import { runScript } from '../../sdk/runner';

/**
 * Adaptive Combat Training Script
 * Trains on nearby enemies, handles obstacles intelligently
 */

const CHUNK_DURATION = 5 * 60_000; // 5 minutes
const TARGET_ATTACK_LEVEL = 25;

// Safe enemy patterns (low-level)
const SAFE_ENEMIES = [
  /^chicken$/i,
  /^rat$/i,
  /^goblin$/i,
  /^cow$/i,
  /^spider$/i,
  /^giant rat$/i
];

const result = await runScript(async (ctx) => {
  const { bot, sdk, log, error } = ctx;

  const state = sdk.getState();
  if (!state) {
    error('No state available');
    return { success: false, reason: 'no_state' };
  }

  // Get initial stats
  const attackSkill = state.skills.find(s => s.name === 'Attack');
  const startLevel = attackSkill?.baseLevel ?? 1;
  const startXp = attackSkill?.xp ?? 0;

  log(`=== Starting Combat Training Chunk ===`);
  log(`Attack: Lvl ${startLevel} (${startXp} XP)`);
  log(`Goal: Level ${TARGET_ATTACK_LEVEL} (13,363 XP)`);
  log(`Position: (${state.player.worldX}, ${state.player.worldZ})`);

  // Find nearby enemies
  const nearbyEnemies = state.nearbyNpcs
    .filter(n => n.optionsWithIndex.some(o => /attack/i.test(o.text)))
    .filter(n => n.combatLevel <= 5); // Only low-level enemies

  if (nearbyEnemies.length > 0) {
    log(`Found ${nearbyEnemies.length} nearby enemies to fight`);
    nearbyEnemies.slice(0, 5).forEach(e => {
      log(`  - ${e.name} (Lvl ${e.combatLevel}) at ${e.distance} tiles`);
    });
  } else {
    log('No nearby enemies found - will attempt to find safe location');

    // Try walking to Lumbridge center as intermediate point
    log('Walking to Lumbridge center (3222, 3218)...');
    const walkResult = await bot.walkTo(3222, 3218);
    if (!walkResult.success) {
      error(`Failed to walk: ${walkResult.message}`);
      // Don't fail entirely - try to find enemies anyway
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  // Set combat style to Attack
  await sdk.sendSetCombatStyle(0);
  log('Combat style: Attack training');

  const endTime = Date.now() + CHUNK_DURATION;
  let killCount = 0;
  let attackAttempts = 0;
  let lastXpUpdate = Date.now();

  while (Date.now() < endTime) {
    await bot.dismissBlockingUI();

    const currentState = sdk.getState();
    if (!currentState) {
      await new Promise(r => setTimeout(r, 1000));
      continue;
    }

    // Validate position
    if (currentState.player.worldX === 0 || currentState.player.worldZ === 0) {
      log('Invalid position - waiting...');
      await new Promise(r => setTimeout(r, 2000));
      continue;
    }

    // Health check
    const hp = currentState.player.hitpoints;
    const maxHp = currentState.player.maxHitpoints;
    if (hp < maxHp * 0.5) {
      log(`Health low (${hp}/${maxHp}) - eating`);
      const food = currentState.inventory.find(i =>
        /shrimp|bread|meat|cake/i.test(i.name)
      );
      if (food) {
        await bot.eatFood(food);
        await new Promise(r => setTimeout(r, 800));
      } else {
        log('WARNING: Out of food!');
      }
    }

    // Check combat status
    const inCombat = currentState.combat?.inCombat ?? false;
    if (inCombat) {
      await new Promise(r => setTimeout(r, 600));
      continue;
    }

    // Find and attack enemy
    let attacked = false;

    // Try safe enemies first
    for (const pattern of SAFE_ENEMIES) {
      try {
        const enemies = currentState.nearbyNpcs.filter(n =>
          pattern.test(n.name) &&
          n.optionsWithIndex.some(o => /attack/i.test(o.text)) &&
          n.distance < 12
        );

        if (enemies.length > 0) {
          attackAttempts++;
          const attackResult = await bot.attackNpc(pattern);
          if (attackResult.success) {
            killCount++;
            attacked = true;

            // Progress update every 30 seconds
            if (Date.now() - lastXpUpdate > 30_000) {
              const currentAttack = currentState.skills.find(s => s.name === 'Attack');
              const xpGained = (currentAttack?.xp ?? 0) - startXp;
              log(`Progress: ${killCount} kills | ${xpGained} XP gained | Lvl ${currentAttack?.baseLevel}`);
              lastXpUpdate = Date.now();
            }
            break;
          }
        }
      } catch (err) {
        // Timeout - continue
      }
    }

    if (!attacked) {
      // No safe enemies found - try any low-level enemy
      try {
        const anyEnemy = currentState.nearbyNpcs.find(n =>
          n.combatLevel <= 5 &&
          n.optionsWithIndex.some(o => /attack/i.test(o.text)) &&
          n.distance < 15
        );

        if (anyEnemy) {
          const namePattern = new RegExp(`^${anyEnemy.name}$`, 'i');
          const attackResult = await bot.attackNpc(namePattern);
          if (attackResult.success) {
            killCount++;
            attacked = true;
          }
        }
      } catch (err) {
        // Continue
      }
    }

    // If we haven't found anything in a while, try walking around
    if (attackAttempts > 10 && killCount === 0) {
      log('No targets found - exploring nearby area');
      const randomOffset = Math.random() * 10 - 5;
      await bot.walkTo(
        currentState.player.worldX + Math.floor(randomOffset),
        currentState.player.worldZ + Math.floor(randomOffset)
      );
      await new Promise(r => setTimeout(r, 2000));
      attackAttempts = 0;
    }

    await new Promise(r => setTimeout(r, 300));
  }

  // Final stats
  const finalState = sdk.getState();
  const finalAttack = finalState?.skills.find(s => s.name === 'Attack');
  const xpGained = (finalAttack?.xp ?? 0) - startXp;
  const levelsGained = (finalAttack?.baseLevel ?? 1) - startLevel;

  log('=== Chunk Complete ===');
  log(`Kills: ${killCount}`);
  log(`XP Gained: ${xpGained}`);
  log(`Levels Gained: ${levelsGained}`);
  log(`Final Attack: Lvl ${finalAttack?.baseLevel} (${finalAttack?.xp} XP)`);

  const xpToGo = 13363 - (finalAttack?.xp ?? 0);
  if (xpToGo > 0) {
    log(`XP remaining to Lvl 25: ${xpToGo}`);
  } else {
    log('🎉 Goal reached - Attack Level 25!');
  }

  return {
    success: true,
    killCount,
    xpGained,
    levelsGained,
    currentLevel: finalAttack?.baseLevel ?? 1,
    currentXp: finalAttack?.xp ?? 0,
    goalReached: (finalAttack?.baseLevel ?? 1) >= TARGET_ATTACK_LEVEL,
    position: { x: finalState?.player.worldX, z: finalState?.player.worldZ }
  };
}, {
  timeout: CHUNK_DURATION + 30_000,
  autoConnect: true,
  disconnectAfter: false
});

console.log('\n=== CHUNK RESULT ===');
console.log(`Success: ${result.success}`);
if (result.result) {
  console.log(`Kills: ${result.result.killCount}`);
  console.log(`XP: ${result.result.xpGained}`);
  console.log(`Level: ${result.result.currentLevel}`);
  console.log(`Goal: ${result.result.goalReached ? 'COMPLETE' : 'In Progress'}`);
}

process.exit(result.result?.goalReached ? 0 : 1);
