import { runScript } from '../../sdk/runner';

// Usage: SHOW_CHAT=true bun scripts/utility/read-chat.ts <botname> [duration_seconds]
// Default: 10 seconds

const durationArg = process.argv.find(a => !a.startsWith('-') && !isNaN(Number(a)) && a !== process.argv[1]);
const duration = durationArg ? parseInt(durationArg) * 1000 : 10_000;

runScript(async (ctx) => {
    const { sdk, log } = ctx;
    const seen = new Set<string>();

    log(`Listening for chat messages for ${duration / 1000}s...`);

    const start = Date.now();
    while (Date.now() - start < duration) {
        const state = sdk.getState();
        if (state?.gameMessages) {
            for (const msg of state.gameMessages) {
                const key = `${msg.type}:${msg.sender}:${msg.text}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    const label = msg.type === 2 ? 'PUBLIC' : msg.type === 3 ? 'PM' : 'GAME';
                    log(`[${label}] ${msg.sender ? msg.sender + ': ' : ''}${msg.text}`);
                }
            }
        }
        await new Promise(r => setTimeout(r, 600));
    }

    log('Chat listener done.');
}, { timeout: duration + 5000, disconnectAfter: true });
