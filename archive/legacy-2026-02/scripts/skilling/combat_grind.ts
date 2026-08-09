/**
 * Universal Combat Grinder
 *
 * Usage: bun scripts/skilling/combat_grind.ts <botname> <npc> [duration] [flags]
 *
 * Flags:
 *   --loot=pattern    Loot ground items matching regex
 *   --loot-all        Loot ALL ground items (pick up everything novel)
 *   --bury            Bury bones
 *   --style=MODE      balanced (default) | atk | str | def
 *   --eat             Eat food from inventory when HP low
 *   --retreat=PCT     Run to safety at this HP% (default: 0 = never retreat)
 *   --bank=LOCATION   Auto-bank when out of food or inventory full (e.g. --bank=draynor)
 *   --deposit=PATTERN Comma-separated patterns to deposit on bank runs (e.g. --deposit=rune,bone)
 *   --restock=PATTERN Food pattern to withdraw from bank (e.g. --restock=shrimp)
 *   --food=N          How much food to withdraw per restock (default: 10)
 *   --magic           Use magic (auto-cast best available spell)
 *   --quiet           Compact output: time-based progress lines only (for background monitoring)
 *
 * Examples:
 *   bun scripts/skilling/combat_grind.ts snake0 "dark wizard" 10m --loot=rune --bury --eat --retreat=30
 *   bun scripts/skilling/combat_grind.ts TotalSnake "dark wizard" 10m --magic --eat --loot=rune --bank=draynor --restock=anchovies --food=10 --quiet
 */

import { runScript } from '../../sdk/runner';
import { bankRun } from '../../sdk/bank-helpers';

// ── Parse CLI args ──
const args = process.argv.slice(2);
const botArg = args[0]; // handled by runner
const npcArg = args.find(a => !a.startsWith('--') && !a.endsWith('m') && a !== botArg);
if (!npcArg) {
  console.error('Usage: bun scripts/skilling/combat_grind.ts <botname> <npc> [duration] [flags]');
  process.exit(1);
}
const durationArg = args.find(a => /^\d+m$/.test(a));
const DURATION = durationArg ? parseInt(durationArg) * 60_000 : 5 * 60_000;

const lootFlag = args.find(a => a.startsWith('--loot='));
const LOOT_ALL = args.includes('--loot-all');
const LOOT_PATTERN = LOOT_ALL ? /./i : (lootFlag ? new RegExp(lootFlag.split('=')[1]!, 'i') : null);
const BURY = args.includes('--bury');
const EAT = args.includes('--eat');
const retreatFlag = args.find(a => a.startsWith('--retreat='));
const RETREAT_PCT = retreatFlag ? parseInt(retreatFlag.split('=')[1]!) : 0;
const styleFlag = args.find(a => a.startsWith('--style='));
const STYLE_MODE = styleFlag ? styleFlag.split('=')[1]! : 'balanced';
const bankFlag = args.find(a => a.startsWith('--bank='));
const BANK_LOCATION = bankFlag ? bankFlag.split('=')[1]! : null;
const depositFlag = args.find(a => a.startsWith('--deposit='));
const DEPOSIT_PATTERNS = depositFlag ? depositFlag.split('=')[1]!.split(',').map(p => new RegExp(p.trim(), 'i')) : [];
const restockFlag = args.find(a => a.startsWith('--restock='));
const restockRaw = restockFlag ? restockFlag.split('=')[1]! : null;
const RESTOCK_PATTERN = restockRaw ? new RegExp(`^(?!raw ).*${restockRaw}`, 'i') : null;
const foodFlag = args.find(a => a.startsWith('--food='));
const FOOD_AMOUNT = foodFlag ? parseInt(foodFlag.split('=')[1]!) : 10;
const MAGIC = args.includes('--magic');
const QUIET = args.includes('--quiet');

// ── Spell table ──
const SPELL_TABLE = [
  { id: 1152, name: 'Wind Strike',  level: 1,  autocastComponent: 1830, runes: { air: 1, mind: 1 } },
  { id: 1154, name: 'Water Strike', level: 5,  autocastComponent: 1831, runes: { water: 1, air: 1, mind: 1 } },
  { id: 1156, name: 'Earth Strike', level: 9,  autocastComponent: 1832, runes: { earth: 2, air: 1, mind: 1 } },
  { id: 1158, name: 'Fire Strike',  level: 13, autocastComponent: 1833, runes: { fire: 3, air: 2, mind: 1 } },
  { id: 1160, name: 'Wind Bolt',    level: 17, autocastComponent: 1834, runes: { air: 2, chaos: 1 } },
  { id: 1163, name: 'Water Bolt',   level: 23, autocastComponent: 1835, runes: { water: 2, air: 2, chaos: 1 } },
  { id: 1166, name: 'Earth Bolt',   level: 29, autocastComponent: 1836, runes: { earth: 3, air: 2, chaos: 1 } },
  { id: 1169, name: 'Fire Bolt',    level: 35, autocastComponent: 1837, runes: { fire: 4, air: 3, chaos: 1 } },
  { id: 1172, name: 'Wind Blast',   level: 41, autocastComponent: 1838, runes: { air: 3, death: 1 } },
  { id: 1175, name: 'Water Blast',  level: 47, autocastComponent: 1839, runes: { water: 3, air: 3, death: 1 } },
  { id: 1177, name: 'Earth Blast',  level: 53, autocastComponent: 1840, runes: { earth: 4, air: 3, death: 1 } },
  { id: 1181, name: 'Fire Blast',   level: 59, autocastComponent: 1841, runes: { fire: 5, air: 4, death: 1 } },
  { id: 1183, name: 'Wind Wave',    level: 62, autocastComponent: 1842, runes: { air: 5, blood: 1 } },
  { id: 1185, name: 'Water Wave',   level: 65, autocastComponent: 1843, runes: { water: 7, air: 5, blood: 1 } },
  { id: 1188, name: 'Earth Wave',   level: 70, autocastComponent: 1844, runes: { earth: 7, air: 5, blood: 1 } },
  { id: 1189, name: 'Fire Wave',    level: 75, autocastComponent: 1845, runes: { fire: 7, air: 5, blood: 1 } },
];
const AUTOCAST_OPEN = 353;
const AUTOCAST_TOGGLE = 349;

const NPC_REGEX = new RegExp(`^${npcArg}$`, 'i');
const FOOD_REGEX = /shrimp|anchov|bread|meat|cake|kebab|trout|salmon|tuna|lobster|swordfish|potato|stew|pie|pizza/i;

// ── Helpers ──
async function setAutocast(sdk: any, spell: typeof SPELL_TABLE[number]): Promise<void> {
  await sdk.sendClickComponent(AUTOCAST_OPEN);
  await new Promise(r => setTimeout(r, 800));
  await sdk.sendClickComponent(spell.autocastComponent);
  await new Promise(r => setTimeout(r, 800));
  await sdk.sendClickComponent(AUTOCAST_TOGGLE);
  await new Promise(r => setTimeout(r, 600));
}

function getStaffElement(sdk: any): string | null {
  const weapon = sdk.getState().equipment.find((e: any) => /staff of/i.test(e.name));
  if (!weapon) return null;
  const match = weapon.name.match(/staff of (\w+)/i);
  return match ? match[1].toLowerCase() : null;
}

function getBestSpell(sdk: any): typeof SPELL_TABLE[number] | null {
  const magicLevel = sdk.getSkill('Magic')?.baseLevel ?? 1;
  const runeCount = (name: string) => sdk.findInventoryItem(new RegExp(`^${name} rune$`, 'i'))?.count ?? 0;
  const runes: Record<string, number> = {
    air: runeCount('air'), mind: runeCount('mind'), water: runeCount('water'),
    earth: runeCount('earth'), fire: runeCount('fire'), chaos: runeCount('chaos'),
    death: runeCount('death'), blood: runeCount('blood'),
  };
  // Elemental staves provide unlimited runes of their element
  const staffElement = getStaffElement(sdk);
  if (staffElement && staffElement in runes) {
    runes[staffElement] = 999999;
  }
  const MIN_CASTS = 5;
  for (let i = SPELL_TABLE.length - 1; i >= 0; i--) {
    const spell = SPELL_TABLE[i]!;
    if (magicLevel < spell.level) continue;
    if (Object.entries(spell.runes).every(([r, n]) => runes[r]! >= n * MIN_CASTS)) return spell;
  }
  for (let i = SPELL_TABLE.length - 1; i >= 0; i--) {
    const spell = SPELL_TABLE[i]!;
    if (magicLevel < spell.level) continue;
    if (Object.entries(spell.runes).every(([r, n]) => runes[r]! >= n)) return spell;
  }
  return null;
}

function getRuneSummary(sdk: any): string {
  const rc = (name: string) => sdk.findInventoryItem(new RegExp(`^${name} rune$`, 'i'))?.count ?? 0;
  const staffEl = getStaffElement(sdk);
  const counts = ['air', 'mind', 'water', 'earth', 'fire', 'chaos', 'death', 'blood']
    .map(r => ({ r, c: rc(r), isStaff: r === staffEl })).filter(x => x.c > 0 || x.isStaff);
  return counts.map(x => x.isStaff ? `∞${x.r[0]}` : `${x.c}${x.r[0]}`).join(' ');
}

function getLowestCombatSkill(state: any): string {
  const sk = state.skills;
  const atk = sk.find((s: any) => s.name === 'Attack')?.baseLevel ?? 1;
  const str = sk.find((s: any) => s.name === 'Strength')?.baseLevel ?? 1;
  const def = sk.find((s: any) => s.name === 'Defence')?.baseLevel ?? 1;
  if (def <= atk && def <= str) return 'Defence';
  if (str <= atk) return 'Strength';
  return 'Attack';
}

function findStyleIndex(state: any, skill: string): number {
  const idx = state.combatStyle?.styles?.findIndex((s: any) => s.trainedSkill === skill);
  return idx >= 0 ? idx : 0;
}

function fmtXp(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function fmtElapsed(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m${s % 60 ? (s % 60) + 's' : ''}`;
}

// ── Main ──
const result = await runScript(async (ctx) => {
  const { bot, sdk, log } = ctx;
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
  const endTime = Date.now() + DURATION;
  const startTime = Date.now();

  // Counters
  let kills = 0, looted = 0, bonesBuried = 0, foodEaten = 0, retreats = 0, bankRuns = 0;
  let lastStyleCheck = 0, lastAutocastCheck = 0, lastProgressReport = 0;
  let currentAutocast = '';
  const STYLE_INTERVAL = 20_000;
  const PROGRESS_INTERVAL = QUIET ? 120_000 : 0; // quiet: report every 2min

  // Logging helpers
  const detail = (...args: any[]) => { if (!QUIET) log(...args); };

  const initState = sdk.getState();
  if (!initState) throw new Error('No state received');

  const homeX = initState.player!.worldX;
  const homeZ = initState.player!.worldZ;

  // Track starting levels & XP
  const startLvl = {
    atk: initState.skills[0]!.baseLevel, str: initState.skills[2]!.baseLevel,
    def: initState.skills[1]!.baseLevel, hp: initState.skills[3]!.baseLevel,
    magic: initState.skills[6]!.baseLevel,
  };
  const startXp = {
    atk: initState.skills[0]!.experience, str: initState.skills[2]!.experience,
    def: initState.skills[1]!.experience, hp: initState.skills[3]!.experience,
    magic: initState.skills[6]!.experience,
  };

  // Emit progress line (always prints, designed for quick scanning)
  function progressLine() {
    const elapsed = Date.now() - startTime;
    const sk = sdk.getState()!.skills;
    const curHp = sdk.getCurrentHp();
    const maxHp = sdk.getMaxHp();

    if (MAGIC) {
      const magicXp = sk[6]!.experience - startXp.magic;
      const hpXp = sk[3]!.experience - startXp.hp;
      const totalXp = magicXp + hpXp;
      const xpHr = elapsed > 10000 ? Math.round(totalXp / (elapsed / 3_600_000)) : 0;
      const lvl = sk[6]!.baseLevel;
      const lvlUp = lvl > startLvl.magic ? ` (${startLvl.magic}→${lvl})` : '';
      const runes = getRuneSummary(sdk);
      log(`[${fmtElapsed(elapsed)}] ${kills}kills | Mag${lvl}${lvlUp} +${fmtXp(magicXp)} | ${fmtXp(xpHr)}/hr | ${curHp}/${maxHp}hp | ${currentAutocast} | ${runes}`);
    } else {
      const combatXp = (sk[0]!.experience - startXp.atk) + (sk[2]!.experience - startXp.str) +
                        (sk[1]!.experience - startXp.def) + (sk[3]!.experience - startXp.hp);
      const xpHr = elapsed > 10000 ? Math.round(combatXp / (elapsed / 3_600_000)) : 0;
      const a = sk[0]!.baseLevel, s = sk[2]!.baseLevel, d = sk[1]!.baseLevel;
      log(`[${fmtElapsed(elapsed)}] ${kills}kills | A${a}/S${s}/D${d} +${fmtXp(combatXp)} | ${fmtXp(xpHr)}/hr | ${curHp}/${maxHp}hp | ${foodEaten}ate ${looted}loot`);
    }
    lastProgressReport = Date.now();
  }

  // Start header
  if (QUIET) {
    const mode = MAGIC ? 'MAGIC' : STYLE_MODE.toUpperCase();
    log(`[Combat] ${npcArg} | ${mode} | ${DURATION/60000}m | (${homeX},${homeZ}) | CB${initState.player!.combatLevel} | eat:${EAT} bank:${BANK_LOCATION || 'no'}`);
  } else {
    log(`[Combat Grind] Target: ${npcArg} | Duration: ${DURATION/60000}m | Loot: ${LOOT_PATTERN || 'none'} | Bury: ${BURY} | Eat: ${EAT} | Retreat: ${RETREAT_PCT}% | Style: ${MAGIC ? 'MAGIC' : STYLE_MODE} | Bank: ${BANK_LOCATION || 'none'} | Restock: ${RESTOCK_PATTERN || 'none'}`);
    log(`Starting at (${homeX},${homeZ}) | CB${initState.player!.combatLevel} | HP:${sdk.getCurrentHp()}/${sdk.getMaxHp()}`);
  }

  // Safety: warn if --eat is set but no food in inventory (died in S2 without food!)
  if (EAT && !sdk.findInventoryItem(FOOD_REGEX)) {
    if (BANK_LOCATION && RESTOCK_PATTERN) {
      log('No food — triggering initial bank run to restock');
      bankRuns++;
      await bankRun(ctx, {
        bank: BANK_LOCATION,
        depositAll: false,
        withdraw: [{ name: RESTOCK_PATTERN, amount: FOOD_AMOUNT }],
      });
    } else {
      log('WARNING: --eat set but no food in inventory and no --bank/--restock configured!');
    }
  }

  // ── MAGIC SETUP ──
  if (MAGIC) {
    // Must re-equip staff to trigger if_settab(combat_staff_2, 0) on the server.
    // This registers the combat tab, making auto-cast components clickable.
    // Prefer elemental staves (Staff of air/water/earth/fire) over plain Staff.
    const equippedStaff = sdk.getState().equipment.find((e: any) => /staff/i.test(e.name));
    const allStavesInv = sdk.getInventory().filter((i: any) => /staff/i.test(i.name));
    const elementalInv = allStavesInv.find((i: any) => /staff of (air|water|earth|fire)/i.test(i.name));
    const bestInvStaff = elementalInv ?? allStavesInv[0];

    // Decide if we need to swap: prefer elemental over plain
    const equippedIsElemental = equippedStaff && /staff of/i.test(equippedStaff.name);
    const needSwap = elementalInv && !equippedIsElemental;

    if (equippedStaff && !needSwap) {
      // Re-equip current staff to trigger combat tab
      await bot.unequipItem(/staff/i);
      await sleep(400);
    } else if (equippedStaff && needSwap) {
      // Unequip inferior staff so we can equip the elemental one
      await bot.unequipItem(/staff/i);
      await sleep(400);
    }
    // Equip best available staff (elemental preferred)
    const toEquip = needSwap
      ? sdk.findInventoryItem(/staff of (air|water|earth|fire)/i)
      : sdk.findInventoryItem(/staff/i);
    if (toEquip) {
      const wOp = toEquip.optionsWithIndex.find((o: any) => /wield/i.test(o.text));
      if (wOp) { await sdk.sendUseItem(toEquip.slot, wOp.opIndex); await sleep(600); }
    } else if (!equippedStaff) {
      log('WARNING: No staff found! Auto-cast requires a staff equipped.');
    }

    const spell = getBestSpell(sdk);
    if (spell) {
      await setAutocast(sdk, spell);
      currentAutocast = spell.name;
      log(`Auto-cast → ${spell.name} | Runes: ${getRuneSummary(sdk)}`);
    } else {
      log('ERROR: No runes for any spell!');
      return { kills: 0, looted: 0, bonesBuried: 0, foodEaten: 0, retreats: 0, bankRuns: 0, totalXp: 0, xpPerHour: 0 };
    }
  }

  // ── AUTO-EQUIP ──
  const weaponStyle = initState.combatStyle?.weaponName?.toLowerCase() ?? '';
  if (!MAGIC && (weaponStyle === 'unarmed' || weaponStyle === '')) {
    for (const pattern of [/sword|scimitar|mace|axe|dagger/i, /shield/i]) {
      const item = sdk.findInventoryItem(pattern);
      if (item) {
        const op = item.optionsWithIndex.find(o => /wield|wear|equip/i.test(o.text));
        if (op) {
          await sdk.sendUseItem(item.slot, op.opIndex);
          detail(`Equipped ${item.name}`);
          await sleep(600);
        }
      }
    }
  }

  // ── MAIN LOOP ──
  while (Date.now() < endTime) {
    await bot.dismissBlockingUI();

    const hp = sdk.getCurrentHp();
    const maxHp = sdk.getMaxHp();
    const hpPct = maxHp > 0 ? (hp / maxHp) * 100 : 100;

    // Quiet mode: time-based progress reports
    if (QUIET && PROGRESS_INTERVAL > 0 && Date.now() - lastProgressReport > PROGRESS_INTERVAL) {
      progressLine();
    }

    // ── EAT ──
    if (EAT && hpPct < 50) {
      const food = sdk.findInventoryItem(FOOD_REGEX);
      if (food) {
        const eatOp = food.optionsWithIndex.find(o => /eat/i.test(o.text));
        if (eatOp) {
          await sdk.sendUseItem(food.slot, eatOp.opIndex);
          foodEaten++;
          detail(`Ate ${food.name} (HP: ${hp}/${maxHp})`);
          await sleep(600);
          continue;
        }
      }
    }

    // ── RETREAT ──
    if (RETREAT_PCT > 0 && hpPct < RETREAT_PCT && !sdk.isInCombat()) {
      retreats++;
      log(`RETREAT #${retreats}: HP ${hp}/${maxHp} (${Math.round(hpPct)}%)`);
      await bot.walkTo(homeX, homeZ);
      const waitEnd = Date.now() + 30_000;
      while (Date.now() < waitEnd && Date.now() < endTime) {
        await bot.dismissBlockingUI();
        if ((sdk.getCurrentHp() / sdk.getMaxHp()) * 100 > 60) break;
        if (EAT) {
          const food = sdk.findInventoryItem(FOOD_REGEX);
          if (food) {
            const eatOp = food.optionsWithIndex.find(o => /eat/i.test(o.text));
            if (eatOp) { await sdk.sendUseItem(food.slot, eatOp.opIndex); foodEaten++; await sleep(600); }
          }
        }
        await sleep(3000);
      }
      continue;
    }

    // ── BANK ──
    if (BANK_LOCATION && !sdk.isInCombat()) {
      const hasFood = EAT ? !!sdk.findInventoryItem(FOOD_REGEX) : true;
      const invFull = sdk.getInventory().length >= 27;
      if (!hasFood || invFull) {
        bankRuns++;
        log(`[Bank#${bankRuns}] ${!hasFood ? 'Out of food' : 'Inv full'}`);
        await bankRun(ctx, {
          bank: BANK_LOCATION,
          depositAll: true,
          withdraw: RESTOCK_PATTERN ? [{ name: RESTOCK_PATTERN, amount: FOOD_AMOUNT }] : [],
        });

        // Magic mode: re-setup auto-cast after banking
        // Staff stays equipped during banking (depositAll only affects inventory).
        // Combat tab should still be set, so we just need to re-select the spell.
        if (MAGIC) {
          const spell = getBestSpell(sdk);
          if (spell) {
            await setAutocast(sdk, spell);
            currentAutocast = spell.name;
            log(`Auto-cast → ${spell.name} | ${getRuneSummary(sdk)}`);
          } else {
            log('Out of runes after bank run — ending grind');
            break;
          }
        }

        log(`[Bank#${bankRuns}] Done — back at grind`);
        continue;
      }
    }

    // ── STYLE CYCLING (melee only) ──
    if (!MAGIC) {
      const now = Date.now();
      if (now - lastStyleCheck > STYLE_INTERVAL) {
        lastStyleCheck = now;
        const s = sdk.getState()!;
        let targetSkill: string;
        if (STYLE_MODE === 'balanced') targetSkill = getLowestCombatSkill(s);
        else if (STYLE_MODE === 'atk') targetSkill = 'Attack';
        else if (STYLE_MODE === 'str') targetSkill = 'Strength';
        else if (STYLE_MODE === 'def') targetSkill = 'Defence';
        else targetSkill = getLowestCombatSkill(s);
        const styleIdx = findStyleIndex(s, targetSkill);
        if (s.combatStyle?.currentStyle !== styleIdx) {
          await sdk.sendSetCombatStyle(styleIdx);
          detail(`Style → ${s.combatStyle?.styles?.[styleIdx]?.name} (${targetSkill})`);
        }
      }
    }

    // ── BURY BONES ──
    if (BURY) {
      const bones = sdk.findInventoryItem(/^bones$/i);
      if (bones) {
        const opt = bones.optionsWithIndex.find(o => /bury/i.test(o.text));
        if (opt) { await sdk.sendUseItem(bones.slot, opt.opIndex); bonesBuried++; await sleep(600); continue; }
      }
    }

    // ── LOOT ──
    if (LOOT_PATTERN) {
      const items = sdk.getGroundItems().filter(i => LOOT_PATTERN.test(i.name) && i.distance <= 4);
      if (items.length > 0 && !sdk.isInCombat() && sdk.getInventory().length < 28) {
        const r = await bot.pickupItem(items[0]!);
        if (r.success) looted++;
        continue;
      }
    }

    // ── DROP JUNK for loot space ──
    if (LOOT_PATTERN && sdk.getInventory().length >= 27) {
      const junk = sdk.getInventory().find(i => /^bones$/i.test(i.name));
      if (junk) { await sdk.sendDropItem(junk.slot); await sleep(300); continue; }
    }

    // ── FIND TARGET ──
    // Prefer NPCs not already fighting someone else
    const state = sdk.getState()!;
    const candidates = state.nearbyNpcs
      .filter(n => NPC_REGEX.test(n.name))
      .filter(n => n.optionsWithIndex.some(o => /attack/i.test(o.text)))
      .sort((a, b) => {
        // Prefer idle NPCs over those already in combat
        const aScore = a.inCombat ? 1 : 0;
        const bScore = b.inCombat ? 1 : 0;
        if (aScore !== bScore) return aScore - bScore;
        return a.distance - b.distance;
      });
    const npc = candidates[0] ?? null;
    if (!npc) {
      const dist = Math.abs(state.player!.worldX - homeX) + Math.abs(state.player!.worldZ - homeZ);
      if (dist > 15) {
        detail(`No ${npcArg} nearby — returning home`);
        await bot.walkTo(homeX, homeZ);
      } else {
        await sleep(2000);
      }
      continue;
    }

    // ── MAGIC: auto-cast upgrade check ──
    if (MAGIC) {
      const now = Date.now();
      if (now - lastAutocastCheck > 30_000) {
        lastAutocastCheck = now;
        const spell = getBestSpell(sdk);
        if (!spell) {
          log('Out of runes — ending grind');
          break;
        }
        if (spell.name !== currentAutocast) {
          await setAutocast(sdk, spell);
          currentAutocast = spell.name;
          log(`Spell → ${spell.name} | ${getRuneSummary(sdk)}`);
        }
      }
    }

    // ── ATTACK ──
    if (!sdk.isInCombat()) {
      const r = await bot.attackNpc(npc);
      if (!r.success) {
        if (r.reason === 'already_in_combat') await sleep(2000);
        continue;
      }
      // Wait for kill
      try {
        await sdk.waitForCondition(s => !s.player!.combat.inCombat, 20000);
        kills++;
        // Non-quiet: report every 10 kills
        if (!QUIET && kills % 10 === 0) {
          progressLine();
        }
      } catch(e) {}
    } else {
      await sleep(1000);
    }
  }

  // ── FINAL SUMMARY ──
  const final = sdk.getState()!;
  const sk = final.skills;
  const elapsed = Date.now() - startTime;
  const xpGained = {
    atk: sk[0]!.experience - startXp.atk, str: sk[2]!.experience - startXp.str,
    def: sk[1]!.experience - startXp.def, hp: sk[3]!.experience - startXp.hp,
    magic: sk[6]!.experience - startXp.magic,
  };
  const totalXp = MAGIC
    ? xpGained.magic + xpGained.hp
    : xpGained.atk + xpGained.str + xpGained.def + xpGained.hp;
  const xpPerHour = elapsed > 10000 ? Math.round(totalXp / (elapsed / 3_600_000)) : 0;

  if (QUIET) {
    // One dense final line
    if (MAGIC) {
      log(`=== DONE ${fmtElapsed(elapsed)} | ${kills}kills | Mag${startLvl.magic}→${sk[6]!.baseLevel} +${fmtXp(xpGained.magic)} | HP${startLvl.hp}→${sk[3]!.baseLevel} | ${fmtXp(xpPerHour)}/hr | ${foodEaten}ate ${bankRuns}bank ${looted}loot ===`);
    } else {
      log(`=== DONE ${fmtElapsed(elapsed)} | ${kills}kills | A${startLvl.atk}→${sk[0]!.baseLevel} S${startLvl.str}→${sk[2]!.baseLevel} D${startLvl.def}→${sk[1]!.baseLevel} HP${startLvl.hp}→${sk[3]!.baseLevel} | +${fmtXp(totalXp)} ${fmtXp(xpPerHour)}/hr | ${foodEaten}ate ${bankRuns}bank ${looted}loot ===`);
    }
  } else {
    log(`\n=== COMBAT GRIND COMPLETE ===`);
    log(`Target: ${npcArg} | Duration: ${fmtElapsed(elapsed)} | Kills: ${kills}`);
    log(`Looted: ${looted} | Bones buried: ${bonesBuried} | Food eaten: ${foodEaten} | Retreats: ${retreats} | Bank runs: ${bankRuns}`);
    if (MAGIC) {
      log(`XP — Magic:+${xpGained.magic} HP:+${xpGained.hp} (Total:+${totalXp})`);
      log(`Levels — Magic:${startLvl.magic}→${sk[6]!.baseLevel} HP:${startLvl.hp}→${sk[3]!.baseLevel} CB:${final.player!.combatLevel}`);
    } else {
      log(`XP — Atk:+${xpGained.atk} Str:+${xpGained.str} Def:+${xpGained.def} HP:+${xpGained.hp} (Total:+${totalXp})`);
      log(`Levels — Atk:${startLvl.atk}→${sk[0]!.baseLevel} Str:${startLvl.str}→${sk[2]!.baseLevel} Def:${startLvl.def}→${sk[1]!.baseLevel} HP:${startLvl.hp}→${sk[3]!.baseLevel} CB:${final.player!.combatLevel}`);
    }
    log(`XP/hour: ~${xpPerHour.toLocaleString()}`);
  }

  return { kills, looted, bonesBuried, foodEaten, retreats, bankRuns, totalXp, xpPerHour };
}, {
  timeout: DURATION + 30_000,
  onDisconnect: 'wait',
});
