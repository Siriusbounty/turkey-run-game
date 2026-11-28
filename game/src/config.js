// Gobble Escape! — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of scroll that make one metre of escape distance. */
export const PX_PER_METRE = 10;

/** Each stage is this many metres long; finishing stage 3 means escape. */
export const STAGE_LENGTH_M = 600;
export const STAGE_COUNT = 3;

export const STAGE_NAMES = ['THE FARMYARD', 'THE CORNFIELD', 'THE KITCHEN'];

export const PLAYER = {
  x: 220,
  width: 62,
  height: 64,
  slideHeight: 34,
  gravity: 2600,
  jumpSpeed: 950,
  invulnerable: 1.4,
};

export const RUN = {
  baseSpeed: 340,
  speedPerStage: 34,
  speedPerMetre: 0.35,
  maxSpeed: 580,
  dashBoost: 230,
  dashSeconds: 0.5,
  dashCooldown: 2.5,
};

export const FARMER = {
  startGap: 150,
  maxGap: 190,
  regenPerSecond: 10,
  stumbleLoss: 70,
  mudLoss: 25,
  cornGain: 3,
  hideGain: 90,
  dashGain: 12,
  /** Below this gap the farmer is on the turkey's tail: spotted warning. */
  spottedGap: 70,
};

export const LIVES = 3;

export const SCORE = {
  perMetre: 1,
  corn: 10,
  pumpkin: 25,
  feather: 50,
  dodge: 5,
  stageClear: 150,
  escape: 500,
};

export const SPAWN = {
  /** Seconds between hazard spawns at stage 1; shrinks as stages and speed grow. */
  baseInterval: 1.15,
  intervalPerStage: -0.12,
  minInterval: 0.55,
  /** Seconds between collectible clusters. */
  cornInterval: 1.9,
  cornJitter: 0.9,
  /** Seconds between haystacks (a hiding spot). */
  hayInterval: 9,
  hayJitter: 4,
  featherEvery: 4,
};

/** How many hazards, pickups and haystacks can exist at once; pools allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  // Farmyard morning.
  farmSkyTop: '#ffd98a',
  farmSkyBottom: '#ffeec2',
  farmFar: '#b7a06a',
  farmMid: '#8a9a4b',
  farmGround: '#7d9b4a',
  farmDirt: '#a97c50',
  // Cornfield dusk.
  cornSkyTop: '#ff9e57',
  cornSkyBottom: '#ffd23e',
  cornFar: '#a86a3c',
  cornMid: '#c98a2e',
  cornGround: '#b57a1e',
  cornDirt: '#8a5a24',
  // Kitchen interior.
  kitchenSkyTop: '#f7e8c8',
  kitchenSkyBottom: '#f3d9a4',
  kitchenFar: '#d9b380',
  kitchenMid: '#c99a5e',
  kitchenGround: '#b98a52',
  kitchenDirt: '#8a5f36',
  // Shared.
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a2e', '#f2b04c'],
  head: '#e8e0d0',
  beak: '#e8a33c',
  wattle: '#e5534b',
  farmerShirt: '#4a6fa5',
  farmerOveralls: '#3a5a8c',
  farmerSkin: '#e8b88a',
  farmerHat: '#d9b13b',
  fox: '#e07830',
  foxCream: '#f7e8c8',
  knifeBlade: '#dfe4ea',
  knifeHandle: '#5a3a22',
  oven: '#3c3f45',
  ovenFire: '#ff7a1a',
  corn: '#f2c94c',
  pumpkin: '#e07830',
  feather: '#ffd94c',
  hay: '#e8c25e',
  mud: '#6b4a2f',
  panel: 'rgba(43, 26, 12, 0.88)',
  panelEdge: '#e8a33c',
  text: '#fff6e0',
  muted: '#d9c9a8',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-escape.best';
