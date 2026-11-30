// The screenshot scenes behind ?shot=day|night|build|dawn. Each one plays the real
// rules forward from a fresh world, steered by a small autopilot that gathers,
// builds and camps by the fire — so the frame is what a real game looks like,
// and the same seed always gives the same frame.
import { PLAYER, STEP } from './config.js';
import { attachPlayer } from './player.js';
import { resetWorld, stepWorld } from './world.js';
import { stepPlayer } from './player.js';
import { SCREEN_PLAY } from './render.js';

/** How long each scene simulates, in seconds of game time. */
const SCENES = {
  day: { limit: 55 },
  build: { limit: 400 },
  night: { limit: 152 },
  dawn: { limit: 205 },
};

function nearestOf(list, keep, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    if (!keep(item)) continue;
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return { item: best, dist: bestD };
}

/**
 * The autopilot: one goal at a time — wood, then stone, then berries, then a
 * campfire, then a shelter, then camp by the fire and fight off the wolves.
 * `wantsShelter` scenes wait for the shelter before they stop.
 */
function autopilot(state, scene, memory) {
  const player = state.player;
  const inv = state.inventory;
  const input = { mx: 0, my: 0, aimAngle: NaN, swing: false, gather: false, eat: false, craft: null };
  let goal = 'camp';
  let target = null;
  if (inv.wood < 8) goal = 'wood';
  else if (inv.stone < 5) goal = 'stone';
  else if (inv.berry < 3) goal = 'berries';
  else if (state.fires.length === 0) goal = 'fire';
  else if (scene !== 'day' && state.shelters.length === 0) goal = 'shelter';
  else if (!state.torchLit && inv.flint >= 1 && inv.wood >= 2) goal = 'torch';

  // Eat when the belly rumbles.
  if (player.hunger < 55 && inv.berry > 0) input.eat = true;

  const moveToward = (x, y, arrive) => {
    const dx = x - player.x;
    const dy = y - player.y;
    const d = Math.hypot(dx, dy);
    if (d <= arrive) return true;
    input.mx = dx / d;
    input.my = dy / d;
    input.aimAngle = Math.atan2(dy, dx);
    return false;
  };

  if (goal === 'wood') {
    const { item, dist } = nearestOf(state.trees, (t) => t.alive, player.x, player.y);
    target = item;
    if (item) {
      if (!moveToward(item.x, item.y, PLAYER.axeRange - 6)) {
        input.aimAngle = Math.atan2(item.y - player.y, item.x - player.x);
      } else {
        input.aimAngle = Math.atan2(item.y - player.y, item.x - player.x);
        if (player.axeTimer <= 0) input.swing = true;
      }
    }
  } else if (goal === 'stone') {
    const { item } = nearestOf(state.rocks, (r) => r.alive, player.x, player.y);
    target = item;
    if (item) {
      if (!moveToward(item.x, item.y, PLAYER.axeRange - 6)) {
        input.aimAngle = Math.atan2(item.y - player.y, item.x - player.x);
      } else {
        input.aimAngle = Math.atan2(item.y - player.y, item.x - player.x);
        if (player.axeTimer <= 0) input.swing = true;
      }
    }
  } else if (goal === 'berries') {
    const { item } = nearestOf(state.bushes, (b) => b.berries > 0, player.x, player.y);
    target = item;
    if (item) {
      if (item.berries <= 0) {
        input.mx = 0;
        input.my = 0;
      } else if (!moveToward(item.x, item.y, PLAYER.gatherRange - 8)) {
        input.aimAngle = Math.atan2(item.y - player.y, item.x - player.x);
      } else {
        input.gather = true;
      }
    }
  } else if (goal === 'fire' || goal === 'shelter') {
    // Build in the open clearing: the fire at its heart, the shelter off to one
    // side, far enough from the fire that the ground counts as clear.
    const cx = goal === 'fire' ? 1300 : 1470;
    const cy = 950;
    if (!moveToward(cx, cy, 40)) {
      input.aimAngle = Math.atan2(cy - player.y, cx - player.x);
    } else {
      input.craft = goal === 'fire' ? '1' : '2';
    }
  } else if (goal === 'torch') {
    input.craft = '3';
  } else {
    // Camp: stand by the fire, and swing at any wolf that comes close.
    const fire = state.fires[0];
    let wolf = null;
    let wolfD = Infinity;
    for (const w of state.wolves) {
      const d = Math.hypot(w.x - player.x, w.y - player.y);
      if (d < wolfD) {
        wolfD = d;
        wolf = w;
      }
    }
    if (wolf && wolfD < 110) {
      input.aimAngle = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      if (player.axeTimer <= 0) input.swing = true;
    } else if (fire) {
      moveToward(fire.x, fire.y + 70, 30);
    }
  }

  // Stuck against a trunk or the pond's edge: sidestep for a while.
  const moved = Math.hypot(player.x - memory.lastX, player.y - memory.lastY);
  if (moved < 2 && (input.mx !== 0 || input.my !== 0)) {
    memory.stuck += STEP;
  } else {
    memory.stuck = 0;
  }
  if (memory.stuck > 0.5) {
    const side = Math.sin(state.time * 0.7) > 0 ? 1 : -1;
    const px = -input.my * side;
    const py = input.mx * side;
    input.mx = px;
    input.my = py;
    if (memory.stuck > 1.4) memory.stuck = 0;
  }
  memory.lastX = player.x;
  memory.lastY = player.y;
  void target;
  return input;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Any unknown name stages the day scene.
 */
export function stageShot(name, world, seed) {
  const scene = SCENES[name] ?? SCENES.day;
  resetWorld(world, seed);
  attachPlayer(world);
  const state = world.state;
  const memory = { lastX: state.player.x, lastY: state.player.y, stuck: 0 };
  const stopAt = scene.limit;
  const shelterNeeded = name === 'build' || name === 'night' || name === 'dawn';
  for (let index = 0; index < stopAt / STEP; index += 1) {
    if (state.over) break;
    if (name === 'build' && shelterNeeded && state.shelters.length > 0 && state.time > 60) break;
    if (name === 'day' && state.fires.length > 0 && state.time > 40) break;
    const input = autopilot(state, name, memory);
    const events = stepPlayer(state, input, STEP);
    stepWorld(world, STEP, events);
  }
  return {
    screen: SCREEN_PLAY,
    best: 0,
    stats: {
      scene: name,
      time: Math.round(state.time * 10) / 10,
      day: state.day,
      score: state.score,
      inventory: { ...state.inventory },
      torch: state.torchLit,
      fires: state.fires.length,
      shelters: state.shelters.length,
      wolves: state.wolves.length,
      health: Math.round(state.player.health),
      hunger: Math.round(state.player.hunger),
      over: state.over,
    },
  };
}
