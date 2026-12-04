// config.js — Alien Frontier: world data, biomes, species, ruins, upgrades.
// Every number the game balances on lives here so tuning never touches logic.

export const GAME_TITLE = 'Alien Frontier';
export const WORLD_WIDTH = 12000;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 560; // nominal ground line; terrain height offsets from here
export const WORLD_SEED = 20261204;

// Scanner layers. A discovery only counts when the matching layer is active.
export const LAYERS = [
  { id: 'normal', key: '1', name: 'OPTIC', color: '#cfe8d8', desc: 'Standard optics' },
  { id: 'thermal', key: '2', name: 'THERMAL', color: '#ff7a3c', desc: 'Heat signatures' },
  { id: 'bio', key: '3', name: 'BIO-SIGN', color: '#7dff9a', desc: 'Living tissue traces' },
  { id: 'energy', key: '4', name: 'ENERGY', color: '#8fd0ff', desc: 'Ancient power fields' },
];

export const BIOMES = [
  {
    id: 'crystal', name: 'Crystal Desert', from: 0, to: 2400,
    skyTop: '#2b1e4d', skyMid: '#7a3d6e', skyBot: '#e08a5a',
    ground: '#8a5a7a', groundDark: '#5e3a55', accent: '#7df2e8', glow: '#9ff5ec',
    amp: 26, rough: 0.6, flora: 'crystal',
  },
  {
    id: 'fungal', name: 'Fungal Forest', from: 2400, to: 4800,
    skyTop: '#0f2b1e', skyMid: '#1d5a3a', skyBot: '#8fb573',
    ground: '#3d5a2e', groundDark: '#243d1d', accent: '#c9ff6a', glow: '#b6ff5e',
    amp: 34, rough: 0.8, flora: 'shroom',
  },
  {
    id: 'ice', name: 'Ice Flats', from: 4800, to: 7200,
    skyTop: '#12283f', skyMid: '#3d6a8f', skyBot: '#bfe3f2',
    ground: '#a8c8dd', groundDark: '#6f97b5', accent: '#ffffff', glow: '#cfeeff',
    amp: 12, rough: 0.35, flora: 'shard',
  },
  {
    id: 'canyon', name: 'Basalt Canyons', from: 7200, to: 9600,
    skyTop: '#1d0f14', skyMid: '#5a2430', skyBot: '#c96a3d',
    ground: '#4a2c33', groundDark: '#2c181d', accent: '#ffb347', glow: '#ff9a3c',
    amp: 64, rough: 1.4, flora: 'column',
  },
  {
    id: 'marsh', name: 'Spore Marsh', from: 9600, to: 12000,
    skyTop: '#14251f', skyMid: '#2e5a44', skyBot: '#c9d68a',
    ground: '#4a5a33', groundDark: '#2e3d20', accent: '#e8ff7a', glow: '#d8ff5e',
    amp: 20, rough: 0.5, flora: 'reed',
  },
];

// Species: one per slot, each bound to a biome and the scanner layer that reveals it.
export const SPECIES = [
  { id: 'prism-mite', name: 'Prism Mite', biome: 'crystal', layer: 'thermal', x: 1050, y: -18, size: 14, color: '#7df2e8', note: 'A thumb-sized hexapod that drinks light through its crystal shell. Warm belly, cold feet.' },
  { id: 'glasswing', name: 'Glasswing Flutter', biome: 'crystal', layer: 'bio', x: 1780, y: -46, size: 16, color: '#ffd9f2', note: 'Wings of living glass. It only lands on spires taller than the rover.' },
  { id: 'glowcap-grazer', name: 'Glowcap Grazer', biome: 'fungal', layer: 'bio', x: 3150, y: -22, size: 20, color: '#b6ff5e', note: 'Grazes the glowing caps and glows back. Harmless, curious, slow.' },
  { id: 'mycelial-bloom', name: 'Mycelial Bloom', biome: 'fungal', layer: 'thermal', x: 4100, y: -14, size: 18, color: '#ffb3d9', note: 'A walking spore-bloom. Its cap runs 6 degrees warmer than the forest floor.' },
  { id: 'frostfin', name: 'Frostfin', biome: 'ice', layer: 'thermal', x: 5650, y: -16, size: 18, color: '#ff9a5e', note: 'A warm-blooded swimmer of the frozen flats. Leaves melt-trails behind it.' },
  { id: 'icebelly', name: 'Icebelly Crawler', biome: 'ice', layer: 'bio', x: 6650, y: -20, size: 22, color: '#cfeeff', note: 'Translucent belly full of slow blue light. It hums at 40 hertz.' },
  { id: 'emberling', name: 'Ashen Emberling', biome: 'canyon', layer: 'thermal', x: 8300, y: -16, size: 16, color: '#ff9a3c', note: 'Born in the basalt vents. Its ash coat never cools, even in the wind.' },
  { id: 'marshlight', name: 'Marshlight Wisp', biome: 'marsh', layer: 'energy', x: 10650, y: -40, size: 18, color: '#e8ff7a', note: 'Not an animal at all — a drifting charge that learned to hunt. It answers the old power fields.' },
];

// Alien ruins. The Beacon Spire is the survey's final goal.
export const RUINS = [
  { id: 'sunken-arch', name: 'Sunken Arch', biome: 'fungal', layer: 'energy', x: 3650, size: 90, note: 'A doorway grown into the forest floor. Its stone predates every tree here.' },
  { id: 'obsidian-gate', name: 'Obsidian Gate', biome: 'canyon', layer: 'energy', x: 9050, size: 110, note: 'Black glass slabs, warm to the touch, humming a single low note.' },
  { id: 'beacon-spire', name: 'Beacon Spire', biome: 'marsh', layer: 'energy', x: 11450, size: 150, note: 'The ancient survey beacon. Wake it, and the planet answers.' },
];

// Solar recharge patches and mineral vents (sample sources).
export const SOLAR_PATCHES = [1450, 4300, 6900, 10100];
export const MINERAL_VENTS = [
  { x: 2050, name: 'Quartz Vent' },
  { x: 5200, name: 'Frost Vent' },
  { x: 7700, name: 'Basalt Vent' },
  { x: 11000, name: 'Spore Vent' },
];

export const UPGRADES = [
  { id: 'drill', name: 'Resonance Drill', cost: 3, desc: '+1 sample per specimen, vents give 2' },
  { id: 'scanner', name: 'Long-Range Scanner', cost: 4, desc: 'Scan range 420 → 700' },
  { id: 'battery', name: 'High-Cap Battery', cost: 4, desc: 'Max energy 100 → 150' },
  { id: 'wheels', name: 'All-Terrain Wheels', cost: 3, desc: 'Top speed +45%, climbs steep slopes' },
];

export const BALANCE = {
  maxEnergy: 100,
  maxOxygen: 100,
  maxSamples: 12,
  driveDrain: 1.1,      // energy per second at full throttle
  idleDrain: 0.15,
  scanPulseCost: 2,
  oxygenDrain: 0.45,    // per second away from the lander
  landerRecharge: 12,   // energy per second near the lander
  landerOxygen: 25,
  solarRecharge: 9,
  baseScanRange: 420,
  scanRangeUpgraded: 700,
  baseTopSpeed: 260,
  wheelTopSpeed: 380,
  accel: 520,
  gravity: 900,
};

export function biomeAt(x) {
  for (const b of BIOMES) if (x >= b.from && x < b.to) return b;
  return BIOMES[BIOMES.length - 1];
}

export function lerp(a, b, t) { return a + (b - a) * t; }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
