// Quest Helpers — Reusable utilities for quest automation
// Higher-level layer on top of BotActions / BotSDK

import type { BotSDK } from './index';
import type { BotActions } from './actions';
import type { DialogState } from './types';

// ============ Types ============

export interface DialogTranscriptEntry {
    page: number;
    /** NPC text extracted from allComponents (type=4 entries) */
    npcText: string[];
    /** Which option was selected (null for click-to-continue pages) */
    selectedOption: string | null;
}

export interface DriveDialogResult {
    success: boolean;
    transcript: DialogTranscriptEntry[];
    message: string;
    /** Total pages navigated */
    pages: number;
}

export interface DriveDialogOptions {
    /** Max pages to click through before giving up (default: 40) */
    maxPages?: number;
    /** Overall timeout in ms (default: 30000) */
    timeout?: number;
}

export interface ClimbFloorResult {
    success: boolean;
    message: string;
    previousLevel: number;
    newLevel: number;
}

export interface WalkWaypointsResult {
    success: boolean;
    message: string;
    /** How many waypoints were reached */
    waypointsReached: number;
}

// ============ Dialog Driver ============

/**
 * Extract NPC text from dialog allComponents.
 * Type 4 components contain the actual NPC speech text.
 */
function extractNpcText(dialog: DialogState): string[] {
    if (!dialog.allComponents) return [];
    return dialog.allComponents
        .filter(c => c.type === 4 && c.text && c.text.length > 0)
        .map(c => c.text);
}

/**
 * Drive through a multi-step quest dialog, clicking through pages
 * and selecting options based on regex patterns.
 *
 * @param sdk - BotSDK instance
 * @param choices - Array of regex patterns to match against dialog options.
 *   When a page has selectable options, the first pattern that matches an option
 *   will be selected. If no pattern matches, the first option is selected.
 * @param options - Configuration options
 *
 * @example
 * // Talk through Rune Mysteries start dialog
 * await driveDialog(sdk, [
 *   /quest/i,           // "Have you any quests for me?"
 *   /sure|no problem/i  // "Sure, no problem."
 * ]);
 */
export async function driveDialog(
    sdk: BotSDK,
    choices: RegExp[] = [],
    options: DriveDialogOptions = {}
): Promise<DriveDialogResult> {
    const { maxPages = 40, timeout = 30000 } = options;
    const transcript: DialogTranscriptEntry[] = [];
    const startTime = Date.now();
    let pageCount = 0;

    while (pageCount < maxPages) {
        if (Date.now() - startTime > timeout) {
            return { success: false, transcript, message: `Dialog timeout after ${pageCount} pages`, pages: pageCount };
        }

        const state = sdk.getState();
        if (!state?.dialog.isOpen) {
            // Dialog closed — we're done
            return { success: true, transcript, message: `Dialog completed after ${pageCount} pages`, pages: pageCount };
        }

        // Don't double-click while server is processing
        if (state.dialog.isWaiting) {
            await sdk.waitForTicks(1);
            continue;
        }

        const dialog = state.dialog;
        const npcText = extractNpcText(dialog);
        const entry: DialogTranscriptEntry = { page: pageCount, npcText, selectedOption: null };

        if (dialog.options.length > 0) {
            // Page with selectable options — match against choice patterns
            let selectedIndex = 0; // default to first option
            let selectedText = dialog.options[0]?.text || '';

            for (const pattern of choices) {
                const match = dialog.options.find(o => pattern.test(o.text));
                if (match) {
                    selectedIndex = match.index;
                    selectedText = match.text;
                    break;
                }
            }

            entry.selectedOption = selectedText;
            await sdk.sendClickDialog(selectedIndex);
        } else {
            // "Click to continue" page — just click through
            await sdk.sendClickDialog(0);
        }

        transcript.push(entry);
        pageCount++;
        await sdk.waitForTicks(1);
    }

    return { success: false, transcript, message: `Max pages (${maxPages}) reached`, pages: pageCount };
}

// ============ Floor Change ============

/**
 * Climb stairs or a ladder to change floors.
 * Walks to the target loc, finds the Climb-up/Climb-down option, interacts,
 * and waits for the player's floor level to change.
 *
 * @param bot - BotActions instance
 * @param sdk - BotSDK instance
 * @param target - NearbyLoc, name regex, or exact coordinates {x, z, id} for the staircase/ladder
 * @param direction - 'up' or 'down'
 *
 * @example
 * await climbFloor(bot, sdk, /staircase/i, 'up');
 * await climbFloor(bot, sdk, { x: 3104, z: 3162, id: 2718 }, 'down');
 */
export async function climbFloor(
    bot: BotActions,
    sdk: BotSDK,
    target: RegExp | string | { x: number; z: number; id: number },
    direction: 'up' | 'down'
): Promise<ClimbFloorResult> {
    const state = sdk.getState();
    if (!state?.player) {
        return { success: false, message: 'No player state', previousLevel: -1, newLevel: -1 };
    }
    const previousLevel = state.player.level;

    // Find the target loc
    let loc;
    if (typeof target === 'object' && 'x' in target) {
        loc = sdk.getNearbyLoc(target.x, target.z, target.id);
        if (!loc) {
            // Walk closer first
            await bot.walkTo(target.x, target.z, 3);
            await sdk.waitForTicks(2);
            loc = sdk.getNearbyLoc(target.x, target.z, target.id);
        }
    } else {
        loc = sdk.findNearbyLoc(target);
        if (!loc) {
            return { success: false, message: `Location not found: ${target}`, previousLevel, newLevel: previousLevel };
        }
    }

    if (!loc) {
        return { success: false, message: `Location not found: ${JSON.stringify(target)}`, previousLevel, newLevel: previousLevel };
    }

    // Walk to it if far away
    if (loc.distance > 3) {
        const walkResult = await bot.walkTo(loc.x, loc.z, 2);
        if (!walkResult.success) {
            return { success: false, message: `Can't reach ${loc.name}: ${walkResult.message}`, previousLevel, newLevel: previousLevel };
        }
        await sdk.waitForTicks(1);
        // Re-find after walking
        if (typeof target === 'object' && 'x' in target) {
            loc = sdk.getNearbyLoc(target.x, target.z, target.id);
        } else {
            loc = sdk.findNearbyLoc(target);
        }
        if (!loc) {
            return { success: false, message: `Location disappeared after walking`, previousLevel, newLevel: previousLevel };
        }
    }

    // Find the climb option
    const climbPattern = direction === 'up' ? /climb.?up/i : /climb.?down/i;
    const climbOption = loc.optionsWithIndex.find(o => climbPattern.test(o.text));

    if (!climbOption) {
        // Fallback: try just "climb"
        const fallback = loc.optionsWithIndex.find(o => /climb/i.test(o.text));
        if (!fallback) {
            return { success: false, message: `No climb option on ${loc.name}. Options: ${loc.options.join(', ')}`, previousLevel, newLevel: previousLevel };
        }
        await sdk.sendInteractLoc(loc.x, loc.z, loc.id, fallback.opIndex);
    } else {
        await sdk.sendInteractLoc(loc.x, loc.z, loc.id, climbOption.opIndex);
    }

    // Wait for floor level to change
    try {
        await sdk.waitForCondition(s => {
            if (!s.player) return false;
            return s.player.level !== previousLevel;
        }, 8000);

        const newState = sdk.getState();
        const newLevel = newState?.player?.level ?? previousLevel;
        return { success: true, message: `Climbed ${direction} from level ${previousLevel} to ${newLevel}`, previousLevel, newLevel };
    } catch {
        // Check if dialog opened instead (some stairs have dialogs)
        const nowState = sdk.getState();
        if (nowState?.dialog.isOpen) {
            return { success: false, message: `Dialog opened instead of climbing — may need to interact differently`, previousLevel, newLevel: previousLevel };
        }
        return { success: false, message: `Timed out waiting for floor change`, previousLevel, newLevel: previousLevel };
    }
}

// ============ Talk + Drive Combo ============

/**
 * Send a talk command to an NPC and wait for dialog to open.
 * Unlike bot.talkTo(), this skips door-retry logic and ignores stale
 * "can't reach" messages — useful when you've already navigated to the NPC
 * and just need a reliable talk-then-dialog sequence.
 *
 * @param sdk - BotSDK instance
 * @param npc - NPC name pattern to find nearby
 * @param timeout - Max ms to wait for dialog (default: 10000)
 */
async function forceTalkToNpc(
    sdk: BotSDK,
    npc: RegExp | string,
    timeout: number = 10000
): Promise<{ success: boolean; message: string }> {
    const npcObj = sdk.findNearbyNpc(npc);
    if (!npcObj) {
        return { success: false, message: `NPC not found: ${npc}` };
    }

    await sdk.sendTalkToNpc(npcObj.index);

    try {
        await sdk.waitForCondition(s => s.dialog.isOpen, timeout);
        return { success: true, message: `Talking to ${npcObj.name}` };
    } catch {
        return { success: false, message: `Timed out waiting for dialog with ${npcObj.name}` };
    }
}

/**
 * Talk to an NPC and drive through the resulting dialog with choice selection.
 * Uses forceTalkToNpc (raw SDK talk + wait for dialog) to avoid issues with
 * bot.talkTo()'s door-retry logic misidentifying chests/crates as doors
 * and stale "can't reach" messages causing false failures.
 *
 * You should already be near the NPC before calling this.
 *
 * @param bot - BotActions instance (used only for dismissBlockingUI)
 * @param sdk - BotSDK instance
 * @param npc - NPC name pattern or NearbyNpc reference
 * @param choices - Regex patterns for dialog option selection
 * @param dialogOptions - Options for driveDialog
 *
 * @example
 * const result = await talkToNpcWithChoices(bot, sdk, /duke horacio/i, [
 *   /quest/i,
 *   /sure/i
 * ]);
 */
export async function talkToNpcWithChoices(
    bot: BotActions,
    sdk: BotSDK,
    npc: RegExp | string,
    choices: RegExp[] = [],
    dialogOptions: DriveDialogOptions = {}
): Promise<DriveDialogResult> {
    await bot.dismissBlockingUI();

    const talkResult = await forceTalkToNpc(sdk, npc);
    if (!talkResult.success) {
        return { success: false, transcript: [], message: `Failed to talk: ${talkResult.message}`, pages: 0 };
    }

    return driveDialog(sdk, choices, dialogOptions);
}

// ============ Waypoint Walker ============

/**
 * Walk through a series of waypoints using bot.walkTo() (which handles doors).
 * Useful for long-distance navigation where the pathfinder may not have
 * collision data for the entire route loaded at once.
 *
 * @param bot - BotActions instance
 * @param waypoints - Array of {x, z} coordinates, spaced 30-50 tiles apart
 *
 * @example
 * await walkWaypoints(bot, [
 *   { x: 3222, z: 3218 },  // Lumbridge
 *   { x: 3200, z: 3200 },  // Southwest
 *   { x: 3150, z: 3170 },  // Continue
 *   { x: 3109, z: 3166 },  // Wizards' Tower
 * ]);
 */
export async function walkWaypoints(
    bot: BotActions,
    waypoints: Array<{ x: number; z: number }>,
    tolerance: number = 5
): Promise<WalkWaypointsResult> {
    let reached = 0;

    for (const wp of waypoints) {
        const result = await bot.walkTo(wp.x, wp.z, tolerance);
        if (!result.success) {
            return {
                success: false,
                message: `Failed at waypoint ${reached + 1}/${waypoints.length} (${wp.x}, ${wp.z}): ${result.message}`,
                waypointsReached: reached
            };
        }
        reached++;
    }

    return {
        success: true,
        message: `Walked ${reached} waypoints`,
        waypointsReached: reached
    };
}
