// Verified walking routes — import into scripts instead of hardcoding waypoints.
// All routes tested in-game. Segments are ~20-30 tiles apart.

export type Waypoint = { x: number; z: number };

// ============ Lumbridge Area ============

export const LUMBRIDGE_TO_WIZARDS_TOWER: Waypoint[] = [
    { x: 3222, z: 3218 }, // Lumbridge center
    { x: 3222, z: 3204 }, // South to avoid castle
    { x: 3200, z: 3204 }, // West, south of castle
    { x: 3170, z: 3215 }, // Continue west
    { x: 3150, z: 3220 }, // Continue west
    { x: 3130, z: 3210 }, // Past swamp
    { x: 3113, z: 3195 }, // South toward tower
    { x: 3109, z: 3168 }, // Tower entrance
];

export const WIZARDS_TOWER_TO_LUMBRIDGE: Waypoint[] = [
    { x: 3113, z: 3195 },
    { x: 3130, z: 3210 },
    { x: 3150, z: 3220 },
    { x: 3170, z: 3215 },
    { x: 3200, z: 3204 }, // South of castle
    { x: 3222, z: 3204 }, // South approach
    { x: 3222, z: 3218 },
];

// ============ Wizards' Tower <-> Varrock ============

export const WIZARDS_TOWER_TO_VARROCK: Waypoint[] = [
    { x: 3113, z: 3195 }, // Leave tower north
    { x: 3130, z: 3210 },
    { x: 3140, z: 3215 },
    { x: 3150, z: 3220 },
    { x: 3160, z: 3218 }, // Extra waypoint to avoid stuck spot
    { x: 3170, z: 3215 },
    { x: 3200, z: 3204 }, // South of Lumbridge castle
    { x: 3222, z: 3204 }, // South approach
    { x: 3222, z: 3218 }, // Lumbridge
    { x: 3230, z: 3240 }, // NE (north of dark wizards)
    { x: 3240, z: 3280 },
    { x: 3250, z: 3320 },
    { x: 3250, z: 3360 },
    { x: 3253, z: 3401 }, // Aubury's shop, Varrock
];

export const VARROCK_TO_WIZARDS_TOWER: Waypoint[] = [
    { x: 3250, z: 3360 },
    { x: 3250, z: 3320 },
    { x: 3240, z: 3280 },
    { x: 3240, z: 3245 }, // South along east bank (don't cross river here!)
    { x: 3243, z: 3210 }, // Near Lumbridge bridge approach
    { x: 3222, z: 3218 }, // Cross bridge to Lumbridge center (west side)
    { x: 3222, z: 3204 }, // South of castle
    { x: 3200, z: 3204 }, // West, south of castle
    { x: 3170, z: 3215 },
    { x: 3160, z: 3218 }, // Extra waypoint to avoid stuck spot
    { x: 3150, z: 3220 },
    { x: 3140, z: 3215 },
    { x: 3130, z: 3210 },
    { x: 3113, z: 3195 },
    { x: 3109, z: 3168 }, // Tower entrance
];

// ============ Lumbridge <-> Draynor ============

export const LUMBRIDGE_TO_DRAYNOR: Waypoint[] = [
    { x: 3222, z: 3218 },
    { x: 3180, z: 3240 }, // West, north of dark wizards
    { x: 3130, z: 3250 },
    { x: 3092, z: 3243 }, // Draynor bank
];

export const DRAYNOR_TO_LUMBRIDGE: Waypoint[] = [
    { x: 3130, z: 3250 },
    { x: 3180, z: 3240 },
    { x: 3222, z: 3218 },
];

// ============ Mining Routes ============

export const VARROCK_MINE_TO_WEST_BANK: Waypoint[] = [
    { x: 3270, z: 3380 },
    { x: 3250, z: 3395 },
    { x: 3230, z: 3410 },
    { x: 3210, z: 3425 },
    { x: 3185, z: 3436 }, // Varrock West Bank
];

export const VARROCK_WEST_BANK_TO_MINE: Waypoint[] = [
    { x: 3210, z: 3425 },
    { x: 3230, z: 3410 },
    { x: 3250, z: 3395 },
    { x: 3270, z: 3380 },
    { x: 3285, z: 3365 }, // SE Varrock Mine
];

// ============ Cow Field ============

export const LUMBRIDGE_TO_COW_FIELD: Waypoint[] = [
    { x: 3240, z: 3260 },
    { x: 3253, z: 3270 }, // Gate
    { x: 3253, z: 3290 }, // Field center
];

export const COW_FIELD_TO_DRAYNOR_BANK: Waypoint[] = [
    { x: 3230, z: 3270 }, // West, stay north of dark wizards
    { x: 3150, z: 3250 },
    { x: 3092, z: 3243 }, // Draynor bank
];
