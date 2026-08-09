# Agility

## Gnome Stronghold Agility Course

**Location:** Start at (2474, 3436)
**XP per lap:** ~86.5 (at 10x = ~865 effective)
**Level 1→10:** ~14 laps (~1,154 XP needed)

### Obstacle Sequence (in order)

| # | Obstacle | Action | XP |
|---|----------|--------|----|
| 1 | Log balance | Walk-across | 7.5 |
| 2 | Obstacle net | Climb-over | 7.5 |
| 3 | Tree branch | Climb (up) | 5.0 |
| 4 | Balancing rope | Walk-on | 7.5 |
| 5 | Tree branch | Climb-down | 5.0 |
| 6 | Obstacle net | Climb-over | 7.5 |
| 7 | Obstacle pipe | Squeeze-through | 7.5 + 39 bonus |

### Script Pattern

```typescript
const COURSE_OBSTACLES = [
    { name: /log balance/i, option: /walk/i },
    { name: /obstacle net/i, option: /climb/i },
    { name: /tree branch/i, option: /^climb$/i },      // up
    { name: /balancing rope/i, option: /walk/i },
    { name: /tree branch/i, option: /climb-down/i },    // down
    { name: /obstacle net/i, option: /climb/i },
    { name: /obstacle pipe/i, option: /squeeze/i },
];

// Find obstacle by name, get matching option, interact
const loc = sdk.findNearbyLoc(obstacle.name);
const opt = loc.optionsWithIndex.find(o => obstacle.option.test(o.text));
await sdk.sendInteractLoc(loc.x, loc.z, loc.id, opt.opIndex);
```

### Tips
- Course is circular — pipe exit is near log balance start
- Wait for animation to finish between obstacles (~3-5s)
- Check Agility XP gain to confirm obstacle completion
- Dismiss level-up dialogs between obstacles
- Script: `bun scripts/agility/script.ts botname`
