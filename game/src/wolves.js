// Emberfall Isle — the threat. One file, one job: wolves. They prowl in at night,
// chase the survivor, bite, shy away from campfire light, and flee at dawn.
import { WORLD_W, WORLD_H, WOLF_SPEED, WOLF_HEALTH, WOLF_BITE, CAMPFIRE_LIGHT } from './config.js';
import { onLand } from './world.js';

export function createWolf(x, y) {
  return {
    x, y,
    health: WOLF_HEALTH,
    biteCooldown: 0,
    howl: 0, // howl animation timer
    flash: 0, // hit flash timer
    phase: Math.random() * Math.PI * 2, // gait phase (visual only)
  };
}

// Spawn the night's pack at the island's edge, away from the player.
export function spawnNightPack(day, player, rng) {
  const pack = [];
  const count = Math.min(1 + day, 5);
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const edge = rng() < 0.5 ? 120 : WORLD_W - 120;
    const x = Math.max(120, Math.min(WORLD_W - 120, edge + Math.cos(angle) * 160));
    const y = Math.max(120, Math.min(WORLD_H - 120, 120 + rng() * (WORLD_H - 240)));
    if (Math.hypot(x - player.x, y - player.y) < 500) continue;
    const wolf = createWolf(x, y);
    wolf.howl = 1.2;
    pack.push(wolf);
  }
  return pack;
}

export function updateWolves(wolves, dt, player, fires, shelteredSpot) {
  for (const wolf of wolves) {
    if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.howl > 0) wolf.howl -= dt;
    wolf.phase += dt * 9;

    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;

    // A lit campfire holds wolves at bay: they circle just outside its light.
    let repelled = false;
    for (const fire of fires) {
      const fd = Math.hypot(fire.x - wolf.x, fire.y - wolf.y);
      if (fd < CAMPFIRE_LIGHT + 30 && dist < CAMPFIRE_LIGHT + 60) {
        repelled = true;
        const fx = (wolf.x - fire.x) / (fd || 1);
        const fy = (wolf.y - fire.y) / (fd || 1);
        wolf.x += fx * WOLF_SPEED * 0.7 * dt;
        wolf.y += fy * WOLF_SPEED * 0.7 * dt;
        break;
      }
    }
    if (repelled) continue;

    if (dist > 26) {
      wolf.x += (dx / dist) * WOLF_SPEED * dt;
      wolf.y += (dy / dist) * WOLF_SPEED * dt;
    } else if (wolf.biteCooldown <= 0) {
      wolf.biteCooldown = 1.1;
      player.health = Math.max(0, player.health - WOLF_BITE);
      player.hurtFlash = 0.5;
      return { type: 'bite', wolf };
    }
    if (!onLand(wolf.x, wolf.y)) {
      wolf.x = Math.max(100, Math.min(WORLD_W - 100, wolf.x));
      wolf.y = Math.max(100, Math.min(WORLD_H - 100, wolf.y));
    }
  }
  return null;
}

// A swing that lands on a wolf. Returns 'slain' when it dies.
export function hitWolf(wolf, damage) {
  wolf.health -= damage;
  wolf.flash = 0.25;
  // Knockback away from the player.
  return wolf.health <= 0 ? 'slain' : 'hit';
}

export function knockWolf(wolf, fromX, fromY, power) {
  const dx = wolf.x - fromX;
  const dy = wolf.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  wolf.x += (dx / d) * power;
  wolf.y += (dy / d) * power;
}
