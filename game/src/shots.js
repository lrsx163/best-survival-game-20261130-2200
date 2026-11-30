// Emberfall Isle — staged scenes for the entry's screenshots. One file, one job:
// put the game into a fixed, photogenic state for each ?shot= name, so the
// screenshots are real renders of the game's own code, taken in a browser.
import { WORLD_W, WORLD_H, DAY_FRACTION } from './config.js';
import { mulberry32 } from './random.js';
import { createWolf } from './wolves.js';

function placeNear(game, dx, dy) {
  return { x: game.player.x + dx, y: game.player.y + dy };
}

// A camp the survivor has already built: one campfire, one shelter, a spear.
function buildCamp(game) {
  const p = game.player;
  game.structures.push(
    { kind: 'campfire', x: p.x + 70, y: p.y + 46, lit: true, flame: 1.3 },
    { kind: 'shelter', x: p.x - 96, y: p.y + 52 },
  );
  p.wood = 12;
  p.stone = 7;
  p.food = 6;
  p.hasSpear = true;
}

export function setupShot(game, name) {
  const rng = mulberry32(20261130);
  const p = game.player;
  game.state = 'playing';
  game.paused = true; // freeze the simulation; the render loop keeps drawing
  game.day = 1;
  game.timeOfDay = 0.25;
  p.health = 100;
  p.hunger = 92;

  if (name === 'start') {
    game.state = 'title';
    game.timeOfDay = 0.08;
    return;
  }
  if (name === 'day') {
    // Midday: the survivor chopping a tree, pockets full, camp already built.
    game.day = 2;
    game.timeOfDay = 0.3;
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2;
    p.wood = 9;
    p.stone = 5;
    p.food = 4;
    p.hunger = 78;
    // Stand the player beside a living tree, mid-swing, then build the camp
    // around the player's final spot so it is in frame.
    const tree = game.world.trees.find((t) => Math.hypot(t.x - p.x, t.y - p.y) < 300 && t.hits > 0);
    if (tree) {
      p.x = tree.x - 46;
      p.y = tree.y + 30;
      p.swing = 0.2;
      p.swingKind = 'chop';
      tree.hits = 2;
    }
    buildCamp(game);
    return;
  }
  if (name === 'night') {
    // Deep night: wolves close in on the firelight, the survivor by the fire.
    game.day = 2;
    game.timeOfDay = 0.8;
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2;
    p.health = 74;
    p.hunger = 55;
    p.wood = 6;
    p.stone = 4;
    p.food = 3;
    p.wolvesBeaten = 1;
    buildCamp(game);
    const spots = [
      placeNear(game, 210, -120),
      placeNear(game, -230, -80),
      placeNear(game, 180, 150),
      placeNear(game, -190, 170),
    ];
    for (const s of spots) {
      const w = createWolf(s.x, s.y, rng);
      w.howl = 0.9;
      game.wolves.push(w);
    }
    return;
  }
  if (name === 'dawn') {
    // Dawn of day 5: a full camp, the survivor rested, rescue almost here.
    game.day = 5;
    game.timeOfDay = 0.985; // the night is lifting, amber light returns
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2;
    p.health = 88;
    p.hunger = 81;
    p.wood = 14;
    p.stone = 9;
    p.food = 8;
    p.wolvesBeaten = 4;
    const bush = game.world.bushes.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < 260);
    if (bush) {
      p.x = bush.x - 52;
      p.y = bush.y + 26;
      p.swing = 0.16;
      p.swingKind = 'pick';
    }
    buildCamp(game);
    return;
  }
  // Unknown shot name: plain midday play.
  game.timeOfDay = 0.3;
}
