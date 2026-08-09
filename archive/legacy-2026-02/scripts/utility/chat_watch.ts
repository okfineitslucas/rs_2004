import { runScript } from '../../sdk/runner';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

// ── Auto-reply logic (for --respond autonomous mode) ──

function shouldReply(text: string, botName: string): boolean {
    const t = text.toLowerCase();
    const name = botName.toLowerCase();
    const addressed = name.length > 0 && t.includes(name);
    const greeting = /\b(hi|hello|hey|yo|sup|whats up)\b/.test(t);
    const question = t.includes('?');
    return addressed || greeting || question;
}

function makeReply(text: string, sender: string): string {
    const t = text.toLowerCase();
    if (/\b(hi|hello|hey|yo)\b/.test(t)) return `Hey ${sender}, good to see you out here.`;
    if (/\bhow are you|hru|how's it going\b/.test(t)) return 'Doing well, just exploring around.';
    if (/\bwhat are you doing|whatcha doing|wyd\b/.test(t)) return 'Just hanging out, might do some quests later.';
    if (/\blevel|combat|stats\b/.test(t)) return 'CB 75, working my way up.';
    if (/\bwhere|going\b/.test(t)) return 'Around Lumbridge for now, thinking about heading out soon.';
    if (t.includes('?')) return 'Good question, not sure honestly.';
    return `Hey ${sender}.`;
}

// ── Arg parsing ──

function argNumber(name: string, fallback: number): number {
    const flag = process.argv.find(a => a.startsWith(`--${name}=`));
    return flag ? parseInt(flag.split('=')[1]) : fallback;
}

const durationMs = argNumber('duration-s', 60) * 1000;
const intervalMs = argNumber('interval-ms', 600);
const includeSystem = process.argv.includes('--include-system');
const respond = process.argv.includes('--respond');
const cooldownMs = argNumber('cooldown-ms', 7000);
const maxReplies = argNumber('max-replies', 10);

// Outbox file — Claude writes messages here, script picks them up and sends them
const outboxPath = join(process.cwd(), '.chat_outbox.txt');

/**
 * Chat watcher — listens for in-game chat. Two modes:
 *
 * INTERACTIVE (default): Logs incoming chat to stdout. Claude reads the output,
 * writes responses to .chat_outbox.txt, and the script sends them in-game.
 *   SHOW_CHAT=true bun scripts/utility/chat_watch.ts <botname> --duration-s=60
 *
 * AUTONOMOUS (--respond): Auto-replies with canned responses. Good for AFK.
 *   SHOW_CHAT=true bun scripts/utility/chat_watch.ts <botname> --duration-s=60 --respond
 */

runScript(async (ctx) => {
    const { sdk, log, warn } = ctx;
    const seen = new Set<string>();
    let lastReplyAt = 0;
    let repliesSent = 0;
    const botName = (sdk.getState()?.player?.name || process.env.BOT_USERNAME || '').toLowerCase();

    // Clear outbox on start
    writeFileSync(outboxPath, '');

    log(
        `chat-watch:start mode=${respond ? 'autonomous' : 'interactive'} duration=${durationMs / 1000}s ` +
        `show_chat=${process.env.SHOW_CHAT}`
    );
    if (!respond) {
        log(`chat-watch:outbox ${outboxPath} — write lines here to send in-game`);
    }

    const started = Date.now();
    while (Date.now() - started < durationMs) {
        const state = sdk.getState();

        // ── Check for incoming messages ──
        if (state?.gameMessages) {
            for (const msg of state.gameMessages) {
                const key = `${msg.type}:${msg.sender}:${msg.text}`;
                if (seen.has(key)) continue;
                seen.add(key);

                const isPlayerChat = msg.type === 2 || msg.type === 3;
                if (!isPlayerChat && !includeSystem) continue;

                const channel = msg.type === 2 ? 'pub' : msg.type === 3 ? 'pm' : 'sys';
                log(`chat:${channel} ${msg.sender || '(system)'}: ${msg.text}`);

                // Auto-reply only in autonomous mode
                if (!respond || !isPlayerChat) continue;
                if (!msg.sender) continue;
                if (msg.sender.toLowerCase() === botName) continue;
                if (!shouldReply(msg.text, botName)) continue;
                if (repliesSent >= maxReplies) continue;

                const now = Date.now();
                if (now - lastReplyAt < cooldownMs) continue;

                const reply = makeReply(msg.text, msg.sender).slice(0, 80);
                const send = await sdk.sendSay(reply);
                if (send.success) {
                    repliesSent++;
                    lastReplyAt = now;
                    log(`chat:sent -> ${reply}`);
                } else {
                    warn(`chat:send-failed ${send.message}`);
                }
            }
        }

        // ── Check outbox for messages Claude wants to send ──
        if (!respond && existsSync(outboxPath)) {
            const content = readFileSync(outboxPath, 'utf-8').trim();
            if (content.length > 0) {
                const lines = content.split('\n').filter(l => l.trim());
                // Clear outbox immediately so we don't re-send
                writeFileSync(outboxPath, '');
                for (const line of lines) {
                    const msg = line.trim().slice(0, 80);
                    if (!msg) continue;
                    const send = await sdk.sendSay(msg);
                    if (send.success) {
                        repliesSent++;
                        log(`chat:sent -> ${msg}`);
                    } else {
                        warn(`chat:send-failed ${send.message}`);
                    }
                    // Small delay between messages
                    await new Promise(r => setTimeout(r, 600));
                }
            }
        }

        await new Promise(r => setTimeout(r, intervalMs));
    }

    // Clean up outbox
    writeFileSync(outboxPath, '');

    const elapsedMs = Date.now() - started;
    log(`chat-watch:stop elapsed=${elapsedMs}ms seen=${seen.size} sent=${repliesSent}`);
    return { status: 'ok', elapsedMs, messagesSeen: seen.size, repliesSent };
}, {
    timeout: durationMs + 5000,
    disconnectAfter: true,
    printState: false,
});
