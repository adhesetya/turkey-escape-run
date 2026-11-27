// Gobble Dash: Thanksgiving Escape — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. The turkey runs right
// across the farmyard, the barn and the kitchen, 1000 m to the woods, while the
// farmer chases from behind and the oven and the carving knife wait ahead.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How far the turkey runs to escape, in metres. */
export const GOAL_DISTANCE = 1000;

/** Pixels of run per metre, so speed in px/s becomes metres per second. */
export const PX_PER_METRE = 32;

export const PLAYER = {
  width: 62,
  height: 54,
  duckHeight: 34,
  /** Horizontal screen position the turkey runs at; the world scrolls past it. */
  x: 210,
  jumpVel: -860,
  gravity: 2200,
  /** Gobble Dash: a short burst that pulls away from the farmer. */
  dashMultiplier: 1.45,
  dashTime: 0.9,
  dashCooldown: 4,
  /** Seconds of blinking safety after a hit. */
  invulnerable: 1.6,
};

export const LIVES = 3;

/** The farmer: a gap in pixels behind the turkey. He closes in over time and
 *  lunges forward on every stumble; dashing and collecting corn pull away.
 *  Gap 0 means he has caught the turkey. */
export const FARMER = {
  startGap: 150,
  resetGap: 140,
  /** How fast he closes in on his own, px per second. */
  drift: 2.2,
  /** How much closer he gets when the turkey is hit, in px. */
  hitGain: 70,
  /** How much farther he falls behind on a dash, in px. */
  dashGain: 48,
  /** How much farther he falls behind per corn cob, in px. */
  cornGain: 8,
  featherGain: 22,
  /** How much closer he gets while the turkey wades through mud, px per second. */
  mudGain: 55,
};

/** The three stages of the escape, by distance. Speed is the turkey's run speed. */
export const STAGES = [
  { name: 'Farmyard', from: 0, to: 350, speed: 320, sky: ['#f7b267', '#f4845f'] },
  { name: 'The Barn', from: 350, to: 700, speed: 385, sky: ['#8a5a3b', '#5d3a26'] },
  { name: 'The Kitchen', from: 700, to: 1000, speed: 450, sky: ['#e07856', '#a34a2e'] },
];

/** Obstacle shapes. A jump obstacle is cleared by jumping over it; a duck
 *  obstacle (the flying knife) is cleared by sliding under it. */
export const OBSTACLES = {
  hay: { width: 74, height: 56, kind: 'jump' },
  fence: { width: 42, height: 74, kind: 'jump' },
  pumpkin: { width: 56, height: 50, kind: 'jump', rollSpeed: 60 },
  mud: { width: 130, height: 14, kind: 'slow', slowFactor: 0.55 },
  knife: { width: 96, height: 18, kind: 'duck', heightAboveGround: 58 },
  oven: { width: 96, height: 116, kind: 'jump' },
  cleaver: { width: 30, height: 78, kind: 'drop' },
};

export const PICKUPS = {
  corn: { size: 30, points: 10 },
  feather: { size: 34, points: 50 },
  pie: { size: 36, points: 25 },
};

/** Seconds between obstacle spawns, by stage (a little randomness is added). */
export const SPAWN = { interval: [1.05, 0.92, 0.8], jitter: 0.35, minGap: 340 };

/** The autumn palette: warm oranges, browns and golds, a little kitchen red. */
export const PALETTE = {
  skyTop: '#f7b267',
  skyMid: '#f4845f',
  skyLow: '#e07856',
  sun: '#ffd97a',
  cloud: '#fff3d6',
  farTree: '#7a4a26',
  farBarn: '#8a4b2d',
  nearTree: '#5d3a26',
  fence: '#6b4423',
  ground: '#a9713f',
  groundDark: '#8a5a30',
  grass: '#c98a3d',
  tile: '#d9c7a7',
  tileDark: '#b8a684',
  wood: '#7a4a26',
  woodDark: '#5d3a26',
  turkeyBody: '#8a5230',
  turkeyBreast: '#c98a4b',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#8a4a26'],
  turkeyHead: '#e8e0d0',
  turkeyBeak: '#e8a33c',
  turkeyWattle: '#e5534b',
  farmerShirt: '#4a6b8a',
  farmerPants: '#5d3a26',
  farmerHat: '#d9a441',
  farmerSkin: '#e8b98a',
  oven: '#4a4a55',
  ovenGlow: '#ff7a2a',
  ovenDoor: '#2a2a33',
  knife: '#d7dde6',
  knifeHandle: '#3a2a1a',
  corn: '#f2c94c',
  cornHusk: '#7a9a4a',
  feather: '#ffd97a',
  pie: '#d2691e',
  mud: '#6b4a26',
  heart: '#e5534b',
  panel: 'rgba(30, 20, 12, 0.72)',
  panelEdge: '#d9a441',
  text: '#fff3d6',
  textDark: '#2a1a0e',
  muted: '#e8c98a',
  danger: '#ff5a3c',
  safe: '#7ac74f',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
