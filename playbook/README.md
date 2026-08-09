# Playbook

Composable, agent-facing routines. This is the part of the repo that is
genuinely ours — upstream gives us the control surface, the playbook is what
turns it into behaviour.

**The goal:** one instruction at the start, hours of correct autonomous play,
low token cost throughout. The agent should reach for an existing play instead
of re-deriving the world from scratch in an MCP burst.

Each play is a piece of reasoning done once and then never again — not code
reuse for its own sake, but the compounding step that makes the next session
both cheaper and more capable. A play that still requires the agent to think
hard about the world before calling it has not finished being written.

Plays exist so the agent can spend its attention on the interesting parts:
where to go, what to try, what the character is actually here for. Automating
the boring middle is what buys room to play.

Nothing here should be so game-specific that the shape wouldn't transfer to a
different domain. Explore, encode, compose.

> **Status: contract defined, implementations pending.** Nothing here is built
> yet. The contract is written first, deliberately, so that plays are composable
> from the first one rather than retrofitted. The reference to port first is
> `archive/legacy-2026-02/scripts/skilling/combat_grind.ts`.

## Three tiers

| Tier | What it is | Example |
|---|---|---|
| **Primitives** | Upstream's SDK. Single actions. | `bot.attack(npc)`, `sdk.getState()` |
| **Plays** | One useful unit of work. Budgeted, resumable, reports a structured result. | `travel.to('draynor')`, `bank.stow(/ore/)`, `ensure.food(10)` |
| **Campaigns** | Goal-directed chains of plays that run for hours. | `campaign.levelTo('Mining', 60)` |

The agent's job is to pick a campaign or compose a few plays — not to write loops.

## The play contract

Every play is **both** an importable function and a CLI entry point. Same code,
two doors: the agent composes in TypeScript, a human runs it from a terminal.

```typescript
export interface PlayResult<T = {}> {
  ok: boolean;
  /** Why it stopped. Always populated — this is what makes a chain decidable. */
  reason: 'goal-met' | 'budget-spent' | 'blocked' | 'failed';
  /** One line, compact, for the agent to read. This is the token budget. */
  summary: string;
  /** Machine-readable facts the next play may branch on. */
  facts: T;
}

export interface Budget {
  /** Wall-clock ceiling. Every play takes one; no play runs unbounded. */
  ms: number;
  /** Give up after this many consecutive no-progress iterations. */
  stalls?: number;
}
```

### Rules every play follows

1. **Check state before acting.** A play is safe to run twice. `travel.to` on a
   bot that is already there returns `ok` immediately, having sent nothing.
2. **Take a budget, always return why you stopped.** `budget-spent` is a normal
   outcome, not a failure. A caller can then decide to extend, switch, or bail.
3. **Never swallow a failure.** No `.catch(() => {})`. If an action can fail, the
   loop notices and it lands in `reason`. Upstream now surfaces both silent
   failure modes — `reachable` on entities and `state.opFeedback.opRejectedCount`
   — so there is no excuse for a play that reports success while nothing happened.
4. **Report continuously, compactly.** A play running longer than a minute emits
   periodic progress with real numbers. One line, not a wall.
5. **Prefer heuristics over assumptions.** `ensure.*` plays make the world true
   rather than requiring the caller to have arranged it: `ensure.food(10)` checks
   inventory, then bank, then fishes if it must. That is what lets a campaign run
   unattended.

### Composition

Plays call plays. A campaign is a play that mostly calls other plays.

```typescript
const trip = await travel.to('draynor');
if (!trip.ok) return trip;                   // reason propagates, no guessing

const food = await ensure.food(10);
if (!food.ok) return food;

return combat.grind({ npc: /dark wizard/i, until: { level: ['Magic', 70] },
                      budget: { ms: 30 * 60_000 } });
```

The value is that the agent wrote nine lines and bought half an hour of play.

## Layout

```
playbook/
├── travel/     go somewhere, handling doors, gates, tolls, stuck recovery
├── bank/       stow, fetch, restock
├── ensure/     preconditions — food, equipment, runes, free slots
├── combat/     grind loops, target selection, retreat
├── skill/      gather/produce loops
└── campaign/   long-running goal chains built from the above
```

## Why not `scripts/`

The pre-fork repo had `scripts/`, and it decayed: 17 hardcoded single-purpose
folders, each a monolith with its own copy of the same walking and banking
logic, none composable, 3,826 lines of lab logs documenting the same bugs being
rediscovered. It is preserved in `archive/legacy-2026-02/scripts/`.

The difference here is the contract above — budgets, structured results, and
`ensure.*` preconditions — which is what makes plays chainable instead of
copy-pasteable.
