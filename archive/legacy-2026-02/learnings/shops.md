# Shops & Selling

Successful patterns for shop interactions and selling items.

## CRITICAL: General Store Pricing (Major Discovery!)

**General stores pay 0 GP when overstocked!**

This was discovered the hard way after selling 40+ cowhides for 0 GP total. General stores have dynamic pricing based on stock levels:

| Stock Level | Price You Get |
|-------------|---------------|
| 0 (depleted) | Best price |
| Normal | Fair price |
| Overstocked | ~0 GP! |

### Implication for Money-Making

Cowhides are worth ~100 GP each normally, but the Lumbridge general store pays **0 GP** because it's completely overstocked (likely from other bots selling there).

**Solutions:**
1. Find specialized shops (tanner, leather worker)
2. Sell items the store actually needs (depleted stock)
3. Use different money-making methods (mining, fishing sell for more)

## Shop Locations

| Shop | Location | Coordinates | What They Sell |
|------|----------|-------------|----------------|
| Lumbridge General Store | Lumbridge | (3212, 3247) | Basic supplies, tools |
| Varrock Sword Shop | Varrock | (3204, 3417) | Bronze to steel swords |
| Bob's Axes | Lumbridge | (3230, 3203) | Axes (bronze 16gp), Pickaxes (bronze 1gp) |
| Gerrant's Fishy Business | Port Sarim | (3014, 3224) | Small fishing net (5gp), fishing gear |

## Opening a Shop

```typescript
// Find shopkeeper
const shopkeeper = ctx.sdk.getState()?.nearbyNpcs.find(n => /shopkeeper/i.test(n.name));
if (!shopkeeper) return;

// Find Trade option
const tradeOpt = shopkeeper.optionsWithIndex.find(o => /trade/i.test(o.text));
if (tradeOpt) {
    await ctx.sdk.sendInteractNpc(shopkeeper.index, tradeOpt.opIndex);
}

// Wait for shop interface
for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 500));
    if (ctx.sdk.getState()?.shop?.isOpen) {
        console.log('Shop opened!');
        break;
    }
}
```

## Selling Items

```typescript
// Shop must be open first
if (!ctx.sdk.getState()?.shop?.isOpen) {
    console.log('Shop not open!');
    return;
}

// Find item to sell in inventory
const item = ctx.sdk.getState()?.inventory.find(i => /cowhide/i.test(i.name));
if (item) {
    // Sell item (slot, quantity)
    await ctx.sdk.sendShopSell(item.slot, item.count);
    await new Promise(r => setTimeout(r, 200));
}
```

## Buying Items

```typescript
// Find item in shop stock
const shopItem = ctx.sdk.getState()?.shop?.shopItems?.find(i => /sword/i.test(i.name));
if (shopItem && shopItem.count > 0) {
    await ctx.sdk.sendShopBuy(shopItem.slot, 1);
    await new Promise(r => setTimeout(r, 200));
}
```

## Money-Making Alternatives

Since general stores are unreliable for selling, consider:

| Method | GP/Hour (approx) | Requirements |
|--------|------------------|--------------|
| Pickpocketing men | ~50-100 GP | Thieving 1+ |
| Mining copper/tin | Variable | Mining 1+, pickaxe |
| Fishing shrimp | Variable | Fishing 1+, net |

Combat drops (bones, hides) are only valuable if you can find a specialized buyer or player to trade with.

## Lowe's Archery Emporium (Varrock)

**Location:** (3233, 3421) — east side of Varrock square

| Item | Stock | Price |
|------|-------|-------|
| Bronze arrow | 2000 | 1gp |
| Iron arrow | 1500 | 3gp |
| Steel arrow | 1000 | 12gp |
| Bolt | 1500 | 3gp |
| Shortbow | 4 | 50gp |
| Longbow | 4 | 80gp |
| Oak shortbow | 2 | 100gp |
| Oak longbow | 2 | 160gp |
| Crossbow | 2 | 70gp |

**Trade option is opIndex 3** (not 1). Use `optionsWithIndex` to find the correct index.

## High-Level Shop API (BotActions)

```typescript
// Full buy/sell cycle using high-level methods
await bot.openShop(/shopkeeper/i);   // Walks to NPC, opens shop
await bot.sellToShop(/cowhide/i, 5); // Sell 5 cowhides
await bot.buyFromShop(/iron scimitar/i, 1); // Buy 1 iron scimitar
await bot.closeShop();               // Close shop interface
```

## More Shop Locations

| Shop | Location | Coordinates | Key Items |
|------|----------|-------------|-----------|
| Zeke's Scimitar Shop | Al Kharid | (3287, 3186) | Iron scimitar (112gp) |
| Dommik's Crafting | Al Kharid | (3321, 3179) | Needle (1gp), Thread (4gp) |
| Tanner (Ellis) | Al Kharid | (3274, 3192) | Dialog-based, not Trade! Talk to tan hides |
| Aubury's Rune Shop | Varrock | (3253, 3401) | Runes, also Teleport to essence mine |
| Al Kharid Gen Store | Al Kharid | (3315, 3178) | Basic supplies |

**Note:** Ellis the tanner uses Talk-to dialog, NOT a Trade interface. Choose "tan" options in the dialog.

## Shop Interaction Tips

- Trade option index varies by NPC — always use `optionsWithIndex.find(o => /trade/i.test(o.text))` to get the correct `opIndex`
- `sendShopBuy(slot, qty)` — buying qty 10 buys 10 items per call
- Wait for shop to open with a polling loop (check `sdk.getState().shop?.isOpen`)
- Some NPCs (kebab seller Karim, tanner Ellis) use dialog instead of shop interface — Talk-to, then click through dialog options
