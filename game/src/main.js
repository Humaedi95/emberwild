// Emberwild — game loop and player actions.
// Wires input, world, rendering and sound together: movement, gathering,
// axe swings, eating, crafting, and the win/lose flow.

import { CONFIG as C } from './config.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { Renderer } from './render.js';
import {
  makeWorld,
  updateWorld,
  nearestGatherable,
  spawnParticles,
  addMessage,
  isNight,
} from './world.js';
import { sceneFromUrl, applyScene } from './scenes.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sound = new SoundEngine();

function makePlayer() {
  return {
    x: C.PLAYER_START_X,
    y: C.PLAYER_START_Y,
    health: C.HEALTH_MAX,
    hunger: C.HUNGER_MAX,
    inventory: { wood: 0, stone: 0, berries: 0, meat: 0 },
    facingAngle: -Math.PI / 2,
    moving: false,
    attackAnim: 0,
    attackCooldown: 0,
    gatherCooldown: 0,
  };
}

const game = {
  world: makeWorld(C.SEED),
  player: makePlayer(),
  phase: 'start', // 'start' | 'playing' | 'won' | 'lost'
  nearTarget: null,
  scene: null,
  startedAt: 0,
};

function resetGame() {
  game.world = makeWorld(C.SEED);
  game.player = makePlayer();
  game.phase = 'playing';
  game.nearTarget = null;
  game.startedAt = performance.now();
}

function startPlaying() {
  if (game.phase !== 'start') return;
  sound.ensure();
  sound.startWind();
  game.phase = 'playing';
  game.startedAt = performance.now();
  addMessage(game.world, 'Day 1 — gather wood, berries and stone before dark.', 'info');
}

function tryGather() {
  const { world, player } = game;
  if (player.gatherCooldown > 0) return;
  const target = nearestGatherable(world, player.x, player.y);
  if (!target) return;
  player.gatherCooldown = C.GATHER_COOLDOWN_SECONDS;
  if (target.kind === 'tree') {
    const tree = target.item;
    tree.hits += 1;
    player.inventory.wood += C.TREE_WOOD_PER_HIT;
    spawnParticles(world, tree.x, tree.y - 20, '#8d6e63', 8);
    sound.chop();
    if (tree.hits >= C.TREE_HITS_TO_FELL) {
      tree.felled = true;
      player.inventory.wood += 2;
      spawnParticles(world, tree.x, tree.y - 30, '#2e7d32', 16, 110);
      addMessage(world, 'Tree felled! +wood', 'good');
    }
  } else if (target.kind === 'rock') {
    const rock = target.item;
    rock.hits += 1;
    player.inventory.stone += C.ROCK_STONE_PER_HIT;
    spawnParticles(world, rock.x, rock.y - 10, '#b0bec5', 8);
    sound.mine();
    if (rock.hits >= C.ROCK_HITS_TO_MINE) {
      rock.mined = true;
      player.inventory.stone += 2;
      addMessage(world, 'Rock mined out! +stone', 'good');
    }
  } else if (target.kind === 'bush') {
    const bush = target.item;
    bush.hits += 1;
    player.inventory.berries += C.BUSH_BERRIES_PER_HIT;
    spawnParticles(world, bush.x, bush.y - 6, '#e53935', 8);
    sound.pick();
    if (bush.hits >= C.BUSH_HITS_TO_EMPTY) {
      bush.empty = true;
      addMessage(world, 'Bush picked clean — it regrows at dawn.', 'good');
    }
  }
}

function tryAttack() {
  const { world, player } = game;
  if (player.attackCooldown > 0) return;
  player.attackCooldown = C.ATTACK_COOLDOWN_SECONDS;
  player.attackAnim = 0.28;
  sound.noiseBurst(0.08, 0.35, 1800);
  let hitAny = false;
  for (const wolf of world.wolves) {
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > C.ATTACK_RADIUS + C.WOLF_RADIUS) continue;
    let angleDiff = Math.atan2(dy, dx) - player.facingAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    if (Math.abs(angleDiff) > C.ATTACK_ARC / 2 + 0.3) continue;
    wolf.health -= 1;
    wolf.flash = 0.25;
    wolf.x += (dx / (dist || 1)) * 34;
    wolf.y += (dy / (dist || 1)) * 34;
    spawnParticles(world, wolf.x, wolf.y, '#ef5350', 10, 120);
    sound.wolfHit();
    hitAny = true;
    if (wolf.health <= 0) {
      world.pickups.push({ x: wolf.x, y: wolf.y, kind: 'meat', amount: C.WOLF_MEAT_DROP, taken: false });
      addMessage(world, 'Wolf driven off! It dropped meat.', 'good');
    }
  }
  if (!hitAny) {
    // A swing at nothing still rustles the grass.
    spawnParticles(world, player.x + Math.cos(player.facingAngle) * 40, player.y + Math.sin(player.facingAngle) * 40, '#9ccc65', 4, 40);
  }
}

function tryEat(kind) {
  const { player, world } = game;
  if (kind === 'berries' && (player.inventory.berries || 0) > 0) {
    player.inventory.berries -= 1;
    player.hunger = Math.min(C.HUNGER_MAX, player.hunger + C.EAT_BERRY_HUNGER);
    player.health = Math.min(C.HEALTH_MAX, player.health + C.EAT_BERRY_HEALTH);
    sound.eat();
    addMessage(world, 'Ate berries. Hunger restored.', 'good');
  } else if (kind === 'meat' && (player.inventory.meat || 0) > 0) {
    player.inventory.meat -= 1;
    player.hunger = Math.min(C.HUNGER_MAX, player.hunger + C.EAT_MEAT_HUNGER);
    player.health = Math.min(C.HEALTH_MAX, player.health + C.EAT_MEAT_HEALTH);
    sound.eat();
    addMessage(world, 'Ate cooked meat. That hits the spot.', 'good');
  }
}

function canAfford(cost) {
  const inv = game.player.inventory;
  return (inv.wood || 0) >= cost.wood && (inv.stone || 0) >= cost.stone;
}

function pay(cost) {
  game.player.inventory.wood -= cost.wood;
  game.player.inventory.stone -= cost.stone;
}

function tryBuild(kind) {
  const { world, player } = game;
  const cost = kind === 'campfire' ? C.CAMPFIRE_COST : C.SHELTER_COST;
  const list = kind === 'campfire' ? world.campfires : world.shelters;
  if (!canAfford(cost)) {
    addMessage(world, `Need ${cost.wood} wood + ${cost.stone} stone for a ${kind}.`, 'info');
    sound.tone(160, 0.15, 'square', 0.25, 110);
    return;
  }
  const px = player.x + Math.cos(player.facingAngle) * 52;
  const py = player.y + Math.sin(player.facingAngle) * 52;
  if (list.some((s) => Math.hypot(s.x - px, s.y - py) < 70)) {
    addMessage(world, `Too close to another ${kind}.`, 'info');
    return;
  }
  pay(cost);
  if (kind === 'campfire') {
    list.push({ x: px, y: py, flicker: 0.5 });
    spawnParticles(world, px, py - 10, '#ffb347', 18, 90);
    addMessage(world, 'Campfire built! Its light keeps wolves away.', 'good');
  } else {
    list.push({ x: px, y: py });
    spawnParticles(world, px, py - 10, '#a1887f', 18, 90);
    addMessage(world, 'Shelter built! Rest nearby to heal.', 'good');
  }
  sound.craft();
}

function update(dt) {
  const { world, player } = game;
  player.attackAnim = Math.max(0, player.attackAnim - dt);
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.gatherCooldown = Math.max(0, player.gatherCooldown - dt);

  if (game.phase === 'start') {
    if (input.wasPressed('enter', ' ') || input.mouseClicked) startPlaying();
    return;
  }
  if (game.phase === 'won' || game.phase === 'lost') {
    if (input.wasPressed('r')) resetGame();
    return;
  }

  // Movement.
  const move = input.moveVector();
  player.moving = move.x !== 0 || move.y !== 0;
  if (player.moving) {
    player.facingAngle = Math.atan2(move.y, move.x);
    player.x = Math.min(C.WORLD_WIDTH - 30, Math.max(30, player.x + move.x * C.PLAYER_SPEED * dt));
    player.y = Math.min(C.WORLD_HEIGHT - 30, Math.max(30, player.y + move.y * C.PLAYER_SPEED * dt));
  }

  // Mouse: click a nearby gatherable to gather it; click elsewhere to walk-aim.
  if (input.mouseClicked) {
    sound.ensure();
    const camX = Math.min(Math.max(player.x - C.VIEW_WIDTH / 2, 0), C.WORLD_WIDTH - C.VIEW_WIDTH);
    const camY = Math.min(Math.max(player.y - C.VIEW_HEIGHT / 2, 0), C.WORLD_HEIGHT - C.VIEW_HEIGHT);
    const wx = input.mouseX + camX;
    const wy = input.mouseY + camY;
    const target = nearestGatherable(world, wx, wy);
    if (target && Math.hypot(target.item.x - player.x, target.item.y - player.y) < C.GATHER_RADIUS + 30) {
      tryGather();
    } else {
      player.facingAngle = Math.atan2(wy - player.y, wx - player.x);
    }
  }

  if (input.wasPressed('e')) tryGather();
  if (input.wasPressed(' ')) tryAttack();
  if (input.wasPressed('q')) tryEat('berries');
  if (input.wasPressed('r')) tryEat('meat');
  if (input.wasPressed('1')) tryBuild('campfire');
  if (input.wasPressed('2')) tryBuild('shelter');
  if (input.wasPressed('m')) {
    const muted = sound.toggleMute();
    addMessage(world, muted ? 'Sound muted.' : 'Sound on.', 'info');
  }

  game.nearTarget = nearestGatherable(world, player.x, player.y);

  const result = updateWorld(world, player, dt, {
    onPlayerHurt: () => sound.hurt(),
    onPickup: () => sound.pick(),
    onNight: () => sound.howl(),
    onDawn: () => sound.dawn(),
  });
  if (result === 'won') {
    game.phase = 'won';
    sound.win();
  } else if (result === 'lost') {
    game.phase = 'lost';
    sound.lose();
  }
  void isNight;
}

// Screenshot scenes start playing immediately, with a composed world.
const scene = sceneFromUrl();
if (scene) {
  applyScene(game, scene);
  game.startedAt = performance.now();
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  renderer.draw(game, now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Tiny debug handle for the screenshot driver (read-only state).
window.__emberwild = {
  game,
  errors: [],
};
window.addEventListener('error', (event) => {
  window.__emberwild.errors.push(String(event.message || event.error));
});
