// Walk from current position to Varrock East Bank
// Handles: basement exit, tower exit, long-distance walk
import { runScript } from '../../sdk/runner';
import { walkWaypoints } from '../../sdk/quest-helpers';
import { WIZARDS_TOWER_TO_VARROCK } from '../../game-data/routes';
import type { BotSDK } from '../../sdk/index';

async function ensureDoorOpen(sdk: BotSDK, x: number, z: number, log: (msg: string) => void): Promise<boolean> {
    for (let attempt = 0; attempt < 4; attempt++) {
        const door = sdk.getNearbyLocs().find(
            l => /door|gate/i.test(l.name)
                && Math.abs(l.x - x) <= 1 && Math.abs(l.z - z) <= 1
        );
        if (!door) return false;
        if (door.optionsWithIndex.some(o => /^close$/i.test(o.text))) return true;

        const openOpt = door.optionsWithIndex.find(o => /^open$/i.test(o.text));
        if (!openOpt) return false;

        if (attempt === 0) log(`Opening ${door.name} at (${door.x},${door.z})...`);
        const startTick = sdk.getState()?.tick ?? 0;
        await sdk.sendInteractLoc(door.x, door.z, door.id, openOpt.opIndex);

        try {
            await sdk.waitForCondition(s => {
                const d = s.nearbyLocs.find(
                    l => /door|gate/i.test(l.name)
                        && Math.abs(l.x - x) <= 1 && Math.abs(l.z - z) <= 1
                );
                return !d || d.optionsWithIndex.some(o => /^close$/i.test(o.text));
            }, 4000);
            return true;
        } catch {
            log(`Door attempt ${attempt + 1} timed out, repositioning...`);
            const offsets = [[0, 1], [0, -1], [1, 0], [-1, 0]];
            const [dx, dz] = offsets[attempt % offsets.length];
            await sdk.sendWalk(x + dx, z + dz);
            await sdk.waitForTicks(2);
        }
    }
    return false;
}

await runScript(async (ctx) => {
    const { bot, sdk, log } = ctx;
    await bot.dismissBlockingUI();
    if (sdk.getState()?.modalOpen) await sdk.sendCloseModal();

    const p = sdk.getState()?.player;
    if (!p) throw new Error('No player state');
    log(`Start: (${p.worldX},${p.worldZ})`);

    // 1. Exit basement if underground
    if (p.worldZ > 9000) {
        log('In basement — climbing out...');
        await ensureDoorOpen(sdk, 3108, 9570, log);
        await sdk.waitForTicks(1);
        await sdk.sendWalk(3109, 9571);
        await sdk.waitForTicks(2);
        await sdk.sendWalk(3109, 9576);
        await sdk.waitForTicks(2);
        await sdk.sendWalk(3104, 9575);
        await sdk.waitForTicks(2);

        // Climb up
        const ladder = sdk.getNearbyLocs().find(
            l => /ladder/i.test(l.name) && l.optionsWithIndex.some(o => /climb.?up/i.test(o.text))
        );
        if (!ladder) throw new Error('No ladder found');
        const opt = ladder.optionsWithIndex.find(o => /climb.?up/i.test(o.text))!;
        await sdk.sendInteractLoc(ladder.x, ladder.z, ladder.id, opt.opIndex);
        await sdk.waitForCondition(s => s.player.worldZ < 9000, 5000);
        log(`Climbed up — Z=${sdk.getState()?.player.worldZ}`);
    }

    // 2. Exit tower if inside
    const pos = sdk.getState()?.player;
    if (pos && pos.worldX >= 3098 && pos.worldX <= 3112 && pos.worldZ >= 3155 && pos.worldZ <= 3170) {
        log('Inside tower — exiting...');
        await ensureDoorOpen(sdk, 3107, 3162, log);
        await sdk.waitForTicks(1);
        await bot.walkTo(3108, 3164, 2);
        await ensureDoorOpen(sdk, 3109, 3166, log);
        await sdk.waitForTicks(1);
        await bot.walkTo(3109, 3168, 2);
    }

    // 3. Walk to Varrock
    log('Walking to Varrock...');
    await bot.dismissBlockingUI();
    const wps = WIZARDS_TOWER_TO_VARROCK;

    // Skip waypoints we're already past
    const cur = sdk.getState()?.player;
    let startIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < wps.length; i++) {
        const d = Math.abs((cur?.worldX ?? 0) - wps[i].x) + Math.abs((cur?.worldZ ?? 0) - wps[i].z);
        if (d < bestDist) { bestDist = d; startIdx = i; }
    }
    if (bestDist <= 10 && startIdx < wps.length - 1) startIdx++;
    log(`Skipping ${startIdx}/${wps.length} waypoints`);

    const result = await walkWaypoints(bot, wps.slice(startIdx));
    if (!result.success) throw new Error(`Walk failed: ${result.message}`);

    // 4. Walk to East Bank (3253, 3420)
    log('Walking to Varrock East Bank...');
    await bot.dismissBlockingUI();
    await bot.walkTo(3253, 3420, 3);

    const final = sdk.getState()?.player;
    log(`Arrived at (${final?.worldX},${final?.worldZ})`);
    return `At Varrock East Bank: (${final?.worldX},${final?.worldZ})`;
}, {
    timeout: 3 * 60_000,
});
