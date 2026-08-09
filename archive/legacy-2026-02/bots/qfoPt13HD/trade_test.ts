// Quick test: trade with Snakegame00
import { runScript } from '../../sdk/runner';

await runScript(async (ctx) => {
    const { bot, sdk, log } = ctx;
    await bot.dismissBlockingUI();

    // Find Snakegame00
    const players = sdk.getState()?.nearbyPlayers ?? [];
    const snake = players.find(p => /snake/i.test(p.name));
    if (!snake) { log('ERROR: Snakegame00 not nearby'); return 'not found'; }
    log(`Found ${snake.name} at index ${snake.index}, ${snake.distance} tiles away`);

    // Try trade (option 1)
    await sdk.sendSay("Trading with you, Snake!");
    log('Sending interactPlayer option 1 (trade)...');
    const result = await sdk.sendInteractPlayer(snake.index, 1);
    log(`Result: ${JSON.stringify(result)}`);
    await sdk.waitForTicks(5);

    const state = sdk.getState();
    log(`Dialog:${state?.dialog?.isOpen} Modal:${state?.modalOpen} Interface:${state?.interface?.isOpen}`);
    log(`Messages: ${(state?.gameMessages ?? []).slice(-3).map(m => m.text).join(' | ')}`);

    return `Trade result: ${JSON.stringify(result)}`;
}, { timeout: 30_000 });
