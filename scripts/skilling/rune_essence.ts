// Rune Essence Mining — Bank at Varrock East, teleport via Aubury, mine, return
// Run: bun bots/Snakegame00/rune_essence.ts [minutes]
// Default: 5 minutes. Pass duration as argument: bun ... 10
//
// Prerequisites: Rune Mysteries quest complete, bronze pickaxe equipped
// Loop: Bank → Aubury teleport → mine 28 → portal back → bank → repeat
//
// Verified via MCP bursts:
// - Aubury at (3253, 3401) has [Teleport] option → mine at (2915, 4832)
// - Rune Essence rock at (2925, 4848) [Mine] — no collision data, use sendWalk
// - Exit portal at (2932, 4854) [Use] — use sendInteractLoc (MOVE_OPCLICK walks there)
// - Portal returns to Aubury's shop (~3252, 3402)
// - Varrock East Bank booth at (3253, 3419) — walk to (3253, 3420) for clean approach
// - depositItem(name, -1) deposits full stack but triggers amount modal (5292) that closes bank
//   → reopen bank for each unique item type

import { runScript } from '../../sdk/runner';
import { BotChat } from '../../game-data/chat';

const durationMin = parseInt(process.argv.at(-1) ?? '5', 10) || 5;

// Dynamic voice system — context-aware lines based on trip#, essence, level, time
function pick(...options: string[]): string {
    return options[Math.floor(Math.random() * options.length)];
}

const startTime = Date.now();
let lastMiningLevel = 0;
let lastMilestone = 0;

function chatLine(phase: 'tripStart' | 'mining' | 'fullInv' | 'banking', ctx: {
    trip: number; total: number; miningLevel: number; minsElapsed: number;
}): string {
    const { trip, total, miningLevel, minsElapsed } = ctx;
    const rare = Math.random() < 0.04; // ~4% chance

    // Milestone lines take priority (only fire once per milestone)
    if (phase === 'tripStart') {
        // Level milestones
        if (miningLevel > lastMiningLevel && miningLevel % 10 === 0) {
            lastMiningLevel = miningLevel;
            if (miningLevel === 73) return "73 mining. The only real level.";
            if (miningLevel === 99) return "MINING 99!!! WHERE'S MY CAPE?!";
            return pick(
                `Mining ${miningLevel}! We're getting somewhere.`,
                `Level ${miningLevel} mining! Moving up in the world.`,
                `${miningLevel} mining already? Time flies when you're swinging.`,
            );
        }
        lastMiningLevel = miningLevel;

        // Essence milestones (every 250)
        const milestone = Math.floor(total / 250) * 250;
        if (milestone > lastMilestone && milestone > 0) {
            lastMilestone = milestone;
            if (milestone === 1000) return "ONE THOUSAND ESSENCE. I'd like to thank the Academy.";
            return pick(
                `${milestone} essence banked! The vault is getting heavy.`,
                `Just passed ${milestone} essence. Not stopping now.`,
                `${milestone} essence and counting. I could do this all day.`,
            );
        }

        // Exact total specials
        if (total === 404) return "404 essence. Resource not found... wait, yes it is.";
        if (total === 1337) return "1337 essence. I am the elite miner.";
        if (total === 1234) return "1-2-3-4 essence. That's the same combination on my luggage!";

        // Trip-number specials
        if (trip === 1) return pick("First trip! Let's see what we're working with.", "Here we go. Trip one.", "Fresh start. Time to mine some essence!");
        if (trip === 5) return "Five trips in. Getting the hang of this.";
        if (trip === 7) return "Trip 7. Feeling lucky.";
        if (trip === 10) return pick("Double digits! Trip 10.", "Ten trips down. Just warming up.");
        if (trip === 13) return "Trip 13. Nothing unlucky about hard work.";
        if (trip === 25) return pick("Trip 25. I could do this in my sleep.", "Quarter century of trips. I'm a machine.");
        if (trip === 33) return "Trip 33. A third of a hundred. Glass is a third full.";
        if (trip === 42) return "Trip 42. The answer to life, the universe, and essence mining.";
        if (trip === 50) return pick("FIFTY trips! Half a hundred!", "Trip 50. Legend status.");
        if (trip === 69) return "Trip 69. Nice.";
        if (trip === 73) return "Trip 73. If you know, you know.";
        if (trip === 99) return "Trip 99. One more and we hit triple digits...";
        if (trip === 100) return "ONE HUNDRED TRIPS! I am become miner, destroyer of rocks.";

        // Rare random easter eggs (~4% chance, checked before personality)
        if (rare) return pick(
            "I wonder if anyone is watching me right now.",
            "Sedridor would be proud. This essence is for science.",
            "Remember when I was level 1? Good times.",
            "If a bot mines in a forest and no one is around, does it make XP?",
            "I should ask Aubury if he ever gets dizzy from all the teleporting.",
            "Do you think the Duke of Lumbridge knows how much essence I've mined?",
            "They said Rune Mysteries was the end. They were wrong. This is forever.",
            "brb questioning my existence... okay I'm back. More essence.",
            `Fun fact: I've walked to Aubury ${trip} times now. He never says thank you.`,
        );

        // Time-based personality shifts
        if (minsElapsed < 5) return pick("Time to mine some essence!", "Let's get some runes cooking.", "Off to see Aubury!");
        if (minsElapsed < 20) return pick("Back to the mines.", `Trip ${trip}. The rhythm is good.`, "Aubury, my old friend. Beam me up.");
        if (minsElapsed < 45) return pick(
            `Trip ${trip}. I've found my groove.`,
            "The teleport is starting to feel like home.",
            "Mine, bank, repeat. It's almost zen.",
            `${total} essence so far. Not bad for a day's work.`,
        );
        if (minsElapsed < 90) return pick(
            `Trip ${trip}. Still going strong.`,
            "I wonder what Aubury does when I'm not here...",
            "The bankers must think I'm obsessed.",
            `${total} essence. The bank teller stopped making eye contact.`,
            "Do the rocks ever get tired of being mined?",
        );
        // 90+ minutes — late game, getting philosophical
        return pick(
            `Trip ${trip}. We're in the endgame now.`,
            "I've mined so much essence I dream in purple.",
            `${total} essence. At this point it's personal.`,
            "The portal knows my name by now.",
            "Aubury just nods. No words needed anymore.",
            "I think the essence rock respects me.",
            `${Math.round(minsElapsed)} minutes in. Still standing.`,
        );
    }

    if (phase === 'mining') {
        if (trip === 1) return "First swing! Let's see what we get.";
        if (miningLevel === 92) return "Half of 99. Allegedly.";
        if (rare) return pick(
            "I bet Zezima started just like this.",
            "Somewhere, a runecraft altar awaits this essence.",
            "*taps pickaxe on rock to the beat of Sea Shanty 2*",
            "The essence mine has no sky. Only purpose.",
        );
        if (minsElapsed < 10) return pick("Swing, swing, swing...", "Mining away!", "The rock calls to me.");
        if (minsElapsed < 45) return pick(
            "Essence for days.",
            "Pickaxe goes brrr.",
            "The familiar crunch of bronze on magic rock.",
            "One more load coming up.",
        );
        if (minsElapsed < 90) return pick(
            "These rocks never run out. Suspicious.",
            "Mining level's climbing nicely.",
            "*whistles while mining*",
            "Chipping away at the infinite.",
        );
        return pick(
            "My arms should be tired but I feel nothing.",
            "The essence whispers to me now.",
            "At this point the pickaxe swings itself.",
            "Mining on autopilot.",
        );
    }

    if (phase === 'fullInv') {
        if (total + 28 >= 2000 && total < 2000) return "Two. Thousand. Essence. I need a moment.";
        if (total + 28 >= 1000 && total < 1000) return "This load puts us over a THOUSAND!";
        if (total + 28 >= 500 && total < 500) return "Five hundred essence! Getting serious.";
        if (trip === 28) return "28 essence on trip 28. It's a sign.";
        if (rare) return pick(
            "I could build a castle out of this essence.",
            "The portal operator asked if I have a loyalty card.",
            "28 slots. 28 essence. Perfection.",
        );
        return pick(
            "Inventory full! Time to bank.",
            "28 essence, not bad.",
            "That's a full load!",
            "Heavy pockets. Off to the bank.",
            "Full pack. The bankers await.",
        );
    }

    // banking
    if (trip <= 2) return pick("Depositing the goods.", "Safe and sound in the bank.");
    if (trip === 37) return "The banker counts my essence. I count my trips. We understand each other.";
    if (rare) return pick(
        "The banker sighs when they see me coming.",
        "I have more essence than most people have dreams.",
        "Deposit complete. The grind continues.",
        "One day I'll tell my grandchildren about this bank booth.",
    );
    return pick(
        "Another trip in the books.",
        "Depositing the goods.",
        `Trip ${trip - 1} banked. On to the next.`,
        "Safe and sound.",
        "The vault grows.",
    );
}

await runScript(async (ctx) => {
    const { bot, sdk, log } = ctx;
    const endTime = Date.now() + durationMin * 60_000;
    let totalEssence = 0;
    let trips = 0;

    log(`=== RUNE ESSENCE MINING (${durationMin} min) ===`);

    // Verify game is actually sending ticks (catches stale connections)
    try {
        await sdk.waitForTicks(2);
    } catch {
        log('No ticks received — game connection may be stale. Waiting for reconnect...');
        await sdk.waitForConnection(30000);
        await sdk.waitForTicks(3);
    }

    await bot.dismissBlockingUI();
    if (sdk.getState()?.modalOpen) await sdk.sendCloseModal();
    lastMiningLevel = sdk.getState()?.skills?.[14]?.level ?? 1;

    // Shared chat system — reacts to nearby players/bots, low HP, etc.
    const chat = new BotChat(sdk, 20_000);

    // Recovery: if we spawned inside the essence mine, use portal to get out
    const startPos = sdk.getState()?.player;
    if (startPos && startPos.worldZ > 4000) {
        log('Detected start inside essence mine — using portal to exit...');
        const portal = sdk.getNearbyLocs().find(l => /portal/i.test(l.name));
        if (portal) {
            const useOpt = portal.optionsWithIndex.find(o => /use/i.test(o.text));
            if (useOpt) {
                await sdk.sendInteractLoc(portal.x, portal.z, portal.id, useOpt.opIndex);
                try {
                    await sdk.waitForCondition(s =>
                        Math.abs(s.player.worldX - startPos.worldX) > 50 ||
                        Math.abs(s.player.worldZ - startPos.worldZ) > 50,
                    15000);
                    log(`Exited mine — now at (${sdk.getState()?.player?.worldX},${sdk.getState()?.player?.worldZ})`);
                } catch { log('Portal exit timeout — continuing anyway'); }
            }
        }
    }

    // Helper to build chat context
    const chatCtx = () => ({
        trip: trips,
        total: totalEssence,
        miningLevel: sdk.getState()?.skills?.[14]?.level ?? lastMiningLevel,
        minsElapsed: Math.round((Date.now() - startTime) / 60_000),
    });

    while (Date.now() < endTime) {
        trips++;
        const secsLeft = Math.round((endTime - Date.now()) / 1000);
        log(`\n--- Trip ${trips} (${secsLeft}s left) ---`);

        // 1. BANK — deposit essence if any, ensure empty inventory
        const inv = sdk.getState()?.inventory?.filter(i => i !== null) ?? [];
        if (inv.length > 0) {
            const line = chatLine('banking', chatCtx());
            await sdk.sendSay(line);
            log('Banking...');
            // Check for teammates at the bank
            const bankReact = await chat.react();
            if (bankReact) log(`[Chat] ${bankReact}`);
            await bot.dismissBlockingUI();
            if (sdk.getState()?.modalOpen) await sdk.sendCloseModal();

            // Walk to bank booth directly (3253, 3420) — clean center approach
            const p = sdk.getState()?.player;
            if (Math.abs((p?.worldX ?? 0) - 3253) > 3 || Math.abs((p?.worldZ ?? 0) - 3420) > 3) {
                await bot.walkTo(3253, 3420, 2);
            }

            // Deposit loop: open → deposit → modal closes bank → repeat
            let safety = 0;
            while ((sdk.getState()?.inventory?.filter(i => i !== null) ?? []).length > 0 && safety++ < 30) {
                if (sdk.getState()?.modalOpen) await sdk.sendCloseModal();
                await sdk.waitForTicks(1);
                if (!sdk.getState()?.interface?.isOpen) {
                    await bot.openBank();
                    await sdk.waitForTicks(1);
                }
                const item = sdk.getState()?.inventory?.find(i => i !== null);
                if (!item) break;
                await bot.depositItem(item.name, -1);
            }
            if (sdk.getState()?.modalOpen) await sdk.sendCloseModal();
            if (sdk.getState()?.bank?.isOpen) await bot.closeBank();
            await sdk.waitForTicks(1);
        }

        // Check time — don't start a trip with <30s left
        if (Date.now() + 30_000 > endTime) break;

        // 2. TELEPORT — walk to Aubury, use Teleport option
        const tripLine = chatLine('tripStart', chatCtx());
        await sdk.sendSay(tripLine);
        log(`Say: "${tripLine}"`);
        log('Teleporting to mine...');
        await bot.dismissBlockingUI();
        await bot.walkTo(3253, 3401, 2);

        const aubury = sdk.findNearbyNpc(/aubury/i);
        if (!aubury) { log('ERROR: Aubury not found'); break; }
        const teleOpt = aubury.optionsWithIndex.find(o => /teleport/i.test(o.text));
        if (!teleOpt) { log('ERROR: No Teleport option on Aubury'); break; }

        const posBefore = sdk.getState()?.player;
        await sdk.sendInteractNpc(aubury.index, teleOpt.opIndex);
        try {
            await sdk.waitForCondition(s =>
                Math.abs(s.player.worldX - posBefore!.worldX) > 50 ||
                Math.abs(s.player.worldZ - posBefore!.worldZ) > 50,
            8000);
        } catch { log('Teleport timeout — retrying...'); continue; }

        // 3. MINE — walk to essence rock, mine until inventory full
        await sdk.sendSay(chatLine('mining', chatCtx()));
        log('Mining...');

        // Walk toward essence rock (no collision data — sendWalk only)
        const essenceRock = sdk.getNearbyLocs().find(l => /rune essence/i.test(l.name));
        if (essenceRock) {
            await sdk.sendWalk(essenceRock.x, essenceRock.z);
            await sdk.waitForTicks(3);
        } else {
            await sdk.sendWalk(2925, 4848);
            await sdk.waitForTicks(4);
        }

        // Mine until 28/28 — keep re-clicking rock, dismiss level-ups
        const mineEnd = Math.min(Date.now() + 120_000, endTime);
        while (Date.now() < mineEnd) {
            await bot.dismissBlockingUI();

            // React to nearby players/bots (greets teammates, comments on strangers)
            const reactLine = await chat.react();
            if (reactLine) log(`[Chat] ${reactLine}`);

            // Count filled slots (not amount — each essence is 1 slot)
            const invNow = sdk.getState()?.inventory?.filter(i => i !== null) ?? [];
            if (invNow.length >= 28) break;

            const rock = sdk.getNearbyLocs().find(l => /rune essence/i.test(l.name));
            if (rock) {
                const mineOpt = rock.optionsWithIndex.find(o => /mine/i.test(o.text));
                if (mineOpt) await sdk.sendInteractLoc(rock.x, rock.z, rock.id, mineOpt.opIndex);
            }
            await sdk.waitForTicks(4);
        }

        const minedCount = (sdk.getState()?.inventory?.filter(i => i !== null) ?? [])
            .filter(i => /rune essence/i.test(i.name))
            .reduce((sum, i) => sum + (i.amount ?? 1), 0);
        totalEssence += minedCount;
        log(`Mined ${minedCount} essence (total: ${totalEssence})`);

        if (minedCount >= 28) {
            const fullLine = chatLine('fullInv', chatCtx());
            await sdk.sendSay(fullLine);
            log(`Say: "${fullLine}"`);
        }

        // 4. EXIT — use portal back to Aubury
        log('Returning via portal...');
        const portal = sdk.getNearbyLocs().find(l => /portal/i.test(l.name));
        if (portal) {
            const useOpt = portal.optionsWithIndex.find(o => /use/i.test(o.text));
            if (useOpt) {
                const posNow = sdk.getState()?.player;
                await sdk.sendInteractLoc(portal.x, portal.z, portal.id, useOpt.opIndex);
                try {
                    await sdk.waitForCondition(s =>
                        Math.abs(s.player.worldX - posNow!.worldX) > 50 ||
                        Math.abs(s.player.worldZ - posNow!.worldZ) > 50,
                    10000);
                } catch { log('Portal timeout — retrying...'); continue; }
            }
        } else {
            log('No portal found — walking toward known location');
            await sdk.sendWalk(2932, 4854);
            await sdk.waitForTicks(5);
            continue;
        }
    }

    // Final bank
    const finalInv = sdk.getState()?.inventory?.filter(i => i !== null) ?? [];
    if (finalInv.length > 0) {
        log('Final banking...');
        await bot.dismissBlockingUI();
        if (sdk.getState()?.modalOpen) await sdk.sendCloseModal();
        await bot.walkTo(3253, 3420, 2);

        let safety = 0;
        while ((sdk.getState()?.inventory?.filter(i => i !== null) ?? []).length > 0 && safety++ < 30) {
            if (sdk.getState()?.modalOpen) await sdk.sendCloseModal();
            await sdk.waitForTicks(1);
            if (!sdk.getState()?.interface?.isOpen) {
                await bot.openBank();
                await sdk.waitForTicks(1);
            }
            const item = sdk.getState()?.inventory?.find(i => i !== null);
            if (!item) break;
            await bot.depositItem(item.name, -1);
        }
        if (sdk.getState()?.modalOpen) await sdk.sendCloseModal();
        if (sdk.getState()?.bank?.isOpen) await bot.closeBank();
    }

    const mining = sdk.getState()?.skills?.[14];
    const elapsed = Math.round((Date.now() - startTime) / 60_000);
    const perHour = elapsed > 0 ? Math.round(totalEssence / (elapsed / 60)) : totalEssence;
    const finalMsg = trips >= 50
        ? `${totalEssence} essence. ${trips} trips. Mining ${mining?.level}. I am legend.`
        : trips >= 20
        ? `${totalEssence} essence in ${trips} trips! Mining ${mining?.level}. A good shift.`
        : `Done! ${totalEssence} essence in ${trips} trips. Mining ${mining?.level}.`;
    await sdk.sendSay(finalMsg);
    log(`\n=== ${finalMsg} (${elapsed}min, ${perHour}/hr) ===`);
    return `Essence:${totalEssence} Trips:${trips} Mining:${mining?.level} Time:${elapsed}min Rate:${perHour}/hr`;
}, {
    timeout: (durationMin + 1) * 60_000,
    onDisconnect: 'wait',
});
