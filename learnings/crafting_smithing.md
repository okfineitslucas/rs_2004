# Crafting, Smithing & Interfaces

API patterns for non-dialog game interfaces (smithing, crafting, smelting).

## Item-on-Location (Furnace, Anvil, etc.)

```typescript
// Use item on a game object (e.g., ore on furnace, bar on anvil)
sdk.sendUseItemOnLoc(inventorySlot, locX, locZ, locId)

// Example: smelt copper ore at Al Kharid furnace
const ore = sdk.findInventoryItem(/copper ore/i);
const furnace = sdk.getState()?.nearbyLocs.find(l => /furnace/i.test(l.name));
await sdk.sendUseItemOnLoc(ore.slot, furnace.x, furnace.z, furnace.id);
```

## Non-Dialog Interfaces (Smithing Menu, etc.)

Some actions open a clickable interface (not a dialog):

```typescript
// Check if interface is open
state.interface?.isOpen       // true/false
state.interface?.interfaceId  // numeric ID

// Click an option in the interface
sdk.sendClickInterfaceOption(index)  // 0-based index
```

**Smithing flow:**
1. Use bar on anvil → smithing interface opens
2. `sdk.sendClickInterfaceOption(index)` → select what to make
3. Wait for XP gain / item to appear in inventory

## Smelting & Smithing Locations

| Location | Coords | Notes |
|----------|--------|-------|
| Al Kharid furnace | (3274, 3186) | Smelting ore → bars |
| Al Kharid anvil | (3290, 3179) | Smithing bars → items |
| SE Varrock Mine | (3285, 3365) | Copper/tin, safe, no scorpions |

## Crafting (Leather)

```typescript
// High-level leather crafting
await bot.craftLeather('gloves');  // Also: 'boots', 'body', etc.
```

**Full leather crafting loop:**
1. Get cowhides (kill cows or buy)
2. Walk to tanner Ellis at (3274, 3192) — **Talk-to dialog**, not Trade
3. Choose tanning option in dialog
4. Buy needle (1gp) + thread (4gp) from Dommik's at (3321, 3179)
5. Use `bot.craftLeather('gloves')` to craft

## Rock Prospecting (Mining)

```typescript
// Prospect a rock to determine ore type
const prospectOpt = rock.optionsWithIndex.find(o => /prospect/i.test(o.text));
await sdk.sendInteractLoc(rock.x, rock.z, rock.id, prospectOpt.opIndex);
await new Promise(r => setTimeout(r, 2000));

// Read game messages for result
const messages = sdk.getState()?.gameMessages;
// Look for: "This rock contains copper.", "This rock contains tin.", etc.
```

## Equipment Checking

```typescript
// Check equipped items
const weapon = sdk.findEquipmentItem(/iron scimitar/i);
if (!weapon) {
    // Need to equip or buy weapon
}

// Alternative via state
const equipped = state.equipment?.find(e => /scimitar/i.test(e.name));
```

## Spell IDs (for Magic)

| Spell | ID | Runes Required |
|-------|----|---------------|
| Wind Strike | 1152 | 1 Air, 1 Mind |
| Water Strike | 1154 | 1 Water, 1 Air, 1 Mind |
| Earth Strike | 1156 | 1 Earth, 1 Air, 1 Mind |
