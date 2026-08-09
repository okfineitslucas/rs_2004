# Action Cookbook — Proven MCP Burst Patterns

Compact, copy-paste-ready patterns for `execute_code`. Every pattern tested in-game.
Grep this file before writing any MCP burst code.

## Navigation

### Walk to a Known Location
```typescript
await bot.walkTo(3092, 3245); // Draynor bank
// See game-data/locations.ts for all coordinates
// See game-data/routes.ts for multi-waypoint routes
```
**Gotchas**: Distances >30 tiles may need intermediate waypoints. Dark wizards at (3220,3220) kill below CB 20. Pathfinder goes through Lumbridge Castle walls — use south waypoints (z=3204).

### Open a Closed Gate/Door
```typescript
// [Open] = door IS CLOSED. [Close] = door IS OPEN.
const gate = sdk.findNearbyLoc(/gate/i);
if (gate && gate.options && gate.options.includes('Open')) {
  await bot.openDoor(/gate/i);
  await new Promise(r => setTimeout(r, 600));
}
```
**Gotchas**: Doors auto-close. Only match `/gate|door|fence/i` — broader patterns hit chests/cupboards. Check right before walking through, not minutes before.

### Cross Al-Kharid Toll Gate (10gp)
```typescript
// Approach from either side
await bot.walkTo(3269, 3227);
// Interact with gate — triggers toll dialog + auto-walks through
const gate = sdk.findNearbyLoc(/gate/i);
sdk.sendInteractLoc(gate.worldX, gate.worldZ, gate.id, 0);
await new Promise(r => setTimeout(r, 2000));
// Click through toll dialog
let s = sdk.getState();
while (s.dialog && s.dialog.isOpen) {
  await sdk.sendClickDialog(0);
  await new Promise(r => setTimeout(r, 800));
  s = sdk.getState();
}
// Wait for auto-walk through
await new Promise(r => setTimeout(r, 3000));
```
**Gotchas**: Costs 10gp each way. Don't send manual walk commands after — game auto-walks through. From east side: you end up at x=3267. From west: x=3269.

### Enclosure Detection (Am I Fenced In?)
```typescript
// Cow field bounds: x:3242-3265, z:3255-3298. Gate at (3253,3270).
const p = sdk.getState().player;
const inCowField = p.worldX >= 3242 && p.worldX <= 3265 && p.worldZ >= 3255 && p.worldZ <= 3298;
// See game-data/locations.ts ENCLOSURES for all fenced areas
```

### Enter/Exit Cow Field
```typescript
// To enter from south:
await bot.walkTo(3253, 3267); // outside gate
await bot.openDoor(/gate/i);
await new Promise(r => setTimeout(r, 600));
sdk.sendWalk(3253, 3273); // step inside
await new Promise(r => setTimeout(r, 2000));
```

## Combat

### Attack Loop (60s burst)
```typescript
const endTime = Date.now() + 60_000;
let kills = 0;
while (Date.now() < endTime) {
  await bot.dismissBlockingUI();
  if (sdk.getState().player.combat.inCombat) {
    await new Promise(r => setTimeout(r, 1500));
    continue;
  }
  const target = sdk.findNearbyNpc(/^cow$/i);
  if (target && !target.inCombat) {
    const r = await bot.attackNpc(target);
    if (r.success) kills++;
  } else {
    await new Promise(r => setTimeout(r, 1000));
  }
}
```
**Gotchas**: Use `/^cow$/i` not `/cow/i` (matches "cowhide"). Always check `!target.inCombat`. Always `dismissBlockingUI()` — level-ups block everything. `player.inCombat` is WRONG — use `player.combat.inCombat`.

### Switch Combat Style to Lowest Stat
```typescript
const s = sdk.getState();
const atk = s.skills[0].level, str = s.skills[2].level, def = s.skills[1].level;
const lowest = atk <= str && atk <= def ? 'Attack' : str <= def ? 'Strength' : 'Defence';
const styles = s.combatStyle.styles;
const idx = styles.findIndex(st => st.trainedSkill === lowest);
if (idx >= 0) sdk.sendSetCombatStyle(idx);
```
**Gotchas**: Style indices are WEAPON-DEPENDENT. Unarmed: 0=Atk,1=Str,2=Def. Scimitar: 0=Atk,1=Str,2=Ctrl,3=Def. NEVER hardcode — always read `combatStyle.styles[].trainedSkill`.

### Eat Food When Low HP
```typescript
const s = sdk.getState();
const hp = s.skills[3].currentLevel;
const maxHp = s.skills[3].level;
if (hp < maxHp * 0.4) {
  const food = sdk.findInventoryItem(/shrimp|trout|salmon|anchovies|beef|kebab/i);
  if (food) {
    const eatOpt = food.optionsWithIndex.find(o => /eat/i.test(o.text));
    if (eatOpt) await sdk.sendUseItem(food.slot, eatOpt.opIndex);
  }
}
```

## Inventory

### Bury Bones (Prayer XP)
```typescript
const bones = sdk.findInventoryItem(/bones/i);
if (bones) {
  const buryOpt = bones.optionsWithIndex.find(o => /bury/i.test(o.text));
  if (buryOpt) {
    await sdk.sendUseItem(bones.slot, buryOpt.opIndex);
    await new Promise(r => setTimeout(r, 1200));
  }
}
```
**Gotchas**: Must use `sendUseItem(slot, opIndex)` with the bury option. Default option (no opIndex) doesn't bury. Dismiss level-up dialogs between burials.

### Equip Item from Inventory
```typescript
const item = sdk.findInventoryItem(/mithril scimitar/i);
if (item) {
  const equipOpt = item.optionsWithIndex.find(o => /wield|wear|equip/i.test(o.text));
  if (equipOpt) await sdk.sendUseItem(item.slot, equipOpt.opIndex);
}
```

### Drop Items
```typescript
const item = sdk.findInventoryItem(/raw shrimp/i);
if (item) await sdk.sendDropItem(item.slot);
```

### Pick Up Ground Items
```typescript
const groundItems = sdk.getGroundItems();
const bones = groundItems.find(g => g.name === 'Bones' && g.distance <= 4);
if (bones) await bot.pickupItem(bones);
```

## Banking

### Deposit All Except Tools
```typescript
await bot.openBank();
await new Promise(r => setTimeout(r, 1000));
const inv = sdk.getState().inventory;
const KEEP = /coins|axe|pickaxe|net|tinderbox|talisman|scimitar/i;
for (let i = 0; i < inv.length; i++) {
  if (inv[i] && !KEEP.test(inv[i].name)) {
    await sdk.sendBankDeposit(i, -1); // -1 = all
    await new Promise(r => setTimeout(r, 300));
  }
}
await bot.closeBank();
```

### Withdraw Specific Items
```typescript
await bot.openBank();
await new Promise(r => setTimeout(r, 1000));
const bankItem = sdk.findBankItem(/steel sword/i);
if (bankItem) {
  await sdk.sendBankWithdraw(bankItem.slot, 1);
  await new Promise(r => setTimeout(r, 500));
}
await bot.closeBank();
```

## Shopping

### Buy From a Shop
```typescript
await bot.openShop(/shopkeeper/i);
await new Promise(r => setTimeout(r, 1000));
// Shop items are in slots. Find the item you want:
const s = sdk.getState();
const shopItems = s.shop?.items || [];
const item = shopItems.findIndex(i => i && /steel sword/i.test(i.name));
if (item >= 0) {
  await sdk.sendShopBuy(item, 1);
  await new Promise(r => setTimeout(r, 500));
}
await bot.closeShop();
```

### Sell to Shop
```typescript
await bot.openShop(/shopkeeper/i);
await new Promise(r => setTimeout(r, 1000));
await bot.sellToShop(/cow hide/i, -1); // -1 = all
await bot.closeShop();
```

## Skills

### Thieving (Pickpocket Loop)
```typescript
const endTime = Date.now() + 60_000;
let picks = 0;
while (Date.now() < endTime) {
  await bot.dismissBlockingUI();
  const man = sdk.findNearbyNpc(/^man$/i);
  if (man) {
    const pickOpt = man.optionsWithIndex.find(o => /pickpocket/i.test(o.text));
    if (pickOpt) {
      sdk.sendInteractNpc(man.index, pickOpt.opIndex);
      picks++;
      await new Promise(r => setTimeout(r, 1800));
    }
  } else {
    await new Promise(r => setTimeout(r, 1000));
  }
}
```

### State Check (Quick Status)
```typescript
const s = sdk.getState();
const inv = s.inventory.filter(i => i !== null);
const equip = s.equipment.filter(i => i !== null);
return `Pos:(${s.player.worldX},${s.player.worldZ}) HP:${s.skills[3].currentLevel}/${s.skills[3].level} Inv:${inv.length}/28 Equip:[${equip.map(i=>i.name).join(',')}] Coins:${inv.find(i=>i.name==='Coins')?.quantity||0}`;
```
**Gotchas**: Inventory has null slots — ALWAYS `.filter(i => i !== null)`. `skills[0]=Atk, [1]=Def, [2]=Str, [3]=HP, [5]=Prayer`.
