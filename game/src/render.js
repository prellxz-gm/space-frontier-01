// render.js — All drawing: sky, parallax, terrain, flora, rover, creatures,
// ruins, scan-layer overlays, HUD, minimap and every screen panel.
// Procedural art only; nothing is loaded from the network.

import { VIEW_W, VIEW_H, WORLD_WIDTH, LAYERS, BIOMES, SPECIES, RUINS, MINERAL_VENTS, SOLAR_PATCHES, UPGRADES, BALANCE, biomeAt, clamp, lerp } from './config.js';
import { groundHeight } from './terrain.js';
import { revealable, nearSolarPatch, nearLander } from './scan.js';
import { maxEnergy, progressText } from './state.js';

export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mixHex(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
}
function rgba(hex, alpha) {
  const c = hexRgb(hex);
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

function skyColors(world, camCenter) {
  const b = biomeAt(camCenter);
  const idx = BIOMES.indexOf(b);
  const next = BIOMES[Math.min(idx + 1, BIOMES.length - 1)];
  let t = 0;
  if (next !== b && b.to - camCenter < 500) t = 1 - (b.to - camCenter) / 500;
  return {
    top: mixHex(b.skyTop, next.skyTop, t),
    mid: mixHex(b.skyMid, next.skyMid, t),
    bot: mixHex(b.skyBot, next.skyBot, t),
  };
}

export function drawSky(ctx, world, camX, time) {
  const center = camX + VIEW_W / 2;
  const sky = skyColors(world, center);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, sky.top); g.addColorStop(0.55, sky.mid); g.addColorStop(0.85, sky.bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars in the upper sky.
  ctx.save();
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 137.5) % VIEW_W);
    const sy = ((i * 89.3) % 260);
    const tw = 0.35 + 0.3 * Math.sin(time * 1.3 + i * 2.1);
    ctx.fillStyle = `rgba(255,255,255,${tw})`;
    ctx.fillRect(sx, sy, i % 7 === 0 ? 2.5 : 1.5, i % 7 === 0 ? 2.5 : 1.5);
  }
  ctx.restore();
  // Ringed planet hanging in the sky, drifting slowly with parallax.
  const px = 980 - (camX * 0.02 % 200);
  const py = 110;
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,110,90,0.55)';
  ctx.beginPath(); ctx.arc(-12, -8, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,210,170,0.8)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 6, 78, 16, -0.25, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,210,170,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 6, 92, 20, -0.25, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // Atmospheric haze band at the horizon.
  const hz = ctx.createLinearGradient(0, 380, 0, 560);
  hz.addColorStop(0, 'rgba(255,220,180,0)');
  hz.addColorStop(1, 'rgba(255,220,180,0.16)');
  ctx.fillStyle = hz; ctx.fillRect(0, 380, VIEW_W, 180);
}

export function drawRidges(ctx, world, camX) {
  for (const ridge of world.ridges) {
    const par = ridge.layer === 0 ? 0.25 : 0.5;
    const off = camX * par;
    ctx.fillStyle = ridge.layer === 0 ? 'rgba(30,20,45,0.55)' : 'rgba(20,14,34,0.75)';
    ctx.beginPath();
    ctx.moveTo(-10, 560);
    for (let i = 0; i < ridge.pts.length; i++) {
      const wx = i * 120 - off;
      if (wx < -160 || wx > VIEW_W + 160) continue;
      ctx.lineTo(wx, 560 - ridge.pts[i]);
    }
    ctx.lineTo(VIEW_W + 10, 560);
    ctx.closePath(); ctx.fill();
  }
}

export function drawTerrain(ctx, world, camX) {
  const b = biomeAt(camX + VIEW_W / 2);
  ctx.beginPath();
  ctx.moveTo(-10, VIEW_H + 10);
  for (let x = -10; x <= VIEW_W + 10; x += 8) {
    const wx = x + camX;
    ctx.lineTo(x, 560 + groundHeight(world.terrain, wx));
  }
  ctx.lineTo(VIEW_W + 10, VIEW_H + 10);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 480, 0, VIEW_H);
  g.addColorStop(0, b.ground); g.addColorStop(1, b.groundDark);
  ctx.fillStyle = g; ctx.fill();
  // Speckle texture on the ground.
  ctx.save();
  for (let x = 0; x < VIEW_W; x += 26) {
    const wx = x + camX;
    const gy = 560 + groundHeight(world.terrain, wx);
    const h = ((wx * 7919) % 97) / 97;
    ctx.fillStyle = h > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, gy + 8 + h * 60, 3, 3);
  }
  ctx.restore();
}

function drawFloraItem(ctx, f, gy, time) {
  const sway = Math.sin(time * 1.2 + f.phase) * 3;
  ctx.save();
  ctx.translate(f.x, gy);
  if (f.kind === 'crystal') {
    ctx.fillStyle = rgba('#7df2e8', 0.9);
    ctx.beginPath();
    ctx.moveTo(-f.w / 2, 0); ctx.lineTo(-f.w / 4 + f.lean * 10, -f.h); ctx.lineTo(f.w / 4, -f.h * 0.6); ctx.lineTo(f.w / 2, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.moveTo(-f.w / 4 + f.lean * 10, -f.h); ctx.lineTo(0, -f.h * 0.4); ctx.lineTo(f.w / 4, -f.h * 0.6); ctx.closePath(); ctx.fill();
  } else if (f.kind === 'shroom') {
    ctx.strokeStyle = '#d8e8b0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sway, -f.h * 0.55); ctx.stroke();
    ctx.fillStyle = f.hue > 0.5 ? '#c9ff6a' : '#8fe8ff';
    ctx.beginPath(); ctx.arc(sway, -f.h * 0.55, f.w * 0.7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(sway - f.w * 0.3, -f.h * 0.7, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sway + f.w * 0.25, -f.h * 0.62, 2, 0, Math.PI * 2); ctx.fill();
  } else if (f.kind === 'shard') {
    ctx.fillStyle = 'rgba(220,240,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(-f.w / 2, 0); ctx.lineTo(f.lean * 8, -f.h); ctx.lineTo(f.w / 2, 0);
    ctx.closePath(); ctx.fill();
  } else if (f.kind === 'column') {
    ctx.fillStyle = '#3a2229';
    ctx.fillRect(-f.w / 2 + f.lean * 6, -f.h, f.w, f.h);
    ctx.fillStyle = '#ff9a3c';
    ctx.fillRect(-f.w / 2 + f.lean * 6, -f.h, f.w, 4);
  } else { // reed
    ctx.strokeStyle = '#7a9a4a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sway, -f.h * 0.5, sway * 1.6, -f.h); ctx.stroke();
    ctx.fillStyle = '#e8ff7a';
    ctx.beginPath(); ctx.arc(sway * 1.6, -f.h, 4 + f.hue * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawLandmarks(ctx, world, camX, time) {
  for (const lm of world.landmarks) {
    const sx = lm.x - camX;
    if (sx < -260 || sx > VIEW_W + 260) continue;
    const gy = 560 + groundHeight(world.terrain, lm.x);
    ctx.save();
    ctx.translate(sx, gy);
    ctx.fillStyle = 'rgba(20,14,34,0.6)';
    if (lm.kind === 'spire') {
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-8, -lm.h); ctx.lineTo(6, -lm.h * 0.7); ctx.lineTo(22, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(125,242,232,0.5)';
      ctx.beginPath(); ctx.moveTo(-8, -lm.h); ctx.lineTo(6, -lm.h * 0.7); ctx.lineTo(2, -lm.h * 0.3); ctx.closePath(); ctx.fill();
    } else if (lm.kind === 'arch') {
      ctx.strokeStyle = 'rgba(20,14,34,0.65)'; ctx.lineWidth = 20;
      ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI, 0); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(0, -lm.h); ctx.lineTo(30, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(220,240,255,0.5)';
      ctx.beginPath(); ctx.moveTo(0, -lm.h); ctx.lineTo(14, -lm.h * 0.4); ctx.lineTo(-6, -lm.h * 0.4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '11px monospace'; ctx.textAlign = 'center';
    ctx.fillText(lm.label, sx, gy - lm.h - 12);
  }
}

export function drawLander(ctx, world, camX, time) {
  const sx = 260 - camX;
  if (sx < -200 || sx > VIEW_W + 200) return;
  const gy = 560 + groundHeight(world.terrain, 260);
  ctx.save();
  ctx.translate(sx, gy);
  // Legs
  ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-30, -20); ctx.lineTo(-52, 0); ctx.moveTo(30, -20); ctx.lineTo(52, 0); ctx.stroke();
  // Body
  ctx.fillStyle = '#c8ccd8';
  ctx.beginPath(); ctx.moveTo(-46, -20); ctx.lineTo(46, -20); ctx.lineTo(34, -58); ctx.lineTo(-34, -58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e86a4a';
  ctx.fillRect(-34, -58, 68, 10);
  // Dish + blinking beacon
  ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(0, -86); ctx.stroke();
  ctx.fillStyle = Math.sin(time * 4) > 0 ? '#ff5a3c' : '#7a2a1a';
  ctx.beginPath(); ctx.arc(0, -90, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a3348';
  ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
  ctx.fillText('LANDER · HOME BASE', 0, 16);
  ctx.restore();
}

export function drawSolarAndVents(ctx, world, camX, state, time) {
  for (const x of SOLAR_PATCHES) {
    const sx = x - camX;
    if (sx < -80 || sx > VIEW_W + 80) continue;
    const gy = 560 + groundHeight(world.terrain, x);
    const glow = 0.5 + 0.3 * Math.sin(time * 2 + x);
    ctx.fillStyle = `rgba(255,220,90,${glow})`;
    ctx.beginPath(); ctx.ellipse(sx, gy - 6, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2a10';
    ctx.font = '10px monospace'; ctx.textAlign = 'center';
    ctx.fillText('SOLAR', sx, gy - 18);
  }
  for (const v of MINERAL_VENTS) {
    const sx = v.x - camX;
    if (sx < -80 || sx > VIEW_W + 80) continue;
    const gy = 560 + groundHeight(world.terrain, v.x);
    ctx.fillStyle = state.ventsSampled.has(v.x) ? '#6a6a72' : '#ffd76a';
    ctx.beginPath(); ctx.moveTo(sx - 12, gy); ctx.lineTo(sx - 4, gy - 26); ctx.lineTo(sx + 4, gy - 26); ctx.lineTo(sx + 12, gy); ctx.closePath(); ctx.fill();
    if (!state.ventsSampled.has(v.x)) {
      ctx.fillStyle = 'rgba(255,215,106,0.5)';
      ctx.beginPath(); ctx.arc(sx, gy - 34, 5 + Math.sin(time * 3) * 2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCreature(ctx, sp, sx, gy, time, revealed) {
  const bob = Math.sin(time * 2 + sp.x * 0.01) * 3;
  ctx.save();
  ctx.translate(sx, gy + sp.y + bob);
  if (revealed) {
    ctx.strokeStyle = rgba(sp.color, 0.9); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, sp.size + 10 + Math.sin(time * 3) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = sp.color;
  ctx.beginPath(); ctx.ellipse(0, 0, sp.size, sp.size * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#101018';
  ctx.beginPath(); ctx.arc(-sp.size * 0.35, -4, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sp.size * 0.35, -4, 3, 0, Math.PI * 2); ctx.fill();
  // Little legs / wings per species
  ctx.strokeStyle = sp.color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-10, 14); ctx.moveTo(6, 6); ctx.lineTo(10, 14); ctx.stroke();
  ctx.restore();
}

export function drawWorldObjects(ctx, world, camX, state, time) {
  // Ruins: faint until the ENERGY layer reveals them, then solid + glowing.
  for (const ruin of RUINS) {
    const sx = ruin.x - camX;
    if (sx < -220 || sx > VIEW_W + 220) continue;
    const gy = 560 + groundHeight(world.terrain, ruin.x);
    const revealed = revealable(state, ruin) || state.ruinsFound.has(ruin.id);
    const found = state.ruinsFound.has(ruin.id);
    ctx.save();
    ctx.translate(sx, gy);
    ctx.globalAlpha = revealed ? 1 : 0.25;
    ctx.fillStyle = found ? '#8fd0ff' : revealed ? '#9a8ab8' : '#5a4a6a';
    ctx.beginPath();
    if (ruin.id === 'beacon-spire') {
      ctx.moveTo(-30, 0); ctx.lineTo(-12, -ruin.size); ctx.lineTo(12, -ruin.size); ctx.lineTo(30, 0); ctx.closePath();
    } else {
      ctx.arc(0, 0, ruin.size * 0.55, Math.PI, 0);
    }
    ctx.fill();
    if (revealed) {
      ctx.strokeStyle = 'rgba(143,208,255,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -ruin.size * 0.5, ruin.size * 0.62, 0, Math.PI * 2); ctx.stroke();
    }
    if (revealed) {
      ctx.fillStyle = state.beaconLit && ruin.id === 'beacon-spire' ? '#ffe97a' : '#8fd0ff';
      ctx.beginPath(); ctx.arc(0, -ruin.size * 0.8, 8 + Math.sin(time * 3) * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (revealed || found) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
      ctx.fillText(ruin.name.toUpperCase(), sx, gy - ruin.size - 16);
    }
  }
  // Species: hidden entirely until their layer reveals them.
  for (const sp of SPECIES) {
    if (state.discovered.has(sp.id)) continue;
    if (!revealable(state, sp)) continue;
    const sx = sp.x - camX;
    if (sx < -80 || sx > VIEW_W + 80) continue;
    const gy = 560 + groundHeight(world.terrain, sp.x);
    drawCreature(ctx, sp, sx, gy, time, true);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`? ${sp.name.toUpperCase()} ?`, sx, gy + sp.y - sp.size - 22);
  }
  // Flora
  for (const f of world.flora) {
    const sx = f.x - camX;
    if (sx < -60 || sx > VIEW_W + 60) continue;
    const gy = 560 + groundHeight(world.terrain, f.x);
    drawFloraItem(ctx, f, gy, time);
  }
}

export function drawRover(ctx, state, camX, time) {
  const r = state.rover;
  const sx = r.x - camX;
  const gy = 560 + r.y;
  const bounce = Math.sin(time * 14) * r.bounce * 6;
  ctx.save();
  ctx.translate(sx, gy - 4 + bounce);
  ctx.rotate(r.angle * 0.7);
  ctx.scale(r.facing, 1);
  // Wheels with suspension struts
  for (const wx of [-34, 34]) {
    ctx.strokeStyle = '#5a6274'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(wx, -14); ctx.lineTo(wx, 2); ctx.stroke();
    ctx.fillStyle = '#1c2028';
    ctx.beginPath(); ctx.arc(wx, 6, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a93a8';
    ctx.beginPath(); ctx.arc(wx, 6, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Chassis
  ctx.fillStyle = '#e8e4d8';
  ctx.beginPath(); ctx.moveTo(-46, -16); ctx.lineTo(46, -16); ctx.lineTo(40, -34); ctx.lineTo(-40, -34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e86a4a'; ctx.fillRect(-46, -20, 92, 5);
  // Cabin + dome
  ctx.fillStyle = '#2a3348';
  ctx.beginPath(); ctx.arc(8, -34, 14, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(140,220,255,0.85)';
  ctx.beginPath(); ctx.arc(8, -36, 9, Math.PI, 0); ctx.fill();
  // Scanner dish + antenna
  ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-24, -34); ctx.lineTo(-30, -52); ctx.stroke();
  ctx.fillStyle = state.layer === 'normal' ? '#c8ccd8' : LAYERS.find((l) => l.id === state.layer).color;
  ctx.beginPath(); ctx.arc(-30, -54, 6, 0, Math.PI * 2); ctx.fill();
  // Headlight cone
  ctx.fillStyle = 'rgba(255,240,180,0.18)';
  ctx.beginPath(); ctx.moveTo(44, -26); ctx.lineTo(120, -44); ctx.lineTo(120, -8); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Scan pulse ring
  if (state.scanPulse > 0) {
    const p = 1 - state.scanPulse;
    ctx.strokeStyle = rgba(LAYERS.find((l) => l.id === state.layer).color, state.scanPulse * 0.8);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx, gy - 24, 30 + p * state.scanRange, 0, Math.PI * 2); ctx.stroke();
  }
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(10,12,20,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
}

export function drawHUD(ctx, state, world, camX) {
  const biome = biomeAt(state.rover.x);
  // Top bar
  ctx.fillStyle = 'rgba(8,10,18,0.66)';
  ctx.fillRect(0, 0, VIEW_W, 46);
  bar(ctx, 14, 10, 210, 26, state.energy / maxEnergy(state), state.energy < 25 ? '#ff5a3c' : '#7dff9a', `ENERGY ${Math.round(state.energy)}`);
  bar(ctx, 234, 10, 190, 26, state.oxygen / BALANCE.maxOxygen, state.oxygen < 25 ? '#ff5a3c' : '#8fd0ff', `SUIT O2 ${Math.round(state.oxygen)}`);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'left';
  ctx.fillText(`SAMPLES ${state.samples}/${BALANCE.maxSamples}`, 440, 28);
  ctx.fillText(`◈ ${biome.name.toUpperCase()}`, 620, 28);
  ctx.fillStyle = '#ffe97a'; ctx.textAlign = 'right';
  ctx.fillText(progressText(state), VIEW_W - 14, 28);
  ctx.textAlign = 'left';

  // Scanner layer buttons (clickable)
  LAYERS.forEach((layer, i) => {
    const x = 14 + i * 118, y = 54, w = 110, h = 28;
    const active = state.layer === layer.id;
    ctx.fillStyle = active ? layer.color : 'rgba(8,10,18,0.66)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = active ? '#fff' : 'rgba(255,255,255,0.35)';
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = active ? '#101018' : '#fff';
    ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`${layer.key} · ${layer.name}`, x + w / 2, y + 19);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '11px monospace';
  ctx.fillText(state.layer === 'normal' ? 'Optics only — switch layers to see the hidden planet' : `${LAYERS.find((l) => l.id === state.layer).desc} — range ${state.scanRange}`, 14, 98);

  // Minimap
  const mx = VIEW_W - 264, my = 54, mw = 250, mh = 40;
  ctx.fillStyle = 'rgba(8,10,18,0.72)';
  ctx.fillRect(mx - 6, my - 6, mw + 12, mh + 24);
  BIOMES.forEach((b) => {
    ctx.fillStyle = b.ground;
    ctx.fillRect(mx + (b.from / WORLD_WIDTH) * mw, my, ((b.to - b.from) / WORLD_WIDTH) * mw, mh);
  });
  ctx.fillStyle = '#fff';
  ctx.fillRect(mx + (260 / WORLD_WIDTH) * mw - 2, my, 4, mh); // lander tick
  for (const sp of SPECIES) {
    if (state.discovered.has(sp.id)) continue;
    if (!revealable(state, sp)) continue;
    ctx.fillStyle = sp.color;
    ctx.beginPath(); ctx.arc(mx + (sp.x / WORLD_WIDTH) * mw, my + mh / 2, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const ruin of RUINS) {
    if (!revealable(state, ruin) && !state.ruinsFound.has(ruin.id)) continue;
    ctx.fillStyle = '#8fd0ff';
    ctx.fillRect(mx + (ruin.x / WORLD_WIDTH) * mw - 2, my + mh / 2 - 2, 5, 5);
  }
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.arc(mx + (state.rover.x / WORLD_WIDTH) * mw, my + mh / 2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(mx + (state.rover.x / WORLD_WIDTH) * mw, my + mh / 2, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '10px monospace'; ctx.textAlign = 'left';
  ctx.fillText('PLANET MAP — 5 BIOMES', mx, my + mh + 13);

  // Contextual prompt + warnings
  if (state.message && state.messageT > 0) {
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = 'rgba(8,10,18,0.78)';
    const w = ctx.measureText(state.message).width + 28;
    ctx.fillRect((VIEW_W - w) / 2, VIEW_H - 96, w, 30);
    ctx.fillStyle = '#ffe97a'; ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, VIEW_H - 76);
    ctx.textAlign = 'left';
  }
  if (state.toast && state.toastT > 0) {
    ctx.font = '12px monospace';
    ctx.fillStyle = 'rgba(8,10,18,0.85)';
    ctx.fillRect(14, VIEW_H - 132, ctx.measureText(state.toast).width + 24, 28);
    ctx.fillStyle = '#7dff9a';
    ctx.fillText(state.toast, 26, VIEW_H - 113);
  }
  // Low-resource warnings
  if (state.energy < 25 && !nearLander(state) && !nearSolarPatch(state)) {
    ctx.fillStyle = '#ff5a3c'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
    ctx.fillText('⚠ LOW ENERGY — return to the LANDER or a SOLAR patch', VIEW_W / 2, 122);
    ctx.textAlign = 'left';
  }
  if (state.oxygen < 25) {
    ctx.fillStyle = '#ff5a3c'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
    ctx.fillText('⚠ SUIT O2 LOW — return to the LANDER', VIEW_W / 2, 144);
    ctx.textAlign = 'left';
  }
  // Controls hint line
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '11px monospace';
  ctx.fillText('A/D drive · 1-4 scanner layers · E interact · F field guide · U upgrades · H help', 14, VIEW_H - 12);
}

// ---- Panels ----

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(8,12,22,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#8fd0ff'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'left';
  ctx.fillText(title, x + 20, y + 32);
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '11px monospace';
  ctx.fillText('ESC / same key to close', x + w - 170, y + h - 14);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,24,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe97a'; ctx.font = 'bold 13px monospace';
  ctx.fillText('SURVEY VESSEL AURORA · PLANET VERIDIAN-9', VIEW_W / 2, 150);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 84px monospace';
  ctx.fillText('ALIEN', VIEW_W / 2, 250);
  ctx.fillStyle = '#7df2e8'; ctx.font = 'bold 84px monospace';
  ctx.fillText('FRONTIER', VIEW_W / 2, 330);
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '16px monospace';
  ctx.fillText('Drive the rover. Read the hidden layers. Catalog every species.', VIEW_W / 2, 372);
  ctx.fillText('Wake the ancient beacon — and finish the survey.', VIEW_W / 2, 396);
  // Start button
  ctx.fillStyle = '#e86a4a';
  ctx.fillRect(VIEW_W / 2 - 130, 440, 260, 54);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px monospace';
  ctx.fillText('▶  START SURVEY', VIEW_W / 2, 475);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '13px monospace';
  ctx.fillText('A / D or ← → drive · 1–4 switch scanner layer · E sample · F field guide · U upgrades', VIEW_W / 2, 530);
  ctx.fillText('8 species · 3 ruins · 5 biomes · one beacon', VIEW_W / 2, 554);
  ctx.fillText('Click START or press ENTER', VIEW_W / 2, 592);
  ctx.textAlign = 'left';
}

export function drawGuide(ctx, state) {
  panelBox(ctx, 90, 60, 1100, 600, 'FIELD GUIDE — DISCOVERY LOG');
  ctx.textAlign = 'left';
  let y = 112;
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px monospace';
  ctx.fillText(`Survey progress: ${progressText(state)}    Samples: ${state.samples}/${BALANCE.maxSamples}    Energy: ${Math.round(state.energy)}    Suit O2: ${Math.round(state.oxygen)}`, 110, y);
  y += 30;
  ctx.fillStyle = '#ffe97a'; ctx.font = 'bold 13px monospace';
  ctx.fillText('SPECIES', 110, y); y += 24;
  for (const sp of SPECIES) {
    const found = state.discovered.has(sp.id);
    ctx.fillStyle = found ? sp.color : 'rgba(255,255,255,0.4)';
    ctx.font = '13px monospace';
    const layer = LAYERS.find((l) => l.id === sp.layer).name;
    ctx.fillText(found ? `✓ ${sp.name} — ${biomeAt(sp.x).name} — ${layer} layer` : `? ??????? — ${biomeAt(sp.x).name} — needs ${layer} layer`, 110, y);
    if (found) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '12px monospace';
      ctx.fillText(sp.note, 110, y + 16);
      y += 16;
    }
    y += 24;
  }
  y += 8;
  ctx.fillStyle = '#ffe97a'; ctx.font = 'bold 13px monospace';
  ctx.fillText('RUINS', 110, y); y += 24;
  for (const ruin of RUINS) {
    const found = state.ruinsFound.has(ruin.id);
    ctx.fillStyle = found ? '#8fd0ff' : 'rgba(255,255,255,0.4)';
    ctx.font = '13px monospace';
    ctx.fillText(found ? `✓ ${ruin.name} — ${ruin.note}` : `? ??????? — ${biomeAt(ruin.x).name} — needs ENERGY layer`, 110, y);
    y += 22;
  }
  y += 6;
  ctx.fillStyle = '#ffe97a'; ctx.font = 'bold 13px monospace';
  ctx.fillText('LOG', 110, y); y += 22;
  ctx.font = '12px monospace';
  for (const entry of state.log.slice(0, 6)) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(`· ${entry.text}`, 110, y);
    y += 18;
  }
}

export function drawUpgrades(ctx, state) {
  panelBox(ctx, 240, 120, 800, 480, 'ROVER UPGRADES');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff'; ctx.font = '13px monospace';
  ctx.fillText(`Samples available: ${state.samples}  (spend samples earned from specimens and vents)`, 260, 170);
  let y = 210;
  UPGRADES.forEach((up, i) => {
    const owned = state.upgradesOwned.has(up.id);
    const afford = state.samples >= up.cost;
    ctx.fillStyle = owned ? 'rgba(125,255,154,0.9)' : afford ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`${i + 1} · ${up.name} — ${up.cost} samples ${owned ? '✓ INSTALLED' : ''}`, 260, y);
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '12px monospace';
    ctx.fillText(up.desc, 280, y + 20);
    y += 56;
  });
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '12px monospace';
  ctx.fillText('Press 1–4 or click a row to install. Samples come from sampling species and mineral vents.', 260, y + 10);
  ctx.fillText('Upgrades persist for the whole survey.', 260, y + 32);
}

export function drawHelp(ctx) {
  panelBox(ctx, 300, 140, 680, 440, 'HOW TO SURVEY');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff'; ctx.font = '14px monospace';
  const lines = [
    'Drive with A / D or the arrow keys. Terrain slows you; slopes matter.',
    '',
    'The scanner reads hidden layers. Press 1–4 (or click the buttons):',
    '  1 OPTIC — what you can see.  2 THERMAL — heat, warm creatures.',
    '  3 BIO-SIGN — living tissue.  4 ENERGY — ruins and old power.',
    '',
    'A discovery only appears on the right layer, inside scan range.',
    'Drive close and press E to sample it or log it.',
    '',
    'Energy drains as you drive and scan. Recharge at the LANDER',
    'or on glowing SOLAR patches. Suit O2 refills at the lander.',
    'If your suit runs dry you wake up back at the lander — nothing lost.',
    '',
    'Catalog all 8 species, then wake the Beacon Spire in the',
    'Spore Marsh (ENERGY layer) to complete the survey.',
    '',
    'F field guide · U upgrades · M mute · R restart (on end screens)',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 330, 190 + i * 24));
}

export function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(8,16,10,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe97a'; ctx.font = 'bold 44px monospace';
  ctx.fillText('SURVEY COMPLETE', VIEW_W / 2, 180);
  ctx.fillStyle = '#7dff9a'; ctx.font = 'bold 20px monospace';
  ctx.fillText('The Beacon Spire answers. Veridian-9 is mapped.', VIEW_W / 2, 226);
  const s = state.endStats || {};
  ctx.fillStyle = '#fff'; ctx.font = '16px monospace';
  ctx.fillText(`Species catalogued: ${s.species || 0}/8   Ruins logged: ${s.ruins || 0}/3`, VIEW_W / 2, 290);
  ctx.fillText(`Samples collected: ${s.samples || 0}   Upgrades installed: ${s.upgrades || 0}`, VIEW_W / 2, 320);
  ctx.fillText(`Survey time: ${s.minutes || 0} min ${s.seconds || 0} s`, VIEW_W / 2, 350);
  ctx.fillStyle = '#e86a4a';
  ctx.fillRect(VIEW_W / 2 - 130, 400, 260, 54);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px monospace';
  ctx.fillText('↻  SURVEY AGAIN  [R]', VIEW_W / 2, 435);
  ctx.textAlign = 'left';
}

export function drawFainted(ctx) {
  ctx.fillStyle = 'rgba(10,6,6,0.8)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a6a'; ctx.font = 'bold 36px monospace';
  ctx.fillText('SUIT O2 DEPLETED', VIEW_W / 2, 300);
  ctx.fillStyle = '#fff'; ctx.font = '16px monospace';
  ctx.fillText('The rover dragged you back to the lander. Suit refilled — nothing was lost.', VIEW_W / 2, 344);
  ctx.fillText('Press ENTER or click to continue', VIEW_W / 2, 380);
  ctx.textAlign = 'left';
}
