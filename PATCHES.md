# Divergence from upstream

This repo is a fork of [MaxBittker/rs-sdk](https://github.com/MaxBittker/rs-sdk).
Everything not listed here should be identical to upstream, and every entry
below is a deliberate choice we re-check after each upstream merge.

**Keep this file honest.** It is the checklist that makes `git merge upstream/main`
a ten-minute job instead of an archaeology project. If you diverge from upstream
and don't record it here, the next merge will silently revert you.

---

## Current divergences

### 1. `bots/*/` is tracked in git

**Upstream:** `.gitignore` contains `bots/*/` and `!bots/_template/`.
**Here:** those two lines are removed.

Upstream is public, so committing `bot.env` would leak credentials. This repo is
private, and bot state — `bot.env`, `lab_log.md`, `bank.md` — is the continuity
that lets a character be picked up months later by a different model. That
continuity is the whole point of the project, so it lives in git.

*On merge:* if upstream touches `.gitignore`, confirm `bots/*/` did not come back.

### 2. `game-data/locations.ts`

A directory upstream does not have. Carries verified world coordinates (banks,
shops, training spots, fishing/mining sites) and an `ENCLOSURES` model with
bounds, gate coordinates and inside/outside anchors for fenced areas.

Upstream's generated `wiki/` supersedes our old item/NPC/shop notes, but its
`## Locations` sections are frequently empty — `wiki/npcs/cow.md` has no
coordinates at all. Until the generator emits spawn coordinates, this file stays.

*On merge:* if `wiki/` starts emitting coordinates, fold `locations.ts` into it
and delete this entry.

### 3. `playbook/`

A directory upstream does not have, and the main reason this fork exists.
Upstream provides the control surface (`bot.*`, `sdk.*`); the playbook is the
composable layer above it — budgeted, resumable routines that return structured
results so they can be chained into hours of autonomous play from one
instruction. See `playbook/README.md` for the contract.

Upstream deliberately removed its own `scripts/` directory and puts per-bot
scripts in `bots/<name>/`. We keep both: `bots/<name>/` for character-specific
one-offs, `playbook/` for anything reusable across characters.

*On merge:* never conflicts. But if upstream introduces its own shared-routine
layer, reconcile rather than maintaining two.

### 4. `tsconfig.json` include/exclude

Added `game-data/**/*.ts` and `playbook/**/*.ts` to `include` so our own live
code is typechecked, and `archive` to `exclude` because pre-fork code does not
compile against the current SDK.

*On merge:* upstream edits this file occasionally. Keep our four additions.

### 5. `archive/legacy-2026-02/`

Read-only history from the pre-fork era: 15 agent sessions, Feb 6–21 2026. Not
executable, not maintained, excluded from typecheck. Kept because the narrative
and the route data in it are still useful to read.

*On merge:* never conflicts. Ignore.

---

## Upstream sync

```bash
git fetch upstream
git log --oneline HEAD..upstream/main        # what's new
git merge upstream/main                       # then re-check every entry above
```

Our history descends from `upstream/main`, so merges are ordinary merges — no
`--allow-unrelated-histories`, no cherry-pick chains.

The pre-fork era is preserved at the `legacy-snapshot` tag. Anything deleted
during the rebuild is still reachable there:

```bash
git show legacy-snapshot:scripts/skilling/combat_grind.ts
git checkout legacy-snapshot -- <path>
```

## Known upstream drift, unported

Legacy scripts were written against the Feb 2026 SDK and do **not** compile
against current upstream. Renames observed so far:

| Legacy call | Current |
|---|---|
| `bot.attackNpc(target)` | `bot.attack(target)` |
| `bot.castSpellOnNpc(target, spell)` | `bot.castSpell(target, spell)` |

These are not mechanical renames — the surrounding result contracts changed too
(`reachable`, `opFeedback`). Legacy scripts are archived rather than ported so
that nothing in a live directory is quietly broken. Port them one at a time,
against a running bot, and only once each is verified.
