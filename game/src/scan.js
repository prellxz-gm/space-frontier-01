// scan.js — The scanner-layer signature mechanic.
// Hidden things only exist to the player while the matching layer is active and
// the rover is inside scan range. Sampling needs the right layer + proximity + E.

import { SPECIES, RUINS, MINERAL_VENTS, SOLAR_PATCHES, BALANCE } from './config.js';
import { groundHeight } from './terrain.js';

export function revealable(state, obj) {
  // An object is revealed when its layer matches and it is in scan range.
  if (state.layer !== obj.layer) return false;
  return Math.abs(obj.x - state.rover.x) <= state.scanRange;
}

export function visibleSpecies(state) {
  return SPECIES.filter((sp) => !state.discovered.has(sp.id) && revealable(state, sp));
}

export function visibleRuins(state) {
  return RUINS.filter((r) => !state.ruinsFound.has(r.id) && revealable(state, r));
}

// What the E key would do right now, or null. Checked in priority order.
export function interactTarget(state, terrain) {
  const r = state.rover;
  // Beacon: needs every species first.
  const beacon = RUINS.find((u) => u.id === 'beacon-spire');
  if (Math.abs(beacon.x - r.x) < 130 && state.layer === 'energy') {
    if (state.discovered.size >= SPECIES.length) return { kind: 'beacon', obj: beacon, label: 'ACTIVATE THE BEACON [E]' };
    return { kind: 'beacon-locked', obj: beacon, label: `BEACON DORMANT — ${state.discovered.size}/${SPECIES.length} species catalogued` };
  }
  for (const sp of SPECIES) {
    if (state.discovered.has(sp.id)) continue;
    if (state.layer === sp.layer && Math.abs(sp.x - r.x) < 90) {
      return { kind: 'species', obj: sp, label: `SAMPLE ${sp.name.toUpperCase()} [E]` };
    }
  }
  for (const ruin of RUINS) {
    if (ruin.id === 'beacon-spire' || state.ruinsFound.has(ruin.id)) continue;
    if (state.layer === ruin.layer && Math.abs(ruin.x - r.x) < 110) {
      return { kind: 'ruin', obj: ruin, label: `LOG RUIN: ${ruin.name.toUpperCase()} [E]` };
    }
  }
  for (const v of MINERAL_VENTS) {
    if (state.ventsSampled.has(v.x)) continue;
    if (Math.abs(v.x - r.x) < 80) {
      return { kind: 'vent', obj: v, label: `SAMPLE ${v.name.toUpperCase()} [E]` };
    }
  }
  return null;
}

export function nearSolarPatch(state) {
  return SOLAR_PATCHES.some((x) => Math.abs(x - state.rover.x) < 160);
}

export function nearLander(state) {
  return state.rover.x < 420;
}

// A scan ping: costs a little energy, flashes the reveal ring, refreshes hints.
export function pingScan(state) {
  if (state.energy <= 0) return false;
  state.energy = Math.max(0, state.energy - BALANCE.scanPulseCost);
  state.scanPulse = 1;
  return true;
}
