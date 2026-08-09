import { runScript } from '../../sdk/runner';

/**
 * Combat Training Script - Attack Level 25 Goal
 * Trains at Lumbridge cow field in safe 5-minute chunks
 */

const CHUNK_DURATION = 5 * 60_000; // 5 minutes
const COW_FIELD_CENTER = { x: 3253, z: 3290 };
const GATE_POSITION = { x: 3253, z: 3270 };
const TARGET_ATTACK_LEVEL = 25;

function isInsideCowPen(x: number, z: number): boolean {
  return x >= 3242 && x <= 3265 && z >= 3255 && z <= 3298;
}

const result = await runScript(async (ctx) => {
  const { bot, sdk, log, error } = ctx;

  // Check if we're in tutorial
  const initialState = sdk.getState();
  if (initialState?.player.worldX === 0 || initialState?.player.worldZ === 0) {
    error('Invalid starting position - bot may be in tutorial or disconnected');
    return { success: false, reason: 'invalid_position' };
  }

  // Get initial attack level
  const attackSkill = initialState.skills.find(s => s.name === 'Attack');
  const startLevel = attackSkill?.baseLevel ?? 1;
  const startXp = attackSkill?.xp ?? 0;

  log(`Starting combat training - Attack Lvl ${startLevel} (${startXp} XP)`);
  log(`Goal: Attack Level ${TARGET_ATTACK_LEVEL} (13,363 XP needed)`);
  log(`Current position: (${initialState.player.worldX}, ${initialState.player.worldZ})`);

  // Move to cow field if not already there
  if (!isInsideCowPen(initialState.player.worldX, initialState.player.worldZ)) {
    log('Not in cow pen - walking to cow field...');
    const walkResult = await bot.walkTo(COW_FIELD_CENTER.x, COW_FIELD_CENTER.z);
    if (!walkResult.success) {
      error(`Failed to walk to cow field: ${walkResult.message}`);
      return { success: false, reason: 'walk_failed', message: walkResult.message };
    }

    // Wait a moment for arrival
    await new Promise(r => setTimeout(r, 2000));

    // Check for gate and open if needed
    const gateCheck = sdk.getState();
    const gate = gateCheck?.nearbyLocs.find(l => /gate/i.test(l.name));
    if (gate) {
      log('Found gate - opening...');
      await bot.openDoor(gate);
      await new Promise(r => setTimeout(r, 1000));
    }
  } else {
    log('Already in cow pen - starting training');
  }

  // Set combat style to Attack (style index 0)
  await sdk.sendSetCombatStyle(0);
  log('Combat style set to Attack training');

  const endTime = Date.now() + CHUNK_DURATION;
  let killCount = 0;
  let lastHealth = initialState.player.hitpoints;

  while (Date.now() < endTime) {
    // Dismiss any blocking UI (level-ups)
    await bot.dismissBlockingUI();

    const state = sdk.getState();
    if (!state) {
      log('Waiting for state...');
      await new Promise(r => setTimeout(r, 1000));
      continue;
    }

    // Validate position (check for glitches)
    if (state.player.worldX === 0 || state.player.worldZ === 0) {
      log('Invalid position detected - waiting for sync');
      await new Promise(r => setTimeout(r, 2000));
      continue;
    }

    // Health check - eat food if low
    const currentHealth = state.player.hitpoints;
    const maxHealth = state.player.maxHitpoints;
    if (currentHealth < maxHealth * 0.5) {
      log(`Health low (${currentHealth}/${maxHealth}) - eating food`);
      const food = state.inventory.find(i => /shrimp|bread|meat/i.test(i.name));
      if (food) {
        await bot.eatFood(food);
        await new Promise(r => setTimeout(r, 1000));
      } else {
        error('Out of food and health is low - ending session');
        break;
      }
    }

    // Check if in combat
    const inCombat = state.combat?.inCombat ?? false;
    if (inCombat) {
      // Wait for combat to finish
      await new Promise(r => setTimeout(r, 600));
      continue;
    }

    // Find and attack cow
    try {
      const attackResult = await bot.attackNpc(/^cow$/i);
      if (attackResult.success) {
        killCount++;
        if (killCount % 5 === 0) {
          const currentAttack = state.skills.find(s => s.name === 'Attack');
          log(`Kills: ${killCount} | Attack: Lvl ${currentAttack?.baseLevel} (${currentAttack?.xp} XP)`);
        }
      } else {
        // Timeout or no target - just continue
        await new Promise(r => setTimeout(r, 1000));
      }
    } catch (err) {
      log(`Attack timed out - continuing`);
      await new Promise(r => setTimeout(r, 500));
    }

    // Brief delay between actions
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
  log(`Current Attack: Lvl ${finalAttack?.baseLevel} (${finalAttack?.xp} XP)`);

  const xpRemaining = 13363 - (finalAttack?.xp ?? 0);
  if (xpRemaining > 0) {
    log(`XP to Level 25: ${xpRemaining}`);
  } else {
    log('🎉 Attack Level 25 achieved!');
  }

  return {
    success: true,
    killCount,
    xpGained,
    levelsGained,
    currentLevel: finalAttack?.baseLevel ?? 1,
    currentXp: finalAttack?.xp ?? 0,
    goalReached: (finalAttack?.baseLevel ?? 1) >= TARGET_ATTACK_LEVEL
  };
}, {
  timeout: CHUNK_DURATION + 30_000, // 5.5 minute timeout
  autoConnect: true,
  disconnectAfter: false // Keep connected for next chunk
});

console.log('\n=== RESULT ===');
console.log(`Success: ${result.success}`);
if (result.result) {
  console.log(`Kills: ${result.result.killCount}`);
  console.log(`XP Gained: ${result.result.xpGained}`);
  console.log(`Current Level: ${result.result.currentLevel}`);
  console.log(`Goal Reached: ${result.result.goalReached}`);
}

// Exit with code based on whether goal is reached
process.exit(result.result?.goalReached ? 0 : 1);
