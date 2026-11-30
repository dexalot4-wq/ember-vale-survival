// The night's hunters. A wolf picks the player, runs them down, and bites when it
// can reach them — but it will not step into a campfire's light, and at dawn it
// turns tail and runs for the treeline.
import { EVENT_HIT, EVENT_OVER, EVENT_WOLF_DOWN, isNight, nearestFire } from './world.js';
import { PLAYER, SCORE, WOLF, WORLD } from './config.js';

const TAU = Math.PI * 2;

function fleeFromFire(state, wolf) {
  let fx = 0;
  let fy = 0;
  for (const fire of state.fires) {
    if (!fire.lit) continue;
    const dx = wolf.x - fire.x;
    const dy = wolf.y - fire.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < WOLF.fireKeepOut + 60) {
      fx += (dx / d) * (1 - d / (WOLF.fireKeepOut + 60));
      fy += (dy / d) * (1 - d / (WOLF.fireKeepOut + 60));
    }
  }
  return { x: fx, y: fy };
}

function nearestFireDistance(state, x, y) {
  return nearestFire(state, x, y);
}

/** Move every wolf one step; returns EVENT_HIT / EVENT_OVER / EVENT_WOLF_DOWN bits. */
export function stepWolves(world, dt) {
  const state = world.state;
  const player = state.player;
  let events = 0;
  const night = isNight(state);
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = state.wolves[i];
    wolf.biteTimer -= dt;
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (!night && WOLF.fleeAtDawn) {
      // Dawn: run for the nearest edge and vanish into the trees.
      const edgeX = wolf.x < WORLD.width / 2 ? 0 : WORLD.width;
      const edgeY = wolf.y < WORLD.height / 2 ? 0 : WORLD.height;
      const ex = edgeX - wolf.x;
      const ey = edgeY - wolf.y;
      const el = Math.hypot(ex, ey) || 1;
      wolf.x += (ex / el) * WOLF.speed * 1.25 * dt;
      wolf.y += (ey / el) * WOLF.speed * 1.25 * dt;
      if (wolf.x < 40 || wolf.x > WORLD.width - 40 || wolf.y < 40 || wolf.y > WORLD.height - 40) {
        state.wolves.splice(i, 1);
      }
      continue;
    }

    // A wolf circles a campfire's light rather than stepping into it.
    const fireDist = nearestFireDistance(state, wolf.x, wolf.y);
    const push = fleeFromFire(state, wolf);
    let mx = dx / dist;
    let my = dy / dist;
    if (fireDist < WOLF.fireKeepOut && dist > 90) {
      // Stalk the edge of the light, looking for an opening.
      const px = -my;
      const py = mx;
      mx = px * 0.7 + push.x;
      my = py * 0.7 + push.y;
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
      wolf.x += mx * WOLF.speed * 0.55 * dt;
      wolf.y += my * WOLF.speed * 0.55 * dt;
    } else {
      wolf.x += (mx + push.x * 1.4) * WOLF.speed * dt;
      wolf.y += (my + push.y * 1.4) * WOLF.speed * dt;
    }
    wolf.x = Math.max(20, Math.min(WORLD.width - 20, wolf.x));
    wolf.y = Math.max(20, Math.min(WORLD.height - 20, wolf.y));

    if (dist < WOLF.radius + PLAYER.radius + 6 && wolf.biteTimer <= 0) {
      wolf.biteTimer = WOLF.biteCooldown;
      player.health = Math.max(0, player.health - WOLF.biteDamage);
      player.hurtFlash = 0.35;
      events |= EVENT_HIT;
      if (player.health <= 0 && !state.over) {
        state.over = true;
        events |= EVENT_OVER;
      }
    }
  }
  return events;
}

/** An axe hit lands on a wolf: hurt it, and pay the score when it falls. */
export function hurtWolf(state, wolf, damage) {
  wolf.hp -= damage;
  if (wolf.hp <= 0) {
    const index = state.wolves.indexOf(wolf);
    if (index >= 0) state.wolves.splice(index, 1);
    state.gathered.wolves += 1;
    state.score += SCORE.perWolf;
    return EVENT_WOLF_DOWN;
  }
  return 0;
}
