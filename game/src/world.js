// Emberwild — the world: forest, rocks, berry bushes, structures, wolves,
// and the day/night clock. Owns all game state that is not the player
// themself, and advances it one tick at a time.

import { CONFIG as C } from './config.js';
import { makeRandom, rangeRandom, intRandom } from './random.js';

export function makeWorld(seed = C.SEED) {
  const rng = makeRandom(seed);
  const world = {
    seed,
    rng,
    day: 1,
    timeOfDay: 0.08, // 0 = dawn, 0.5 = noon, 1 = next dawn
    trees: [],
    rocks: [],
    bushes: [],
    campfires: [],
    shelters: [],
    wolves: [],
    particles: [],
    pickups: [],
    messages: [],
    wolvesSpawnedTonight: 0,
    nightAnnounced: false,
    dawnAnnounced: true,
  };

  const clearOfCenter = (x, y) => Math.hypot(x - C.PLAYER_START_X, y - C.PLAYER_START_Y) > 160;

  for (let i = 0; i < 46; i++) {
    const x = rangeRandom(rng, 60, C.WORLD_WIDTH - 60);
    const y = rangeRandom(rng, 60, C.WORLD_HEIGHT - 60);
    if (!clearOfCenter(x, y)) continue;
    world.trees.push({ x, y, hits: 0, felled: false, sway: rng() * Math.PI * 2, size: rangeRandom(rng, 0.85, 1.25) });
  }
  for (let i = 0; i < 26; i++) {
    const x = rangeRandom(rng, 60, C.WORLD_WIDTH - 60);
    const y = rangeRandom(rng, 60, C.WORLD_HEIGHT - 60);
    if (!clearOfCenter(x, y)) continue;
    world.rocks.push({ x, y, hits: 0, mined: false, size: rangeRandom(rng, 0.8, 1.3) });
  }
  for (let i = 0; i < 16; i++) {
    const x = rangeRandom(rng, 60, C.WORLD_WIDTH - 60);
    const y = rangeRandom(rng, 60, C.WORLD_HEIGHT - 60);
    if (!clearOfCenter(x, y)) continue;
    world.bushes.push({ x, y, hits: 0, empty: false, berries: intRandom(rng, 4, 7) });
  }
  return world;
}

export function isNight(world) {
  return world.timeOfDay >= C.NIGHT_START && world.timeOfDay < C.NIGHT_END;
}

/** 0 = full daylight, 1 = deepest night. Smooth in and out of dusk/dawn. */
export function darkness(world) {
  const t = world.timeOfDay;
  const duskIn = smoothstep(C.NIGHT_START, C.NIGHT_START + 0.08, t);
  const dawnOut = 1 - smoothstep(C.NIGHT_END - 0.08, C.NIGHT_END, t);
  if (t < C.NIGHT_START) return 0;
  if (t >= C.NIGHT_END) return 0;
  return Math.min(duskIn, dawnOut);
}

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function addMessage(world, text, kind = 'info') {
  world.messages.push({ text, kind, ttl: 3.2 });
  if (world.messages.length > 4) world.messages.shift();
}

export function spawnParticles(world, x, y, color, count, speed = 60) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng() * Math.PI * 2;
    const v = rangeRandom(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 20,
      ttl: rangeRandom(world.rng, 0.4, 0.9),
      maxTtl: 0.9,
      color,
      size: rangeRandom(world.rng, 2, 5),
    });
  }
}

export function nearestGatherable(world, x, y) {
  let best = null;
  let bestD = C.GATHER_RADIUS;
  const consider = (list, kind, alive) => {
    for (const item of list) {
      if (!alive(item)) continue;
      const d = Math.hypot(item.x - x, item.y - y);
      if (d < bestD) {
        bestD = d;
        best = { kind, item, dist: d };
      }
    }
  };
  consider(world.trees, 'tree', (t) => !t.felled);
  consider(world.rocks, 'rock', (r) => !r.mined);
  consider(world.bushes, 'bush', (b) => !b.empty);
  return best;
}

function spawnWolf(world, player) {
  const angle = world.rng() * Math.PI * 2;
  const dist = rangeRandom(world.rng, 420, 560);
  const x = Math.min(C.WORLD_WIDTH - 40, Math.max(40, player.x + Math.cos(angle) * dist));
  const y = Math.min(C.WORLD_HEIGHT - 40, Math.max(40, player.y + Math.sin(angle) * dist));
  world.wolves.push({
    x, y,
    health: C.WOLF_HEALTH,
    attackCooldown: 0,
    flash: 0,
    phase: world.rng() * Math.PI * 2,
    speed: C.WOLF_SPEED * rangeRandom(world.rng, 0.9, 1.15),
  });
  world.wolvesSpawnedTonight += 1;
}

export function nearCampfire(world, x, y, radius = C.CAMPFIRE_RADIUS) {
  return world.campfires.some((f) => Math.hypot(f.x - x, f.y - y) < radius);
}

export function nearShelter(world, x, y) {
  return world.shelters.some((s) => Math.hypot(s.x - x, s.y - y) < C.SHELTER_RADIUS);
}

/**
 * Advance the world one tick. `hooks` carries the callbacks the main loop
 * wires up (sounds, damage numbers). Returns 'won' | 'lost' | null.
 */
export function updateWorld(world, player, dt, hooks) {
  // Clock
  const prevTime = world.timeOfDay;
  world.timeOfDay += dt / C.DAY_LENGTH_SECONDS;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    world.wolvesSpawnedTonight = 0;
    world.nightAnnounced = false;
    world.dawnAnnounced = false;
    // The forest regrows a little each morning.
    for (const t of world.trees) {
      if (t.felled && world.rng() < 0.6) {
        t.felled = false;
        t.hits = 0;
      }
    }
    for (const r of world.rocks) {
      if (r.mined && world.rng() < 0.4) {
        r.mined = false;
        r.hits = 0;
      }
    }
    for (const b of world.bushes) {
      if (b.empty) {
        b.empty = false;
        b.hits = 0;
        b.berries = intRandom(world.rng, 4, 7);
      }
    }
    if (world.day > C.DAYS_TO_WIN) return 'won';
    addMessage(world, `Day ${world.day} — the forest stirs again.`, 'good');
    hooks.onDawn?.();
    world.dawnAnnounced = true;
  }

  const night = isNight(world);
  if (night && !world.nightAnnounced) {
    world.nightAnnounced = true;
    addMessage(world, 'Night falls — wolves are coming. Stay by the fire!', 'danger');
    hooks.onNight?.();
  }

  // Wolves arrive through the night, a few at a time.
  if (night && world.wolvesSpawnedTonight < C.WOLF_SPAWN_PER_NIGHT) {
    const target = Math.min(C.WOLF_SPAWN_PER_NIGHT, 1 + Math.floor((world.timeOfDay - C.NIGHT_START) / 0.1));
    if (world.wolvesSpawnedTonight < target && world.rng() < dt * 0.9) {
      spawnWolf(world, player);
    }
  }

  // Wolves hunt the player, but fire holds them back.
  for (const wolf of world.wolves) {
    wolf.flash = Math.max(0, wolf.flash - dt);
    wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fireNear = nearCampfire(world, wolf.x, wolf.y, C.CAMPFIRE_WOLF_REPEL_RADIUS);
    if (fireNear) {
      // A wolf will not step into the firelight: it circles the camp at a
      // wary distance, snarling, but never closes in for a bite.
      const tangent = Math.atan2(dy, dx) + Math.PI / 2;
      wolf.x += Math.cos(tangent) * wolf.speed * 0.5 * dt;
      wolf.y += Math.sin(tangent) * wolf.speed * 0.5 * dt;
      if (dist < 150) {
        wolf.x -= (dx / dist) * wolf.speed * 0.55 * dt;
        wolf.y -= (dy / dist) * wolf.speed * 0.55 * dt;
      } else if (dist > 200) {
        wolf.x += (dx / dist) * wolf.speed * 0.3 * dt;
        wolf.y += (dy / dist) * wolf.speed * 0.3 * dt;
      }
    } else {
      wolf.x += (dx / dist) * wolf.speed * dt;
      wolf.y += (dy / dist) * wolf.speed * dt;
    }
    wolf.x = Math.min(C.WORLD_WIDTH - 30, Math.max(30, wolf.x));
    wolf.y = Math.min(C.WORLD_HEIGHT - 30, Math.max(30, wolf.y));
    if (dist < C.PLAYER_RADIUS + C.WOLF_RADIUS + 4 && wolf.attackCooldown <= 0) {
      wolf.attackCooldown = C.WOLF_ATTACK_COOLDOWN_SECONDS;
      player.health -= C.WOLF_ATTACK_DAMAGE;
      hooks.onPlayerHurt?.(C.WOLF_ATTACK_DAMAGE);
      addMessage(world, `A wolf bites you! -${C.WOLF_ATTACK_DAMAGE} health`, 'danger');
      // Knock the player away from the bite.
      player.x += (dx / dist) * 26;
      player.y += (dy / dist) * 26;
    }
  }
  // Dead wolves drop meat.
  world.wolves = world.wolves.filter((w) => w.health > 0);
  // At dawn the surviving wolves melt back into the forest.
  if (!night && prevTime >= C.NIGHT_START) {
    if (world.wolves.length > 0) {
      addMessage(world, 'Dawn breaks — the wolves retreat.', 'good');
      world.wolves = [];
    }
  }

  // Hunger and cold.
  player.hunger = Math.max(0, player.hunger - C.HUNGER_DRAIN_PER_SECOND * dt);
  if (player.hunger <= 0) {
    player.health -= C.STARVING_DAMAGE_PER_SECOND * dt;
    if (world.rng() < dt * 0.5) addMessage(world, 'You are starving! Eat berries or meat.', 'danger');
  }
  if (night && !nearCampfire(world, player.x, player.y)) {
    player.health -= C.NIGHT_COLD_DAMAGE_PER_SECOND * dt;
  }
  if (nearShelter(world, player.x, player.y) && player.health < C.HEALTH_MAX) {
    player.health = Math.min(C.HEALTH_MAX, player.health + C.SHELTER_HEAL_PER_SECOND * dt);
  } else if (nearCampfire(world, player.x, player.y) && player.health < C.HEALTH_MAX) {
    player.health = Math.min(C.HEALTH_MAX, player.health + C.CAMPFIRE_HEAL_PER_SECOND * dt);
  }

  // Campfire embers.
  for (const fire of world.campfires) {
    fire.flicker = world.rng();
    if (world.rng() < dt * 14) {
      world.particles.push({
        x: fire.x + rangeRandom(world.rng, -8, 8),
        y: fire.y - 6,
        vx: rangeRandom(world.rng, -6, 6),
        vy: rangeRandom(world.rng, -46, -22),
        ttl: rangeRandom(world.rng, 0.4, 0.9),
        maxTtl: 0.9,
        color: world.rng() < 0.5 ? '#ffb347' : '#ff7b2f',
        size: rangeRandom(world.rng, 2, 4.5),
      });
    }
  }

  // Pickups drift toward the player and are collected on touch.
  for (const p of world.pickups) {
    const dx = player.x - p.x;
    const dy = player.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 130) {
      p.x += (dx / d) * 190 * dt;
      p.y += (dy / d) * 190 * dt;
    }
    if (d < C.PLAYER_RADIUS + 12) {
      p.taken = true;
      player.inventory[p.kind] = (player.inventory[p.kind] || 0) + p.amount;
      addMessage(world, `+${p.amount} ${p.kind}`, 'good');
      hooks.onPickup?.(p.kind);
    }
  }
  world.pickups = world.pickups.filter((p) => !p.taken);

  // Particles and messages fade.
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 26 * dt;
    p.ttl -= dt;
  }
  world.particles = world.particles.filter((p) => p.ttl > 0);
  for (const m of world.messages) m.ttl -= dt;
  world.messages = world.messages.filter((m) => m.ttl > 0);

  if (player.health <= 0) {
    player.health = 0;
    return 'lost';
  }
  return null;
}
