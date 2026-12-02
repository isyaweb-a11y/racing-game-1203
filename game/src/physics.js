// Arcade car physics: velocity is split into forward and sideways parts.
// Grip bleeds the sideways part away; the handbrake stops it bleeding, so
// the car drifts. Grass drags, barriers scrape, and road progress is
// tracked against the centreline so laps and positions stay honest.

import { clamp } from "./config.js";
import { lateralOffset, nearestSample } from "./tracks.js";

export function carSpeed(car) {
  return Math.hypot(car.vx, car.vy);
}

export function forwardSpeed(car) {
  return car.vx * Math.cos(car.heading) + car.vy * Math.sin(car.heading);
}

// input: { steer -1..1, throttle 0..1, brake 0..1, handbrake bool }
// pace: multiplier on top speed and acceleration (AI skill, rubber band)
export function stepCar(car, input, track, dt, pace = 1) {
  const model = car.model;
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  let fwd = car.vx * fx + car.vy * fy;
  let lat = -car.vx * fy + car.vy * fx;

  // Steering bites harder with speed, then eases off at the top end.
  const speedFactor = clamp(Math.abs(fwd) / 130, 0, 1) *
    (1 - 0.38 * clamp(Math.abs(fwd) / model.topSpeed, 0, 1));
  const reverse = fwd < -4 ? -1 : 1;
  car.heading += input.steer * model.steer * speedFactor * reverse * dt;
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 10);

  const nfx = Math.cos(car.heading);
  const nfy = Math.sin(car.heading);
  // Re-split velocity along the new heading.
  fwd = car.vx * nfx + car.vy * nfy;
  lat = -car.vx * nfy + car.vy * nfx;

  const top = model.topSpeed * pace;
  if (input.throttle > 0) {
    const falloff = clamp(1 - fwd / (top * 1.12), 0, 1);
    fwd += model.accel * pace * input.throttle * (0.35 + 0.65 * falloff) * dt;
  }
  if (input.brake > 0) {
    if (fwd > 12) fwd -= 560 * input.brake * dt;
    else fwd = Math.max(fwd - 190 * input.brake * dt, -150); // reverse
  }
  // Rolling drag and air drag.
  fwd -= fwd * 0.22 * dt;
  fwd -= Math.sign(fwd) * fwd * fwd * 0.00016 * dt;
  if (input.handbrake) fwd -= fwd * 0.85 * dt;

  // Grip: sideways velocity decays. Handbrake or grass lets it live.
  const gripRate = input.handbrake ? 1.15 : model.grip;
  lat *= Math.exp(-gripRate * dt);
  car.drift = clamp(Math.abs(lat) / 260, 0, 1);

  car.vx = nfx * fwd - nfy * lat;
  car.vy = nfy * fwd + nfx * lat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where are we on the road?
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  const prevSample = track.samples[car.sampleIndex];
  const sample = track.samples[near.index];
  let deltaS = sample.s - prevSample.s;
  if (deltaS > track.length / 2) deltaS -= track.length;
  if (deltaS < -track.length / 2) deltaS += track.length;
  // A car cannot legitimately gain more road than it drove — unless it
  // was re-anchored after leaving the road entirely, when progress is
  // re-synced to the road it is actually on (capped, so no free lap).
  const maxDelta = near.reanchored
    ? 520
    : carSpeed(car) * dt * 1.6 + 34; // sample spacing included
  car.total += clamp(deltaS, -maxDelta, maxDelta);
  car.sampleIndex = near.index;
  car.lateral = lateralOffset(track, near.index, car.x, car.y);

  const offBy = Math.abs(car.lateral) - track.halfWidth;
  car.offRoad = offBy > 6;
  if (car.offRoad) {
    // Grass and sand: heavy drag, steering goes vague.
    const drag = Math.exp(-1.5 * dt);
    car.vx *= drag;
    car.vy *= drag;
  }
  car.scraping = false;
  const barrier = track.halfWidth + 42;
  if (Math.abs(car.lateral) > barrier) {
    // Tyre wall: push back onto the apron, kill outward motion, scrape.
    const push = Math.abs(car.lateral) - barrier;
    const sign = Math.sign(car.lateral);
    car.x -= sample.nx * sign * push;
    car.y -= sample.ny * sign * push;
    const outward = (car.vx * sample.nx + car.vy * sample.ny) * sign;
    if (outward > 0) {
      car.vx -= sample.nx * sign * outward * 1.25;
      car.vy -= sample.ny * sign * outward * 1.25;
    }
    car.vx *= 0.94;
    car.vy *= 0.94;
    car.scraping = carSpeed(car) > 90;
  }
  return car;
}

// Circle collisions between cars: shove apart, trade a little speed.
// Returns contact points so the caller can throw sparks.
export function collideCars(cars) {
  const contacts = [];
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 36;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= nx * impulse;
        a.vy -= ny * impulse;
        b.vx += nx * impulse;
        b.vy += ny * impulse;
        if (-rel > 70) {
          contacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: -rel });
        }
      }
    }
  }
  return contacts;
}
