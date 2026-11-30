// Emberfall Isle — deterministic randomness. One file, one job: a seeded RNG so the
// island, the screenshots and every replay of the same seed look the same.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A tiny 2D value-noise field for grass shading, built from the same seed.
import { WORLD_W, WORLD_H } from './config.js';

export function makeNoise(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const grid = [];
  const GW = 48;
  const GH = 32;
  for (let i = 0; i < GW * GH; i++) grid.push(rng());
  function at(ix, iy) {
    const x = ((ix % GW) + GW) % GW;
    const y = ((iy % GH) + GH) % GH;
    return grid[y * GW + x];
  }
  return function noise(x, y) {
    const gx = (x / WORLD_W) * GW;
    const gy = (y / WORLD_H) * GH;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(ix, iy);
    const b = at(ix + 1, iy);
    const c = at(ix, iy + 1);
    const d = at(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
