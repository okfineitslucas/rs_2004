// Key game coordinates — import into scripts instead of hardcoding.
// All coordinates verified in-game unless noted.

export type Coord = { x: number; z: number };

// ============ Banks ============

export const BANKS = {
    DRAYNOR: { x: 3092, z: 3245 } as Coord,
    VARROCK_WEST: { x: 3185, z: 3436 } as Coord,
    VARROCK_EAST: { x: 3253, z: 3420 } as Coord,
    AL_KHARID: { x: 3269, z: 3167 } as Coord,
    FALADOR_EAST: { x: 3013, z: 3355 } as Coord,
    FALADOR_WEST: { x: 2946, z: 3368 } as Coord,
} as const;

// ============ Shops ============

export const SHOPS = {
    VARROCK_SWORDS: { x: 3204, z: 3417 } as Coord,       // Bronze-steel swords
    LOWES_ARCHERY: { x: 3233, z: 3421 } as Coord,        // Bows + arrows
    AUBURY_RUNES: { x: 3253, z: 3401 } as Coord,         // Runes, RC teleport
    LUMBRIDGE_GENERAL: { x: 3212, z: 3247 } as Coord,     // Basic supplies (overstocked = 0gp!)
    BOBS_AXES: { x: 3230, z: 3203 } as Coord,             // Axes, pickaxes
    PORT_SARIM_FISHING: { x: 3014, z: 3224 } as Coord,    // Fishing net, gear
    AL_KHARID_KEBAB: { x: 3273, z: 3180 } as Coord,       // Kebabs (food)
    AL_KHARID_SCIMITAR: { x: 3287, z: 3186 } as Coord,    // Bronze-mithril scimitars
    HORVIKS_ARMOUR: { x: 3229, z: 3436 } as Coord,       // Bronze-adamant platebodies (Varrock)
    ZAFFS_STAFFS: { x: 3202, z: 3434 } as Coord,         // Staffs of air/water/earth/fire (Varrock)
    BETTYS_MAGIC: { x: 3013, z: 3259 } as Coord,         // Runes + eye of newt (Port Sarim)
    PORT_SARIM_FOOD: { x: 3014, z: 3234 } as Coord,      // Bread, cheese, cheap food
    AL_KHARID_PLATELEGS: { x: 3316, z: 3175 } as Coord,  // Bronze-adamant platelegs (Louie Legs)
    FLYNNS_MACES: { x: 2950, z: 3387 } as Coord,         // Bronze-adamant maces (Falador)
} as const;

// ============ Training Spots ============

export const TRAINING = {
    LUMBRIDGE_COWS: { x: 3253, z: 3290 } as Coord,        // Cows (lvl 2). Gate at (3253,3270)
    LUMBRIDGE_CHICKENS: { x: 3237, z: 3295 } as Coord,    // Chickens (lvl 1)
    BARBARIAN_VILLAGE: { x: 3082, z: 3420 } as Coord,     // Barbarians (lvl 9-17)
    VARROCK_GUARDS: { x: 3210, z: 3390 } as Coord,        // Guards (lvl 21)
    AL_KHARID_WARRIORS: { x: 3293, z: 3175 } as Coord,    // Warriors (lvl 9)
} as const;

// ============ Fishing Spots ============

export const FISHING = {
    DRAYNOR_NET: { x: 3087, z: 3230 } as Coord,           // Shrimp, anchovies (lvl 1+)
    BARBARIAN_FLY: { x: 3103, z: 3424 } as Coord,         // Trout, salmon (lvl 20+)
    PORT_SARIM_NET: { x: 3014, z: 3224 } as Coord,        // Shrimp (lvl 1+)
    AL_KHARID_NET: { x: 3267, z: 3148 } as Coord,         // Shrimp (lvl 1+, scorpion nearby)
} as const;

// ============ Mining Spots ============

export const MINING = {
    SE_VARROCK: { x: 3285, z: 3365 } as Coord,            // Tin, copper, iron
    LUMBRIDGE_SWAMP: { x: 3230, z: 3148 } as Coord,       // Tin, copper (far from bank)
} as const;

// ============ Woodcutting Spots ============

export const WOODCUTTING = {
    LUMBRIDGE_TREES: { x: 3170, z: 3222 } as Coord,       // Regular trees south of Lumbridge
    DRAYNOR_WILLOWS: { x: 3082, z: 3237 } as Coord,       // Willows (WC 30+), near bank
    VARROCK_OAKS: { x: 3165, z: 3458 } as Coord,          // Oaks, near bank
} as const;

// ============ Landmarks ============

export const LANDMARKS = {
    LUMBRIDGE_SPAWN: { x: 3222, z: 3218 } as Coord,
    LUMBRIDGE_CASTLE: { x: 3222, z: 3218 } as Coord,
    WIZARDS_TOWER: { x: 3109, z: 3162 } as Coord,
    COW_FIELD_GATE: { x: 3253, z: 3270 } as Coord,
    WEST_FARM_PEN_GATE: { x: 3236, z: 3287 } as Coord,
    CHICKEN_COOP_GATE: { x: 3236, z: 3295 } as Coord,
    AL_KHARID_TOLL_GATE: { x: 3268, z: 3228 } as Coord,
} as const;

// ============ Thieving Spots ============

export const THIEVING = {
    LUMBRIDGE_MEN: { x: 3222, z: 3218 } as Coord,          // Men near Lumbridge castle
    DRAYNOR_FARMERS: { x: 3167, z: 3283 } as Coord,        // Farmers west of Draynor
} as const;

// ============ Danger Zones ============

export const DANGERS = {
    DARK_WIZARDS: { x: 3220, z: 3220 } as Coord,          // Deadly at low combat. Stay north z>3240
} as const;

// ============ Enclosures (Fenced Areas) ============
// Bounds, gate coords, and anchor points for navigating in/out of fenced areas.
// Use inBounds() to detect if bot is trapped, then walk to gate → open → step through.

export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

export interface Enclosure {
    bounds: Bounds;
    gates: Coord[];
    insideAnchor: Coord;
    outsideAnchor: Coord;
}

export const ENCLOSURES: Record<string, Enclosure> = {
    COW_FIELD: {
        bounds: { minX: 3242, maxX: 3265, minZ: 3255, maxZ: 3298 },
        gates: [{ x: 3253, z: 3270 }],
        insideAnchor: { x: 3253, z: 3273 },
        outsideAnchor: { x: 3253, z: 3267 },
    },
    CHICKEN_COOP: {
        bounds: { minX: 3230, maxX: 3235, minZ: 3290, maxZ: 3302 },
        gates: [{ x: 3236, z: 3295 }],
        insideAnchor: { x: 3233, z: 3295 },
        outsideAnchor: { x: 3238, z: 3295 },
    },
    WEST_FARM_PEN: {
        bounds: { minX: 3237, maxX: 3241, minZ: 3278, maxZ: 3292 },
        gates: [{ x: 3236, z: 3287 }, { x: 3236, z: 3285 }],
        insideAnchor: { x: 3239, z: 3287 },
        outsideAnchor: { x: 3233, z: 3287 },
    },
} as const;

/** Check if a position is inside an enclosure's bounds */
export function inBounds(pos: Coord, bounds: Bounds): boolean {
    return pos.x >= bounds.minX && pos.x <= bounds.maxX && pos.z >= bounds.minZ && pos.z <= bounds.maxZ;
}

/** Detect which enclosure (if any) a position is inside */
export function detectEnclosure(pos: Coord): Enclosure | null {
    for (const enc of Object.values(ENCLOSURES)) {
        if (inBounds(pos, enc.bounds)) return enc;
    }
    return null;
}
