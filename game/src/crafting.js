// Emberfall Isle — making things. One file, one job: the three recipes (campfire,
// shelter, spear), what they cost, and what they do for the survivor.
import { CAMPFIRE_COST, SHELTER_COST, SPEAR_COST } from './config.js';

export const RECIPES = {
  campfire: { name: 'Campfire', cost: CAMPFIRE_COST, hint: 'Light that wolves fear, warmth that heals' },
  shelter: { name: 'Shelter', cost: SHELTER_COST, hint: 'A lean-to to rest and recover under' },
  spear: { name: 'Spear', cost: SPEAR_COST, hint: 'A sharp point for the night' },
};

export function canAfford(player, recipe) {
  return player.wood >= recipe.cost.wood && player.stone >= recipe.cost.stone;
}

function pay(player, recipe) {
  player.wood -= recipe.cost.wood;
  player.stone -= recipe.cost.stone;
}

// Build a campfire beside the player. Returns a toast string.
export function buildCampfire(player, structures) {
  if (!canAfford(player, RECIPES.campfire)) return 'Need 5 🪵 wood and 3 🪨 stone for a campfire.';
  pay(player, RECIPES.campfire);
  const angle = Math.random() * Math.PI * 2;
  structures.push({
    kind: 'campfire',
    x: player.x + Math.cos(angle) * 52,
    y: player.y + Math.sin(angle) * 52,
    lit: true,
    flame: Math.random() * 10,
  });
  return '🔥 Campfire built! Its light keeps wolves away.';
}

// Raise a shelter beside the player. Returns a toast string.
export function buildShelter(player, structures) {
  if (!canAfford(player, RECIPES.shelter)) return 'Need 8 🪵 wood and 2 🪨 stone for a shelter.';
  pay(player, RECIPES.shelter);
  const angle = Math.random() * Math.PI * 2 + 2;
  structures.push({
    kind: 'shelter',
    x: player.x + Math.cos(angle) * 64,
    y: player.y + Math.sin(angle) * 64,
  });
  return '⛺ Shelter built! Rest near it to recover.';
}

// Craft the spear. Returns a toast string.
export function craftSpear(player) {
  if (player.hasSpear) return 'You already carry a spear.';
  if (!canAfford(player, RECIPES.spear)) return 'Need 3 🪵 wood and 2 🪨 stone for a spear.';
  pay(player, RECIPES.spear);
  player.hasSpear = true;
  return '🔪 Spear crafted! Click a wolf to strike it down.';
}
