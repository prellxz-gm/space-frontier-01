// state.js — Game state: rover, resources, field guide, discovery log, upgrades.
// All mutable run state lives in one object so save/debug/screenshot hooks stay trivial.

import { BALANCE, SPECIES, RUINS, UPGRADES } from './config.js';

export function createState() {
  return {
    screen: 'title', // title | play | guide | upgrades | help | win | fainted
    time: 0,
    rover: { x: 260, y: 0, vx: 0, vy: 0, angle: 0, bounce: 0, facing: 1, airborne: false },
    energy: BALANCE.maxEnergy,
    oxygen: BALANCE.maxOxygen,
    samples: 0,
    layer: 'normal', // normal | thermal | bio | energy
    scanPulse: 0,    // animates a scan ring when the player pings
    scanRange: BALANCE.baseScanRange,
    topSpeed: BALANCE.baseTopSpeed,
    upgradesOwned: new Set(),
    discovered: new Set(),   // species ids catalogued
    ruinsFound: new Set(),   // ruin ids logged
    ventsSampled: new Set(), // vent x sampled
    beaconLit: false,
    message: '', messageT: 0,
    log: [], // discovery log entries {t, text}
    toast: '', toastT: 0,
    hintStep: 0,
    fainted: false,
    surveyStart: 0,
    endStats: null,
  };
}

export function maxEnergy(state) {
  return state.upgradesOwned.has('battery') ? 150 : BALANCE.maxEnergy;
}

export function say(state, text, dur = 4) {
  state.message = text; state.messageT = dur;
}

export function toast(state, text) {
  state.toast = text; state.toastT = 3;
}

export function addLog(state, text) {
  state.log.unshift({ t: state.time, text });
  if (state.log.length > 40) state.log.length = 40;
}

export function catalogSpecies(state, sp) {
  if (state.discovered.has(sp.id)) return false;
  state.discovered.add(sp.id);
  const bonus = state.upgradesOwned.has('drill') ? 3 : 2;
  state.samples = Math.min(BALANCE.maxSamples, state.samples + bonus);
  addLog(state, `Species catalogued: ${sp.name} (+${bonus} samples)`);
  return true;
}

export function logRuin(state, ruin) {
  if (state.ruinsFound.has(ruin.id)) return false;
  state.ruinsFound.add(ruin.id);
  addLog(state, `Ruin logged: ${ruin.name}`);
  return true;
}

export function buyUpgrade(state, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || state.upgradesOwned.has(id)) return false;
  if (state.samples < up.cost) return false;
  state.samples -= up.cost;
  state.upgradesOwned.add(id);
  if (id === 'scanner') state.scanRange = BALANCE.scanRangeUpgraded;
  if (id === 'wheels') state.topSpeed = BALANCE.wheelTopSpeed;
  if (id === 'battery') state.energy = Math.min(150, state.energy + 50);
  addLog(state, `Upgrade installed: ${up.name}`);
  return true;
}

export function surveyComplete(state) {
  return state.discovered.size >= SPECIES.length && state.beaconLit;
}

export function allSpeciesFound(state) {
  return state.discovered.size >= SPECIES.length;
}

export function progressText(state) {
  return `${state.discovered.size}/${SPECIES.length} species · ${state.ruinsFound.size}/${RUINS.length} ruins`;
}
