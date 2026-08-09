/**
 * Bot Startup — Connect and confirm online
 * Usage: bun scripts/utility/startup.ts <botname>
 */
import { runScript } from '../../sdk/runner';

await runScript(async ({ bot, sdk, log }) => {
    await bot.dismissBlockingUI();
    const state = sdk.getState();
    const p = state?.player;
    const skills = state?.skills;

    await sdk.sendSay('Hi');

    log(`Online! ${p?.name} at (${p?.worldX}, ${p?.worldZ}) CB${p?.combatLevel}`);
    log(`HP: ${sdk.getCurrentHp()}/${sdk.getMaxHp()}`);
    log(`Atk${skills?.[0].baseLevel} Str${skills?.[2].baseLevel} Def${skills?.[1].baseLevel} HP${skills?.[3].baseLevel}`);

    return { status: 'online', pos: `${p?.worldX}, ${p?.worldZ}` };
}, { timeout: 15_000, disconnectAfter: false });
