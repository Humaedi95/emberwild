// Emberwild — deterministic scene presets for screenshots.
// `?scene=dawn|day|night|build` drops the player into a composed moment
// with the HUD, structures and threats already in place, and starts the
// game immediately (no start screen). Normal play ignores this file.

import { CONFIG as C } from './config.js';

const PRESETS = {
  // Cover: golden dawn, campfire lit, shelter standing, full HUD.
  dawn: {
    timeOfDay: 0.07,
    day: 1,
    player: { x: 1100, y: 830, health: 96, hunger: 88 },
    inventory: { wood: 6, stone: 4, berries: 3, meat: 1 },
    campfires: [{ x: 1010, y: 780 }],
    shelters: [{ x: 1215, y: 730 }],
    wolves: [],
  },
  // Midday gathering: the player beside a tree, berries in reach.
  day: {
    timeOfDay: 0.32,
    day: 1,
    player: { x: 1100, y: 800, health: 100, hunger: 92 },
    inventory: { wood: 2, stone: 1, berries: 1, meat: 0 },
    campfires: [],
    shelters: [],
    wolves: [],
    nearTree: true,
  },
  // Deep night: wolves close in on the firelight.
  night: {
    timeOfDay: 0.74,
    day: 1,
    player: { x: 1100, y: 800, health: 82, hunger: 64 },
    inventory: { wood: 4, stone: 2, berries: 2, meat: 0 },
    campfires: [{ x: 1100, y: 870 }],
    shelters: [],
    wolves: [
      { x: 880, y: 640 },
      { x: 1330, y: 660 },
      { x: 990, y: 1010 },
    ],
  },
  // Built camp: shelter + campfire, stores gathered, morning light.
  build: {
    timeOfDay: 0.22,
    day: 2,
    player: { x: 1100, y: 820, health: 100, hunger: 90 },
    inventory: { wood: 4, stone: 2, berries: 5, meat: 1 },
    campfires: [{ x: 1015, y: 775 }],
    shelters: [{ x: 1210, y: 725 }],
    wolves: [],
  },
};

export function sceneFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('scene');
  return name && PRESETS[name] ? name : null;
}

export function applyScene(game, name) {
  const preset = PRESETS[name];
  const { world, player } = game;
  world.timeOfDay = preset.timeOfDay;
  world.day = preset.day;
  player.x = preset.player.x;
  player.y = preset.player.y;
  player.health = preset.player.health;
  player.hunger = preset.player.hunger;
  player.inventory = { ...preset.inventory };
  world.campfires = preset.campfires.map((f) => ({ ...f, flicker: 0.5 }));
  world.shelters = preset.shelters.map((s) => ({ ...s }));
  world.wolves = preset.wolves.map((w) => ({
    x: w.x,
    y: w.y,
    health: C.WOLF_HEALTH,
    attackCooldown: 0,
    flash: 0,
    phase: 1.3,
    speed: C.WOLF_SPEED,
  }));
  world.wolvesSpawnedTonight = preset.wolves.length;
  world.nightAnnounced = true;
  if (preset.nearTree) {
    // Plant a tree right beside the player for the gathering shot.
    const tree = world.trees.find((t) => !t.felled && Math.hypot(t.x - player.x, t.y - player.y) < 220);
    if (tree) {
      tree.x = player.x + 62;
      tree.y = player.y - 30;
    }
    const bush = world.bushes.find((b) => !b.empty);
    if (bush) {
      bush.x = player.x - 90;
      bush.y = player.y + 55;
    }
  }
  if (name === 'night') {
    world.messages.push({ text: 'Night falls — wolves are coming. Stay by the fire!', kind: 'danger', ttl: 30 });
  } else if (name === 'dawn') {
    world.messages.push({ text: 'Day 1 — gather wood, berries and stone before dark.', kind: 'info', ttl: 30 });
  } else if (name === 'build') {
    world.messages.push({ text: 'Shelter built! Rest here to heal. Campfire keeps wolves away.', kind: 'good', ttl: 30 });
  }
  game.phase = 'playing';
  game.scene = name;
}
