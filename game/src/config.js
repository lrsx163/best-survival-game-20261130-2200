// Emberfall Isle — tuning constants. One file, one job: every number the game balances on.
export const VIEW_W = 960;
export const VIEW_H = 600;
export const WORLD_W = 2400;
export const WORLD_H = 1600;
export const WORLD_SEED = 20261130;

// A full day lasts 100 seconds: 64 s of daylight, 36 s of night.
export const DAY_LENGTH = 100;
export const DAY_FRACTION = 0.64; // below this fraction of the day it is daylight
export const DAYS_TO_WIN = 5; // survive until the dawn of day 6

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const GATHER_RANGE = 78;
export const ATTACK_RANGE = 88;

export const HUNGER_DRAIN = 1.05; // hunger points per second
export const STARVE_DAMAGE = 2.5; // health per second while hunger is 0
export const EAT_HUNGER = 30; // hunger restored by one food
export const WOLF_BITE = 10; // health lost per wolf bite
export const WOLF_HEALTH = 50;
export const SPEAR_DAMAGE = 30;
export const KICK_DAMAGE = 10; // attack without a spear
export const WOLF_SPEED = 128;
export const WOLF_MEAT = 2; // food dropped by a slain wolf

export const CAMPFIRE_COST = { wood: 5, stone: 3 };
export const SHELTER_COST = { wood: 8, stone: 2 };
export const SPEAR_COST = { wood: 3, stone: 2 };
export const CAMPFIRE_LIGHT = 175; // wolves will not come closer than this to a lit fire
export const CAMPFIRE_HEAL = 2; // health per second near a campfire
export const SHELTER_HEAL = 3; // health per second near a shelter

export const TREE_HITS = 3;
export const ROCK_HITS = 3;
export const BUSH_FOOD = 3;
