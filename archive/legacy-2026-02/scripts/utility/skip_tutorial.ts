import { runScript } from '../../sdk/runner';

await runScript(async (ctx) => {
    const { bot, log, error } = ctx;

    log('Attempting tutorial skip...');
    const result = await bot.skipTutorial({ randomizeAppearance: true });

    if (result.success) {
        log(`Tutorial skip done: ${result.message}`);
    } else {
        error(`Tutorial skip failed: ${result.message}`);
    }
}, {
    timeout: 2 * 60_000,
    disconnectAfter: true
});
