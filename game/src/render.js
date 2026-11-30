// Everything the eye sees: the valley, its creatures, the day-night light, the
// weather, and the HUD — all drawn on one canvas, in the same hand-drawn style.
import { DAY, PLAYER, RECIPES, WORLD } from './config.js';
import { dayFraction, isNight, lightLevel } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');
  let viewW = 1280;
  let viewH = 800;
  let dpr = 1;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    viewW = canvas.clientWidth || window.innerWidth;
    viewH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    lightCanvas.width = canvas.width;
    lightCanvas.height = canvas.height;
  }
  resize();
  window.addEventListener('resize', resize);

  function cameraFor(player) {
    const x = Math.max(0, Math.min(WORLD.width - viewW, player.x - viewW / 2));
    const y = Math.max(0, Math.min(WORLD.height - viewH, player.y - viewH / 2));
    return { x, y, toWorld: (sx, sy) => ({ x: x + sx, y: y + sy }) };
  }

  function drawGround(state, cam) {
    const night = isNight(state);
    ctx.fillStyle = night ? '#1d2b1a' : '#4a7a3d';
    ctx.fillRect(0, 0, viewW, viewH);
    // Soft patches of lighter grass, fixed by a hash of their grid cell.
    const cell = 130;
    const x0 = Math.floor(cam.x / cell);
    const y0 = Math.floor(cam.y / cell);
    for (let gx = x0; gx * cell < cam.x + viewW + cell; gx += 1) {
      for (let gy = y0; gy * cell < cam.y + viewH + cell; gy += 1) {
        const h = hash(gx * 31 + gy * 57);
        if (h < 0.35) {
          ctx.fillStyle = night ? 'rgba(255,255,255,0.015)' : `rgba(255,255,220,${0.02 + h * 0.03})`;
          ctx.beginPath();
          ctx.ellipse(gx * cell + cell / 2 - cam.x, gy * cell + cell / 2 - cam.y, cell * 0.62, cell * 0.45, 0, 0, TAU);
          ctx.fill();
        }
      }
    }
    // The pond, with a sandy shore and slow ripples.
    const pond = WORLD.pond;
    ctx.save();
    ctx.translate(pond.x - cam.x, pond.y - cam.y);
    ctx.fillStyle = night ? '#8a7a4a' : '#c9b078';
    ctx.beginPath();
    ctx.ellipse(0, 0, pond.rx + 12, pond.ry + 12, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = night ? '#16283e' : '#2e6f8e';
    ctx.beginPath();
    ctx.ellipse(0, 0, pond.rx, pond.ry, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const r = 0.4 + 0.2 * i;
      ctx.beginPath();
      ctx.ellipse(0, 0, pond.rx * r, pond.ry * r, 0, 0, TAU);
      ctx.globalAlpha = 0.25 - i * 0.06;
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Grass tufts and flowers in view.
    ctx.strokeStyle = night ? '#2c4a26' : '#3c6b31';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const tuft of state.tufts) {
      const sx = tuft.x - cam.x;
      const sy = tuft.y - cam.y;
      if (sx < -10 || sx > viewW + 10 || sy < -10 || sy > viewH + 10) continue;
      ctx.moveTo(sx - 4, sy);
      ctx.lineTo(sx - 5 + tuft.lean * 6, sy - 9);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + tuft.lean * 6, sy - 11);
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + 5 + tuft.lean * 6, sy - 8);
    }
    ctx.stroke();
    for (const flower of state.flowers) {
      const sx = flower.x - cam.x;
      const sy = flower.y - cam.y;
      if (sx < -10 || sx > viewW + 10 || sy < -10 || sy > viewH + 10) continue;
      ctx.fillStyle = flower.color;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, TAU);
      ctx.fill();
    }
  }

  function drawPine(tree, cam, time) {
    const sx = tree.x - cam.x;
    const sy = tree.y - cam.y;
    const sway = Math.sin(time * 0.9 + tree.sway) * 2;
    const s = tree.size;
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(sx - 3 * s, sy - 4 * s, 6 * s, 12 * s);
    ctx.fillStyle = '#2c5a2a';
    for (let i = 0; i < 3; i += 1) {
      const w = (30 - i * 7) * s;
      const y = sy - (8 + i * 14) * s;
      ctx.beginPath();
      ctx.moveTo(sx - w / 2 + sway * (i * 0.4), y + 12 * s);
      ctx.lineTo(sx + sway * (i * 0.4), y - 8 * s);
      ctx.lineTo(sx + w / 2 + sway * (i * 0.4), y + 12 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#3a7a35';
    ctx.beginPath();
    ctx.moveTo(sx - 11 * s + sway * 0.8, sy - 12 * s);
    ctx.lineTo(sx + sway * 0.8, sy - 30 * s);
    ctx.lineTo(sx + 11 * s + sway * 0.8, sy - 12 * s);
    ctx.closePath();
    ctx.fill();
  }

  function drawRock(rock, cam) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    const s = rock.size;
    ctx.fillStyle = '#7d838a';
    ctx.beginPath();
    ctx.moveTo(sx - 20 * s, sy + 6 * s);
    ctx.lineTo(sx - 12 * s, sy - 14 * s);
    ctx.lineTo(sx + 8 * s, sy - 16 * s);
    ctx.lineTo(sx + 20 * s, sy + 2 * s);
    ctx.lineTo(sx + 10 * s, sy + 10 * s);
    ctx.lineTo(sx - 10 * s, sy + 10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.moveTo(sx - 12 * s, sy - 14 * s);
    ctx.lineTo(sx + 8 * s, sy - 16 * s);
    ctx.lineTo(sx + 2 * s, sy - 2 * s);
    ctx.lineTo(sx - 8 * s, sy - 2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c8a24a';
    ctx.beginPath();
    ctx.arc(sx + 10 * s, sy - 4 * s, 2.5, 0, TAU);
    ctx.arc(sx - 6 * s, sy + 2 * s, 2, 0, TAU);
    ctx.fill();
  }

  function drawBush(bush, cam, time) {
    const sx = bush.x - cam.x;
    const sy = bush.y - cam.y;
    const sway = Math.sin(time * 1.3 + bush.sway) * 1.5;
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.arc(sx - 10 + sway, sy, 12, 0, TAU);
    ctx.arc(sx + 10 + sway, sy - 2, 12, 0, TAU);
    ctx.arc(sx + sway, sy - 10, 13, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3f8a37';
    ctx.beginPath();
    ctx.arc(sx - 6 + sway, sy - 6, 7, 0, TAU);
    ctx.arc(sx + 8 + sway, sy - 8, 6, 0, TAU);
    ctx.fill();
    if (bush.berries > 0) {
      ctx.fillStyle = '#d63a4a';
      for (let i = 0; i < bush.berries; i += 1) {
        const bx = sx - 12 + i * 9 + sway;
        const by = sy - 2 - (i % 2) * 7;
        ctx.beginPath();
        ctx.arc(bx, by, 3.5, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawFire(fire, cam, time) {
    const sx = fire.x - cam.x;
    const sy = fire.y - cam.y;
    ctx.fillStyle = '#8a8f96';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 16, sy + Math.sin(a) * 10, 5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(sx - 12, sy - 3, 24, 5);
    ctx.fillRect(sx - 10, sy + 2, 20, 4);
    const flick = Math.sin(time * 13) * 2 + Math.sin(time * 29 + 1) * 1.5;
    ctx.fillStyle = '#e8641e';
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy + 2);
    ctx.quadraticCurveTo(sx - 12, sy - 16 + flick, sx + flick * 0.4, sy - 26 + flick);
    ctx.quadraticCurveTo(sx + 12, sy - 14 + flick, sx + 9, sy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy + 2);
    ctx.quadraticCurveTo(sx - 6, sy - 10 + flick * 0.6, sx, sy - 16 + flick * 0.6);
    ctx.quadraticCurveTo(sx + 6, sy - 10 + flick * 0.6, sx + 5, sy + 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawShelter(shelter, cam) {
    const sx = shelter.x - cam.x;
    const sy = shelter.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 10, 44, 10, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8a6b42';
    ctx.beginPath();
    ctx.moveTo(sx - 42, sy + 12);
    ctx.lineTo(sx, sy - 34);
    ctx.lineTo(sx + 42, sy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8825a';
    ctx.beginPath();
    ctx.moveTo(sx - 30, sy + 12);
    ctx.lineTo(sx, sy - 22);
    ctx.lineTo(sx + 30, sy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e2015';
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 12);
    ctx.lineTo(sx, sy - 8);
    ctx.lineTo(sx + 12, sy + 12);
    ctx.closePath();
    ctx.fill();
  }

  function drawWolf(wolf, cam, state, time) {
    const sx = wolf.x - cam.x;
    const sy = wolf.y - cam.y;
    const angle = Math.atan2(state.player.y - wolf.y, state.player.x - wolf.x);
    const bob = Math.sin(time * 9 + wolf.howl) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 18, 6, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(sx, sy + bob);
    ctx.rotate(angle);
    ctx.fillStyle = '#5c5f66';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 11, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -6);
    ctx.lineTo(30, -2);
    ctx.lineTo(30, 3);
    ctx.lineTo(16, 7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.lineTo(-26, -14);
    ctx.lineTo(-24, -2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -9);
    ctx.lineTo(12, -18);
    ctx.lineTo(16, -8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, 9);
    ctx.lineTo(12, 18);
    ctx.lineTo(16, 8);
    ctx.closePath();
    ctx.fill();
    if (isNight(state)) {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(12, -4, 2, 0, TAU);
      ctx.arc(12, 4, 2, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1c1e22';
      ctx.beginPath();
      ctx.arc(12, -4, 1.8, 0, TAU);
      ctx.arc(12, 4, 1.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer(player, cam, time) {
    const sx = player.x - cam.x;
    const sy = player.y - cam.y + (player.moving ? Math.sin(player.stepPhase) * 1.5 : 0);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 14, 16, 6, 0, 0, TAU);
    ctx.fill();
    // The axe: swung in an arc while the swing timer runs, else slung on the back.
    const swing = player.swingTimer > 0 ? 1 - player.swingTimer / 0.22 : 0;
    const axeAngle = player.swingAngle - 1.2 + swing * 2.4;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(axeAngle);
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.fillStyle = '#b9c0c8';
    ctx.beginPath();
    ctx.moveTo(26, -7);
    ctx.lineTo(36, 0);
    ctx.lineTo(26, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Cloak, hood, and the face turned toward the aim.
    ctx.fillStyle = '#2e6b57';
    ctx.beginPath();
    ctx.arc(sx, sy, PLAYER.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3f8a6f';
    ctx.beginPath();
    ctx.arc(sx + Math.cos(player.facing) * 5, sy + Math.sin(player.facing) * 5, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2d5a7';
    ctx.beginPath();
    ctx.arc(sx + Math.cos(player.facing) * 9, sy + Math.sin(player.facing) * 9, 5.5, 0, TAU);
    ctx.fill();
    if (player.gatherTarget) {
      const p = player.gatherProgress / 0.55;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy - 26, 10, -Math.PI / 2, -Math.PI / 2 + p * TAU);
      ctx.stroke();
    }
  }

  function drawLighting(state, cam) {
    const light = lightLevel(state);
    const darkness = Math.max(0, (1 - light) * 0.82);
    if (darkness <= 0.01 && !state.raining) return;
    lightCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lightCtx.clearRect(0, 0, viewW, viewH);
    lightCtx.fillStyle = `rgba(7, 10, 28, ${darkness})`;
    lightCtx.fillRect(0, 0, viewW, viewH);
    lightCtx.globalCompositeOperation = 'destination-out';
    function hole(x, y, radius, strength) {
      const g = lightCtx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.7})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(x, y, radius, 0, TAU);
      lightCtx.fill();
    }
    const player = state.player;
    hole(player.x - cam.x, player.y - cam.y, state.torchLit ? 260 : 150, 0.95);
    for (const fire of state.fires) {
      if (fire.lit) hole(fire.x - cam.x, fire.y - cam.y, 240, 0.98);
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0, viewW, viewH);
    // Warm firelight laid back over the dark.
    for (const fire of state.fires) {
      if (!fire.lit) continue;
      const g = ctx.createRadialGradient(fire.x - cam.x, fire.y - cam.y, 0, fire.x - cam.x, fire.y - cam.y, 220);
      g.addColorStop(0, 'rgba(255,170,60,0.20)');
      g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fire.x - cam.x, fire.y - cam.y, 220, 0, TAU);
      ctx.fill();
    }
  }

  function drawWeather(state, cam) {
    const time = state.time;
    // Drifting cloud shadows, day and night alike.
    ctx.fillStyle = isNight(state) ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.10)';
    for (let i = 0; i < 5; i += 1) {
      const cx = ((hash(i * 7 + 3) * WORLD.width + time * (6 + i * 2)) % (WORLD.width + 400)) - 200 - cam.x;
      const cy = hash(i * 13 + 5) * WORLD.height - cam.y;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 220, 70, 0, 0, TAU);
      ctx.fill();
    }
    if (!state.raining && state.rainStrength <= 0) {
      // No rain: fall through to the dawn and dusk light below.
    } else {
      ctx.strokeStyle = `rgba(174, 194, 224, ${0.35 * Math.max(state.rainStrength, 0.4)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 110; i += 1) {
        const speed = 620 + hash(i) * 260;
        const x = (hash(i * 3 + 1) * (viewW + 200) + time * 40) % (viewW + 200) - 100;
        const y = (hash(i * 5 + 2) * (viewH + 200) + time * speed) % (viewH + 200) - 100;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 16);
      }
      ctx.stroke();
    }
    // Morning mist and golden first light, and the orange edge of dusk.
    const f = dayFraction(state);
    if (f < 0.16) {
      const strength = 1 - f / 0.16;
      ctx.fillStyle = `rgba(255, 190, 90, ${0.20 * strength})`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.fillStyle = `rgba(240, 240, 220, ${0.18 * strength})`;
      for (let i = 0; i < 4; i += 1) {
        const mx = ((hash(i * 11 + 7) * WORLD.width + time * (10 + i * 3)) % (WORLD.width + 500)) - 250 - cam.x;
        const my = hash(i * 17 + 2) * WORLD.height - cam.y;
        ctx.beginPath();
        ctx.ellipse(mx, my, 300, 60, 0, 0, TAU);
        ctx.fill();
      }
    } else if (f > 0.55 && f < DAY.daylight) {
      const strength = (f - 0.55) / (DAY.daylight - 0.55);
      ctx.fillStyle = `rgba(255, 120, 40, ${0.08 * strength})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  function bar(x, y, w, h, frac, fill, label, text) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.fillStyle = fill;
    if (frac > 0.01) {
      roundRect(ctx, x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#f2f0e4';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
  }

  function drawHud(state, hint) {
    const player = state.player;
    const inv = state.inventory;
    // Top-left: health, hunger, and the day dial.
    bar(16, 16, 220, 22, player.health / PLAYER.maxHealth, player.health > 30 ? '#c94f42' : '#e8b13c', 'HEALTH', `${Math.ceil(player.health)}`);
    bar(16, 44, 220, 22, player.hunger / PLAYER.maxHunger, '#e08a2e', 'HUNGER', `${Math.ceil(player.hunger)}`);
    const dialX = 258;
    const dialY = 37;
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    ctx.beginPath();
    ctx.arc(dialX, dialY, 26, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 240, 228, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 26, 0, TAU);
    ctx.stroke();
    const f = dayFraction(state);
    const marker = -Math.PI / 2 + f * TAU;
    const night = isNight(state);
    ctx.fillStyle = night ? '#d8dcef' : '#f5c542';
    ctx.beginPath();
    ctx.arc(dialX + Math.cos(marker) * 18, dialY + Math.sin(marker) * 18, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2f0e4';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(night ? `Night ${state.day}` : `Day ${state.day}`, dialX + 34, dialY - 7);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(242, 240, 228, 0.8)';
    ctx.fillText(night ? 'wolves are out' : 'gather before dark', dialX + 34, dialY + 9);

    // Top-right: the score.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f2f0e4';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`${state.score}`, viewW - 16, 30);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(242, 240, 228, 0.8)';
    ctx.fillText('SCORE', viewW - 16, 48);

    // Bottom: the inventory, and what each craft costs.
    const slots = [
      { label: 'WOOD', count: inv.wood },
      { label: 'STONE', count: inv.stone },
      { label: 'BERRY', count: inv.berry },
      { label: 'FLINT', count: inv.flint },
    ];
    const slotW = 86;
    const slotH = 52;
    const totalW = slots.length * slotW + (slots.length - 1) * 8;
    let sx = (viewW - totalW) / 2;
    const sy = viewH - slotH - 16;
    ctx.textAlign = 'center';
    for (const slot of slots) {
      ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
      roundRect(ctx, sx, sy, slotW, slotH, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 240, 228, 0.35)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, sx, sy, slotW, slotH, 8);
      ctx.stroke();
      ctx.fillStyle = '#f2f0e4';
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.fillText(String(slot.count), sx + slotW / 2, sy + 21);
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(242, 240, 228, 0.75)';
      ctx.fillText(slot.label, sx + slotW / 2, sy + 41);
      sx += slotW + 8;
    }
    if (state.torchLit) {
      ctx.fillStyle = '#f5c542';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('🔥 torch lit', 16, viewH - 76);
    }
    // Craft keys, dimmed when unaffordable.
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    const crafts = [
      { key: '1', recipe: RECIPES.campfire },
      { key: '2', recipe: RECIPES.shelter },
      { key: '3', recipe: RECIPES.torch },
    ];
    let cy = viewH - 104;
    for (const { key, recipe } of crafts) {
      const cost = Object.entries(recipe)
        .filter(([item]) => !['name', 'key', 'blurb'].includes(item))
        .map(([item, n]) => `${n} ${item}`)
        .join(' + ');
      const affords = Object.entries(recipe).every(([item, n]) => ['name', 'key', 'blurb'].includes(item) || (inv[item] ?? 0) >= n);
      ctx.fillStyle = affords ? 'rgba(242, 240, 228, 0.9)' : 'rgba(242, 240, 228, 0.45)';
      ctx.fillText(`[${key}] ${recipe.name} — ${cost}`, 16, cy);
      cy -= 18;
    }
    // The context hint, and the toasts above it.
    if (hint) {
      ctx.textAlign = 'center';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
      const w = ctx.measureText(hint).width + 24;
      roundRect(ctx, (viewW - w) / 2, viewH - 140, w, 28, 14);
      ctx.fill();
      ctx.fillStyle = '#f2f0e4';
      ctx.fillText(hint, viewW / 2, viewH - 126);
    }
    ctx.textAlign = 'center';
    ctx.font = '13px system-ui, sans-serif';
    state.toasts.forEach((toastItem, i) => {
      const age = state.time - toastItem.born;
      const alpha = age > 4 ? Math.max(0, 5 - age) : 1;
      ctx.fillStyle = `rgba(242, 240, 228, ${0.95 * alpha})`;
      ctx.fillText(toastItem.text, viewW / 2, 92 + i * 20);
    });
    // A red flash when hurt.
    if (player.hurtFlash > 0) {
      ctx.fillStyle = `rgba(200, 40, 30, ${player.hurtFlash * 0.5})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  function overlay(title, lines, footnote) {
    ctx.fillStyle = 'rgba(8, 12, 8, 0.55)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5c542';
    ctx.font = '700 54px Georgia, serif';
    ctx.fillText(title, viewW / 2, viewH / 2 - 96);
    ctx.fillStyle = '#f2f0e4';
    ctx.font = '20px Georgia, serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, viewW / 2, viewH / 2 - 52 + i * 30);
    });
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(242, 240, 228, 0.85)';
    ctx.fillText(footnote, viewW / 2, viewH / 2 + 52);
  }

  function draw(state, screen, best, hint) {
    const player = state.player;
    const cam = cameraFor(player);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGround(state, cam);
    // Everything standing in the world, painted back to front.
    const drawables = [];
    for (const tree of state.trees) if (tree.alive) drawables.push({ y: tree.y, fn: () => drawPine(tree, cam, state.time) });
    for (const rock of state.rocks) if (rock.alive) drawables.push({ y: rock.y, fn: () => drawRock(rock, cam) });
    for (const bush of state.bushes) drawables.push({ y: bush.y, fn: () => drawBush(bush, cam, state.time) });
    for (const shelter of state.shelters) drawables.push({ y: shelter.y, fn: () => drawShelter(shelter, cam) });
    for (const fire of state.fires) drawables.push({ y: fire.y, fn: () => drawFire(fire, cam, state.time) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, fn: () => drawWolf(wolf, cam, state, state.time) });
    drawables.push({ y: player.y, fn: () => drawPlayer(player, cam, state.time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawLighting(state, cam);
    drawWeather(state, cam);
    if (screen === SCREEN_TITLE) {
      drawHud(state, null);
      overlay('EMBER VALE', ['Gather by day. Build before dark.', 'Survive the wolves of the long night.'], best > 0 ? `Best score ${best} — press Enter or click to play` : 'WASD move · click to swing the axe · E gather · Q eat · 1/2/3 build — press Enter or click to play');
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state, hint);
      overlay('PAUSED', ['The vale waits for you.'], 'Press P or Enter to carry on · M mute');
    } else if (screen === SCREEN_OVER) {
      drawHud(state, null);
      overlay('THE NIGHT TOOK YOU', [`You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} · score ${state.score}`, `Best score ${best}`], 'Press R to try the vale again');
    } else {
      drawHud(state, hint);
    }
    return cam;
  }

  return { draw, cameraFor, view: () => ({ w: viewW, h: viewH }) };
}
