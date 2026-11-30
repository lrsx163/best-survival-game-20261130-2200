// Emberfall Isle — the game itself. One file, one job: the loop, the states (title,
// playing, paused, over), the day-night clock, and wiring input to the other files.
import {
  VIEW_W, VIEW_H, DAY_LENGTH, DAY_FRACTION, DAYS_TO_WIN, ATTACK_RANGE,
  SPEAR_DAMAGE, KICK_DAMAGE, CAMPFIRE_HEAL, SHELTER_HEAL, GATHER_RANGE,
} from './config.js';
import { generateWorld } from './world.js';
import {
  createPlayer, movePlayer, playerAction, applyGather, eatFood,
  tickVitals, addWolfMeat,
} from './player.js';
import { spawnNightPack, updateWolves, hitWolf, knockWolf } from './wolves.js';
import { buildCampfire, buildShelter, craftSpear } from './crafting.js';
import { createInput, pressedOnce } from './input.js';
import { createSfx } from './audio.js';
import {
  createCamera, followCamera, drawWorld, updateHud, nightFactor,
} from './render.js';
import { setupShot } from './shots.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const toastEl = document.getElementById('toast');

const game = {
  state: 'title', // title | playing | over
  paused: false,
  day: 1,
  timeOfDay: 0.08, // 0..1 across one day; daylight below DAY_FRACTION
  world: generateWorld(),
  player: createPlayer(),
  wolves: [],
  structures: [],
  particles: [],
  camera: createCamera(),
  nightSpawned: false,
  won: false,
  stats: { gathered: 0, wolves: 0 },
};

const input = createInput(canvas);
const sfx = createSfx();
const rng = mulberry32(Date.now() % 2147483647);

let toastTimer = null;
function toast(text) {
  toastEl.textContent = text;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.textContent = ''; }, 2600);
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 60;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 20,
      life: 0.6, maxLife: 0.6, size: 2 + Math.random() * 3, color,
    });
  }
}

function showOnly(id) {
  for (const el of ['screen-title', 'screen-pause', 'screen-over']) {
    document.getElementById(el).classList.toggle('hidden', el !== id);
  }
  if (!id) {
    for (const el of ['screen-title', 'screen-pause', 'screen-over']) {
      document.getElementById(el).classList.add('hidden');
    }
  }
}

function startGame() {
  game.world = generateWorld();
  game.player = createPlayer();
  game.wolves = [];
  game.structures = [];
  game.particles = [];
  game.day = 1;
  game.timeOfDay = 0.08;
  game.nightSpawned = false;
  game.won = false;
  game.state = 'playing';
  game.paused = false;
  followCamera(game.camera, game.player.x, game.player.y);
  showOnly(null);
  toast('Day 1 — gather wood, stone and berries before dark!');
  sfx.unlock();
}

function endGame(won) {
  game.state = 'over';
  game.won = won;
  const p = game.player;
  document.getElementById('over-title').textContent = won
    ? '🎉 RESCUED — YOU SURVIVED!'
    : '💀 YOU DID NOT SURVIVE';
  document.getElementById('over-sub').textContent = won
    ? `Dawn of Day 6 breaks over Emberfall Isle — the rescue boat found your fire.`
    : `The island claimed you on Day ${game.day}.`;
  document.getElementById('over-stats').textContent =
    `Days survived: ${won ? DAYS_TO_WIN : game.day} · Wolves beaten: ${p.wolvesBeaten} · ` +
    `Resources gathered: ${p.gathered} · Wood ${p.wood} · Stone ${p.stone} · Food ${p.food}`;
  showOnly('screen-over');
  if (won) sfx.play('win'); else sfx.play('lose');
}

function nearestStructure(kind, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const s of game.structures) {
    if (s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function update(dt) {
  const p = game.player;
  if (game.state !== 'playing' || game.paused) return;

  // The clock: daylight, then night, then the next dawn.
  const wasNight = nightFactor(game.timeOfDay) > 0.5;
  game.timeOfDay += dt / DAY_LENGTH;
  if (game.timeOfDay >= 1) {
    game.timeOfDay -= 1;
    game.day += 1;
    game.nightSpawned = false;
    // Berry bushes fruit again at dawn.
    for (const b of game.world.bushes) {
      if (b.food <= 0) b.food = 3;
    }
    if (game.day > DAYS_TO_WIN) {
      endGame(true);
      return;
    }
    toast(`🌅 Dawn of Day ${game.day} — the island is yours again.`);
  }
  const isNight = nightFactor(game.timeOfDay) > 0.5;
  if (isNight && !game.nightSpawned) {
    game.nightSpawned = true;
    const pack = spawnNightPack(game.day, p, rng);
    game.wolves.push(...pack);
    if (pack.length > 0) {
      toast(`🌙 Night ${game.day} — ${pack.length} ${pack.length === 1 ? 'wolf' : 'wolves'} prowl the dark!`);
      sfx.play('howl');
    }
  }
  if (!isNight && wasNight) {
    // Dawn sends the pack fleeing.
    if (game.wolves.length > 0) toast('🌅 Dawn breaks — the wolves melt into the trees.');
    game.wolves = [];
  }

  // Bushes regrow a little after being picked.
  for (const b of game.world.bushes) {
    if (b.food <= 0 && b.regrow > 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.food = 3;
    }
  }

  movePlayer(p, input, dt, game.world);

  // Healing auras: fire warms, shelter rests.
  let heal = 0;
  let sheltered = false;
  if (nearestStructure('campfire', p.x, p.y, 130)) heal += CAMPFIRE_HEAL;
  if (nearestStructure('shelter', p.x, p.y, 110)) { heal += SHELTER_HEAL; sheltered = true; }
  tickVitals(p, dt, heal, sheltered);
  if (p.health <= 0) {
    endGame(false);
    return;
  }

  // Clicks: gather, fight, or whiff.
  if (input.clicked) {
    const click = input.clicked;
    input.clicked = null;
    const wx = click.x + game.camera.x;
    const wy = click.y + game.camera.y;
    const action = playerAction(p, game.world, game.wolves, wx, wy, (n) => sfx.play(n));
    if (!action) { /* still swinging */ }
    else if (action.type === 'gather') {
      const msg = applyGather(p, action.node, (n) => sfx.play(n));
      burst(action.node.x, action.node.y - 10, action.node.kind === 'tree' ? '#43a047' : action.node.kind === 'rock' ? '#b0bec5' : '#e53935', 8);
      if (msg) toast(msg);
    } else if (action.type === 'attack') {
      const dmg = p.hasSpear ? SPEAR_DAMAGE : KICK_DAMAGE;
      const result = hitWolf(action.wolf, dmg);
      knockWolf(action.wolf, p.x, p.y, 26);
      burst(action.wolf.x, action.wolf.y - 6, '#e5484d', 6);
      sfx.play('chop');
      if (result === 'slain') {
        game.wolves = game.wolves.filter((w) => w !== action.wolf);
        addWolfMeat(p);
        burst(action.wolf.x, action.wolf.y, '#ffd166', 10);
        sfx.play('wolfDie');
        toast(`🐺 Wolf beaten! +${2} 🍖 meat.`);
      }
    }
  }

  // Wolves hunt.
  const bite = updateWolves(game.wolves, dt, p, game.structures.filter((s) => s.kind === 'campfire'), null);
  if (bite) {
    sfx.play('hurt');
    burst(p.x, p.y - 8, '#e5484d', 8);
    toast('🐺 A wolf bit you! Get to the fire — or fight back!');
  }

  // Keyboard shortcuts.
  if (pressedOnce(input, 'KeyE')) toast(eatFood(p, (n) => sfx.play(n)));
  if (pressedOnce(input, 'Digit1')) {
    const msg = buildCampfire(p, game.structures);
    if (msg.startsWith('🔥')) { sfx.play('craft'); burst(p.x + 40, p.y, '#ff9800', 10); }
    toast(msg);
  }
  if (pressedOnce(input, 'Digit2')) {
    const msg = buildShelter(p, game.structures);
    if (msg.startsWith('⛺')) sfx.play('craft');
    toast(msg);
  }
  if (pressedOnce(input, 'Digit3')) {
    const msg = craftSpear(p);
    if (msg.startsWith('🔪')) sfx.play('craft');
    toast(msg);
  }
  if (pressedOnce(input, 'KeyP')) togglePause();
  if (pressedOnce(input, 'KeyM')) {
    const muted = sfx.toggleMute();
    toast(muted ? '🔇 Sound off' : '🔊 Sound on');
  }

  // Particles drift and fade.
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 40 * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);

  followCamera(game.camera, p.x, p.y);
}

function togglePause() {
  if (game.state !== 'playing') return;
  game.paused = !game.paused;
  showOnly(game.paused ? 'screen-pause' : null);
}

// Buttons.
document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-again').addEventListener('click', startGame);
document.getElementById('btn-fire').addEventListener('click', () => {
  if (game.state !== 'playing') return;
  const msg = buildCampfire(game.player, game.structures);
  if (msg.startsWith('🔥')) sfx.play('craft');
  toast(msg);
});
document.getElementById('btn-shelter').addEventListener('click', () => {
  if (game.state !== 'playing') return;
  const msg = buildShelter(game.player, game.structures);
  if (msg.startsWith('⛺')) sfx.play('craft');
  toast(msg);
});
document.getElementById('btn-spear').addEventListener('click', () => {
  if (game.state !== 'playing') return;
  const msg = craftSpear(game.player);
  if (msg.startsWith('🔪')) sfx.play('craft');
  toast(msg);
});
document.getElementById('btn-eat').addEventListener('click', () => {
  if (game.state !== 'playing') return;
  toast(eatFood(game.player, (n) => sfx.play(n)));
});

// Screenshot scenes: ?shot=day|night|dawn|start — real renders of the game's code.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  setupShot(game, shot);
  followCamera(game.camera, game.player.x, game.player.y);
  showOnly(game.state === 'title' ? 'screen-title' : null);
} else {
  showOnly('screen-title');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawWorld(ctx, game, now / 1000);
  updateHud(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
