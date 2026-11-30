// Emberfall Isle — the survivor. One file, one job: the player's body, movement,
// gathering swings and eating. It knows nothing about wolves or the day cycle.
import {
  WORLD_W, WORLD_H, PLAYER_SPEED, PLAYER_RADIUS, GATHER_RANGE, ATTACK_RANGE,
  HUNGER_DRAIN, STARVE_DAMAGE, EAT_HUNGER, WOLF_MEAT,
} from './config.js';
import { nearestNode, onLand } from './world.js';

export function createPlayer() {
  return {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    facing: 1, // -1 left, 1 right
    moving: false,
    swing: 0, // swing animation timer, seconds left
    swingKind: null,
    health: 100,
    hunger: 100,
    wood: 0,
    stone: 0,
    food: 2, // a couple of berries in the pocket at the start
    hasSpear: false,
    wolvesBeaten: 0,
    gathered: 0,
    hurtFlash: 0,
  };
}

export function movePlayer(player, input, dt, world) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  player.moving = dx !== 0 || dy !== 0;
  if (!player.moving) return;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
  const nx = player.x + dx * PLAYER_SPEED * dt;
  const ny = player.y + dy * PLAYER_SPEED * dt;
  // Trees and rocks block the player; bushes do not.
  const blocked = (x, y) => {
    if (!onLand(x, y)) return true;
    for (const t of world.trees) {
      if (t.hits > 0 && Math.hypot(t.x - x, t.y - y) < 26) return true;
    }
    for (const r of world.rocks) {
      if (r.hits > 0 && Math.hypot(r.x - x, r.y - y) < (r.size || 20) + 8) return true;
    }
    return false;
  };
  if (!blocked(nx, player.y)) player.x = nx;
  if (!blocked(player.x, ny)) player.y = ny;
  player.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_W - PLAYER_RADIUS, player.x));
  player.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_H - PLAYER_RADIUS, player.y));
}

// One click: swing at the nearest node in reach, or at a wolf, or at thin air.
export function playerAction(player, world, wolves, mx, my, sfx) {
  if (player.swing > 0) return null;
  player.swing = 0.32;
  const wx = mx;
  const wy = my;
  // A wolf in attack range takes the hit first.
  let wolf = null;
  let wolfD = ATTACK_RANGE;
  for (const w of wolves) {
    const d = Math.hypot(w.x - wx, w.y - wy);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf) {
    player.swingKind = 'attack';
    return { type: 'attack', wolf };
  }
  const node = nearestNode(world, wx, wy, GATHER_RANGE);
  if (node) {
    player.swingKind = node.kind === 'tree' ? 'chop' : node.kind === 'rock' ? 'mine' : 'pick';
    return { type: 'gather', node };
  }
  player.swingKind = 'attack';
  return { type: 'whiff' };
}

// Apply the result of a swing that landed on a node. Returns a toast string or null.
export function applyGather(player, node, sfx) {
  if (node.kind === 'tree') {
    node.hits -= 1;
    player.wood += 1;
    player.gathered += 1;
    sfx('chop');
    return node.hits > 0 ? '+1 🪵 Wood' : '+1 🪵 Wood — tree felled!';
  }
  if (node.kind === 'rock') {
    node.hits -= 1;
    player.stone += 1;
    player.gathered += 1;
    sfx('mine');
    return node.hits > 0 ? '+1 🪨 Stone' : '+1 🪨 Stone — rock cleared!';
  }
  node.food = 0;
  node.regrow = 30;
  player.food += 3;
  player.gathered += 1;
  sfx('pick');
  return '+3 🫐 Berries';
}

export function eatFood(player, sfx) {
  if (player.food <= 0) return 'No food — pick berries from a bush!';
  if (player.hunger >= 100) return 'Already full.';
  player.food -= 1;
  player.hunger = Math.min(100, player.hunger + EAT_HUNGER);
  sfx('eat');
  return 'Ate berries — yum. (+30 hunger)';
}

// Hunger ticks every frame; starvation hurts. Healing auras call this with a rate.
export function tickVitals(player, dt, healRate, sheltered) {
  const drain = sheltered ? HUNGER_DRAIN * 0.5 : HUNGER_DRAIN;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - STARVE_DAMAGE * dt);
  }
  if (healRate > 0 && player.health > 0) {
    player.health = Math.min(100, player.health + healRate * dt);
  }
  if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);
  if (player.hurtFlash > 0) player.hurtFlash = Math.max(0, player.hurtFlash - dt);
}

export function addWolfMeat(player) {
  player.food += WOLF_MEAT;
  player.wolvesBeaten += 1;
}
