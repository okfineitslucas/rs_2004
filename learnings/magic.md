# Magic

Combat magic training, auto-cast setup, and elemental staffs.

> **Provenance:** reverse-engineered Feb 2026 against the then-current SDK.
> The game-side mechanics (component IDs, packet validation, autocast bitfield)
> are engine behaviour and still hold. The SDK call names have since changed —
> `bot.castSpellOnNpc` is now `bot.castSpell`. Re-verify snippets against a live
> bot before trusting them in a long run.

## Auto-cast setup — all four steps are mandatory

This is the part that is not discoverable by guessing. Missing any one step
leaves auto-cast silently disabled: the bot melees instead, and nothing in the
game log says why.

```typescript
// 1. Re-equip the staff. This triggers if_settab(combat_staff_2, 0) server-side,
//    which registers the combat tab. Required after every login or reconnect.
await bot.equipItem(/staff/i);

// 2. Open the spell-selection interface (combat_staff_2:auto_choose)
await sdk.sendClickComponent(353);

// 3. Select the spell (see component table below)
await sdk.sendClickComponent(1830);   // ssb0 = Wind Strike

// 4. Enable the auto-cast toggle (combat_staff_2:auto_toggle).
//    THIS IS THE STEP EVERYONE MISSES.
await sdk.sendClickComponent(349);
```

**Why step 1 is required:** the server validates `isComponentVisible(com)` on
every `IF_BUTTON` packet — the component's root interface must be present in
`player.tabs[]`. Until re-equipping the staff sets the combat tab, steps 2–4 are
silently rejected. No error, no game message.

**Why step 4 is required:** `%attackstyle_magic` must equal `3`. Selecting a
spell sets bit 1 (value 2); the toggle sets bit 0 (value 1). Both are needed.

### Auto-cast is fragile

- **Cycling melee combat styles resets it.** `sendSetCombatStyle()` fires the
  `player_autocast_reset` proc. Never cycle styles while in magic mode.
- It does not survive reconnect. Re-run all four steps after any disconnect.

## Component IDs

Staff spell-select buttons, from `server/content/pack/interface.pack`:

| Component | Spell |
|---|---|
| 1830 | Wind Strike (`ssb0`) |
| 1831 | Water Strike (`ssb1`) |
| 1832 | Earth Strike (`ssb2`) |
| 1833 | Fire Strike (`ssb3`) |
| 1834–1845 | `ssb4`–`ssb15` — bolts, blasts, waves |

Manual cast targets (used with `bot.castSpell`):

| Component | Spell | | Component | Spell |
|---|---|---|---|---|
| 1152 | Wind Strike | | 1160 | Wind Bolt |
| 1154 | Water Strike | | 1163 | Water Bolt |
| 1156 | Earth Strike | | 1166 | Earth Bolt |
| 1158 | Fire Strike | | 1169 | Fire Bolt |

1172–1189 continue into blasts and waves.

## Manual casting

Works without any of the auto-cast setup. Slower per action, but reliable and
much easier to reason about in a loop.

```typescript
const target = sdk.findNearbyNpc(/dark wizard/i);
if (target) {
    const result = await bot.castSpell(target, 1152);  // Wind Strike
    if (!result.success) console.log(result.message);
}
```

## Elemental staffs

An equipped elemental staff supplies **unlimited runes of its element**. This
changes spell economics completely and is easy to get wrong in code.

- Wind Strike with a Staff of air costs **1 mind rune per cast** — nothing else.
  257 mind runes is 257 casts.
- Any "can I cast this?" check that counts only inventory runes will be wrong
  while a staff is equipped. Check `sdk.getState().equipment` for the staff and
  treat its element as unlimited.
- **Name matching:** `/^staff$/i` matches the plain *Staff* but **not** *Staff of
  air*. A regex that strict will equip the wrong item. Match `/staff/i` and then
  prefer an elemental variant explicitly.

## Shops and prices

| Item | Vendor | Location | Price |
|---|---|---|---|
| Staff of air | Zaff's Superior Staffs | (3202, 3434) Varrock | 1,500 gp |
| Mind rune | Aubury | (3253, 3401) Varrock | **6 gp** each |

Mind runes are 6 gp, not the 3 gp commonly assumed — budget accordingly.

Walking to Zaff reports "stuck" at (3201, 3433), one tile short, because of
furniture collision. That is close enough to interact; don't retry the walk.

## XP rates

Measured on this server's accelerated curve:

| Spell | XP per hit |
|---|---|
| Wind Strike | ~138 |
| Earth Strike | ~420 |

Magic 7 → 24 took 16 manual casts. Levels arrive fast; the binding constraint is
rune supply, not time. Plan the rune budget before the training run.

## Training loop notes

- Dark wizards at Draynor are the standard target — close to the bank and they
  drop runes, which partly funds the next run.
- Rune supply, not XP rate, is what ends a session. Cycling Earth Strike → Earth
  Bolt → Water Bolt → Fire Strike to burn whatever is in the bank works, but
  costs accuracy; a single spell with a matching staff is usually better.
