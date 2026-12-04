// terrain.js — Procedural planet generation from a fixed seed.
// Builds the heightfield, flora scatter, parallax ridges and landmark rocks.
// Nothing here reads the clock: the same seed always builds the same world.

import { WORLD_WIDTH, WORLD_SEED, BIOMES, biomeAt, lerp, clamp } from './config.js';
import { mulberry32, hash01 } from './rng.js';

const STEP = 8; // heightfield sample spacing in world pixels

function ridgeHeight(rng, base, amp, rough, x) {
  // Layered sines with seeded phases, amplitude scaled per biome.
  const p1 = hash01(WORLD_SEED, 11) * 6.28;
  const p2 = hash01(WORLD_SEED, 23) * 6.28;
  const p3 = hash01(WORLD_SEED, 37) * 6.28;
  const s = Math.sin(x * 0.0011 + p1) * 0.55
    + Math.sin(x * 0.0031 + p2) * 0.30
    + Math.sin(x * 0.0087 + p3) * 0.15 * rough;
  return base + s * amp;
}

export function buildTerrain() {
  const rng = mulberry32(WORLD_SEED);
  const count = Math.floor(WORLD_WIDTH / STEP) + 1;
  const heights = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = i * STEP;
    const b = biomeAt(x);
    // Blend amplitude across biome borders so the ground never steps.
    const next = BIOMES[Math.min(BIOMES.indexOf(b) + 1, BIOMES.length - 1)];
    const edge = b.to - x;
    let amp = b.amp;
    if (edge < 300 && next !== b) amp = lerp(next.amp, b.amp, edge / 300);
    heights[i] = ridgeHeight(rng, 0, amp, b.rough, x);
  }
  // Flatten a landing pad around the lander so the start is calm.
  for (let i = 0; i < count; i++) {
    const x = i * STEP;
    if (x < 520) heights[i] = lerp(heights[i], 0, clamp(1 - x / 520, 0, 1) * 0.9);
  }
  return { heights, step: STEP };
}

export function groundHeight(terrain, x) {
  const t = clamp(x, 0, WORLD_WIDTH - 1);
  const f = t / terrain.step;
  const i = Math.floor(f);
  const frac = f - i;
  const a = terrain.heights[i];
  const b = terrain.heights[Math.min(i + 1, terrain.heights.length - 1)];
  return a + (b - a) * frac;
}

export function groundSlope(terrain, x) {
  return (groundHeight(terrain, x + 12) - groundHeight(terrain, x - 12)) / 24;
}

// Scatter flora per biome: crystals, mushrooms, ice shards, basalt columns, spore reeds.
export function buildFlora() {
  const rng = mulberry32(WORLD_SEED + 7);
  const items = [];
  for (const b of BIOMES) {
    const n = Math.floor((b.to - b.from) / 55);
    for (let i = 0; i < n; i++) {
      const x = b.from + 40 + rng() * (b.to - b.from - 80);
      if (x < 420) continue; // keep the landing pad clear
      items.push({
        x, biome: b.id, kind: b.flora,
        h: 14 + rng() * (b.flora === 'column' ? 90 : b.flora === 'shroom' ? 46 : 42),
        w: 6 + rng() * 14,
        lean: (rng() - 0.5) * 0.5,
        hue: rng(),
        phase: rng() * 6.28,
      });
    }
  }
  return items;
}

// Distant parallax ridges: two seeded silhouettes per biome band.
export function buildRidges() {
  const ridges = [];
  for (let layer = 0; layer < 2; layer++) {
    const pts = [];
    for (let x = 0; x <= WORLD_WIDTH; x += 120) {
      const b = biomeAt(x);
      pts.push(40 + hash01(WORLD_SEED + layer * 101, x / 120) * (60 + b.amp * (layer === 0 ? 1.6 : 0.9)));
    }
    ridges.push({ layer, pts });
  }
  return ridges;
}

// A few giant landmark spires / arches that read at a glance in screenshots.
export function buildLandmarks() {
  return [
    { x: 1250, kind: 'spire', h: 210, label: 'Twin Spires' },
    { x: 2900, kind: 'arch', h: 130, label: 'Fungal Arch' },
    { x: 5600, kind: 'shard', h: 120, label: 'The Frozen Sail' },
    { x: 8700, kind: 'spire', h: 240, label: 'Obsidian Needle' },
    { x: 10900, kind: 'arch', h: 150, label: 'Marsh Gate' },
  ];
}
