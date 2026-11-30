// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and game over.
//
// ?seed=N fixes the valley. ?shot=day|night|build|dawn (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot, with the scene's facts on window.__shotStats.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { attachPlayer, contextHint, stepPlayer } from './player.js';
import { EVENT_CRAFT, EVENT_DAY, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WOLF_DOWN, createWorld, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
attachPlayer(world);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, seed);
  window.__shotStats = scene.stats;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, contextHint(world.state));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wolvesSeen = 0;
  let rainWas = false;
  let muted = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.state.toasts.length = 0;
    screen = SCREEN_PLAY;
    sfx.unlock();
    announce('Playing. Gather by day, build before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    sfx.gameOver();
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions(screen);
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (input.isMutedToggle()) {
      muted = sfx.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === SCREEN_OVER && input.isRestart()) startGame();
  }

  function step() {
    const state = world.state;
    if (screen === SCREEN_TITLE) {
      stepWorld(world, STEP, 0);
      return;
    }
    const camera = renderer.cameraFor(state.player);
    const frameInput = input.read(state.player, camera);
    const events = stepPlayer(state, frameInput, STEP);
    const all = stepWorld(world, STEP, events);
    if (all & EVENT_HIT) {
      sfx.hurt();
      announce('A wolf bit you!');
    }
    if (all & EVENT_PICKUP) sfx.pickup();
    if (all & EVENT_CRAFT) sfx.craft();
    if (all & EVENT_WOLF_DOWN) {
      sfx.wolfDown();
      announce('Wolf down.');
    }
    if (all & EVENT_DAY) {
      sfx.dayBreak();
      announce(`Day ${state.day} breaks.`);
    }
    if (state.wolves.length > wolvesSeen) {
      sfx.howl();
      announce('A howl rolls out of the dark…');
    }
    wolvesSeen = state.wolves.length;
    if (state.raining !== rainWas) {
      sfx.setRain(state.raining);
      rainWas = state.raining;
    }
    if (all & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, screen === SCREEN_PLAY ? contextHint(world.state) : null);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Vale. Press Enter or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
