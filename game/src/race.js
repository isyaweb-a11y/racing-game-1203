// Race state: the grid, the countdown, laps, positions and the finish.
// Pure logic with no drawing, so it can be simulated headlessly.

import { FIELD_SIZE, RACE_LAPS, makeRng } from "./config.js";
import { buildTrack, nearestSample, pointAt } from "./tracks.js";
import { CAR_MODELS, RIVALS, makeCar } from "./cars.js";
import { collideCars, stepCar } from "./physics.js";
import { aiDrive } from "./ai.js";
import { Particles } from "./particles.js";

export function createRace({ trackDef, playerModel, laps = RACE_LAPS, seed = 7 }) {
  const track = buildTrack(trackDef);
  const rng = makeRng(seed * 7919 + trackDef.id.length * 131);
  const cars = [];
  // Grid order: rivals shuffled by seed, player starts sixth and must
  // fight through the field — a start that feels like a start.
  const order = [...RIVALS].sort(() => rng() - 0.5);
  const grid = [];
  for (let i = 0; i < FIELD_SIZE; i++) grid.push(i);
  const playerSlot = 5;
  let rivalIndex = 0;
  for (let slot = 0; slot < FIELD_SIZE; slot++) {
    const isPlayer = slot === playerSlot;
    const driver = isPlayer ? null : order[rivalIndex++];
    const model = isPlayer
      ? playerModel
      : CAR_MODELS[Math.floor(rng() * CAR_MODELS.length)];
    const car = makeCar({ model, driver, isPlayer, number: slot + 1 });
    car.laneBias = (rng() - 0.5) * 46;
    placeOnGrid(car, track, slot);
    cars.push(car);
  }
  return {
    track, cars, laps, rng,
    player: cars[playerSlot],
    particles: new Particles(rng),
    phase: "countdown", // countdown -> racing -> finished
    countdown: 3.6,
    time: 0,
    banner: null, // { text, sub, until }
    events: [], // drained by main for sound: {type, ...}
    skidMarks: [], // {x1,y1,x2,y2} rear-tyre segments, drawn by render
    lastCountdownBeep: 4,
  };
}

export function placeOnGrid(car, track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const back = 90 + row * 86;
  const p = pointAt(track, -back, side * track.halfWidth * 0.42);
  car.x = p.x;
  car.y = p.y;
  car.vx = 0;
  car.vy = 0;
  car.heading = Math.atan2(p.ty, p.tx);
  car.total = -back;
  car.sampleIndex = nearestSample(track, car.x, car.y).index;
  car.lateral = side * track.halfWidth * 0.42;
  car.lap = 1;
  car.lapStart = 0;
  car.lastLap = null;
  car.bestLap = null;
  car.finished = false;
  car.finishTime = null;
  car.position = slot + 1;
}

// Put a car at an exact road position (screenshot staging, resets).
export function placeCar(car, track, total, offset, speed) {
  const p = pointAt(track, total, offset);
  car.x = p.x;
  car.y = p.y;
  car.heading = Math.atan2(p.ty, p.tx);
  car.vx = p.tx * speed;
  car.vy = p.ty * speed;
  car.total = total;
  car.sampleIndex = nearestSample(track, car.x, car.y).index;
  car.lateral = offset;
}

function updateLapAndFinish(race, car) {
  const len = race.track.length;
  const lapNow = Math.floor(car.total / len) + 1;
  if (car.total >= 0 && lapNow > car.lap && !car.finished) {
    const lapTime = race.time - car.lapStart;
    if (car.lap >= 1 && lapTime > 5) {
      car.lastLap = lapTime;
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lapStart = race.time;
    car.lap = lapNow;
    if (car.isPlayer) {
      if (lapNow === race.laps) {
        race.banner = { text: "FINAL LAP", sub: "Bring it home", until: race.time + 2.6 };
        race.events.push({ type: "banner" });
      } else if (lapNow <= race.laps) {
        race.banner = { text: "LAP " + lapNow + " / " + race.laps, sub: "", until: race.time + 2.2 };
      }
    }
  }
  if (!car.finished && car.total >= race.laps * len) {
    car.finished = true;
    car.finishTime = race.time;
    car.lap = race.laps;
    if (car.isPlayer) {
      race.phase = "finished";
      race.banner = { text: "FINISH", sub: "", until: race.time + 3 };
      race.events.push({ type: "playerFinished", position: car.position });
      race.particles.confetti(car.x, car.y - 30);
    }
  }
}

export function updatePositions(race) {
  const sorted = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  sorted.forEach((car, i) => { car.position = i + 1; });
  return sorted;
}

// One fixed step. playerInput is null when the player is AI-driven
// (screenshot staging and the menu attract mode).
export function stepRace(race, playerInput, dt) {
  const { track, cars, player } = race;
  if (race.phase === "countdown") {
    race.countdown -= dt;
    const beepAt = Math.ceil(race.countdown);
    if (beepAt !== race.lastCountdownBeep && beepAt >= 0 && beepAt <= 3) {
      race.lastCountdownBeep = beepAt;
      race.events.push({ type: "countdown", final: beepAt === 0 });
    }
    if (race.countdown <= 0) {
      race.phase = "racing";
      race.banner = { text: "GO!", sub: "", until: race.time + 1.1 };
    }
    race.particles.update(dt);
    return;
  }
  race.time += dt;

  for (const car of cars) {
    let input;
    let pace = 1;
    if (car.isPlayer && playerInput) {
      input = playerInput;
    } else {
      const driven = aiDrive(car, track, cars, player.total, race.time);
      input = driven.input;
      pace = driven.pace;
      if (car.finished) pace *= 0.72; // cool-down lap after the flag
    }
    const prevX = car.x;
    const prevY = car.y;
    stepCar(car, input, track, dt, pace);

    // Effects: smoke while drifting, dust off road, sparks on the wall,
    // and a permanent skid mark under the rear tyres.
    const speed = Math.hypot(car.vx, car.vy);
    if (car.drift > 0.32 && speed > 190) {
      const rx = car.x - Math.cos(car.heading) * 16;
      const ry = car.y - Math.sin(car.heading) * 16;
      race.particles.smoke(rx, ry, car.drift);
      if (race.skidMarks.length < 2600) {
        race.skidMarks.push({
          x1: prevX - Math.cos(car.heading) * 16,
          y1: prevY - Math.sin(car.heading) * 16,
          x2: rx, y2: ry,
        });
      }
    }
    if (car.offRoad && speed > 120 && race.rng() < 0.65) {
      race.particles.dust(car.x, car.y, track.def.palette.sand);
    }
    if (car.scraping && race.rng() < 0.8) {
      race.particles.sparks(car.x, car.y, 160);
      if (car.isPlayer) race.events.push({ type: "scrape" });
    }
    updateLapAndFinish(race, car);
  }

  for (const contact of collideCars(cars)) {
    race.particles.sparks(contact.x, contact.y, contact.force);
    race.events.push({ type: "contact", force: contact.force });
  }
  updatePositions(race);
  race.particles.update(dt);
  if (race.banner && race.time > race.banner.until) race.banner = null;
}

// Final standings with gaps, for the results screen.
export function standings(race) {
  const sorted = updatePositions(race);
  const winner = sorted[0];
  return sorted.map((car) => ({
    car,
    position: car.position,
    gap: car === winner
      ? 0
      : car.finished && winner.finished
        ? car.finishTime - winner.finishTime
        : (winner.total - car.total) / 520,
    bestLap: car.bestLap,
  }));
}
