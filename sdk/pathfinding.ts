// Local pathfinding using bundled collision data
import * as rsmod from '../vendor/rsmod-pathfinder';
import { CollisionType } from '../vendor/rsmod-pathfinder';
import collisionData from './collision-data.json';

let initialized = false;

interface CollisionData {
    tiles: Array<[number, number, number, number]>;
    zones: Array<[number, number, number]>;
}

export function initPathfinding(): void {
    if (initialized) return;

    const data = collisionData as CollisionData;
    const start = Date.now();

    // Allocate all zones first (includes walkable areas with no collision tiles)
    for (const [level, zoneX, zoneZ] of data.zones) {
        rsmod.allocateIfAbsent(zoneX, zoneZ, level);
    }

    // Set collision flags for tiles that have them
    for (const [level, x, z, flags] of data.tiles) {
        rsmod.__set(x, z, level, flags);
    }

    initialized = true;
    console.log(`Pathfinding initialized in ${Date.now() - start}ms (${data.zones.length} zones, ${data.tiles.length} tiles)`);
}

// Check if a zone has collision data
export function isZoneAllocated(level: number, x: number, z: number): boolean {
    if (!initialized) {
        initPathfinding();
    }
    return rsmod.isZoneAllocated(x, z, level);
}

// Find path between two points
export function findPath(
    level: number,
    srcX: number,
    srcZ: number,
    destX: number,
    destZ: number
): Array<{ x: number; z: number; level: number }> {
    if (!initialized) {
        initPathfinding();
    }

    const waypointsRaw = rsmod.findPath(
        level, srcX, srcZ, destX, destZ,
        1, 1, 1, 0, -1, true, 0, 25, CollisionType.NORMAL
    );

    return unpackWaypoints(waypointsRaw);
}

// Find long-distance path (512x512 search grid)
export function findLongPath(
    level: number,
    srcX: number,
    srcZ: number,
    destX: number,
    destZ: number,
    maxWaypoints: number = 500
): Array<{ x: number; z: number; level: number }> {
    if (!initialized) {
        initPathfinding();
    }

    const waypointsRaw = rsmod.findLongPath(
        level, srcX, srcZ, destX, destZ,
        1, 1, 1, 0, -1, true, 0, maxWaypoints, CollisionType.NORMAL
    );

    return unpackWaypoints(waypointsRaw);
}

// ============ Spatial Reasoning ============

/** Can a 1x1 entity walk in a straight line from src to dest? (no walls/obstacles blocking) */
export function hasLineOfWalk(
    level: number, srcX: number, srcZ: number, destX: number, destZ: number
): boolean {
    if (!initialized) initPathfinding();
    return rsmod.hasLineOfWalk(level, srcX, srcZ, destX, destZ, 1, 1, 1, 1, 0);
}

/** Can a 1x1 entity see from src to dest? (line of sight, ignores walk-only blockers) */
export function hasLineOfSight(
    level: number, srcX: number, srcZ: number, destX: number, destZ: number
): boolean {
    if (!initialized) initPathfinding();
    return rsmod.hasLineOfSight(level, srcX, srcZ, destX, destZ, 1, 1, 1, 1, 0);
}

/** Can a 1x1 entity take one step in a direction? offsetX/offsetZ should be -1, 0, or 1. */
export function canTravel(
    level: number, x: number, z: number, offsetX: number, offsetZ: number
): boolean {
    if (!initialized) initPathfinding();
    return rsmod.canTravel(level, x, z, offsetX, offsetZ, 1, 0, CollisionType.NORMAL);
}

/** Check if a tile has specific collision flags set. */
export function isFlagged(x: number, z: number, level: number, masks: number): boolean {
    if (!initialized) initPathfinding();
    return rsmod.isFlagged(x, z, level, masks);
}

// Re-export collision enums for scripts
export { CollisionFlag, CollisionType, BlockAccessFlag } from '../vendor/rsmod-pathfinder';

// Unpack waypoints from rsmod format
function unpackWaypoints(waypointsRaw: Uint32Array): Array<{ x: number; z: number; level: number }> {
    const waypoints: Array<{ x: number; z: number; level: number }> = [];
    for (let i = 0; i < waypointsRaw.length; i++) {
        const packed = waypointsRaw[i]!;
        waypoints.push({
            z: packed & 0x3FFF,
            x: (packed >> 14) & 0x3FFF,
            level: (packed >> 28) & 0x3
        });
    }
    return waypoints;
}
