# Ember Vale — Survive the Long Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/dexalot4-wq/ember-vale-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/dexalot4-wq/ember-vale-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete 2D survival game built for the [make.fun bounty "Make the best survival game"](https://make.fun/bounty/best-survival-game-20261130-2200) ($100 pool, 50 paid places).

You wake in Ember Vale with an axe, an empty belly and a long night coming. Chop pines for wood, mine rocks for stone and flint, gather berries from the bushes — then build a campfire and a shelter before dark, because when the sun goes down the wolves come out of the treeline, and only firelight holds them back.

## Play

- **WASD / arrows:** move · **Mouse:** aim · **Click / Space:** swing the axe
- **E (hold):** gather berries · **Q:** eat a berry (+hunger, +health)
- **1:** build a campfire (5 wood + 3 stone) — light that holds the wolves back
- **2:** build a shelter (8 wood + 2 stone) — rest in it through the night to mend
- **3:** light a torch (2 wood + 1 flint) — carry light with you
- **P:** pause · **M:** mute · **R:** try again after the night takes you

Days last three minutes: two of daylight, one of night. Hunger drains all the time — starve and your health follows. Rain sweeps in over the vale. Survive the night, and the dawn pays you for it.

Open `game/index.html` in a desktop browser (or serve `game/` with any static server — `node serve.ts`), no network needed. All art is drawn by the game's own canvas renderer and all sounds are synthesized with WebAudio. No assets are loaded.

## Layout

- `game/index.html` — page + HUD (health, hunger, day dial, score, inventory)
- `game/style.css` — page chrome
- `game/src/main.js` — boot, the fixed-step loop, screens, screenshot mode
- `game/src/config.js` — every tuned number in one place
- `game/src/random.js` — the seeded random stream the valley grows from
- `game/src/world.js` — the valley, the day clock, the weather, wolf arrivals
- `game/src/player.js` — the survivor: walking, axe, gathering, eating, building (recipes in `config.js`)
- `game/src/wolves.js` — the night's hunters and their fear of firelight
- `game/src/input.js` — keyboard and mouse, read once per frame
- `game/src/audio.js` — every sound, synthesized with WebAudio
- `game/src/render.js` — the valley, its creatures, day-night light, weather, HUD
- `game/src/shots.js` — the four deterministic screenshot scenes
- `main.ts` — the hand-in: copies `game/` + `screenshots/` and writes the dossier
