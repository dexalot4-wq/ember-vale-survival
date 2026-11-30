// Ember Vale: every tuned number lives here, so the world, the player and the
// wolves all read one source of truth. Times are seconds, distances pixels.
export const STEP = 1 / 60;

export const WORLD = {
  width: 2600,
  height: 1900,
  trees: 90,
  rocks: 42,
  bushes: 34,
  flowers: 120,
  grassTufts: 700,
  pond: { x: 1980, y: 420, rx: 260, ry: 150 },
  clearing: { x: 1300, y: 950, r: 230 },
};

export const DAY = {
  /** A full day (daylight plus night) in seconds of play. */
  length: 180,
  /** Fraction of the day that is daylight; the rest is night. */
  daylight: 0.62,
  /** Dawn and dusk each take this long to blend the light. */
  blend: 14,
};

export const PLAYER = {
  radius: 16,
  speed: 205,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second; a berry is worth 26, so food is a real clock. */
  hungerDrain: 0.55,
  /** Health lost per second while hunger sits at zero. */
  starveDrain: 2.2,
  /** Health regained per second while resting inside a shelter at night. */
  shelterHeal: 1.6,
  axeRange: 58,
  axeArc: 1.9,
  axeCooldown: 0.42,
  axeDamage: 34,
  gatherRange: 64,
  gatherTime: 0.55,
  eatCooldown: 0.6,
  berryFood: 26,
  berryHeal: 4,
};

export const TREE = { hits: 3, wood: 3, regrow: 240 };
export const ROCK = { hits: 4, stone: 3, flintChance: 0.45 };
export const BUSH = { berries: 3, regrow: 150 };

export const WOLF = {
  radius: 15,
  speed: 132,
  hp: 68,
  biteDamage: 9,
  biteCooldown: 1.1,
  /** A wolf will not step inside this distance of a lit campfire. */
  fireKeepOut: 150,
  /** Wolves melt away at dawn. */
  fleeAtDawn: true,
  /** How many may hunt at once on night one, then +1 each night. */
  basePack: 2,
};

export const RECIPES = {
  campfire: { wood: 5, stone: 3, name: 'Campfire', key: '1', blurb: 'light that holds the wolves back' },
  shelter: { wood: 8, stone: 2, name: 'Shelter', key: '2', blurb: 'sleep through the night, mend wounds' },
  torch: { wood: 2, flint: 1, name: 'Torch', key: '3', blurb: 'carry light with you' },
};

export const WEATHER = {
  /** Chance a rain front starts in any given second of daylight. */
  rainChancePerSecond: 0.012,
  minRain: 25,
  maxRain: 55,
};

export const SCORE = {
  perWood: 2,
  perStone: 2,
  perBerry: 1,
  perWolf: 40,
  perDaySurvived: 150,
  perBuild: 25,
};

export const BEST_KEY = 'emberValeBest';
