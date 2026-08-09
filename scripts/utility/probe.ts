// Quick probe — check state and return it
import { runScript } from '../../sdk/runner';

await runScript(async ({ bot, sdk }) => {
  const state = sdk.getState();
  const p = state.player;
  return {
    pos: `${p.worldX},${p.worldZ}`,
    npcs: state.nearbyNpcs.slice(0, 10).map(n =>
      `${n.name} Lvl${n.combatLevel} d=${n.distance} [${n.options.join(',')}]`
    ),
    inv: state.inventory.map(i => `${i.name} x${i.quantity}`),
  };
}, { botName: process.argv[2], timeout: 10_000 });
