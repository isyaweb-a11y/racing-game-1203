// Rival drivers. Each one aims at a point up the road, shifted toward
// the inside of the coming corner (the racing line), brakes for the
// sharpest bend inside its braking distance, and leaves room — mostly —
// for the car beside it. A gentle rubber band keeps the field close for
// a whole race without ever making a rival unbeatable or hopeless.

import { angleDelta, clamp } from "./config.js";
import { pointAt, worstCurveAhead } from "./tracks.js";
import { carSpeed } from "./physics.js";

// How fast this bend can be taken, from its curvature and the car's grip.
export function cornerSpeed(model, curve) {
  const latAccel = 118 + model.grip * 30;
  return clamp(Math.sqrt(latAccel / Math.max(0.0004, Math.abs(curve))), 145, model.topSpeed);
}

export function aiDrive(car, track, rivals, playerTotal, time) {
  const model = car.model;
  const speed = carSpeed(car);

  // Recovery: spun around or wedged against the wall. Reverse and wind
  // the steering until the nose points back along the road.
  const here = pointAt(track, car.total);
  const facing = angleDelta(car.heading, Math.atan2(here.ty, here.tx));
  if (speed < 38 && time > 2) car.stuckTime = (car.stuckTime || 0) + 1 / 60;
  else car.stuckTime = 0;
  if ((Math.abs(facing) > 1.85 && speed < 300) || car.stuckTime > 1.1) {
    car.recoverUntil = time + 0.85;
    car.stuckTime = 0;
  }
  if (car.recoverUntil && time < car.recoverUntil && Math.abs(facing) > 0.45) {
    return {
      input: {
        steer: facing > 0 ? -1 : 1, // reversed: steering flips
        throttle: 0, brake: 1, handbrake: false,
      },
      pace: 1,
    };
  }
  const skill = car.driver ? car.driver.skill : 1;
  const aggression = car.driver ? car.driver.aggression : 0.6;
  const consistency = car.driver ? car.driver.consistency : 0.9;

  // Racing line: drift toward the inside of the bend ahead, plus a
  // personal lane so the field does not queue in single file.
  const ahead = worstCurveAhead(track, car.total, 520);
  const inside = clamp(ahead.curve * 9000, -1, 1);
  let lane = car.laneBias + Math.sin(time * 0.23 + car.wobbleSeed) * 14;
  let targetOffset = clamp(inside * (track.halfWidth - 34) * 0.72 + lane,
    -track.halfWidth + 30, track.halfWidth - 30);

  // Leave room for a car alongside; defend a little if aggressive.
  // A car dead ahead means lift and swing out rather than ram it.
  let blockedBy = null;
  for (const other of rivals) {
    if (other === car) continue;
    const gap = other.total - car.total;
    if (Math.abs(gap) < 78 && Math.abs(other.lateral - car.lateral) < 56) {
      const away = car.lateral >= other.lateral ? 1 : -1;
      targetOffset = clamp(targetOffset + away * (58 - aggression * 16),
        -track.halfWidth + 26, track.halfWidth - 26);
      if (gap > 0 && gap < 58 && Math.abs(other.lateral - car.lateral) < 34) {
        blockedBy = other;
      }
    }
  }

  // Lookahead shrinks for tight bends: aiming far past a hairpin apex
  // cuts straight across the infield and into the tyre wall pocket.
  let lookahead = 95 + speed * 0.4;
  if (Math.abs(ahead.curve) > 0.0032) lookahead = Math.min(lookahead, 185);
  if (Math.abs(car.lateral) > track.halfWidth + 8) {
    // Off the road: aim back at the centreline just ahead, gently.
    lookahead = 85;
    targetOffset = 0;
  }
  const target = pointAt(track, car.total + lookahead, targetOffset);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const turn = angleDelta(car.heading, desired);
  const steer = clamp(turn * 2.6, -1, 1);

  // Brake for the worst bend we can see, earlier if less consistent.
  const braking = worstCurveAhead(track, car.total, 240 + speed * 0.85);
  let targetSpeed = cornerSpeed(model, braking.curve) * (0.94 + skill * 0.08);
  if (braking.at > 260) {
    // Still room to run: allow speed that can be shed by the corner.
    const shed = Math.sqrt(targetSpeed * targetSpeed + 2 * 430 * (braking.at - 160));
    targetSpeed = Math.max(targetSpeed, Math.min(model.topSpeed, shed));
  }
  // Occasional human moment: a less consistent driver brakes a touch late.
  const lateBrake = Math.sin(time * 0.11 + car.wobbleSeed * 7) > consistency * 2 - 1 ? 1.05 : 1;
  targetSpeed *= lateBrake;

  if (blockedBy) {
    targetSpeed = Math.min(targetSpeed, carSpeed(blockedBy) + 55);
  }
  const fwd = speed;
  let throttle = 0;
  let brake = 0;
  if (fwd < targetSpeed - 6) throttle = 1;
  else if (fwd > targetSpeed + 26) brake = clamp((fwd - targetSpeed) / 160, 0.25, 1);
  else throttle = 0.45;

  // Handbrake only for the tightest hairpins, and only some drivers.
  const handbrake = Math.abs(braking.curve) > 0.0062 && fwd > 240 && aggression > 0.62;

  // Rubber band around the player: far behind hurries, far ahead eases.
  const gapToPlayer = playerTotal - car.total;
  const band = clamp(1 + gapToPlayer / 9000, 0.955, 1.045);
  const pace = skill * band;

  return { input: { steer, throttle, brake, handbrake }, pace };
}
