// Screenshot staging: ?shot=cover|start|drift|menu places the field in a
// real race moment and simulates it with the game's own physics and AI,
// then freezes. The screenshots are renders of the game itself, staged
// the way a photographer would wait for the right corner.

import { STEP } from "./config.js";
import { createRace, placeCar, stepRace, updatePositions } from "./race.js";
import { CAR_MODELS } from "./cars.js";
import { TRACKS } from "./tracks.js";

function simulate(race, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) stepRace(race, null, STEP);
  race.events.length = 0;
}

// Cover: lap two, just across the start/finish line under the gantry,
// fighting two rivals ahead and three behind at full speed.
function stageCover() {
  const race = createRace({ trackDef: TRACKS[0], playerModel: CAR_MODELS[0], seed: 11 });
  const len = race.track.length;
  const base = len + 30; // just past the line, lap 2 begins
  const spots = [
    { total: base + 150, offset: -38, speed: 590 },
    { total: base + 92, offset: 34, speed: 585 },
    { total: base + 6, offset: -6, speed: 600 }, // the player, P3
    { total: base - 74, offset: 42, speed: 578 },
    { total: base - 128, offset: -44, speed: 572 },
    { total: base - 205, offset: 10, speed: 565 },
    { total: base - 300, offset: -30, speed: 558 },
    { total: base - 410, offset: 36, speed: 550 },
  ];
  const ordered = [...race.cars].sort((a, b) => (a.isPlayer ? 0 : 1) - (b.isPlayer ? 0 : 1));
  const player = race.player;
  const others = ordered.filter((c) => c !== player);
  let oi = 0;
  spots.forEach((spot, i) => {
    const car = i === 2 ? player : others[oi++];
    placeCar(car, race.track, spot.total, spot.offset, spot.speed);
    car.lap = 2;
    car.lapStart = 15.68;
    car.lastLap = 15.68;
    car.bestLap = 15.68;
  });
  race.phase = "racing";
  race.time = 16.1;
  updatePositions(race);
  simulate(race, 0.4);
  race.banner = null;
  return race;
}

// Start: the grid under red lights, grandstand behind, gantry ahead.
function stageStart() {
  const race = createRace({ trackDef: TRACKS[0], playerModel: CAR_MODELS[0], seed: 11 });
  race.countdown = 1.2; // two reds lit, one to go
  race.lastCountdownBeep = 2;
  updatePositions(race);
  return race;
}

// Drift: the hairpin, handbrake on, smoke up, rivals filling the mirrors.
function stageDrift() {
  const race = createRace({ trackDef: TRACKS[0], playerModel: CAR_MODELS[0], seed: 11 });
  const track = race.track;
  // Find the sharpest bend on the circuit and stage the shot there.
  let sharpest = 0;
  let sharpAt = 0;
  for (const s of track.samples) {
    if (Math.abs(s.curve) > Math.abs(sharpest)) { sharpest = s.curve; sharpAt = s.s; }
  }
  const base = track.length + sharpAt - 40;
  const player = race.player;
  const others = race.cars.filter((c) => c !== player);
  placeCar(player, track, base, sharpest > 0 ? 30 : -30, 375);
  player.heading += sharpest > 0 ? 0.34 : -0.34; // nose turned in, tail out
  player.lap = 2;
  player.lapStart = 15.91;
  player.bestLap = 15.91;
  player.lastLap = 15.91;
  const gaps = [-110, -195, -290, 150, 280, -400, 430];
  others.forEach((car, i) => {
    placeCar(car, track, base + gaps[i], (i % 2 ? -1 : 1) * (26 + i * 5), 385);
    car.lap = 2;
    car.lapStart = 15.91;
    car.bestLap = 16.2;
  });
  race.phase = "racing";
  race.time = 29.6;
  updatePositions(race);
  // Drive the player with a committed handbrake slide for the smoke.
  const slide = { steer: sharpest > 0 ? 1 : -1, throttle: 0.85, brake: 0, handbrake: true };
  for (let i = 0; i < 30; i++) stepRace(race, slide, STEP);
  race.events.length = 0;
  return race;
}

export function stageShot(name) {
  if (name === "cover") return { mode: "race", race: stageCover() };
  if (name === "start") return { mode: "race", race: stageStart() };
  if (name === "drift") return { mode: "race", race: stageDrift() };
  return { mode: "menu", race: null };
}
