// STARFALL SALVAGE — every tuning number, colour and piece of fiction in
// one place. The world is a 4800x3600 star map in five sectors; the
// renderer shows a 1280x800 logical window that follows the ship, so no
// rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };
export const WORLD = { width: 4800, height: 3600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Mission clock, in seconds: 12:00 on the HUD. */
export const MISSION_SECONDS = 720;

export const SHIP = {
  radius: 14,
  thrust: 430,
  maxSpeed: 390,
  drag: 0.32,
  brake: 3.2,
  fuelMax: 100,
  fuelBurn: 2.4,
  hullMax: 100,
  turnRate: 5.4,
  pulseCost: 4,
  pulseCooldown: 3,
  pulseRange: 170,
  pulseDamage: 15,
  invulnerable: 1.2,
};

export const SCAN = { range: 150, seconds: 2.0, upgradedSeconds: 1.1, upgradedRange: 210 };

export const SITES = [
  {
    id: 'port', name: 'Port Halcyon', kind: 'station', sector: 1,
    x: 480, y: 1800, radius: 46, color: '#f2c94c',
    resource: 'none', amount: 0, points: 0,
    intel: 'Guild board: contracts and the shop. Dock to refuel and repair.',
  },
  {
    id: 'cinder', name: 'Cinder', kind: 'planet', sector: 1,
    x: 780, y: 900, radius: 52, color: '#e5534b',
    resource: 'ore', amount: 18, points: 100,
    intel: 'Lava flows hide rich ore veins. The Guild pays well for Cinder ore.',
  },
  {
    id: 'tessell', name: 'Tessell', kind: 'planet', sector: 2,
    x: 1440, y: 2700, radius: 44, color: '#4fc3f7',
    resource: 'data', amount: 14, points: 120,
    intel: 'Crystal lattices store pre-collapse survey data. Worth more than ore.',
  },
  {
    id: 'vyr', name: 'Vyr', kind: 'planet', sector: 3,
    x: 2400, y: 800, radius: 58, color: '#9b7bea',
    resource: 'ore', amount: 22, points: 120,
    intel: 'Storm giant. Ion cells charge nearby — scan fast, leave faster.',
  },
  {
    id: 'keth', name: 'Keth Derelict', kind: 'derelict', sector: 3,
    x: 2520, y: 2900, radius: 40, color: '#8b93a3',
    resource: 'relics', amount: 2, points: 150,
    intel: 'A dead freighter, holds still warm. Its manifest names a rich vein.',
  },
  {
    id: 'ostro', name: 'Ostro', kind: 'moon', sector: 4,
    x: 3360, y: 1300, radius: 42, color: '#bfe8ff',
    resource: 'relics', amount: 2, points: 150,
    intel: 'Ice moon. Relic caches under the frost — pirates patrol the ridge.',
  },
  {
    id: 'anomaly', name: 'The Anomaly', kind: 'anomaly', sector: 5,
    x: 4320, y: 1800, radius: 64, color: '#e07bff',
    resource: 'data', amount: 20, points: 200,
    intel: 'A wound in space. Its pull slingshots a bold pilot — or eats one.',
  },
];

export const SECTORS = [
  { id: 1, name: 'Port Approach', x0: 0, x1: 960, needs: null },
  { id: 2, name: 'Ember Belt', x0: 960, x1: 1920, needs: null },
  { id: 3, name: 'Veil Nebula', x0: 1920, x1: 2880, needs: 'c1' },
  { id: 4, name: 'Frost Reaches', x0: 2880, x1: 3840, needs: 'c2' },
  { id: 5, name: 'The Maw', x0: 3840, x1: 4800, needs: 'c3' },
];

export const CONTRACTS = [
  {
    id: 'c1', name: 'First Haul',
    text: 'Deliver 25 ORE to Port Halcyon',
    reward: 60, unlocks: 3,
  },
  {
    id: 'c2', name: 'Ghost Signal',
    text: 'Scan the Keth Derelict',
    reward: 80, unlocks: 4,
  },
  {
    id: 'c3', name: 'Cold Trail',
    text: 'Scan Ostro ice moon',
    reward: 100, unlocks: 5,
  },
];

export const SHOP = [
  { key: '1', name: 'Fuel +50', cost: 30, apply: 'fuel' },
  { key: '2', name: 'Repair +40 hull', cost: 25, apply: 'repair' },
  { key: '3', name: 'Engine Mk II (burn -35%)', cost: 80, apply: 'engine' },
  { key: '4', name: 'Storm Shield (ion immune)', cost: 90, apply: 'shield' },
  { key: '5', name: 'Scanner Mk II (fast + far)', cost: 70, apply: 'scanner' },
];

export const HAZARDS = {
  asteroidCount: 26,
  asteroidRadius: [10, 26],
  asteroidSpeed: [12, 42],
  asteroidDamage: 8,
  stormCells: [
    { x: 2350, y: 1150, radius: 150 },
    { x: 2600, y: 2100, radius: 130 },
    { x: 2150, y: 2650, radius: 140 },
  ],
  stormCalm: 4.0,
  stormCharge: 1.5,
  stormStrike: 2.0,
  stormDamage: 12,
  droneCount: 4,
  droneSpeed: 200,
  droneSight: 430,
  droneFireEvery: 2.2,
  droneShotSpeed: 330,
  droneDamage: 6,
  droneHull: 30,
  droneOreDrop: 6,
  wellPull: 300,
  wellRadius: 620,
  wellKillRadius: 64,
  wellDamage: 25,
};

export const PICKUPS = {
  fuelCells: 6,
  repairKits: 3,
  oreCaches: 5,
  fuelAmount: 25,
  repairAmount: 20,
  oreAmount: 10,
};

export const STREAK_MAX = 5;

export const PALETTE = {
  backdrop: '#070a18',
  nebulaA: '#1b2350',
  nebulaB: '#3a1c4d',
  nebulaC: '#0e2f3a',
  ship: '#7fe7ff',
  shipDark: '#2b6f8f',
  flame: '#ffb347',
  text: '#eef1f5',
  muted: '#9aa3b8',
  gold: '#f2c94c',
  danger: '#e5534b',
  good: '#5fd68a',
  panel: 'rgba(10, 14, 32, 0.82)',
  panelBorder: '#2c3a5e',
  log: '#c9d4e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-salvage.best';
