// Bot SDK - Action Helpers
// Private helper methods extracted from BotActions for reusability

import { BotSDK } from './index';
import type {
    NearbyLoc,
    NearbyNpc,
    InventoryItem,
    GroundItem,
    ShopItem,
} from './types';

export class ActionHelpers {
    constructor(private sdk: BotSDK) {}

    // ============ Door Retry Wrapper ============

    /**
     * Wraps an action with automatic door-opening retry logic.
     * If the action fails due to "can't reach", tries to open a nearby door and retries.
     *
     * @param action - Function that performs the action and returns a result
     * @param shouldRetry - Function that checks if the result indicates a "can't reach" failure
     * @param maxRetries - Maximum number of door-open retries (default 2)
     * @returns The action result (either successful or final failure)
     *
     * @example
     * ```ts
     * return this.helpers.withDoorRetry(
     *   () => this._pickupItemOnce(target),
     *   (r) => r.reason === 'cant_reach'
     * );
     * ```
     */
    async withDoorRetry<T extends { success: boolean }>(
        action: () => Promise<T>,
        shouldRetry: (result: T) => boolean,
        maxRetries: number = 2,
        destX?: number,
        destZ?: number
    ): Promise<T> {
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            const result = await action();

            // Success or non-retryable failure
            if (result.success || !shouldRetry(result)) {
                return result;
            }

            // Try opening a door before retrying (uses collision data if dest provided)
            if (attempt < maxRetries) {
                const doorOpened = await this.tryOpenBlockingDoor(destX, destZ);
                if (doorOpened) {
                    await this.sdk.waitForTicks(1);
                    continue;
                }
            }

            // No door to open or max retries reached
            return result;
        }

        // TypeScript needs this, but it's unreachable
        return action();
    }

    // ============ Door Handling ============

    /**
     * Try to find and open a nearby blocking door/gate/fence.
     * Uses spatial reasoning (collision data) when a destination is known,
     * falls back to nearest door-like object otherwise.
     * @param destX - Optional destination X to find doors blocking path to
     * @param destZ - Optional destination Z to find doors blocking path to
     * @param maxDistance - Maximum distance to search for openable objects (default 15 tiles)
     * @returns true if something was successfully opened
     */
    async tryOpenBlockingDoor(destX?: number, destZ?: number, maxDistance: number = 15): Promise<boolean> {
        let prioritized: NearbyLoc[];

        // If we have a destination, use spatial reasoning to find the RIGHT door
        if (destX !== undefined && destZ !== undefined) {
            const blocking = this.sdk.findBlockingDoors(destX, destZ);
            if (blocking.length > 0) {
                prioritized = blocking.slice(0, 3);
            } else {
                // findBlockingDoors returned empty — either path is clear or no doors in corridor.
                // Fall back to nearest door-like objects.
                prioritized = this.sdk.getNearbyLocs()
                    .filter(l => /door|gate|fence/i.test(l.name))
                    .filter(l => l.optionsWithIndex.some(o => /^open$/i.test(o.text)))
                    .filter(l => l.distance <= maxDistance)
                    .sort((a, b) => a.distance - b.distance)
                    .slice(0, 3);
            }
        } else {
            // No destination — legacy behavior: nearest door-like objects
            const allOpenables = this.sdk.getNearbyLocs()
                .filter(l => l.optionsWithIndex.some(o => /^open$/i.test(o.text)))
                .filter(l => l.distance <= maxDistance)
                .sort((a, b) => a.distance - b.distance);

            if (allOpenables.length === 0) return false;

            const doorLike = allOpenables.filter(l => /door|gate|fence|trapdoor|ladder/i.test(l.name));
            prioritized = (doorLike.length > 0 ? doorLike : allOpenables).slice(0, 3);
        }

        if (prioritized.length === 0) return false;

        for (const door of prioritized) {
            const doorX = door.x;
            const doorZ = door.z;
            const doorId = door.id;

            const openOpt = door.optionsWithIndex.find(o => /^open$/i.test(o.text));
            if (!openOpt) {
                return true; // Already open (has Close option instead)
            }

            // Send the interact command directly - the game client handles walk-to-interact
            // via MOVE_OPCLICK. Don't try to pathfind to the door manually since the door
            // itself is often what's blocking the path.
            const startTick = this.sdk.getState()?.tick || 0;
            await this.sdk.sendInteractLoc(door.x, door.z, door.id, openOpt.opIndex);

            // Wait for door to open (with longer timeout to allow for walking)
            try {
                await this.sdk.waitForCondition(state => {
                    // Check for "can't reach" messages - means we truly can't get there
                    for (const msg of state.gameMessages) {
                        if (msg.tick > startTick) {
                            const text = msg.text.toLowerCase();
                            if (text.includes("can't reach") || text.includes("cannot reach")) {
                                return true; // Exit early on can't reach
                            }
                        }
                    }

                    const doorNow = state.nearbyLocs.find(l =>
                        l.x === doorX && l.z === doorZ && l.id === doorId
                    );
                    if (!doorNow) return true; // Door gone = opened
                    return !doorNow.optionsWithIndex.some(o => /^open$/i.test(o.text)); // No "Open" option = opened
                }, 8000); // Longer timeout to allow walking + opening

                // Check if we got a "can't reach" message
                const finalState = this.sdk.getState();
                let cantReach = false;
                for (const msg of finalState?.gameMessages ?? []) {
                    if (msg.tick > startTick) {
                        const text = msg.text.toLowerCase();
                        if (text.includes("can't reach") || text.includes("cannot reach")) {
                            cantReach = true;
                            break;
                        }
                    }
                }
                if (cantReach) {
                    continue;
                }

                // Verify door actually opened
                const doorAfter = finalState?.nearbyLocs.find(l =>
                    l.x === doorX && l.z === doorZ && l.id === doorId
                );
                if (!doorAfter || !doorAfter.optionsWithIndex.some(o => /^open$/i.test(o.text))) {
                    return true;
                }
            } catch {
                // try next candidate
            }
        }

        return false;
    }

    /**
     * Check recent game messages for "can't reach" indicators.
     * @param startTick - Only check messages after this tick
     */
    checkCantReachMessage(startTick: number): boolean {
        const state = this.sdk.getState();
        if (!state) return false;

        for (const msg of state.gameMessages) {
            if (msg.tick > startTick) {
                const text = msg.text.toLowerCase();
                if (text.includes("can't reach") || text.includes("cannot reach") || text.includes("i can't reach")) {
                    return true;
                }
            }
        }
        return false;
    }

    // ============ Movement Helpers ============

    async waitForMovementComplete(
        targetX: number,
        targetZ: number,
        tolerance: number = 3
    ): Promise<{ arrived: boolean; stoppedMoving: boolean; x: number; z: number }> {
        const POLL_INTERVAL = 150;
        const STUCK_THRESHOLD = 600;
        const MIN_TIMEOUT = 2000;
        const TILES_PER_SECOND = 4.5;

        const startState = this.sdk.getState();
        if (!startState?.player) {
            return { arrived: false, stoppedMoving: true, x: 0, z: 0 };
        }

        const startX = startState.player.worldX;
        const startZ = startState.player.worldZ;

        const distance = Math.sqrt(
            Math.pow(targetX - startX, 2) + Math.pow(targetZ - startZ, 2)
        );
        const expectedTime = (distance / TILES_PER_SECOND) * 1000;
        const maxTimeout = Math.max(MIN_TIMEOUT, expectedTime * 1.5);

        let lastX = startX;
        let lastZ = startZ;
        let lastMoveTime = Date.now();
        const startTime = Date.now();

        while (Date.now() - startTime < maxTimeout) {
            await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));

            const state = this.sdk.getState();
            if (!state?.player) {
                return { arrived: false, stoppedMoving: true, x: lastX, z: lastZ };
            }

            const currentX = state.player.worldX;
            const currentZ = state.player.worldZ;

            const distToTarget = Math.sqrt(
                Math.pow(targetX - currentX, 2) + Math.pow(targetZ - currentZ, 2)
            );
            if (distToTarget <= tolerance) {
                return { arrived: true, stoppedMoving: false, x: currentX, z: currentZ };
            }

            if (currentX !== lastX || currentZ !== lastZ) {
                lastMoveTime = Date.now();
                lastX = currentX;
                lastZ = currentZ;
            } else {
                if (Date.now() - lastMoveTime > STUCK_THRESHOLD) {
                    return { arrived: false, stoppedMoving: true, x: currentX, z: currentZ };
                }
            }
        }

        const finalState = this.sdk.getState();
        const finalX = finalState?.player?.worldX ?? lastX;
        const finalZ = finalState?.player?.worldZ ?? lastZ;
        const finalDist = Math.sqrt(
            Math.pow(targetX - finalX, 2) + Math.pow(targetZ - finalZ, 2)
        );

        return {
            arrived: finalDist <= tolerance,
            stoppedMoving: true,
            x: finalX,
            z: finalZ
        };
    }

    // ============ Walk Step Helper ============

    /**
     * Take a single walk step toward a target and report the result.
     * Used by walkTo to avoid duplicating walk-and-check logic.
     */
    async walkStepToward(
        targetX: number,
        targetZ: number,
        tolerance: number,
        lastPos: { x: number; z: number }
    ): Promise<{ status: 'arrived' | 'progress' | 'stuck'; pos: { x: number; z: number } }> {
        await this.sdk.sendWalk(targetX, targetZ, true);
        const moveResult = await this.waitForMovementComplete(targetX, targetZ, tolerance);

        const pos = this.sdk.getState()?.player;
        if (!pos) {
            return { status: 'stuck', pos: lastPos };
        }

        const currentPos = { x: pos.worldX, z: pos.worldZ };

        // Check if arrived
        const distToTarget = Math.sqrt(
            Math.pow(targetX - currentPos.x, 2) + Math.pow(targetZ - currentPos.z, 2)
        );
        if (distToTarget <= tolerance) {
            return { status: 'arrived', pos: currentPos };
        }

        // Check if stuck (didn't move much and stopped)
        const moved = Math.sqrt(
            Math.pow(currentPos.x - lastPos.x, 2) + Math.pow(currentPos.z - lastPos.z, 2)
        );
        if (moved < 2 && moveResult.stoppedMoving) {
            return { status: 'stuck', pos: currentPos };
        }

        return { status: 'progress', pos: currentPos };
    }

    /**
     * Calculate distance between two points.
     */
    distance(x1: number, z1: number, x2: number, z2: number): number {
        return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(z2 - z1, 2));
    }

    // ============ Resolution Helpers ============

    resolveLocation(
        target: NearbyLoc | string | RegExp | undefined,
        defaultPattern: RegExp
    ): NearbyLoc | null {
        if (!target) {
            return this.sdk.findNearbyLoc(defaultPattern);
        }
        if (typeof target === 'object' && 'x' in target) {
            return target;
        }
        return this.sdk.findNearbyLoc(target);
    }

    resolveInventoryItem(
        target: InventoryItem | string | RegExp | undefined,
        defaultPattern: RegExp
    ): InventoryItem | null {
        if (!target) {
            return this.sdk.findInventoryItem(defaultPattern);
        }
        if (typeof target === 'object' && 'slot' in target) {
            return target;
        }
        return this.sdk.findInventoryItem(target);
    }

    resolveGroundItem(target: GroundItem | string | RegExp): GroundItem | null {
        if (typeof target === 'object' && 'x' in target) {
            return target;
        }
        return this.sdk.findGroundItem(target);
    }

    resolveNpc(target: NearbyNpc | string | RegExp): NearbyNpc | null {
        if (typeof target === 'object' && 'index' in target) {
            return target;
        }
        return this.sdk.findNearbyNpc(target);
    }

    resolveShopItem(
        target: ShopItem | InventoryItem | string | RegExp,
        items: ShopItem[]
    ): ShopItem | null {
        if (typeof target === 'object' && 'id' in target && 'name' in target) {
            return items.find(i => i.id === target.id) ?? null;
        }
        const regex = typeof target === 'string' ? new RegExp(target, 'i') : target;
        return items.find(i => regex.test(i.name)) ?? null;
    }
}
