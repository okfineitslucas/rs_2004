# Banking

Successful patterns for bank interactions.

## Opening the Bank


```typescript
// Open bank (finds banker NPC or booth automatically)
const openResult = await ctx.bot.openBank();
if (!openResult.success) {
    console.log(`Failed to open bank: ${openResult.message}`);
}

// Deposit item by name
const depositResult = await ctx.bot.depositItem(/coins/i);  // deposits all
const depositResult = await ctx.bot.depositItem(/sword/i, 1);  // deposits 1

// Withdraw item by bank slot
const withdrawResult = await ctx.bot.withdrawItem(0);  // withdraws 1 from slot 0
const withdrawResult = await ctx.bot.withdrawItem(0, -1);  // withdraws all from slot 0

// Close bank
await ctx.bot.closeBank();
```



## Depositing Items

```typescript
// Deposit specific item
const ore = ctx.sdk.getState()?.inventory.find(i => /ore$/i.test(i.name));
if (ore) {
    await ctx.sdk.sendBankDeposit(ore.slot, ore.count);
    await new Promise(r => setTimeout(r, 200));
}

// Deposit all of a type
const ores = ctx.sdk.getState()?.inventory.filter(i => /ore$/i.test(i.name)) ?? [];
for (const ore of ores) {
    await ctx.sdk.sendBankDeposit(ore.slot, ore.count);
    await new Promise(r => setTimeout(r, 200));
}
```

## Deposit All of an Item

Use `-1` as the quantity to deposit all of an item type. 

```typescript
// High-level (recommended)
await ctx.bot.depositItem(/bones/i, -1);  // Deposits ALL bones (even if in 5 separate slots)
await ctx.bot.depositItem(/coins/i, -1);  // Deposits ALL coins (stacked)

// Low-level
await ctx.sdk.sendBankDeposit(slot, -1);  // Deposits ALL items of that type from ANY slot
```


## Withdrawing Items

```typescript
// bankSlot is the position in the bank, not inventory
await ctx.sdk.sendBankWithdraw(bankSlot, count);
```

## Closing the Bank

```typescript
// High-level (recommended)
await ctx.bot.closeBank();

// Low-level (works for any modal interface)
await ctx.sdk.sendCloseModal();
await new Promise(r => setTimeout(r, 500));
```

## Bank Locations (THERE IS NOT BANK IN LUMBRIDGE in 2004scape)

| Bank | Coordinates | Notes |
|------|-------------|-------|
| Varrock West | (3185, 3436) | Close to GE |
| Draynor | (3092, 3245) | Ground floor |
| Al Kharid | (3269, 3167) | Requires toll or quest |
... others

## Full Banking Loop Pattern

```typescript
async function bankTrip(ctx, itemPattern, bankCoords, returnCoords) {
    // Walk to bank
    await ctx.bot.walkTo(bankCoords.x, bankCoords.z);

    // Open bank (automatically finds banker/booth)
    const openResult = await ctx.bot.openBank();
    if (!openResult.success) {
        console.log(`Failed to open bank: ${openResult.message}`);
        return;
    }

    // Deposit all items matching pattern (one call deposits ALL, even non-stackable)
    await ctx.bot.depositItem(itemPattern, -1);

    // Close bank and return
    await ctx.bot.closeBank();
    await ctx.bot.walkTo(returnCoords.x, returnCoords.z);
}
```


## SDK Banking Quirks

- **`state.bankOpen` is undefined** — don't use `waitForCondition(s => s.bankOpen)`. Bank opens as a modal interface (id 5292). Use `bot.openBank()` instead of raw SDK calls.
- **`state.bank.items` NOW WORKS** — Fixed in Session 3. `openBank()` now waits for `bank.items.length > 0` after interface opens. Bank contents fully readable.
- **`bot.withdrawItemByName(pattern, amount)`** — Finds item by name in bank, withdraws from correct slot. Works reliably. NOTE: `bot.withdrawItem(slot, qty)` takes a SLOT NUMBER, not a regex! Use `withdrawItemByName` for name-based withdrawals.
- **Bank CLI (`bank.ts`) requires being at the bank** — `bot.openBank()` finds nearby booth/banker, so you must walk there first. The script won't walk for you.
- **`sendBankDeposit` with stacked items** — depositing quantity > 1 from a stack may only deposit 1. Use `bot.depositItem(pattern, -1)` (high-level) which handles this correctly.
- **`bot.openBank()`** — finds nearest banker NPC or booth, walks to it, interacts, waits for bank modal AND item data to populate. Most reliable method.

## Bank Helpers (sdk/bank-helpers.ts)

Shared utilities for mid-script bank runs:

```typescript
import { bankRun, findNearestBank } from '../sdk/bank-helpers';

// THE banking pattern: depositAll + withdraw fixed amount
await bankRun(ctx, {
  bank: 'draynor',
  depositAll: true,                              // Dump EVERYTHING first
  withdraw: [{ name: /shrimp/i, amount: 10 }],  // Restock fixed amount (leaves 18 slots for loot)
});

// Selective deposit (less common):
await bankRun(ctx, {
  bank: 'draynor',
  deposit: [/rune/i, /bone/i],                  // Only deposit matching items
  withdraw: [{ name: /shrimp/i, amount: 10 }],
});

// Available banks: draynor, varrock-west, varrock-east, al-kharid, falador-east, falador-west
const nearest = findNearestBank(ctx);  // { name, coord, distance }
```

## Withdrawal Amount Mapping
Webclient only supports exact amounts: **1, 5, 10, all(-1)**. Other amounts get mapped:
- 2-4 → withdraws 5
- 6-9 → withdraws 10
- \>10 → withdraws all
- Use `amount: 10` for "some" and `amount: -1` for "all". Don't use arbitrary numbers.

## Bank CLI (scripts/utility/bank.ts)

```bash
bun scripts/utility/bank.ts <bot> list              # List all items
bun scripts/utility/bank.ts <bot> scan              # List + auto-update bank.md
bun scripts/utility/bank.ts <bot> search "rune"     # Search
bun scripts/utility/bank.ts <bot> withdraw "net" 1  # Withdraw by name
bun scripts/utility/bank.ts <bot> deposit "rune"    # Deposit matching items
bun scripts/utility/bank.ts <bot> deposit-all       # Deposit everything
bun scripts/utility/bank.ts <bot> swap "axe" "net"  # Clear inv + withdraw listed
```

### Key Learnings from Cowhide Banking
1. **Gate exit threshold**: Use `z < 3268` not `z < 3265` for cow field
2. **Always open gate first**: `openDoor(/gate/i)` before walking through
3. **Use sendWalk for gate traversal**: More reliable than pathfinder
4. **Banking works at Varrock West**: (3185, 3436) confirmed working
