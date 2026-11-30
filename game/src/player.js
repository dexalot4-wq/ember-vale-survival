// The survivor: walking, swinging the axe, gathering berries, eating, and building
// the things that keep the night out. One step reads the input, moves the body,
// and raises events for the world to score.
import { BUSH, PLAYER, RECIPES, ROCK, SCORE, TREE, WORLD } from './config.js';
import { EVENT_CRAFT, EVENT_PICKUP, collideWorld, toast } from './world.js';
import { hurtWolf } from './wolves.js';

export function createPlayer() {
  return {
    x: WORLD.clearing.x,
    y: WORLD.clearing.y + 60,
    facing: -Math.PI / 2,
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    axeTimer: 0,
    swingTimer: 0,
    swingAngle: 0,
    gatherTarget: null,
    gatherProgress: 0,
    eatTimer: 0,
    hurtFlash: 0,
    stepPhase: 0,
  };
}

/** Attach a fresh player to a world (after creation, and after every reset). */
export function attachPlayer(world) {
  world.state.player = createPlayer();
  return world.state.player;
}

function inFrontOf(player, distance) {
  return {
    x: player.x + Math.cos(player.facing) * distance,
    y: player.y + Math.sin(player.facing) * distance,
  };
}

function angleTo(player, x, y) {
  return Math.atan2(y - player.y, x - player.x);
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function nearestBush(state, player) {
  let best = null;
  let bestD = PLAYER.gatherRange;
  for (const bush of state.bushes) {
    if (bush.berries <= 0) continue;
    const d = Math.hypot(bush.x - player.x, bush.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = bush;
    }
  }
  return best;
}

function trySwing(state, player) {
  if (player.axeTimer > 0) return 0;
  player.axeTimer = PLAYER.axeCooldown;
  player.swingTimer = 0.22;
  player.swingAngle = player.facing;
  let events = 0;
  // A wolf in reach and in the arc takes the blow first.
  let wolf = null;
  let wolfD = PLAYER.axeRange + 14;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    if (d < wolfD && angleDiff(angleTo(player, w.x, w.y), player.facing) < PLAYER.axeArc / 2) {
      wolfD = d;
      wolf = w;
    }
  }
  if (wolf) {
    events |= hurtWolf(state, wolf, PLAYER.axeDamage);
    if (events) toast(state, `Wolf down! (+${SCORE.perWolf})`);
    return events;
  }
  // Otherwise the axe falls on the nearest tree or rock in the arc.
  let target = null;
  let targetD = PLAYER.axeRange + 16;
  let kind = '';
  for (const tree of state.trees) {
    if (!tree.alive) continue;
    const d = Math.hypot(tree.x - player.x, tree.y - player.y);
    if (d < targetD && angleDiff(angleTo(player, tree.x, tree.y), player.facing) < PLAYER.axeArc / 2) {
      targetD = d;
      target = tree;
      kind = 'tree';
    }
  }
  for (const rock of state.rocks) {
    if (!rock.alive) continue;
    const d = Math.hypot(rock.x - player.x, rock.y - player.y);
    if (d < targetD && angleDiff(angleTo(player, rock.x, rock.y), player.facing) < PLAYER.axeArc / 2) {
      targetD = d;
      target = rock;
      kind = 'rock';
    }
  }
  if (!target) return events;
  target.hp -= 1;
  if (target.hp > 0) return events;
  if (kind === 'tree') {
    target.alive = false;
    target.regrow = TREE.regrow;
    state.inventory.wood += TREE.wood;
    state.gathered.wood += TREE.wood;
    state.score += SCORE.perWood * TREE.wood;
    toast(state, `+${TREE.wood} wood`);
  } else {
    target.alive = false;
    target.regrow = ROCK.regrow;
    state.inventory.stone += ROCK.stone;
    state.gathered.stone += ROCK.stone;
    state.score += SCORE.perStone * ROCK.stone;
    let text = `+${ROCK.stone} stone`;
    if (state.rng.chance(ROCK.flintChance)) {
      state.inventory.flint += 1;
      text += ', +1 flint';
    }
    toast(state, text);
  }
  return events | EVENT_PICKUP;
}

function tryGather(state, player, dt, held) {
  const bush = nearestBush(state, player);
  if (!held || !bush) {
    player.gatherTarget = null;
    player.gatherProgress = 0;
    return 0;
  }
  if (player.gatherTarget !== bush) {
    player.gatherTarget = bush;
    player.gatherProgress = 0;
  }
  player.gatherProgress += dt;
  if (player.gatherProgress < PLAYER.gatherTime) return 0;
  player.gatherTarget = null;
  player.gatherProgress = 0;
  const got = bush.berries;
  bush.berries = 0;
  bush.regrow = BUSH.regrow;
  state.inventory.berry += got;
  state.gathered.berry += got;
  state.score += SCORE.perBerry * got;
  toast(state, `+${got} berries — press Q to eat`);
  return EVENT_PICKUP;
}

function tryEat(state, player) {
  if (player.eatTimer > 0 || state.inventory.berry <= 0) return;
  if (player.hunger >= PLAYER.maxHunger && player.health >= PLAYER.maxHealth) return;
  player.eatTimer = PLAYER.eatCooldown;
  state.inventory.berry -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + PLAYER.berryFood);
  player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.berryHeal);
  toast(state, 'Ate a berry. (+hunger, +health)');
}

function groundIsFree(state, x, y, radius) {
  if (x < 50 || y < 50 || x > WORLD.width - 50 || y > WORLD.height - 50) return false;
  if (collideWorld(state, x, y, radius)) return false;
  for (const fire of state.fires) {
    if (Math.hypot(fire.x - x, fire.y - y) < 90) return false;
  }
  for (const shelter of state.shelters) {
    if (Math.hypot(shelter.x - x, shelter.y - y) < 110) return false;
  }
  return true;
}

function tryCraft(state, player, key) {
  const recipe = Object.values(RECIPES).find((r) => r.key === key);
  if (!recipe) return 0;
  const inv = state.inventory;
  const affords = Object.entries(recipe).every(([item, cost]) => {
    if (item === 'name' || item === 'key' || item === 'blurb') return true;
    return (inv[item] ?? 0) >= cost;
  });
  if (!affords) {
    const missing = Object.entries(recipe)
      .filter(([item, cost]) => !['name', 'key', 'blurb'].includes(item) && (inv[item] ?? 0) < cost)
      .map(([item, cost]) => `${cost - (inv[item] ?? 0)} ${item}`)
      .join(', ');
    toast(state, `Need ${missing} more for a ${recipe.name.toLowerCase()}.`);
    return 0;
  }
  if (key === RECIPES.torch.key) {
    if (state.torchLit) {
      toast(state, 'Your torch is already lit.');
      return 0;
    }
    inv.wood -= RECIPES.torch.wood;
    inv.flint -= RECIPES.torch.flint;
    state.torchLit = true;
    state.gathered.built += 1;
    state.score += SCORE.perBuild;
    toast(state, 'Torch lit — the dark shrinks back.');
    return EVENT_CRAFT;
  }
  const spot = inFrontOf(player, 56);
  if (!groundIsFree(state, spot.x, spot.y, 30)) {
    toast(state, 'No clear ground there — step into the open.');
    return 0;
  }
  inv.wood -= recipe.wood;
  inv.stone -= recipe.stone;
  if (key === RECIPES.campfire.key) state.fires.push({ x: spot.x, y: spot.y, lit: true });
  if (key === RECIPES.shelter.key) state.shelters.push({ x: spot.x, y: spot.y });
  state.gathered.built += 1;
  state.score += SCORE.perBuild;
  toast(state, `${recipe.name} built. (+${SCORE.perBuild})`);
  return EVENT_CRAFT;
}

/**
 * One player step: move (with collision), swing, gather, eat, build.
 * `input` is { mx, my, aimAngle, swing, gather, eat, craft } from input.js.
 */
export function stepPlayer(state, input, dt) {
  const player = state.player;
  player.axeTimer = Math.max(0, player.axeTimer - dt);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.eatTimer = Math.max(0, player.eatTimer - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);

  const len = Math.hypot(input.mx, input.my);
  if (len > 0.01) {
    const nx = input.mx / Math.max(1, len);
    const ny = input.my / Math.max(1, len);
    player.facing = Math.atan2(ny, nx);
    player.moving = true;
    player.stepPhase += dt * 10;
    const speed = PLAYER.speed * dt;
    const tryX = player.x + nx * speed;
    if (!collideWorld(state, tryX, player.y, PLAYER.radius)) player.x = tryX;
    const tryY = player.y + ny * speed;
    if (!collideWorld(state, player.x, tryY, PLAYER.radius)) player.y = tryY;
  } else {
    player.moving = false;
  }
  if (Number.isFinite(input.aimAngle)) player.facing = input.aimAngle;

  let events = 0;
  if (input.swing) events |= trySwing(state, player);
  events |= tryGather(state, player, dt, input.gather);
  if (input.eat) tryEat(state, player);
  if (input.craft) events |= tryCraft(state, player, input.craft);
  return events;
}

/** A hint line for the current moment: what the player can do right here. */
export function contextHint(state) {
  const player = state.player;
  const bush = nearestBush(state, player);
  if (bush) return 'Hold E — gather berries';
  let near = null;
  let nearD = PLAYER.axeRange + 16;
  for (const tree of state.trees) {
    if (!tree.alive) continue;
    const d = Math.hypot(tree.x - player.x, tree.y - player.y);
    if (d < nearD) {
      nearD = d;
      near = 'tree';
    }
  }
  for (const rock of state.rocks) {
    if (!rock.alive) continue;
    const d = Math.hypot(rock.x - player.x, rock.y - player.y);
    if (d < nearD) {
      nearD = d;
      near = 'rock';
    }
  }
  if (near === 'tree') return 'Click / Space — chop the pine';
  if (near === 'rock') return 'Click / Space — mine the rock';
  if (state.wolves.length > 0) return 'A wolf is near — swing your axe!';
  const inv = state.inventory;
  if (inv.wood >= RECIPES.campfire.wood && inv.stone >= RECIPES.campfire.stone && state.fires.length === 0) {
    return 'Press 1 — build a campfire before dark';
  }
  return 'WASD move · gather wood, stone and berries';
}
