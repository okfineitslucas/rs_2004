// Drop Trade - Transfer items between bots via drop trading
// Usage: bun scripts/drop_trade.ts <sender> <receiver> <item_name> [quantity] [x] [z]
// Example: bun scripts/drop_trade.ts Snakegame00 qfoPt13HD "Rune essence" 10
// If no coords given, uses sender's current position

import { BotSDK } from '../../sdk/index';
import { BotActions } from '../../sdk/actions';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

// ============ Config ============

const args = process.argv.slice(2);
if (args.length < 3) {
    console.log('Usage: bun scripts/drop_trade.ts <sender> <receiver> <item_name> [quantity|all] [x] [z]');
    console.log('Example: bun scripts/drop_trade.ts Snakegame00 qfoPt13HD "Rune essence" all');
    process.exit(1);
}

const SENDER_NAME = args[0];
const RECEIVER_NAME = args[1];
const ITEM_NAME = args[2];
const QUANTITY_ARG = args[3] ?? '1';
const QUANTITY = QUANTITY_ARG.toLowerCase() === 'all' ? Infinity : parseInt(QUANTITY_ARG, 10);
const MEET_X = args[4] ? parseInt(args[4], 10) : null;
const MEET_Z = args[5] ? parseInt(args[5], 10) : null;

// ============ Helpers ============

function loadBotEnv(botName: string): { username: string; password: string; server: string } {
    const envPath = join(process.cwd(), 'bots', botName, 'bot.env');
    if (!existsSync(envPath)) throw new Error(`Bot env not found: ${envPath}`);
    const content = readFileSync(envPath, 'utf-8');
    const env: Record<string, string> = {};
    for (const line of content.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq > 0) env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
    return { username: env.BOT_USERNAME, password: env.PASSWORD, server: env.SERVER };
}

async function connectBot(botName: string): Promise<{ sdk: BotSDK; bot: BotActions }> {
    const creds = loadBotEnv(botName);
    const gatewayUrl = creds.server ? `wss://${creds.server}/gateway` : 'ws://localhost:7780';
    const sdk = new BotSDK({
        botUsername: creds.username,
        password: creds.password,
        gatewayUrl,
        connectionMode: 'control',
        autoReconnect: true,
    });
    const bot = new BotActions(sdk);
    await Promise.race([
        sdk.connect(),
        new Promise((_, rej) => setTimeout(() => rej(new Error(`${botName} connection timeout`)), 30000))
    ]);
    console.log(`[${botName}] Connected`);
    return { sdk, bot };
}

function log(bot: string, msg: string) {
    console.log(`[${bot}] ${msg}`);
}

// ============ Main ============

async function dropTrade() {
    const itemRegex = new RegExp(ITEM_NAME, 'i');

    // Connect both bots
    log('Trade', `${SENDER_NAME} → ${RECEIVER_NAME}: ${QUANTITY === Infinity ? 'all' : QUANTITY}x ${ITEM_NAME}`);
    const [sender, receiver] = await Promise.all([
        connectBot(SENDER_NAME),
        connectBot(RECEIVER_NAME),
    ]);

    // Determine meeting point
    const senderPos = sender.sdk.getState()?.player;
    const meetX = MEET_X ?? senderPos?.worldX ?? 0;
    const meetZ = MEET_Z ?? senderPos?.worldZ ?? 0;
    log('Trade', `Meeting point: (${meetX}, ${meetZ})`);

    // Walk both bots to meeting point (parallel)
    const senderDist = Math.abs((senderPos?.worldX ?? 0) - meetX) + Math.abs((senderPos?.worldZ ?? 0) - meetZ);
    const receiverPos = receiver.sdk.getState()?.player;
    const receiverDist = Math.abs((receiverPos?.worldX ?? 0) - meetX) + Math.abs((receiverPos?.worldZ ?? 0) - meetZ);

    const walkPromises: Promise<any>[] = [];
    if (senderDist > 2) {
        log(SENDER_NAME, `Walking to meeting point (${senderDist} tiles away)...`);
        walkPromises.push(sender.bot.walkTo(meetX, meetZ, 1));
    }
    if (receiverDist > 2) {
        log(RECEIVER_NAME, `Walking to meeting point (${receiverDist} tiles away)...`);
        walkPromises.push(receiver.bot.walkTo(meetX, meetZ, 1));
    }
    if (walkPromises.length > 0) await Promise.all(walkPromises);

    // Check if sender already has items in inventory
    await sender.bot.dismissBlockingUI();
    let senderInv = (sender.sdk.getState()?.inventory ?? []).filter(i => i !== null);
    let itemsInInv = senderInv.filter(i => itemRegex.test(i.name));
    const alreadyHas = itemsInInv.length;
    const wantFromBank = QUANTITY === Infinity
        ? (alreadyHas > 0 ? 0 : 28) // "all" = use inventory if available, otherwise grab a full load
        : Math.max(0, QUANTITY - alreadyHas);

    // Withdraw from bank only if we need more
    if (wantFromBank > 0) {
        log(SENDER_NAME, `Has ${alreadyHas} in inventory, withdrawing ${wantFromBank} from bank...`);
        const bankResult = await sender.bot.openBank();
        if (!bankResult.success) throw new Error(`${SENDER_NAME} can't open bank: ${bankResult.message}`);

        const bankState = sender.sdk.getState()?.bank;
        const bankItem = bankState?.items?.find(i => itemRegex.test(i.name));
        if (!bankItem) throw new Error(`${ITEM_NAME} not found in ${SENDER_NAME}'s bank`);

        const toWithdraw = Math.min(wantFromBank, bankItem.count);
        log(SENDER_NAME, `Found ${bankItem.count} in bank, withdrawing ${toWithdraw}...`);

        for (let i = 0; i < toWithdraw; i++) {
            await sender.sdk.sendBankWithdraw(bankItem.slot, 1);
            await sender.sdk.waitForTicks(1);
        }
        await sender.sdk.sendCloseModal();
        await sender.sdk.waitForTicks(1);
    } else {
        log(SENDER_NAME, `Has ${alreadyHas} in inventory, skipping bank`);
    }

    // Get item ID from sender's inventory
    senderInv = (sender.sdk.getState()?.inventory ?? []).filter(i => i !== null);
    const itemsToTrade = senderInv.filter(i => itemRegex.test(i.name)).slice(0, QUANTITY);
    if (itemsToTrade.length === 0) throw new Error(`No ${ITEM_NAME} in inventory after withdraw`);
    const itemId = itemsToTrade[0].id;
    log(SENDER_NAME, `Ready: ${itemsToTrade.length}x ${itemsToTrade[0].name} (ID: ${itemId})`);

    // Walk both bots to the exact same tile
    await sender.sdk.sendWalk(meetX, meetZ);
    await receiver.sdk.sendWalk(meetX, meetZ);
    await sender.sdk.waitForTicks(5);
    await receiver.sdk.waitForTicks(2);

    // Verify both are on the same tile (or within 1 tile)
    const sPos = sender.sdk.getState()?.player;
    const rPos = receiver.sdk.getState()?.player;
    const tileDist = Math.abs((sPos?.worldX ?? 0) - (rPos?.worldX ?? 0)) + Math.abs((sPos?.worldZ ?? 0) - (rPos?.worldZ ?? 0));
    if (tileDist > 1) {
        log('Trade', `WARNING: Bots are ${tileDist} tiles apart! Sender:(${sPos?.worldX},${sPos?.worldZ}) Receiver:(${rPos?.worldX},${rPos?.worldZ})`);
        // Try once more — walk receiver to sender's exact position
        await receiver.sdk.sendWalk(sPos?.worldX ?? meetX, sPos?.worldZ ?? meetZ);
        await receiver.sdk.waitForTicks(5);
        const rPos2 = receiver.sdk.getState()?.player;
        const tileDist2 = Math.abs((sPos?.worldX ?? 0) - (rPos2?.worldX ?? 0)) + Math.abs((sPos?.worldZ ?? 0) - (rPos2?.worldZ ?? 0));
        if (tileDist2 > 1) {
            throw new Error(`Bots can't meet — ${tileDist2} tiles apart. They may be separated by a wall/gate. Use explicit coords on the same side.`);
        }
    }
    log('Trade', `Both on tile (${sPos?.worldX}, ${sPos?.worldZ})`);

    // Sender: drop all items at current position
    log(SENDER_NAME, 'Dropping items...');
    const dropX = sPos?.worldX ?? meetX;
    const dropZ = sPos?.worldZ ?? meetZ;
    for (const item of itemsToTrade) {
        await sender.sdk.sendDropItem(item.slot);
        await sender.sdk.waitForTicks(1);
    }
    log(SENDER_NAME, `Dropped ${itemsToTrade.length} items at (${dropX}, ${dropZ})`);

    // Count receiver's items before pickup
    const beforeCount = (receiver.sdk.getState()?.inventory ?? [])
        .filter(i => i !== null && itemRegex.test(i.name)).length;

    // Poll for visibility starting at 20 seconds, then pickup
    log(RECEIVER_NAME, 'Waiting for items to appear...');
    const startWait = Date.now();
    let visible = 0;
    let picked = 0;

    // Wait 20 seconds first
    await receiver.sdk.waitForTicks(33); // ~20 seconds

    // Poll every 5 seconds, try blind pickup each time
    for (let attempt = 0; attempt < 24; attempt++) { // up to 2 more minutes
        // Check visibility
        const ground = receiver.sdk.getState()?.groundItems?.filter(
            g => Math.abs(g.x - dropX) <= 1 && Math.abs(g.z - dropZ) <= 1 && g.id === itemId
        ) ?? [];
        visible = ground.length;

        if (visible > 0 || attempt > 0) {
            // Try blind pickups
            for (let p = 0; p < itemsToTrade.length; p++) {
                const r = await receiver.sdk.sendPickup(dropX, dropZ, itemId);
                if (r.success) picked++;
                await receiver.sdk.waitForTicks(1);
            }

            // Check how many we got
            const afterCount = (receiver.sdk.getState()?.inventory ?? [])
                .filter(i => i !== null && itemRegex.test(i.name)).length;
            const gained = afterCount - beforeCount;

            if (gained >= itemsToTrade.length) {
                log(RECEIVER_NAME, `Picked up all ${gained} items!`);
                break;
            }

            if (visible > 0) {
                log(RECEIVER_NAME, `Visible: ${visible}, Gained so far: ${gained}/${itemsToTrade.length}`);
            }
        }

        // Wait 5 more seconds
        await receiver.sdk.waitForTicks(8);

        if (Date.now() - startWait > 180_000) {
            log(RECEIVER_NAME, 'Timeout waiting for items (3 min). Some may have despawned.');
            break;
        }
    }

    // Final tally
    const finalCount = (receiver.sdk.getState()?.inventory ?? [])
        .filter(i => i !== null && itemRegex.test(i.name)).length;
    const totalGained = finalCount - beforeCount;
    const elapsed = ((Date.now() - startWait) / 1000).toFixed(0);

    log('Trade', `=== COMPLETE ===`);
    log('Trade', `Transferred: ${totalGained}/${itemsToTrade.length} ${ITEM_NAME}`);
    log('Trade', `Wait time: ${elapsed}s`);
    log('Trade', `${SENDER_NAME} → ${RECEIVER_NAME}`);

    // Disconnect
    await sender.sdk.disconnect();
    await receiver.sdk.disconnect();
    process.exit(0);
}

dropTrade().catch(e => {
    console.error(`[Trade] FAILED: ${e.message}`);
    process.exit(1);
});
