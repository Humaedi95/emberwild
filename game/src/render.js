// Emberwild — everything drawn on the canvas: the forest, the night,
// the player, the wolves, and the HUD. All art is drawn here with canvas
// shapes; no image files. Pure drawing: it never changes game state.

import { CONFIG as C } from './config.js';
import { darkness, isNight, nearCampfire } from './world.js';

function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

/** Small inventory icons drawn with canvas shapes — no emoji font needed. */
function drawItemIcon(ctx, kind, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (kind === 'wood') {
    ctx.fillStyle = '#8d6e63';
    ctx.beginPath();
    ctx.roundRect(-11, -4, 22, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#d7ccc8';
    ctx.beginPath();
    ctx.arc(9, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a1887f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(9, 0, 2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath();
    ctx.moveTo(-9, 6);
    ctx.lineTo(-6, -7);
    ctx.lineTo(5, -8);
    ctx.lineTo(10, 3);
    ctx.lineTo(4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(5, -8);
    ctx.lineTo(2, -1);
    ctx.lineTo(-3, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'berries') {
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.ellipse(0, -6, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e53935';
    for (const [bx, by] of [[-6, 3], [0, 5], [6, 3]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'meat') {
    ctx.fillStyle = '#a1887f';
    ctx.beginPath();
    ctx.arc(-6, -4, 3, 0, Math.PI * 2);
    ctx.arc(-9, -7, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d3b2f';
    ctx.beginPath();
    ctx.ellipse(3, 2, 9, 6, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#20242a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.grassTufts = [];
    // Deterministic tufts so the ground does not shimmer between frames.
    let s = 987654321;
    const rnd = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 900; i++) {
      this.grassTufts.push({
        x: rnd() * C.WORLD_WIDTH,
        y: rnd() * C.WORLD_HEIGHT,
        len: 5 + rnd() * 7,
        shade: rnd(),
      });
    }
  }

  draw(game, time) {
    const { ctx } = this;
    const { world, player } = game;
    const camX = clamp(player.x - C.VIEW_WIDTH / 2, 0, C.WORLD_WIDTH - C.VIEW_WIDTH);
    const camY = clamp(player.y - C.VIEW_HEIGHT / 2, 0, C.WORLD_HEIGHT - C.VIEW_HEIGHT);
    ctx.save();
    ctx.clearRect(0, 0, C.VIEW_WIDTH, C.VIEW_HEIGHT);
    this.drawGround(ctx, camX, camY, world, time);
    this.drawStructures(ctx, camX, camY, world, time);
    this.drawGatherables(ctx, camX, camY, world, time);
    this.drawPickups(ctx, camX, camY, world);
    this.drawWolves(ctx, camX, camY, world, time);
    this.drawPlayer(ctx, camX, camY, player, time, world);
    this.drawParticles(ctx, camX, camY, world);
    this.drawNight(ctx, world, camX, camY, time);
    ctx.restore();
    this.drawHud(ctx, game, time);
  }

  drawGround(ctx, camX, camY, world, time) {
    const dayFrac = world.timeOfDay;
    const warm = dayFrac < 0.12 || dayFrac > 0.9 ? 1 : 0; // dawn / dusk gold
    ctx.fillStyle = warm ? '#7fae56' : '#79a854';
    ctx.fillRect(0, 0, C.VIEW_WIDTH, C.VIEW_HEIGHT);
    // Soft patches of meadow.
    for (let i = 0; i < 24; i++) {
      const px = ((i * 397) % C.WORLD_WIDTH) - camX;
      const py = ((i * 631) % C.WORLD_HEIGHT) - camY;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,60,0,0.06)';
      ctx.beginPath();
      ctx.ellipse(px, py, 180, 110, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grass tufts in view.
    ctx.strokeStyle = 'rgba(40,90,30,0.55)';
    ctx.lineWidth = 1.5;
    for (const tuft of this.grassTufts) {
      const sx = tuft.x - camX;
      const sy = tuft.y - camY;
      if (sx < -10 || sx > C.VIEW_WIDTH + 10 || sy < -10 || sy > C.VIEW_HEIGHT + 10) continue;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 3, sy - tuft.len);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 3, sy - tuft.len);
      ctx.stroke();
    }
    // World border: the wilds end in dense pines.
    ctx.fillStyle = '#2f5d33';
    ctx.fillRect(-camX, -camY, C.WORLD_WIDTH, 26);
    ctx.fillRect(-camX, C.WORLD_HEIGHT - 26 - camY, C.WORLD_WIDTH, 26);
    ctx.fillRect(-camX, -camY, 26, C.WORLD_HEIGHT);
    ctx.fillRect(C.WORLD_WIDTH - 26 - camX, -camY, 26, C.WORLD_HEIGHT);
    void time;
  }

  drawGatherables(ctx, camX, camY, world, time) {
    // Berry bushes (low, drawn first so trees overlap them naturally).
    for (const bush of world.bushes) {
      if (bush.empty) continue;
      const sx = bush.x - camX;
      const sy = bush.y - camY;
      ctx.fillStyle = '#3e7d32';
      ctx.beginPath();
      ctx.arc(sx - 10, sy, 14, 0, Math.PI * 2);
      ctx.arc(sx + 10, sy, 14, 0, Math.PI * 2);
      ctx.arc(sx, sy - 8, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e53935';
      for (let i = 0; i < bush.berries; i++) {
        const a = (i / Math.max(1, bush.berries)) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * 11, sy - 4 + Math.sin(a) * 7, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Rocks.
    for (const rock of world.rocks) {
      if (rock.mined) continue;
      const sx = rock.x - camX;
      const sy = rock.y - camY;
      const r = 20 * rock.size;
      ctx.fillStyle = '#8d949e';
      ctx.beginPath();
      ctx.moveTo(sx - r, sy + r * 0.5);
      ctx.lineTo(sx - r * 0.6, sy - r * 0.7);
      ctx.lineTo(sx + r * 0.5, sy - r * 0.85);
      ctx.lineTo(sx + r, sy + r * 0.3);
      ctx.lineTo(sx + r * 0.4, sy + r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#aab2bd';
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.6, sy - r * 0.7);
      ctx.lineTo(sx + r * 0.5, sy - r * 0.85);
      ctx.lineTo(sx + r * 0.2, sy - r * 0.2);
      ctx.lineTo(sx - r * 0.2, sy - r * 0.15);
      ctx.closePath();
      ctx.fill();
    }
    // Trees, sorted by y so nearer trunks overlap farther crowns.
    const trees = [...world.trees].sort((a, b) => a.y - b.y);
    for (const tree of trees) {
      if (tree.felled) {
        const sx = tree.x - camX;
        const sy = tree.y - camY;
        ctx.fillStyle = '#8d6e63';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 14, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a1887f';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 8, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      const sx = tree.x - camX;
      const sy = tree.y - camY;
      const sway = Math.sin(time * 1.2 + tree.sway) * 2.5;
      const s = tree.size;
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(sx - 5 * s, sy - 26 * s, 10 * s, 30 * s);
      ctx.fillStyle = '#2e7d32';
      ctx.beginPath();
      ctx.arc(sx + sway, sy - 44 * s, 26 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#388e3c';
      ctx.beginPath();
      ctx.arc(sx + sway - 12 * s, sy - 30 * s, 18 * s, 0, Math.PI * 2);
      ctx.arc(sx + sway + 12 * s, sy - 30 * s, 18 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(sx + sway - 8 * s, sy - 52 * s, 9 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawStructures(ctx, camX, camY, world, time) {
    for (const shelter of world.shelters) {
      const sx = shelter.x - camX;
      const sy = shelter.y - camY;
      // Warm lamplight spilling from the doorway.
      ctx.fillStyle = 'rgba(255, 200, 90, 0.16)';
      ctx.beginPath();
      ctx.arc(sx, sy, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8d6e63';
      ctx.beginPath();
      ctx.moveTo(sx - 52, sy + 22);
      ctx.lineTo(sx, sy - 46);
      ctx.lineTo(sx + 52, sy + 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a1887f';
      ctx.beginPath();
      ctx.moveTo(sx - 40, sy + 22);
      ctx.lineTo(sx, sy - 30);
      ctx.lineTo(sx + 40, sy + 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(sx - 13, sy - 2, 26, 24);
      ctx.fillStyle = '#ffb74d';
      ctx.fillRect(sx - 9, sy + 2, 18, 16);
    }
    for (const fire of world.campfires) {
      const sx = fire.x - camX;
      const sy = fire.y - camY;
      const flicker = 1 + (fire.flicker - 0.5) * 0.25;
      const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, C.CAMPFIRE_RADIUS * 0.85 * flicker);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.34)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, C.CAMPFIRE_RADIUS * 0.85 * flicker, 0, Math.PI * 2);
      ctx.fill();
      // Stone ring.
      ctx.fillStyle = '#78909c';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 13, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Logs.
      ctx.strokeStyle = '#6d4c41';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx - 13, sy + 4);
      ctx.lineTo(sx + 13, sy - 4);
      ctx.moveTo(sx - 13, sy - 4);
      ctx.lineTo(sx + 13, sy + 4);
      ctx.stroke();
      // Flame.
      const h = 26 * flicker;
      ctx.fillStyle = '#ff7b2f';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8 - h);
      ctx.quadraticCurveTo(sx + 13, sy - 6, sx + 7, sy + 4);
      ctx.quadraticCurveTo(sx, sy + 10, sx - 7, sy + 4);
      ctx.quadraticCurveTo(sx - 13, sy - 6, sx, sy - 8 - h);
      ctx.fill();
      ctx.fillStyle = '#ffca28';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 4 - h * 0.55);
      ctx.quadraticCurveTo(sx + 7, sy - 2, sx + 4, sy + 4);
      ctx.quadraticCurveTo(sx, sy + 8, sx - 4, sy + 4);
      ctx.quadraticCurveTo(sx - 7, sy - 2, sx, sy - 4 - h * 0.55);
      ctx.fill();
      void time;
    }
  }

  drawPickups(ctx, camX, camY, world) {
    for (const p of world.pickups) {
      const sx = p.x - camX;
      const sy = p.y - camY;
      // Gentle bob so drops catch the eye.
      const bob = Math.sin(performance.now() / 300 + p.x) * 2;
      drawItemIcon(ctx, p.kind, sx, sy + bob);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('meat', sx, sy + 16 + bob);
    }
  }

  drawWolves(ctx, camX, camY, world, time) {
    for (const wolf of world.wolves) {
      const sx = wolf.x - camX;
      const sy = wolf.y - camY;
      const bob = Math.sin(time * 6 + wolf.phase) * 2;
      const facing = wolf.x < C.PLAYER_START_X ? 1 : -1;
      ctx.fillStyle = wolf.flash > 0 ? '#ff5252' : '#37474f';
      // Body and head.
      ctx.beginPath();
      ctx.ellipse(sx, sy + bob, 26, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx + facing * 24, sy - 8 + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      // Ears.
      ctx.beginPath();
      ctx.moveTo(sx + facing * 18, sy - 16 + bob);
      ctx.lineTo(sx + facing * 22, sy - 26 + bob);
      ctx.lineTo(sx + facing * 27, sy - 15 + bob);
      ctx.closePath();
      ctx.fill();
      // Tail.
      ctx.strokeStyle = '#37474f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(sx - facing * 24, sy - 2 + bob);
      ctx.quadraticCurveTo(sx - facing * 38, sy - 12 + bob, sx - facing * 34, sy - 20 + bob);
      ctx.stroke();
      // Legs.
      ctx.strokeStyle = '#263238';
      ctx.lineWidth = 4;
      for (const lx of [-14, -4, 8, 16]) {
        const swing = Math.sin(time * 9 + wolf.phase + lx) * 3;
        ctx.beginPath();
        ctx.moveTo(sx + lx, sy + 8 + bob);
        ctx.lineTo(sx + lx + swing, sy + 16);
        ctx.stroke();
      }
      // Glowing eyes — the threat is readable even in the dark.
      ctx.fillStyle = '#ff1744';
      ctx.beginPath();
      ctx.arc(sx + facing * 27, sy - 10 + bob, 2.6, 0, Math.PI * 2);
      ctx.arc(sx + facing * 21, sy - 10 + bob, 2.6, 0, Math.PI * 2);
      ctx.fill();
      // Health pips.
      if (wolf.health < C.WOLF_HEALTH) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(sx - 16, sy - 34 + bob, 32, 5);
        ctx.fillStyle = '#ef5350';
        ctx.fillRect(sx - 16, sy - 34 + bob, 32 * (wolf.health / C.WOLF_HEALTH), 5);
      }
    }
  }

  drawPlayer(ctx, camX, camY, player, time, world) {
    const sx = player.x - camX;
    const sy = player.y - camY;
    const moving = player.moving;
    const bob = moving ? Math.sin(time * 11) * 2.5 : Math.sin(time * 2) * 1;
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 16, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Axe swing arc.
    if (player.attackAnim > 0) {
      const prog = 1 - player.attackAnim / 0.28;
      const a0 = player.facingAngle - C.ATTACK_ARC / 2 + prog * C.ATTACK_ARC;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, 58, a0 - 0.5, a0 + 0.5);
      ctx.stroke();
    }
    // Body: green tunic, brown boots, straw hat.
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(sx - 9, sy + 6 + bob, 7, 10);
    ctx.fillRect(sx + 2, sy + 6 + bob, 7, 10);
    ctx.fillStyle = '#43a047';
    ctx.beginPath();
    ctx.arc(sx, sy + bob, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffccbc';
    ctx.beginPath();
    ctx.arc(sx, sy - 16 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    // Eyes look toward movement.
    const ex = Math.cos(player.facingAngle) * 3;
    const ey = Math.sin(player.facingAngle) * 2;
    ctx.fillStyle = '#212121';
    ctx.beginPath();
    ctx.arc(sx - 3.5 + ex, sy - 17 + ey + bob, 1.8, 0, Math.PI * 2);
    ctx.arc(sx + 3.5 + ex, sy - 17 + ey + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Straw hat.
    ctx.fillStyle = '#fdd835';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 22 + bob, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f9a825';
    ctx.beginPath();
    ctx.arc(sx, sy - 24 + bob, 7, Math.PI, 0);
    ctx.fill();
    // Axe in hand.
    const ax = sx + Math.cos(player.facingAngle) * 20;
    const ay = sy + Math.sin(player.facingAngle) * 20 + bob;
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + Math.cos(player.facingAngle - 0.6) * 10, ay + Math.sin(player.facingAngle - 0.6) * 10);
    ctx.stroke();
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath();
    ctx.arc(ax + Math.cos(player.facingAngle - 0.6) * 12, ay + Math.sin(player.facingAngle - 0.6) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
    // Firelight on the player at night.
    if (isNight(world) && nearCampfire(world, player.x, player.y, C.CAMPFIRE_RADIUS + 40)) {
      ctx.fillStyle = 'rgba(255, 180, 80, 0.12)';
      ctx.beginPath();
      ctx.arc(sx, sy, 30, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawParticles(ctx, camX, camY, world) {
    for (const p of world.particles) {
      ctx.globalAlpha = clamp(p.ttl / p.maxTtl, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - camX, p.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawNight(ctx, world, camX, camY, time) {
    const dark = darkness(world);
    if (dark <= 0.01) return;
    // Stars.
    ctx.fillStyle = `rgba(255,255,255,${0.85 * dark})`;
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173 + 41) % C.VIEW_WIDTH);
      const y = ((i * 311 + 97) % 320);
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.globalAlpha = dark * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Moon.
    const mx = C.VIEW_WIDTH - 130;
    const my = 90;
    ctx.fillStyle = `rgba(240,240,220,${0.95 * dark})`;
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(200,200,180,${0.9 * dark})`;
    ctx.beginPath();
    ctx.arc(mx - 8, my - 5, 6, 0, Math.PI * 2);
    ctx.arc(mx + 7, my + 8, 4, 0, Math.PI * 2);
    ctx.fill();
    // Darkness, punched through by every campfire's glow.
    ctx.fillStyle = `rgba(8, 12, 40, ${0.62 * dark})`;
    ctx.fillRect(0, 0, C.VIEW_WIDTH, C.VIEW_HEIGHT);
    for (const fire of world.campfires) {
      const sx = fire.x - camX;
      const sy = fire.y - camY;
      const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, C.CAMPFIRE_RADIUS * 1.15);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, C.CAMPFIRE_RADIUS * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    // A small halo of moonlight keeps the player readable.
    void time;
  }

  drawHud(ctx, game, time) {
    const { world, player } = game;
    // Top bar.
    ctx.fillStyle = 'rgba(12, 18, 12, 0.62)';
    ctx.fillRect(0, 0, C.VIEW_WIDTH, 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🌲 Emberwild — Day ${world.day} / ${C.DAYS_TO_WIN}`, 16, 20);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8dc';
    const clock = isNight(world) ? 'Night — wolves hunt' : world.timeOfDay < 0.12 ? 'Dawn' : world.timeOfDay > 0.5 ? 'Dusk' : 'Day — gather & build';
    ctx.fillText(clock, 16, 44);

    // Day progress dial.
    const dialX = 430;
    const dialY = 32;
    ctx.strokeStyle = '#78909c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 20, 0, Math.PI * 2);
    ctx.stroke();
    const angle = -Math.PI / 2 + world.timeOfDay * Math.PI * 2;
    ctx.fillStyle = isNight(world) ? '#eceff1' : '#ffd54f';
    ctx.beginPath();
    ctx.arc(dialX + Math.cos(angle) * 20, dialY + Math.sin(angle) * 20, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eceff1';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isNight(world) ? 'Night' : 'Day', dialX, dialY + 34);

    // Health + hunger bars.
    drawBar(ctx, 520, 14, C.HUD_BAR_WIDTH, 16, player.health / C.HEALTH_MAX, '#e53935', `HP ${Math.ceil(player.health)}`);
    drawBar(ctx, 520, 38, C.HUD_BAR_WIDTH, 16, player.hunger / C.HUNGER_MAX, '#fb8c00', `Food ${Math.ceil(player.hunger)}`);

    // Inventory slots with icons drawn in canvas (no emoji font needed).
    const inv = player.inventory;
    const slots = [
      { kind: 'wood', label: 'Wood', n: inv.wood || 0 },
      { kind: 'stone', label: 'Stone', n: inv.stone || 0 },
      { kind: 'berries', label: 'Berry', n: inv.berries || 0 },
      { kind: 'meat', label: 'Meat', n: inv.meat || 0 },
    ];
    let ix = 770;
    ctx.textAlign = 'center';
    for (const slot of slots) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(ix, 10, 62, 44);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.strokeRect(ix, 10, 62, 44);
      drawItemIcon(ctx, slot.kind, ix + 31, 26);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`${slot.label} ${slot.n}`, ix + 31, 45);
      ix += 70;
    }

    // Craft hints.
    ctx.textAlign = 'right';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#ffe082';
    const fireOk = (inv.wood || 0) >= C.CAMPFIRE_COST.wood && (inv.stone || 0) >= C.CAMPFIRE_COST.stone;
    const shelterOk = (inv.wood || 0) >= C.SHELTER_COST.wood && (inv.stone || 0) >= C.SHELTER_COST.stone;
    ctx.fillText(`[1] Campfire ${C.CAMPFIRE_COST.wood} wood + ${C.CAMPFIRE_COST.stone} stone ${fireOk ? '✓' : ''}`, C.VIEW_WIDTH - 16, 20);
    ctx.fillText(`[2] Shelter ${C.SHELTER_COST.wood} wood + ${C.SHELTER_COST.stone} stone ${shelterOk ? '✓' : ''}`, C.VIEW_WIDTH - 16, 42);

    // Messages.
    ctx.textAlign = 'left';
    let my = 92;
    for (const m of world.messages) {
      ctx.globalAlpha = clamp(m.ttl, 0, 1);
      ctx.fillStyle = m.kind === 'danger' ? '#ffcdd2' : m.kind === 'good' ? '#c8e6c9' : '#eceff1';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(m.text, 16, my);
      my += 24;
    }
    ctx.globalAlpha = 1;

    // Gather prompt.
    if (game.nearTarget) {
      const names = { tree: 'Chop tree [E] — wood', rock: 'Mine rock [E] — stone', bush: 'Pick berries [E]' };
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      const label = names[game.nearTarget.kind] || 'Gather [E]';
      ctx.font = 'bold 15px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 24;
      ctx.fillRect(C.VIEW_WIDTH / 2 - w / 2, C.VIEW_HEIGHT - 96, w, 32);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(label, C.VIEW_WIDTH / 2, C.VIEW_HEIGHT - 79);
    }

    // Bottom help.
    ctx.fillStyle = 'rgba(12, 18, 12, 0.55)';
    ctx.fillRect(0, C.VIEW_HEIGHT - 30, C.VIEW_WIDTH, 30);
    ctx.fillStyle = '#cfd8dc';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / arrows — move   •   E — gather   •   Space — swing axe   •   Q — eat berry   •   R — eat meat   •   1 — campfire   •   2 — shelter   •   M — mute', C.VIEW_WIDTH / 2, C.VIEW_HEIGHT - 15);

    // Overlays.
    if (game.phase === 'start') this.drawStart(ctx, time);
    if (game.phase === 'won') this.drawEnd(ctx, true, world);
    if (game.phase === 'lost') this.drawEnd(ctx, false, world);
  }

  drawStart(ctx, time) {
    ctx.fillStyle = 'rgba(6, 12, 8, 0.72)';
    ctx.fillRect(0, 0, C.VIEW_WIDTH, C.VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('🌲 EMBERWILD', C.VIEW_WIDTH / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Survive 3 days in the wilds. Gather, build, and outlast the night.', C.VIEW_WIDTH / 2, 305);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#c8e6c9';
    ctx.fillText('Chop wood • Pick berries • Mine stone • Build a campfire & shelter', C.VIEW_WIDTH / 2, 350);
    ctx.fillText('Wolves hunt after dark — firelight keeps them back. Eat to stay alive.', C.VIEW_WIDTH / 2, 378);
    const pulse = 0.65 + 0.35 * Math.sin(time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to begin', C.VIEW_WIDTH / 2, 450);
    ctx.globalAlpha = 1;
  }

  drawEnd(ctx, won, world) {
    ctx.fillStyle = won ? 'rgba(20, 50, 20, 0.78)' : 'rgba(50, 10, 10, 0.78)';
    ctx.fillRect(0, 0, C.VIEW_WIDTH, C.VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(won ? '🏆 You survived!' : '💀 The wilds claimed you', C.VIEW_WIDTH / 2, 300);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(
      won
        ? `Three dawns, ${world.day - 1} nights — Emberwild is yours.`
        : `You fell on day ${world.day}. The forest keeps your story.`,
      C.VIEW_WIDTH / 2,
      355,
    );
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8dc';
    ctx.fillText('Press R to play again', C.VIEW_WIDTH / 2, 410);
  }
}
