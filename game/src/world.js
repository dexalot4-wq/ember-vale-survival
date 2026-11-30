// The valley itself: seeded generation, the day clock, the weather, and one fixed
// step that moves everything that is not the player's own input.
import { BUSH, DAY, PLAYER, ROCK, SCORE, TREE, WEATHER, WOLF, WORLD } from './config.js';
import { createRandom } from './random.js';
import { stepWolves } from './wolves.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_CRAFT = 8;
export const EVENT_WOLF_DOWN = 16;
export const EVENT_DAY = 32;

const TAU = Math.PI * 2;

function insidePond(x, y) {
  const dx = (x - WORLD.pond.x) / WORLD.pond.rx;
  const dy = (y - WORLD.pond.y) / WORLD.pond.ry;
  return dx * dx + dy * dy < 1;
}

function scatter(rng, count, minGap, place) {
  const placed = [];
  let guard = 0;
  while (placed.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(70, WORLD.width - 70);
    const y = rng.range(70, WORLD.height - 70);
    if (insidePond(x, y)) continue;
    const dx = x - WORLD.clearing.x;
    const dy = y - WORLD.clearing.y;
    if (dx * dx + dy * dy < WORLD.clearing.r * WORLD.clearing.r * 0.6) continue;
    if (placed.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > minGap * minGap)) {
      placed.push({ x, y });
      place(x, y);
    }
  }
  return placed;
}

export function createWorld(rng) {
  const state = {
    rng,
    time: 0,
    day: 1,
    raining: false,
    rainTimer: 0,
    rainStrength: 0,
    spawnTimer: 8,
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    tufts: [],
    fires: [],
    shelters: [],
    wolves: [],
    inventory: { wood: 0, stone: 0, berry: 0, flint: 0 },
    torchLit: false,
    score: 0,
    gathered: { wood: 0, stone: 0, berry: 0, wolves: 0, built: 0 },
    toasts: [],
    over: false,
  };

  scatter(rng, WORLD.trees, 64, (x, y) => {
    state.trees.push({ x, y, hp: TREE.hits, alive: true, regrow: 0, sway: rng.range(0, TAU), size: rng.range(0.85, 1.25) });
  });
  scatter(rng, WORLD.rocks, 78, (x, y) => {
    state.rocks.push({ x, y, hp: ROCK.hits, alive: true, regrow: 0, size: rng.range(0.8, 1.3) });
  });
  scatter(rng, WORLD.bushes, 84, (x, y) => {
    state.bushes.push({ x, y, berries: BUSH.berries, regrow: 0, sway: rng.range(0, TAU) });
  });
  scatter(rng, WORLD.flowers, 30, (x, y) => {
    state.flowers.push({ x, y, color: rng.pick(['#e8e06a', '#d98ab0', '#f2f2f2', '#e89a4a']) });
  });
  for (let i = 0; i < WORLD.grassTufts; i += 1) {
    const x = rng.range(30, WORLD.width - 30);
    const y = rng.range(30, WORLD.height - 30);
    if (!insidePond(x, y)) state.tufts.push({ x, y, lean: rng.range(-0.4, 0.4) });
  }
  return { state, rng };
}

/** 0 at midnight, 1 at noon: the fraction of the day that has passed. */
export function dayFraction(state) {
  return (state.time % DAY.length) / DAY.length;
}

/** 1 in full daylight, about 0.2 in the deep night, blending at dawn and dusk. */
export function lightLevel(state) {
  const f = dayFraction(state);
  const dayEnd = DAY.daylight;
  const blend = DAY.blend / DAY.length;
  if (f < dayEnd - blend) return 1;
  if (f < dayEnd) return 1 - (0.78 * (f - (dayEnd - blend))) / blend;
  if (f < 1 - blend) return 0.22;
  return 0.22 + (0.78 * (f - (1 - blend))) / blend;
}

export function isNight(state) {
  return lightLevel(state) < 0.6;
}

/** Distance from a point to the nearest lit campfire, or Infinity. */
export function nearestFire(state, x, y) {
  let best = Infinity;
  for (const fire of state.fires) {
    if (!fire.lit) continue;
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < best) best = d;
  }
  return best;
}

export function toast(state, text) {
  state.toasts.push({ text, born: state.time });
  if (state.toasts.length > 4) state.toasts.shift();
}

export function addScore(state, points) {
  state.score += points;
}

/** Solid things the player cannot walk through: pond, standing trees and rocks. */
export function collideWorld(state, x, y, radius) {
  if (x < radius || y < radius || x > WORLD.width - radius || y > WORLD.height - radius) return true;
  if (insidePond(x, y)) return true;
  for (const tree of state.trees) {
    if (tree.alive && Math.hypot(tree.x - x, tree.y - y) < 14 * tree.size + radius * 0.6) return true;
  }
  for (const rock of state.rocks) {
    if (rock.alive && Math.hypot(rock.x - x, rock.y - y) < 20 * rock.size + radius * 0.5) return true;
  }
  return false;
}

function spawnWolf(state) {
  const angle = state.rng.range(0, TAU);
  const px = state.player.x;
  const py = state.player.y;
  const x = Math.max(60, Math.min(WORLD.width - 60, px + Math.cos(angle) * state.rng.range(620, 820)));
  const y = Math.max(60, Math.min(WORLD.height - 60, py + Math.sin(angle) * state.rng.range(620, 820)));
  state.wolves.push({ x, y, hp: WOLF.hp, biteTimer: 0, howl: state.rng.range(0, TAU), state: 'hunt', tx: x, ty: y });
  toast(state, 'A howl rolls out of the dark…');
}

function regrow(state, dt) {
  for (const tree of state.trees) {
    if (!tree.alive) {
      tree.regrow -= dt;
      if (tree.regrow <= 0) {
        tree.alive = true;
        tree.hp = TREE.hits;
      }
    }
  }
  for (const rock of state.rocks) {
    if (!rock.alive) {
      rock.regrow -= dt;
      if (rock.regrow <= 0) {
        rock.alive = true;
        rock.hp = ROCK.hits;
      }
    }
  }
  for (const bush of state.bushes) {
    if (bush.berries < BUSH.berries) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) {
        bush.berries = BUSH.berries;
        bush.regrow = 0;
      }
    }
  }
}

function stepWeather(state, dt) {
  if (state.raining) {
    state.rainTimer -= dt;
    state.rainStrength = Math.min(1, state.rainStrength + dt * 0.5);
    if (state.rainTimer <= 0) {
      state.raining = false;
      state.rainStrength = 0;
    }
  } else if (state.rng.next() < WEATHER.rainChancePerSecond * dt) {
    state.raining = true;
    state.rainTimer = state.rng.range(WEATHER.minRain, WEATHER.maxRain);
    toast(state, 'Rain sweeps in over the vale.');
  }
}

function stepClock(state, dt) {
  const before = state.time;
  state.time += dt;
  const dayLength = DAY.length;
  const beforeDay = Math.floor(before / dayLength) + 1;
  const afterDay = Math.floor(state.time / dayLength) + 1;
  if (afterDay !== beforeDay) {
    state.day = afterDay;
    state.spawnTimer = 6;
    addScore(state, SCORE.perDaySurvived);
    toast(state, `Day ${afterDay} breaks over Ember Vale. (+${SCORE.perDaySurvived})`);
    return EVENT_DAY;
  }
  return 0;
}

/**
 * Advance the world one fixed step. The player object is the one player.js owns;
 * `playerEvents` carries the bits the player's own step raised (hits, pickups).
 * Returns the combined event bitmask for this step.
 */
export function stepWorld(world, dt, playerEvents) {
  const state = world.state;
  let events = playerEvents;
  events |= stepClock(state, dt);
  stepWeather(state, dt);
  regrow(state, dt);

  // Hunger is a clock of its own: eat, or it starts eating you.
  const player = state.player;
  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - PLAYER.starveDrain * dt);
    if (player.health <= 0 && !state.over) {
      state.over = true;
      events |= EVENT_OVER;
    }
  }
  // A shelter mends you while you rest in it through the night.
  if (isNight(state) && playerInsideShelter(state, player)) {
    player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.shelterHeal * dt);
  }

  // Wolves own the night: they arrive after dark and leave at dawn.
  if (isNight(state)) {
    state.spawnTimer -= dt;
    const cap = WOLF.basePack + (state.day - 1);
    if (state.spawnTimer <= 0 && state.wolves.length < cap) {
      spawnWolf(state);
      state.spawnTimer = 24;
    }
  }
  events |= stepWolves(world, dt);

  // Toasts fade after a few seconds.
  while (state.toasts.length > 0 && state.time - state.toasts[0].born > 5) state.toasts.shift();
  return events;
}

function playerInsideShelter(state, player) {
  for (const shelter of state.shelters) {
    if (Math.hypot(shelter.x - player.x, shelter.y - player.y) < 64) return true;
  }
  return false;
}

/** Reset the world to a fresh dawn, keeping the same seed. */
export function resetWorld(world, seed) {
  const fresh = createWorld(createRandom(seed));
  world.state = fresh.state;
  world.rng = fresh.rng;
}
