// Emberfall Isle — everything you see. One file, one job: draw the island, the
// survivor, the wolves, the firelight and the night, and keep the HUD in step.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_FRACTION, CAMPFIRE_LIGHT, WOLF_HEALTH } from './config.js';

// One offscreen canvas for the night's darkness, reused every frame.
let lightCanvas = null;
function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  return lightCanvas;
}

// How dark the night is at each moment of the day: 0 in daylight, 1 at deep night.
export function nightFactor(timeOfDay) {
  const duskStart = DAY_FRACTION - 0.08;
  const dawnEnd = 1 - 0.04;
  if (timeOfDay < duskStart) return 0;
  if (timeOfDay < DAY_FRACTION) return (timeOfDay - duskStart) / 0.08;
  if (timeOfDay < dawnEnd) return 1;
  return 1 - (timeOfDay - dawnEnd) / 0.04;
}

export function timeLabel(day, timeOfDay) {
  if (timeOfDay < 0.2) return `☀️ Day ${day} — Morning`;
  if (timeOfDay < 0.45) return `☀️ Day ${day} — Midday`;
  if (timeOfDay < DAY_FRACTION - 0.08) return `🌇 Day ${day} — Afternoon`;
  if (timeOfDay < DAY_FRACTION) return `🌆 Day ${day} — Dusk`;
  if (timeOfDay < 0.82) return `🌙 Night ${day} — Wolves prowl`;
  return `🌙 Night ${day} — Almost dawn`;
}

export function createCamera() {
  return { x: WORLD_W / 2 - VIEW_W / 2, y: WORLD_H / 2 - VIEW_H / 2 };
}

export function followCamera(camera, px, py) {
  camera.x = Math.max(0, Math.min(WORLD_W - VIEW_W, px - VIEW_W / 2));
  camera.y = Math.max(0, Math.min(WORLD_H - VIEW_H, py - VIEW_H / 2));
}

export function drawWorld(ctx, game, now) {
  const { world, camera, player, wolves, structures, particles, timeOfDay } = game;
  const night = nightFactor(timeOfDay);
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // Water around the island.
  ctx.fillStyle = '#1d4e6b';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const waterWave = Math.sin(now * 0.7) * 3;
  ctx.fillStyle = '#2a6a8f';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(((i * 317 + now * 12) % (VIEW_W + 200)) - 100, 40 + i * 130 + waterWave, 60, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(-camera.x, -camera.y);

  // Sand ring, then grass with noise shading.
  ctx.fillStyle = '#d9c27a';
  ctx.fillRect(world.shore - 70, world.shore - 70, WORLD_W - 2 * world.shore + 140, WORLD_H - 2 * world.shore + 140);
  ctx.fillStyle = '#4a7c3a';
  ctx.fillRect(world.shore, world.shore, WORLD_W - 2 * world.shore, WORLD_H - 2 * world.shore);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  const step = 64;
  for (let gx = world.shore; gx < WORLD_W - world.shore; gx += step) {
    for (let gy = world.shore; gy < WORLD_H - world.shore; gy += step) {
      const n = world.noise(gx + step / 2, gy + step / 2);
      if (n > 0.62) ctx.fillRect(gx, gy, step, step);
    }
  }
  ctx.fillStyle = 'rgba(255,255,200,0.06)';
  for (let gx = world.shore; gx < WORLD_W - world.shore; gx += step) {
    for (let gy = world.shore; gy < WORLD_H - world.shore; gy += step) {
      const n = world.noise(gx + 31, gy + 17);
      if (n < 0.38) ctx.fillRect(gx, gy, step, step);
    }
  }
  // Flowers.
  for (const f of world.flowers) {
    if (!inView(f, camera)) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Berry bushes.
  for (const b of world.bushes) {
    if (!inView(b, camera)) continue;
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f8f3f';
    ctx.beginPath();
    ctx.arc(b.x - 6, b.y - 5, 13, 0, Math.PI * 2);
    ctx.fill();
    if (b.food > 0) {
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.arc(b.x - 8, b.y + 2, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x + 4, b.y - 6, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x + 8, b.y + 6, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Rocks.
  for (const r of world.rocks) {
    if (!inView(r, camera)) continue;
    const s = r.size || 20;
    ctx.fillStyle = r.hits > 0 ? '#8d99ae' : '#6c757d';
    ctx.beginPath();
    ctx.moveTo(r.x - s, r.y + s * 0.6);
    ctx.lineTo(r.x - s * 0.5, r.y - s * 0.8);
    ctx.lineTo(r.x + s * 0.7, r.y - s * 0.6);
    ctx.lineTo(r.x + s, r.y + s * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(r.x - s * 0.5, r.y - s * 0.8);
    ctx.lineTo(r.x + s * 0.2, r.y - s * 0.7);
    ctx.lineTo(r.x - s * 0.1, r.y - s * 0.1);
    ctx.closePath();
    ctx.fill();
    if (r.hits > 0 && r.hits < r.maxHits) drawCracks(ctx, r.x, r.y, r.maxHits - r.hits);
  }

  // Trees, sorted so nearer ones draw over farther ones.
  const trees = world.trees.filter((t) => inView(t, camera)).sort((a, b) => a.y - b.y);
  for (const t of trees) {
    const sway = Math.sin(now * 0.9 + t.sway) * 2;
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(t.x - 4, t.y - 6, 8, 22);
    if (t.hits > 0) {
      ctx.fillStyle = '#2e7d32';
      ctx.beginPath();
      ctx.arc(t.x + sway, t.y - 22, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#43a047';
      ctx.beginPath();
      ctx.arc(t.x + sway - 8, t.y - 30, 14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // A stump where a tree was felled.
      ctx.fillStyle = '#8d6e63';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 12, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Structures: shelters, then campfires with their glow.
  for (const s of structures) {
    if (!inView(s, camera)) continue;
    if (s.kind === 'shelter') drawShelter(ctx, s);
  }
  for (const s of structures) {
    if (!inView(s, camera)) continue;
    if (s.kind === 'campfire') drawCampfire(ctx, s, now);
  }

  // Wolves.
  for (const w of wolves) {
    if (!inView(w, camera)) continue;
    drawWolf(ctx, w, night, now);
  }

  // The survivor.
  drawPlayer(ctx, player, now);

  // Particles (leaves, sparks, hearts).
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Firelight: warm pools of light cut through the dark. The darkness lives on
  // its own offscreen canvas so the holes punch through the dark only — punching
  // on the main canvas would erase the flame and the grass beneath it too.
  if (night > 0) {
    const light = getLightCanvas();
    const lctx = light.getContext('2d');
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(8, 10, 38, ${0.55 * night})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const s of structures) {
      if (s.kind !== 'campfire') continue;
      const sx = s.x - camera.x;
      const sy = s.y - camera.y;
      const flicker = 1 + Math.sin(now * 7 + s.flame) * 0.06;
      const grad = lctx.createRadialGradient(sx, sy, 10, sx, sy, CAMPFIRE_LIGHT * flicker);
      grad.addColorStop(0, 'rgba(0,0,0,0.95)');
      grad.addColorStop(0.6, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(sx, sy, CAMPFIRE_LIGHT * flicker, 0, Math.PI * 2);
      lctx.fill();
    }
    // A small pool of light follows the survivor, so the night never blinds.
    const px = player.x - camera.x;
    const py = player.y - camera.y;
    const pgrad = lctx.createRadialGradient(px, py, 8, px, py, 110);
    pgrad.addColorStop(0, 'rgba(0,0,0,0.7)');
    pgrad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = pgrad;
    lctx.beginPath();
    lctx.arc(px, py, 110, 0, Math.PI * 2);
    lctx.fill();
    ctx.drawImage(light, 0, 0);

    // Fireflies drift through the dark.
    ctx.fillStyle = 'rgba(220, 255, 150, 0.8)';
    for (let i = 0; i < 14; i++) {
      const fx = (Math.sin(now * 0.4 + i * 2.7) * 0.5 + 0.5) * VIEW_W;
      const fy = (Math.cos(now * 0.53 + i * 1.9) * 0.5 + 0.5) * VIEW_H;
      ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(now * 2 + i));
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Dusk and dawn tint the world amber.
  const dusk = duskFactor(timeOfDay);
  if (dusk > 0) {
    ctx.fillStyle = `rgba(255, 140, 40, ${0.12 * dusk})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Hurt flash.
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 30, 30, ${player.hurtFlash * 0.5})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function duskFactor(timeOfDay) {
  const duskStart = DAY_FRACTION - 0.08;
  if (timeOfDay >= duskStart && timeOfDay < DAY_FRACTION) {
    return Math.sin(((timeOfDay - duskStart) / 0.08) * Math.PI);
  }
  if (timeOfDay >= 0.96) return Math.sin(((timeOfDay - 0.96) / 0.04) * Math.PI);
  return 0;
}

function inView(e, camera) {
  return e.x > camera.x - 80 && e.x < camera.x + VIEW_W + 80 &&
    e.y > camera.y - 80 && e.y < camera.y + VIEW_H + 80;
}

function drawCracks(ctx, x, y, n) {
  ctx.strokeStyle = 'rgba(40,40,40,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 6);
  ctx.lineTo(x + 2, y + 2);
  if (n > 1) { ctx.moveTo(x + 8, y - 4); ctx.lineTo(x, y + 6); }
  ctx.stroke();
}

function drawShelter(ctx, s) {
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 14);
  ctx.lineTo(s.x, s.y - 26);
  ctx.lineTo(s.x + 34, s.y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a1887f';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 14);
  ctx.lineTo(s.x, s.y - 26);
  ctx.lineTo(s.x, s.y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d4037';
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 14);
  ctx.lineTo(s.x, s.y - 8);
  ctx.lineTo(s.x + 12, s.y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4e342e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x - 40, s.y + 14);
  ctx.lineTo(s.x + 40, s.y + 14);
  ctx.stroke();
}

function drawCampfire(ctx, s, now) {
  // Stone ring.
  ctx.fillStyle = '#9aa0a6';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 18, s.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#6b4226';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(s.x - 10, s.y + 4); ctx.lineTo(s.x + 10, s.y - 4); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s.x + 10, s.y + 4); ctx.lineTo(s.x - 10, s.y - 4); ctx.stroke();
  // Flame, flickering.
  const f = 1 + Math.sin(now * 9 + s.flame) * 0.18 + Math.sin(now * 23 + s.flame * 2) * 0.08;
  ctx.fillStyle = '#ff6d00';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y - 12 * f, 9 * f, 16 * f, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd600';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y - 8 * f, 5 * f, 9 * f, 0, 0, Math.PI * 2);
  ctx.fill();
  // Embers rising.
  ctx.fillStyle = 'rgba(255, 180, 80, 0.8)';
  for (let i = 0; i < 3; i++) {
    const rise = ((now * 22 + i * 17 + s.flame * 10) % 40);
    ctx.beginPath();
    ctx.arc(s.x + Math.sin(now * 3 + i * 5) * 6, s.y - 18 - rise, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, w, night, now) {
  const bob = Math.sin(w.phase) * 1.5;
  const body = w.flash > 0 ? '#8d99ae' : '#4a4e69';
  ctx.save();
  ctx.translate(w.x, w.y + bob);
  // Tail.
  ctx.strokeStyle = body;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.quadraticCurveTo(-24, -8, -22, -14 + Math.sin(now * 3 + w.phase) * 3);
  ctx.stroke();
  // Body.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, facing the player is approximated by the travel direction.
  ctx.beginPath();
  ctx.arc(16, -6, 9, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(11, -13); ctx.lineTo(13, -21); ctx.lineTo(17, -14); ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -14); ctx.lineTo(21, -22); ctx.lineTo(24, -14); ctx.closePath();
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath();
  ctx.ellipse(24, -4, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes glow red at night.
  ctx.fillStyle = night > 0.3 ? '#ff2e2e' : '#ffd166';
  ctx.beginPath(); ctx.arc(17, -8, 2, 0, Math.PI * 2); ctx.fill();
  // Legs.
  ctx.strokeStyle = body;
  ctx.lineWidth = 4;
  const step = Math.sin(w.phase) * 4;
  ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(-10 + step, 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(10 - step, 16); ctx.stroke();
  ctx.restore();
  // Howl: a rising note drawn above the wolf.
  if (w.howl > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, w.howl)})`;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Awooo!', w.x, w.y - 34);
  }
  // Health pips over a hurt wolf.
  if (w.health < WOLF_HEALTH) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w.x - 16, w.y - 32, 32, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(w.x - 16, w.y - 32, 32 * (w.health / WOLF_HEALTH), 5);
  }
}

function drawPlayer(ctx, player, now) {
  const walk = player.moving ? Math.sin(now * 11) * 3 : 0;
  ctx.save();
  ctx.translate(player.x, player.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(-5 + walk, 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 4); ctx.lineTo(5 - walk, 14); ctx.stroke();
  // Cloak body.
  ctx.fillStyle = player.hurtFlash > 0 ? '#ff6b6b' : '#e8590c';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(13, -12, 12, 6);
  ctx.lineTo(-12, 6);
  ctx.quadraticCurveTo(-13, -12, 0, -18);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#d9480f';
  ctx.beginPath();
  ctx.arc(0, -16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe8cc';
  ctx.beginPath();
  ctx.arc(player.facing * 3, -15, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(player.facing * 5, -16, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand, when crafted.
  if (player.hasSpear) {
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.facing * 12, 8);
    ctx.lineTo(player.facing * 18, -24);
    ctx.stroke();
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath();
    ctx.moveTo(player.facing * 18, -24);
    ctx.lineTo(player.facing * 14, -16);
    ctx.lineTo(player.facing * 22, -16);
    ctx.closePath();
    ctx.fill();
  }
  // Swing arc.
  if (player.swing > 0) {
    const k = 1 - player.swing / 0.32;
    ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 30, -0.6 + k * 1.6, 0.4 + k * 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

// ---- HUD (DOM) ------------------------------------------------------------
export function updateHud(game) {
  const p = game.player;
  const set = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };
  const healthFill = document.getElementById('health-fill');
  if (healthFill) healthFill.style.width = `${Math.max(0, p.health)}%`;
  const hungerFill = document.getElementById('hunger-fill');
  if (hungerFill) hungerFill.style.width = `${Math.max(0, p.hunger)}%`;
  set('clock', timeLabel(game.day, game.timeOfDay));
  set('inv-wood', p.wood);
  set('inv-stone', p.stone);
  set('inv-food', p.food);
  set('inv-wolves', p.wolvesBeaten);
  set('spear-line', p.hasSpear ? '🔪 Spear: ready — click a wolf!' : '🔪 Spear: not crafted');
  const fireBtn = document.getElementById('btn-fire');
  if (fireBtn) fireBtn.disabled = !(p.wood >= 5 && p.stone >= 3);
  const shelterBtn = document.getElementById('btn-shelter');
  if (shelterBtn) shelterBtn.disabled = !(p.wood >= 8 && p.stone >= 2);
  const spearBtn = document.getElementById('btn-spear');
  if (spearBtn) spearBtn.disabled = p.hasSpear || !(p.wood >= 3 && p.stone >= 2);
  const eatBtn = document.getElementById('btn-eat');
  if (eatBtn) eatBtn.disabled = p.food <= 0 || p.hunger >= 100;
}
