// rover.js — Rover driving physics: throttle, slope, suspension bounce, soft landing.
// The rover hugs the terrain; bounce comes from slope change and speed, not noise.

import { BALANCE, WORLD_WIDTH, clamp } from './config.js';
import { groundHeight, groundSlope } from './terrain.js';

export function updateRover(state, terrain, input, dt) {
  const r = state.rover;
  const left = input.keys.has('KeyA') || input.keys.has('ArrowLeft');
  const right = input.keys.has('KeyD') || input.keys.has('ArrowRight');
  const slope = groundSlope(terrain, r.x);
  const slopeFactor = 1 - Math.min(0.45, Math.abs(slope) * (state.upgradesOwned.has('wheels') ? 0.5 : 1.1));
  const stalled = state.energy <= 0;

  let throttle = 0;
  if (!stalled) {
    if (right) throttle += 1;
    if (left) throttle -= 1;
  }
  const accel = BALANCE.accel * slopeFactor;
  r.vx += throttle * accel * dt;
  // Rolling resistance + slope pull.
  r.vx -= r.vx * 1.6 * dt;
  r.vx -= slope * 260 * dt;
  r.vx = clamp(r.vx, -state.topSpeed, state.topSpeed);
  if (Math.abs(r.vx) < 4 && throttle === 0) r.vx = 0;
  r.x = clamp(r.x + r.vx * dt, 60, WORLD_WIDTH - 60);
  if (r.x <= 60 || r.x >= WORLD_WIDTH - 60) r.vx = 0;
  if (throttle !== 0) r.facing = throttle > 0 ? 1 : -1;

  // Stick to the ground; bounce is a spring on the slope's rate of change.
  const gy = groundHeight(terrain, r.x);
  const targetAngle = Math.atan(slope) * 0.85;
  r.angle += (targetAngle - r.angle) * Math.min(1, dt * 10);
  const speedN = Math.abs(r.vx) / state.topSpeed;
  const bump = Math.abs(slope) * speedN;
  r.bounce += (bump - r.bounce) * Math.min(1, dt * 6);
  r.y = gy;
  return { throttle, speedN };
}

export function roverScreenPos(state, camX) {
  return { x: state.rover.x - camX, y: 560 + state.rover.y };
}
