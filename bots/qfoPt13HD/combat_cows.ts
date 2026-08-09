import { runScript } from '../../sdk/runner';

const DURATION = 2 * 60_000; // 2 minutes

const COW_PEN = { minX: 3242, maxX: 3265, minZ: 3255, maxZ: 3298 };
const PEN_CENTER = { x: 3253, z: 3290 };

function isInsideCowPen(x: number, z: number): boolean {
  return x >= COW_PEN.minX && x <= COW_PEN.maxX && z >= COW_PEN.minZ && z <= COW_PEN.maxZ;
}

function getLowestCombatStat(state: any): { stat: string; style: number; level: number } {
  const skills = state.skills;
  const atk = skills.find((s: any) => s.name === 'Attack')?.baseLevel ?? 1;
  const str = skills.find((s: any) => s.name === 'Strength')?.baseLevel ?? 1;
  const def = skills.find((s: any) => s.name === 'Defence')?.baseLevel ?? 1;

  if (def <= atk && def <= str) return { stat: 'Defence', style: 3, level: def };
  if (str <= atk) return { stat: 'Strength', style: 1, level: str };
  return { stat: 'Attack', style: 0, level: atk };
}

const result = await runScript(async (ctx) => {
  const { bot, sdk, log, warn } = ctx;

  const endTime = Date.now() + DURATION;
  let kills = 0;

  // Initial style setup
  const initState = sdk.getState();
  if (!initState) throw new Error('No state received');

  const initial = getLowestCombatStat(initState);
  await sdk.sendSetCombatStyle(initial.style);
  log(`Starting combat training - training ${initial.stat} (level ${initial.level})`);

  const styleName = (s: number) => s === 0 ? 'Accurate(Atk)' : s === 1 ? 'Aggressive(Str)' : 'Defensive(Def)';
  let currentStyle = initial.style;

  while (Date.now() < endTime) {
    await bot.dismissBlockingUI();

    // Check state validity
    const state = sdk.getState();
    if (!state?.player || state.player.worldX === 0) {
      log('Invalid state - waiting for sync');
      await new Promise(r => setTimeout(r, 2000));
      continue;
    }

    const px = state.player.worldX;
    const pz = state.player.worldZ;

    // Boundary check - walk back if outside cow pen
    if (!isInsideCowPen(px, pz)) {
      log(`Outside cow pen (${px}, ${pz}) - walking back to center`);
      try {
        await bot.walkTo(PEN_CENTER.x, PEN_CENTER.z, 3);
      } catch {
        log('Walk back failed, retrying...');
      }
      continue;
    }

    // Check lowest stat and switch style if needed
    const { stat, style, level } = getLowestCombatStat(state);
    if (style !== currentStyle) {
      await sdk.sendSetCombatStyle(style);
      currentStyle = style;
      log(`Switched to ${styleName(style)} - ${stat} is lowest at level ${level}`);
    }

    // HP warning
    const hp = state.skills.find((s: any) => s.name === 'Hitpoints');
    if (hp && hp.level < 8) {
      warn(`LOW HP: ${hp.level}/${hp.baseLevel} - be careful!`);
    }

    // Attack a cow
    try {
      const atkResult = await bot.attackNpc(/cow/i);
      if (atkResult.success) {
        kills++;

        // Refresh state after kill for accurate stats
        const postState = sdk.getState();
        const atkLvl = postState?.skills.find((s: any) => s.name === 'Attack')?.baseLevel ?? '?';
        const strLvl = postState?.skills.find((s: any) => s.name === 'Strength')?.baseLevel ?? '?';
        const defLvl = postState?.skills.find((s: any) => s.name === 'Defence')?.baseLevel ?? '?';
        const hpLvl = postState?.skills.find((s: any) => s.name === 'Hitpoints')?.baseLevel ?? '?';
        const curHp = postState?.skills.find((s: any) => s.name === 'Hitpoints')?.level ?? '?';

        log(`Kill #${kills} | HP: ${curHp}/${hpLvl} | Atk:${atkLvl} Str:${strLvl} Def:${defLvl} HP:${hpLvl} | Style: ${styleName(currentStyle)} | Training: ${stat}`);
      } else {
        log(`Attack failed: ${atkResult.message}`);
      }
    } catch (err: any) {
      log(`Attack error (timeout likely): ${err.message} - finding next cow`);
    }

    // Small delay between attacks
    await new Promise(r => setTimeout(r, 300));
  }

  // Final stats
  const finalState = sdk.getState();
  const finalAtk = finalState?.skills.find((s: any) => s.name === 'Attack')?.baseLevel ?? '?';
  const finalStr = finalState?.skills.find((s: any) => s.name === 'Strength')?.baseLevel ?? '?';
  const finalDef = finalState?.skills.find((s: any) => s.name === 'Defence')?.baseLevel ?? '?';
  const finalHp = finalState?.skills.find((s: any) => s.name === 'Hitpoints')?.baseLevel ?? '?';

  log(`\n=== COMBAT TRAINING COMPLETE ===`);
  log(`Total kills: ${kills}`);
  log(`Final stats - Atk:${finalAtk} Str:${finalStr} Def:${finalDef} HP:${finalHp}`);
  log(`Duration: ${Math.round(DURATION / 1000)}s`);

  return { kills, finalStats: { atk: finalAtk, str: finalStr, def: finalDef, hp: finalHp } };
}, {
  timeout: 3 * 60_000,
});

console.log(`\nScript finished - Success: ${result.success}`);
