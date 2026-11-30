// Emberwild — shared tuning constants for the survival game.
// One place for every number the rest of the game balances against.

export const CONFIG = {
  // World
  WORLD_WIDTH: 2200,
  WORLD_HEIGHT: 1600,
  VIEW_WIDTH: 1280,
  VIEW_HEIGHT: 800,
  SEED: 20261201,

  // Player
  PLAYER_SPEED: 210,
  PLAYER_RADIUS: 18,
  PLAYER_START_X: 1100,
  PLAYER_START_Y: 800,

  // Survival meters
  HEALTH_MAX: 100,
  HUNGER_MAX: 100,
  HUNGER_DRAIN_PER_SECOND: 0.55,
  STARVING_DAMAGE_PER_SECOND: 2.5,
  EAT_BERRY_HUNGER: 26,
  EAT_BERRY_HEALTH: 4,
  EAT_MEAT_HUNGER: 45,
  EAT_MEAT_HEALTH: 8,
  SHELTER_HEAL_PER_SECOND: 2.0,
  CAMPFIRE_HEAL_PER_SECOND: 1.0,

  // Gathering
  GATHER_RADIUS: 78,
  GATHER_COOLDOWN_SECONDS: 0.45,
  TREE_WOOD_PER_HIT: 2,
  TREE_HITS_TO_FELL: 3,
  ROCK_STONE_PER_HIT: 2,
  ROCK_HITS_TO_MINE: 3,
  BUSH_BERRIES_PER_HIT: 2,
  BUSH_HITS_TO_EMPTY: 2,
  TREE_REGROW_DAY: 1,

  // Crafting / building
  CAMPFIRE_COST: { wood: 5, stone: 3 },
  SHELTER_COST: { wood: 8, stone: 4 },
  CAMPFIRE_RADIUS: 170,
  CAMPFIRE_WOLF_REPEL_RADIUS: 150,
  SHELTER_RADIUS: 190,

  // Day / night cycle (one full day in real seconds)
  DAY_LENGTH_SECONDS: 75,
  NIGHT_START: 0.58, // fraction of the day when dusk falls
  NIGHT_END: 0.96, // fraction of the day when dawn breaks
  DAYS_TO_WIN: 3,

  // Wolves
  WOLF_SPEED: 118,
  WOLF_RADIUS: 20,
  WOLF_HEALTH: 3,
  WOLF_ATTACK_DAMAGE: 9,
  WOLF_ATTACK_COOLDOWN_SECONDS: 1.6,
  WOLF_SPAWN_PER_NIGHT: 4,
  WOLF_MEAT_DROP: 1,

  // Player attack (axe swing)
  ATTACK_RADIUS: 74,
  ATTACK_ARC: Math.PI * 0.9,
  ATTACK_COOLDOWN_SECONDS: 0.5,

  // Costs of the night
  NIGHT_COLD_DAMAGE_PER_SECOND: 0.8,

  // Presentation
  HUD_BAR_WIDTH: 210,
};
