// Emberfall Isle — the island itself. One file, one job: generate the world (trees,
// rocks, berry bushes, shore) from the seed, and answer "what is near this point".
import { WORLD_W, WORLD_H, WORLD_SEED, TREE_HITS, ROCK_HITS } from './config.js';
import { mulberry32, range, makeNoise } from './random.js';

const SHORE = 90; // sand band around the island edge; outside it is water

export function generateWorld() {
  const rng = mulberry32(WORLD_SEED);
  const noise = makeNoise(WORLD_SEED);
  const trees = [];
  const rocks = [];
  const bushes = [];
  const flowers = [];

  function scatter(count, minGap, place) {
    let made = 0;
    let tries = 0;
    while (made < count && tries < count * 40) {
      tries++;
      const x = range(rng, SHORE + 40, WORLD_W - SHORE - 40);
      const y = range(rng, SHORE + 40, WORLD_H - SHORE - 40);
      // Keep the landing clearing open so the player starts somewhere safe.
      if (Math.hypot(x - WORLD_W / 2, y - WORLD_H / 2) < 150) continue;
      let ok = true;
      for (const t of trees) if (Math.hypot(t.x - x, t.y - y) < minGap) { ok = false; break; }
      if (ok) for (const r of rocks) if (Math.hypot(r.x - x, r.y - y) < minGap) { ok = false; break; }
      if (ok) for (const b of bushes) if (Math.hypot(b.x - x, b.y - y) < minGap) { ok = false; break; }
      if (!ok) continue;
      place(x, y);
      made++;
    }
  }

  scatter(64, 46, (x, y) => trees.push({ kind: 'tree', x, y, hits: TREE_HITS, maxHits: TREE_HITS, sway: rng() * Math.PI * 2 }));
  scatter(30, 52, (x, y) => rocks.push({ kind: 'rock', x, y, hits: ROCK_HITS, maxHits: ROCK_HITS, size: range(rng, 16, 26) }));
  scatter(26, 50, (x, y) => bushes.push({ kind: 'bush', x, y, food: 3, regrow: 0 }));
  for (let i = 0; i < 90; i++) {
    flowers.push({
      x: range(rng, SHORE + 20, WORLD_W - SHORE - 20),
      y: range(rng, SHORE + 20, WORLD_H - SHORE - 20),
      color: ['#e86a92', '#ffd166', '#f4f1de', '#c77dff'][Math.floor(rng() * 4)],
    });
  }

  return { trees, rocks, bushes, flowers, noise, shore: SHORE };
}

// The nearest gatherable node within reach of (x, y), or null.
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const consider = (node) => {
    if (node.hits !== undefined && node.hits <= 0) return;
    if (node.food !== undefined && node.food <= 0) return;
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestD) { bestD = d; best = node; }
  };
  for (const t of world.trees) consider(t);
  for (const r of world.rocks) consider(r);
  for (const b of world.bushes) consider(b);
  return best;
}

// True when the point is on walkable land (inside the sand, out of the water).
export function onLand(x, y) {
  return x > SHORE - 10 && x < WORLD_W - SHORE + 10 && y > SHORE - 10 && y < WORLD_H - SHORE + 10;
}
