// Shared chat system — context-aware bot dialogue for any script
// Import: import { BotChat } from '../../game-data/chat';
// Usage: const chat = new BotChat(sdk); chat.say('mining');
//
// Reads game state to generate situational lines. Fire-and-forget.
// Cooldown prevents spam. Bots recognize each other.

import type { BotSDK } from '../sdk/index';

// Our bots — recognized by name for inter-bot banter
const OUR_BOTS = ['snakegame00', 'qfopt13hd', 'snektest', 'cdhjrnhta'];

const BOT_NICKNAMES: Record<string, string[]> = {
    snakegame00: ['Snake', 'Snakey'],
    qfopt13hd: ['Q', 'Qfo'],
    snektest: ['Snek', 'Snekky'],
    cdhjrnhta: ['C', 'Cd'],
};

// Location zones based on coordinates
type Zone = 'varrock_bank' | 'varrock_town' | 'lumbridge' | 'draynor' | 'wizards_tower'
    | 'essence_mine' | 'cow_field' | 'wilderness' | 'al_kharid' | 'unknown';

function getZone(x: number, z: number): Zone {
    if (z > 4000) return 'essence_mine';
    if (x >= 3240 && x <= 3260 && z >= 3415 && z <= 3425) return 'varrock_bank';
    if (x >= 3180 && x <= 3270 && z >= 3380 && z <= 3460) return 'varrock_town';
    if (x >= 3200 && x <= 3240 && z >= 3200 && z <= 3230) return 'lumbridge';
    if (x >= 3080 && x <= 3110 && z >= 3230 && z <= 3260) return 'draynor';
    if (x >= 3100 && x <= 3120 && z >= 3155 && z <= 3175) return 'wizards_tower';
    if (x >= 3240 && x <= 3265 && z >= 3270 && z <= 3300) return 'cow_field';
    if (x >= 3250 && x <= 3300 && z >= 3150 && z <= 3200) return 'al_kharid';
    return 'unknown';
}

function pick<T>(...options: T[]): T {
    const value = options[Math.floor(Math.random() * options.length)];
    if (value === undefined) {
        throw new Error('pick() called with no options');
    }
    return value;
}

// Activity types scripts can pass in
export type ChatEvent =
    | 'idle'           // Standing around
    | 'arrival'        // Just arrived somewhere
    | 'mining'         // Mining rocks
    | 'combat'         // Fighting something
    | 'fishing'        // Fishing
    | 'woodcutting'    // Chopping trees
    | 'cooking'        // Cooking food
    | 'banking'        // At the bank
    | 'walking'        // Traveling
    | 'levelUp'        // Just leveled up
    | 'lowHP'          // HP is low
    | 'questStart'     // Starting a quest
    | 'questComplete'  // Finished a quest
    | 'greeting'       // Seeing someone new
    | 'farewell';      // Leaving an area

export interface ChatContext {
    skill?: string;
    level?: number;
    target?: string;       // What we're interacting with (rock, tree, monster)
    total?: number;        // Items gathered, kills, etc.
    trip?: number;         // Trip number for banking loops
    questName?: string;    // For quest events
}

export class BotChat {
    private sdk: BotSDK;
    private lastChatTime = 0;
    private cooldownMs: number;
    private seenPlayers = new Set<string>();
    private lastLine = '';
    private lastLineRepeatCount = 0;

    constructor(sdk: BotSDK, cooldownMs = 15_000) {
        this.sdk = sdk;
        this.cooldownMs = cooldownMs;
    }

    // Main entry — generates and sends a chat line. Returns the line or null if on cooldown.
    async say(event: ChatEvent, ctx?: ChatContext): Promise<string | null> {
        if (Date.now() - this.lastChatTime < this.cooldownMs) return null;

        const state = this.sdk.getState();
        if (!state) return null;

        const line = this.generateLine(event, ctx, state);
        if (!line) return null;
        if (!this.canEmitLine(line)) return null;

        this.lastChatTime = Date.now();
        try {
            await this.sdk.sendSay(line);
            this.trackLine(line);
        } catch { /* fire and forget */ }
        return line;
    }

    // Force a line regardless of cooldown (milestones, quest events)
    async shout(event: ChatEvent, ctx?: ChatContext): Promise<string | null> {
        const state = this.sdk.getState();
        if (!state) return null;

        const line = this.generateLine(event, ctx, state);
        if (!line) return null;
        if (!this.canEmitLine(line)) return null;

        this.lastChatTime = Date.now();
        try {
            await this.sdk.sendSay(line);
            this.trackLine(line);
        } catch { /* fire and forget */ }
        return line;
    }

    async speakRaw(line: string): Promise<string | null> {
        const normalized = line.trim();
        if (!normalized) return null;
        if (Date.now() - this.lastChatTime < this.cooldownMs) return null;
        if (!this.canEmitLine(normalized)) return null;
        this.lastChatTime = Date.now();
        try {
            await this.sdk.sendSay(normalized);
            this.trackLine(normalized);
        } catch { /* fire and forget */ }
        return normalized;
    }

    // Check for nearby players and generate a reactive line
    async react(): Promise<string | null> {
        if (Date.now() - this.lastChatTime < this.cooldownMs) return null;
        const state = this.sdk.getState();
        if (!state) return null;

        // Check for nearby players we haven't greeted
        const nearbyPlayers = state.nearbyPlayers || [];
        for (const p of nearbyPlayers) {
            const name = p.name?.toLowerCase();
            if (!name || this.seenPlayers.has(name)) continue;
            if (p.distance > 5) continue;

            this.seenPlayers.add(name);

            // Is it one of our bots?
            if (OUR_BOTS.includes(name)) {
                const nick = BOT_NICKNAMES[name]?.[0] ?? p.name;
                const line = pick(
                    `Hey ${nick}! Small world.`,
                    `${nick}! Fancy seeing you here.`,
                    `Oh hey ${nick}, what are you up to?`,
                    `${nick}! Let's get this bread.`,
                    `There's my favorite bot... I mean, player. Hey ${nick}!`,
                );
                this.lastChatTime = Date.now();
                try { await this.sdk.sendSay(line); } catch {}
                return line;
            }

            // Random stranger
            if (Math.random() < 0.3) {
                const line = pick(
                    `Hey ${p.name}!`,
                    `Sup ${p.name}`,
                    'Hey there!',
                    'Nice day for some gaming.',
                );
                this.lastChatTime = Date.now();
                try { await this.sdk.sendSay(line); } catch {}
                return line;
            }
        }

        // Low HP reaction
        const hp = state.skills?.[3];
        if (hp && hp.level < hp.baseLevel * 0.3 && hp.level > 0) {
            const line = pick(
                'I should really eat something...',
                'HP getting sketchy...',
                'One more hit and I\'m toast.',
                'Where\'s my food?!',
            );
            this.lastChatTime = Date.now();
            try { await this.sdk.sendSay(line); } catch {}
            return line;
        }

        return null;
    }

    private generateLine(event: ChatEvent, ctx: ChatContext | undefined, state: any): string | null {
        const zone = getZone(state.player?.worldX ?? 0, state.player?.worldZ ?? 0);
        const myName = state.player?.name?.toLowerCase() ?? '';

        // Check if one of our bots is nearby — chance for banter
        const nearbyOurs = (state.nearbyPlayers || [])
            .filter((p: any) => OUR_BOTS.includes(p.name?.toLowerCase()) && p.distance <= 5);

        switch (event) {
            case 'mining':
                return this.miningLine(ctx, zone, nearbyOurs);
            case 'combat':
                return this.combatLine(ctx, zone);
            case 'fishing':
                return this.fishingLine(ctx, zone);
            case 'woodcutting':
                return this.woodcuttingLine(ctx, zone);
            case 'banking':
                return this.bankingLine(ctx, zone, nearbyOurs);
            case 'walking':
                return this.walkingLine(ctx, zone);
            case 'levelUp':
                return this.levelUpLine(ctx);
            case 'arrival':
                return this.arrivalLine(ctx, zone);
            case 'lowHP':
                return pick(
                    'Need food ASAP!',
                    'HP is dangerously low...',
                    'I\'m one bad hit from a respawn.',
                );
            case 'questStart':
                return `Time to start ${ctx?.questName ?? 'a quest'}. Let's do this.`;
            case 'questComplete':
                return pick(
                    `${ctx?.questName ?? 'Quest'} COMPLETE! That was epic.`,
                    `Another quest in the books! ${ctx?.questName ?? ''} done.`,
                    'Quest complete! Where\'s my reward?',
                );
            case 'greeting':
                return pick('Hey everyone!', 'What\'s good?', 'Ready to grind.');
            case 'farewell':
                return pick('Catch you later!', 'Time to bounce.', 'See ya!');
            case 'idle':
                return this.idleLine(zone, nearbyOurs);
            default:
                return null;
        }
    }

    private canEmitLine(line: string): boolean {
        const normalized = line.trim().toLowerCase();
        const last = this.lastLine.trim().toLowerCase();
        if (!normalized) return false;
        if (normalized === last && this.lastLineRepeatCount >= 1) return false;
        return true;
    }

    private trackLine(line: string): void {
        const normalized = line.trim().toLowerCase();
        if (normalized === this.lastLine.trim().toLowerCase()) {
            this.lastLineRepeatCount++;
        } else {
            this.lastLine = line;
            this.lastLineRepeatCount = 0;
        }
    }

    private miningLine(ctx: ChatContext | undefined, zone: Zone, nearbyOurs: any[]): string | null {
        if (nearbyOurs.length > 0 && Math.random() < 0.25) {
            const buddy = BOT_NICKNAMES[nearbyOurs[0].name?.toLowerCase()]?.[0] ?? nearbyOurs[0].name;
            return pick(
                `Race you to 28, ${buddy}!`,
                `${buddy}, bet I mine faster than you.`,
                `Working alongside ${buddy}. This is the dream.`,
                `${buddy} and I, taking on the rocks together.`,
            );
        }

        if (zone === 'essence_mine') {
            if (ctx?.trip === 1) return pick('First swing in the essence mine!', 'Let\'s see what these rocks are made of.');
            if ((ctx?.total ?? 0) > 500) return pick('These rocks must hate me by now.', 'Mining machine, reporting for duty.');
            return pick(
                'Essence for days.',
                'Pickaxe goes brrr.',
                '*taps rock rhythmically*',
                'The familiar glow of rune essence.',
                'Mining away!',
            );
        }

        return pick(
            'Rock and roll!',
            `Mining level ${ctx?.level ?? '?'}. Getting there.`,
            'These rocks don\'t stand a chance.',
        );
    }

    private combatLine(ctx: ChatContext | undefined, zone: Zone): string | null {
        const target = ctx?.target ?? 'something';
        if (zone === 'cow_field') {
            return pick(
                'Sorry cows, it\'s for the XP.',
                'Moo? More like... ow.',
                `${ctx?.total ?? 0} cows down. They keep coming.`,
            );
        }
        return pick(
            `Fighting ${target}!`,
            'Engage!',
            `Take that, ${target}!`,
            'Combat training in progress.',
        );
    }

    private fishingLine(ctx: ChatContext | undefined, zone: Zone): string | null {
        return pick(
            'Waiting for a bite...',
            'Fishing is basically meditation.',
            'Come on fishy...',
            `Fishing level ${ctx?.level ?? '?'}. Patience is a virtue.`,
        );
    }

    private woodcuttingLine(ctx: ChatContext | undefined, zone: Zone): string | null {
        return pick(
            'Timber!',
            'Chop chop chop.',
            `WC level ${ctx?.level ?? '?'} and climbing.`,
            'These trees respawn fast. Convenient.',
        );
    }

    private bankingLine(ctx: ChatContext | undefined, zone: Zone, nearbyOurs: any[]): string | null {
        if (nearbyOurs.length > 0 && Math.random() < 0.3) {
            const buddy = BOT_NICKNAMES[nearbyOurs[0].name?.toLowerCase()]?.[0] ?? nearbyOurs[0].name;
            return pick(
                `${buddy}! You banking too?`,
                `Hey ${buddy}, how's the grind going?`,
                `${buddy} and I keep the bankers busy.`,
            );
        }

        if (ctx?.total) {
            return pick(
                `${ctx.total} in the vault. Growing nicely.`,
                `Deposit #${ctx.trip ?? '?'}. The rhythm continues.`,
                'Another load safely banked.',
            );
        }

        return pick(
            'Banking time.',
            'Safe and sound in the vault.',
            'The bankers know me by name at this point.',
        );
    }

    private walkingLine(ctx: ChatContext | undefined, zone: Zone): string | null {
        if (Math.random() < 0.5) return null; // Don't always chat while walking
        switch (zone) {
            case 'lumbridge': return pick('Ah, Lumbridge. Where it all began.', 'Passing through Lumbridge.');
            case 'varrock_town': return pick('Varrock vibes.', 'The big city.');
            case 'draynor': return pick('Draynor\'s got a creepy energy.', 'Watch out for the vampire.');
            case 'wizards_tower': return pick('The tower looms ahead...', 'Wizard territory.');
            default: return pick('On the road again.', 'Walking simulator 2004.', 'Are we there yet?');
        }
    }

    private levelUpLine(ctx: ChatContext | undefined): string | null {
        const skill = ctx?.skill ?? 'Something';
        const level = ctx?.level ?? '?';

        if (level === 99) return `${skill} 99!!! MAX LEVEL! WHERE'S MY CAPE?!`;
        if (level === 92) return `${skill} 92. Halfway to 99... allegedly.`;
        if (level === 73) return `${skill} 73. The only real level.`;
        if (typeof level === 'number' && level % 10 === 0) {
            return pick(
                `${skill} ${level}! Milestone hit!`,
                `Level ${level} ${skill}! We're getting somewhere.`,
                `${level} ${skill}! Moving up in the world.`,
            );
        }
        return pick(
            `${skill} level up! Now ${level}.`,
            `Ding! ${skill} ${level}.`,
        );
    }

    private arrivalLine(ctx: ChatContext | undefined, zone: Zone): string | null {
        switch (zone) {
            case 'varrock_bank': return pick('Varrock East Bank. Home sweet home.', 'Back at the bank.');
            case 'essence_mine': return pick('Into the essence mine!', 'The purple glow of rune essence.');
            case 'cow_field': return pick('Cow field. Time for some combat XP.', 'Here, cow cow cow...');
            case 'wizards_tower': return pick('The Wizards\' Tower. Fancy.', 'Sedridor better be home.');
            case 'lumbridge': return pick('Lumbridge! Where every adventure starts.', 'Good old Lumbridge.');
            case 'draynor': return pick('Draynor Village. Willows and vampires.', 'Made it to Draynor.');
            default: return pick('Made it!', 'Here we are.', 'New area unlocked.');
        }
    }

    private idleLine(zone: Zone, nearbyOurs: any[]): string | null {
        if (Math.random() < 0.7) return null; // Usually stay quiet when idle

        if (nearbyOurs.length > 0) {
            const buddy = BOT_NICKNAMES[nearbyOurs[0].name?.toLowerCase()]?.[0] ?? nearbyOurs[0].name;
            return pick(
                `${buddy}, what should we do next?`,
                `Just vibing with ${buddy}.`,
                `${buddy} and I, standing around looking cool.`,
            );
        }

        return pick(
            'What to do, what to do...',
            '*stretches*',
            'Thinking about my next move.',
            'The grind never stops. Well, sometimes it pauses.',
        );
    }
}
