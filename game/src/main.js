// main.js — Alien Frontier entrypoint: game loop, screens, resources,
// interactions and the screenshot/debug hook (window.GAME_DEBUG).

import { VIEW_W, VIEW_H, WORLD_WIDTH, LAYERS, SPECIES, RUINS, BALANCE, GAME_TITLE, clamp } from './config.js';
import { buildTerrain, buildFlora, buildRidges, buildLandmarks, groundHeight } from './terrain.js';
import { createInput, endFrame, keyPressed, keyDown } from './input.js';
import { createState, say, toast, catalogSpecies, logRuin, buyUpgrade, maxEnergy, surveyComplete } from './state.js';
import { updateRover } from './rover.js';
import { interactTarget, nearSolarPatch, nearLander, pingScan } from './scan.js';
import { createAudio } from './audio.js';
import {
  drawSky, drawRidges, drawTerrain, drawLandmarks, drawLander, drawSolarAndVents,
  drawWorldObjects, drawRover, drawHUD, drawTitle, drawGuide, drawUpgrades,
  drawHelp, drawWin, drawFainted,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const world = {
  terrain: buildTerrain(),
  flora: buildFlora(),
  ridges: buildRidges(),
  landmarks: buildLandmarks(),
};

let state = createState();
const input = createInput(canvas);
const audio = createAudio();
let camX = 0;
let fps = 60;
let lastT = 0;

function resetGame() {
  state = createState();
  camX = 0;
}

function startSurvey() {
  state.screen = 'play';
  state.surveyStart = state.time;
  say(state, 'Drive right — the Crystal Desert waits. Press 2 for THERMAL scan.', 6);
  audio.unlock();
}

function cameraFor() {
  return clamp(state.rover.x - 460, 0, WORLD_WIDTH - VIEW_W);
}

function switchLayer(id) {
  if (state.layer === id) return;
  state.layer = id;
  pingScan(state);
  audio.scan();
  const layer = LAYERS.find((l) => l.id === id);
  say(state, `${layer.name} layer active — ${layer.desc}.`, 3);
}

function doInteract() {
  const target = interactTarget(state, world.terrain);
  if (!target) { audio.error(); return; }
  if (target.kind === 'species') {
    if (catalogSpecies(state, target.obj)) {
      audio.discover();
      toast(state, `Catalogued: ${target.obj.name} — field guide updated [F]`);
      say(state, `${target.obj.name} sampled! ${state.discovered.size}/8 species.`, 4);
    }
  } else if (target.kind === 'ruin') {
    if (logRuin(state, target.obj)) {
      audio.discover();
      toast(state, `Ruin logged: ${target.obj.name}`);
    }
  } else if (target.kind === 'vent') {
    state.ventsSampled.add(target.obj.x);
    const gain = state.upgradesOwned.has('drill') ? 2 : 1;
    state.samples = Math.min(BALANCE.maxSamples, state.samples + gain);
    audio.sample();
    toast(state, `${target.obj.name} sampled (+${gain} sample)`);
  } else if (target.kind === 'beacon') {
    state.beaconLit = true;
    state.screen = 'win';
    const total = state.time - state.surveyStart;
    state.endStats = {
      species: state.discovered.size, ruins: state.ruinsFound.size,
      samples: state.samples, upgrades: state.upgradesOwned.size,
      minutes: Math.floor(total / 60), seconds: Math.floor(total % 60),
    };
    audio.win();
  } else if (target.kind === 'beacon-locked') {
    audio.error();
    say(state, target.label, 4);
  }
}

function updatePlay(dt) {
  const { throttle, speedN } = updateRover(state, world.terrain, input, dt);
  // Resources.
  const driving = Math.abs(throttle) > 0;
  if (driving) state.energy = Math.max(0, state.energy - BALANCE.driveDrain * dt);
  else state.energy = Math.max(0, state.energy - BALANCE.idleDrain * dt);
  if (nearLander(state)) {
    state.energy = Math.min(maxEnergy(state), state.energy + BALANCE.landerRecharge * dt);
    state.oxygen = Math.min(BALANCE.maxOxygen, state.oxygen + BALANCE.landerOxygen * dt);
  } else if (nearSolarPatch(state)) {
    state.energy = Math.min(maxEnergy(state), state.energy + BALANCE.solarRecharge * dt);
    state.oxygen = Math.max(0, state.oxygen - BALANCE.oxygenDrain * dt);
  } else {
    state.oxygen = Math.max(0, state.oxygen - BALANCE.oxygenDrain * dt);
  }
  if (state.scanPulse > 0) state.scanPulse = Math.max(0, state.scanPulse - dt * 1.4);
  if (state.messageT > 0) state.messageT -= dt;
  if (state.toastT > 0) state.toastT -= dt;

  // Suit runs dry: recoverable rescue, never a softlock.
  if (state.oxygen <= 0 && !state.fainted) {
    state.fainted = true;
    state.screen = 'fainted';
    state.rover.x = 260; state.rover.vx = 0;
    state.oxygen = BALANCE.maxOxygen;
    state.energy = Math.max(state.energy, 50);
    return;
  }

  // Contextual onboarding hints.
  if (state.hintStep === 0 && state.rover.x > 700) {
    state.hintStep = 1;
    say(state, 'Something warm hides here — press 2 for THERMAL, then look for the ring.', 6);
  } else if (state.hintStep === 1 && state.discovered.size >= 1) {
    state.hintStep = 2;
    say(state, 'Catalogued! Press F for the field guide, U for rover upgrades.', 6);
  } else if (state.hintStep === 2 && state.rover.x > 2400) {
    state.hintStep = 3;
    say(state, 'Fungal Forest — try BIO-SIGN (3). The forest hides living things.', 6);
  } else if (state.hintStep === 3 && state.rover.x > 7200) {
    state.hintStep = 4;
    say(state, 'Basalt Canyons — ruins answer only to ENERGY (4).', 6);
  }

  // Layer keys.
  if (keyPressed(input, 'Digit1')) switchLayer('normal');
  if (keyPressed(input, 'Digit2')) switchLayer('thermal');
  if (keyPressed(input, 'Digit3')) switchLayer('bio');
  if (keyPressed(input, 'Digit4')) switchLayer('energy');
  if (keyPressed(input, 'KeyQ')) {
    const i = LAYERS.findIndex((l) => l.id === state.layer);
    switchLayer(LAYERS[(i + 1) % LAYERS.length].id);
  }
  if (keyPressed(input, 'KeyE')) doInteract();
  if (keyPressed(input, 'KeyF')) state.screen = 'guide';
  if (keyPressed(input, 'KeyU')) state.screen = 'upgrades';
  if (keyPressed(input, 'KeyH')) state.screen = 'help';
  if (keyPressed(input, 'KeyM')) { audio.muted = !audio.muted; toast(state, audio.muted ? 'Sound muted' : 'Sound on'); }

  // Mouse: layer buttons.
  if (input.mouseClicked) {
    LAYERS.forEach((layer, i) => {
      const x = 14 + i * 118, y = 54, w = 110, h = 28;
      if (input.clickX >= x && input.clickX <= x + w && input.clickY >= y && input.clickY <= y + h) switchLayer(layer.id);
    });
  }

  // Interact prompt.
  const target = interactTarget(state, world.terrain);
  if (target) say(state, target.label, 0.1);
}

function updatePanel(dt) {
  if (state.messageT > 0) state.messageT -= dt;
  if (state.toastT > 0) state.toastT -= dt;
  const close = keyPressed(input, 'Escape') || keyPressed(input, 'KeyF') || keyPressed(input, 'KeyU') || keyPressed(input, 'KeyH');
  if (state.screen === 'guide' && (close || keyPressed(input, 'Enter'))) state.screen = 'play';
  if (state.screen === 'upgrades') {
    if (close) state.screen = 'play';
    ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((code, i) => {
      if (keyPressed(input, code)) {
        const up = ['drill', 'scanner', 'battery', 'wheels'][i];
        if (buyUpgrade(state, up)) { audio.sample(); toast(state, `Installed: ${up}`); }
        else { audio.error(); toast(state, 'Not enough samples — sample more specimens'); }
      }
    });
    if (input.mouseClicked) {
      const rows = ['drill', 'scanner', 'battery', 'wheels'];
      rows.forEach((up, i) => {
        const y = 210 + i * 56;
        if (input.clickX >= 260 && input.clickX <= 1000 && input.clickY >= y - 18 && input.clickY <= y + 24) {
          if (buyUpgrade(state, up)) { audio.sample(); toast(state, `Installed: ${up}`); }
          else { audio.error(); toast(state, 'Not enough samples'); }
        }
      });
    }
  }
  if (state.screen === 'help' && close) state.screen = 'play';
}

function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016);
  lastT = t;
  fps = fps * 0.95 + (dt > 0 ? (1 / dt) * 0.05 : 0);
  state.time += dt;

  // Unlock audio on first gesture.
  if (input.mouseClicked || input.pressed.size > 0) audio.unlock();

  if (state.screen === 'title') {
    if (keyPressed(input, 'Enter') || keyPressed(input, 'Space')) startSurvey();
    if (input.mouseClicked && input.clickX >= VIEW_W / 2 - 130 && input.clickX <= VIEW_W / 2 + 130 && input.clickY >= 440 && input.clickY <= 494) startSurvey();
  } else if (state.screen === 'play') {
    updatePlay(dt);
  } else if (state.screen === 'guide' || state.screen === 'upgrades' || state.screen === 'help') {
    updatePanel(dt);
  } else if (state.screen === 'win') {
    if (keyPressed(input, 'KeyR') || keyPressed(input, 'Enter')) resetGame();
    if (input.mouseClicked && input.clickX >= VIEW_W / 2 - 130 && input.clickX <= VIEW_W / 2 + 130 && input.clickY >= 400 && input.clickY <= 454) resetGame();
  } else if (state.screen === 'fainted') {
    if (keyPressed(input, 'Enter') || keyPressed(input, 'Space') || input.mouseClicked) {
      state.fainted = false;
      state.screen = 'play';
      say(state, 'Back at the lander. Watch your suit O2 — the wilds are far from home.', 5);
    }
  }

  camX = cameraFor();
  render();
  endFrame(input);
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawSky(ctx, world, camX, state.time);
  drawRidges(ctx, world, camX);
  drawTerrain(ctx, world, camX);
  drawLandmarks(ctx, world, camX, state.time);
  drawLander(ctx, world, camX, state.time);
  drawSolarAndVents(ctx, world, camX, state, state.time);
  drawWorldObjects(ctx, world, camX, state, state.time);
  drawRover(ctx, state, camX, state.time);
  if (state.screen !== 'title') drawHUD(ctx, state, world, camX);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'guide') drawGuide(ctx, state);
  if (state.screen === 'upgrades') drawUpgrades(ctx, state);
  if (state.screen === 'help') drawHelp(ctx, state);
  if (state.screen === 'win') drawWin(ctx, state);
  if (state.screen === 'fainted') drawFainted(ctx);
}

document.title = GAME_TITLE + ' — a rover survey game';
requestAnimationFrame(frame);

// ---- Debug / screenshot hook: staging only, never part of the real loop. ----
window.GAME_DEBUG = {
  get state() { return state; },
  get fps() { return Math.round(fps); },
  get camX() { return camX; },
  start() { if (state.screen === 'title') startSurvey(); },
  teleport(x) { state.rover.x = clamp(x, 60, WORLD_WIDTH - 60); state.rover.vx = 0; camX = cameraFor(); },
  setLayer(id) { state.layer = id; state.scanPulse = 1; },
  setEnergy(v) { state.energy = v; },
  setOxygen(v) { state.oxygen = v; },
  giveSamples(n) { state.samples = Math.min(12, state.samples + n); },
  discoverAll() { SPECIES.forEach((sp) => state.discovered.add(sp.id)); },
  openGuide() { state.screen = 'guide'; },
  openUpgrades() { state.screen = 'upgrades'; },
  openHelp() { state.screen = 'help'; },
  backToPlay() { state.screen = 'play'; },
  winNow() {
    SPECIES.forEach((sp) => state.discovered.add(sp.id));
    RUINS.forEach((r) => state.ruinsFound.add(r.id));
    state.beaconLit = true; state.screen = 'win';
    state.endStats = { species: 8, ruins: 3, samples: state.samples, upgrades: state.upgradesOwned.size, minutes: 12, seconds: 34 };
  },
  reset() { resetGame(); },
};
