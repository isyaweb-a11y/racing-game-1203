// The garage: three cars the player can pick (they genuinely drive
// differently) and the seven rival drivers who fill the grid, each with
// their own colours, silhouette and temperament.

export const CAR_MODELS = [
  {
    id: "kestrel",
    name: "Kestrel GT",
    blurb: "Balanced all-rounder. Forgiving, quick everywhere.",
    topSpeed: 618, accel: 300, grip: 7.6, steer: 2.55,
    body: "#e8452c", trim: "#fff3e0", shape: "wing",
    stats: { speed: 0.78, accel: 0.8, grip: 0.82 },
  },
  {
    id: "comet",
    name: "Comet S",
    blurb: "Top-end rocket. Nervous in slow corners, brave on straights.",
    topSpeed: 662, accel: 322, grip: 6.4, steer: 2.35,
    body: "#2c7fe8", trim: "#eaf6ff", shape: "fin",
    stats: { speed: 0.97, accel: 0.88, grip: 0.58 },
  },
  {
    id: "bramble",
    name: "Bramble R",
    blurb: "Grip monster. Slowest in a line, latest on the brakes.",
    topSpeed: 588, accel: 282, grip: 9.2, steer: 2.8,
    body: "#37b24d", trim: "#f2ffe9", shape: "box",
    stats: { speed: 0.62, accel: 0.7, grip: 0.98 },
  },
];

// Rival drivers: name, car colours, silhouette, and how they drive.
// skill scales pace, aggression is how hard they defend a line,
// consistency is how rarely they brake late and run wide.
export const RIVALS = [
  { name: "Mara Voss", body: "#8e44ad", trim: "#f6e8ff", shape: "wing", skill: 1.0, aggression: 0.8, consistency: 0.92 },
  { name: "Theo Lind", body: "#f2b705", trim: "#2b2b2b", shape: "fin", skill: 0.985, aggression: 0.55, consistency: 0.95 },
  { name: "June Park", body: "#12b5a5", trim: "#ffffff", shape: "box", skill: 0.975, aggression: 0.65, consistency: 0.9 },
  { name: "Ravi Sen", body: "#e86ab0", trim: "#fff0f7", shape: "wing", skill: 0.96, aggression: 0.9, consistency: 0.82 },
  { name: "Oskar Hale", body: "#5b6b7c", trim: "#ffd166", shape: "box", skill: 0.95, aggression: 0.7, consistency: 0.88 },
  { name: "Lena Ruiz", body: "#f4f1ea", trim: "#d64541", shape: "fin", skill: 0.94, aggression: 0.6, consistency: 0.85 },
  { name: "Piotr Nowak", body: "#3a3f4a", trim: "#7ee08a", shape: "wing", skill: 0.925, aggression: 0.75, consistency: 0.8 },
];

// One car on the grid. Physics fills in motion; race.js fills in timing.
export function makeCar({ model, driver, isPlayer, number }) {
  return {
    model, driver, isPlayer, number,
    name: isPlayer ? "You" : driver.name,
    body: isPlayer ? model.body : driver.body,
    trim: isPlayer ? model.trim : driver.trim,
    shape: isPlayer ? model.shape : driver.shape,
    x: 0, y: 0, vx: 0, vy: 0, heading: 0,
    steerVis: 0, drift: 0, offRoad: false, scraping: false,
    sampleIndex: 0, total: 0, lateral: 0,
    lap: 1, lapStart: 0, lastLap: null, bestLap: null,
    finished: false, finishTime: null, position: number,
    laneBias: 0, wobbleSeed: number * 1.37,
  };
}
