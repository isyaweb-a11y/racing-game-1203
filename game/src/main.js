// Ember Coast GP — boot, camera, game loop and state machine.
// States: menu (garage) -> race (countdown, racing, results) with pause.
// The world is drawn through a speed-sensitive camera: it pulls back and
// looks ahead as the car accelerates, so speed is visible in the frame.

import { STEP, VIEW_H, VIEW_W, clamp, lerp } from "./config.js";
import { TRACKS } from "./tracks.js";
import { CAR_MODELS } from "./cars.js";
import { Input } from "./input.js";
import { createRace, stepRace } from "./race.js";
import { renderTrackLayer, drawGantry } from "./render-track.js";
import { drawCar } from "./render-cars.js";
import { drawHud } from "./hud.js";
import { drawMenu, drawPause, drawResults, menuLayout } from "./screens.js";
import { RaceAudio } from "./audio.js";
import { stageShot } from "./shots.js";
import { carSpeed } from "./physics.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = new Input(canvas, VIEW_W, VIEW_H);
const audio = new RaceAudio();

const state = {
  mode: "menu", // menu | race
  paused: false,
  tracks: TRACKS,
  models: CAR_MODELS,
  trackIndex: 0,
  modelIndex: 0,
  race: null,
  trackLayer: null,
  camera: { x: 0, y: 0, zoom: 1, shake: 0 },
  frozen: false, // screenshot staging
};

function startRace() {
  state.race = createRace({
    trackDef: TRACKS[state.trackIndex],
    playerModel: CAR_MODELS[state.modelIndex],
    seed: 7 + state.trackIndex * 13,
  });
  state.trackLayer = renderTrackLayer(state.race.track);
  state.mode = "race";
  state.paused = false;
  snapCamera();
  statusLine.textContent = "Race started at " + TRACKS[state.trackIndex].name;
}

function snapCamera() {
  const p = state.race.player;
  state.camera.x = p.x;
  state.camera.y = p.y;
  state.camera.zoom = 1;
}

function updateCamera(dt) {
  const race = state.race;
  const p = race.player;
  const speed = carSpeed(p);
  const lookX = p.x + p.vx * 0.42;
  const lookY = p.y + p.vy * 0.42;
  const ease = 1 - Math.exp(-dt * 4.2);
  state.camera.x = lerp(state.camera.x, lookX, ease);
  state.camera.y = lerp(state.camera.y, lookY, ease);
  const targetZoom = lerp(1.04, 0.8, clamp(speed / p.model.topSpeed, 0, 1));
  state.camera.zoom = lerp(state.camera.zoom, targetZoom, 1 - Math.exp(-dt * 2));
  state.camera.shake = Math.max(0, state.camera.shake - dt * 26);
  if (p.scraping) state.camera.shake = Math.min(7, state.camera.shake + dt * 60);
}

function drawRaceWorld() {
  const race = state.race;
  const cam = state.camera;
  const layer = state.trackLayer;
  ctx.fillStyle = race.track.def.palette.ground;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  const shakeX = (Math.random() - 0.5) * cam.shake;
  const shakeY = (Math.random() - 0.5) * cam.shake;
  ctx.translate(VIEW_W / 2 + shakeX, VIEW_H / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  ctx.drawImage(layer.canvas, layer.originX, layer.originY);

  // Skid marks under everything that moves.
  ctx.strokeStyle = "rgba(18,18,22,0.42)";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const mark of race.skidMarks) {
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
  }
  ctx.stroke();

  const braking = input.down("ArrowDown", "KeyS");
  const sorted = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) {
    drawCar(ctx, car, car.isPlayer && braking);
  }
  race.particles.draw(ctx);
  drawGantry(ctx, race.track);
  ctx.restore();

  drawSpeedStreaks();
  drawHud(ctx, race);
  if (race.phase === "finished") drawResults(ctx, race);
  if (state.paused) drawPause(ctx);
}

// Streaks at the frame edges when the car is really moving.
function drawSpeedStreaks() {
  const race = state.race;
  const ratio = clamp(carSpeed(race.player) / race.player.model.topSpeed, 0, 1);
  if (ratio < 0.72 || race.phase !== "racing") return;
  const alpha = (ratio - 0.72) * 1.5;
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255," + (0.35 * alpha).toFixed(3) + ")";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  const heading = race.player.heading;
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const along = (i * 173) % VIEW_W;
    const edge = side > 0 ? VIEW_W - (i * 37) % 130 : (i * 37) % 130;
    const y = (i * 211) % VIEW_H;
    const len = 34 + (i % 5) * 16;
    ctx.beginPath();
    ctx.moveTo(edge, y);
    ctx.lineTo(edge - Math.cos(heading) * len * side * 0.4, y - Math.sin(heading) * len * 0.4 + along * 0.01);
    ctx.stroke();
  }
  // Vignette closes in a little at speed.
  const grad = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.52, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(10,6,16," + (0.34 * alpha).toFixed(3) + ")");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
}

function handleMenuInput() {
  const layout = menuLayout();
  if (input.hit("ArrowLeft", "KeyA")) state.trackIndex = (state.trackIndex + 2) % 3;
  if (input.hit("ArrowRight", "KeyD")) state.trackIndex = (state.trackIndex + 1) % 3;
  if (input.hit("ArrowUp", "KeyW")) state.modelIndex = (state.modelIndex + 2) % 3;
  if (input.hit("ArrowDown", "KeyS")) state.modelIndex = (state.modelIndex + 1) % 3;
  if (input.mouse.clicked) {
    const m = input.mouse;
    layout.trackCards.forEach((r, i) => {
      if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) state.trackIndex = i;
    });
    layout.carCards.forEach((r, i) => {
      if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) state.modelIndex = i;
    });
    const b = layout.startButton;
    if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) {
      audio.ensure();
      startRace();
      return;
    }
  }
  if (input.hit("Enter", "Space")) {
    audio.ensure();
    startRace();
  }
}

function handleRaceInput() {
  const race = state.race;
  if (input.hit("Escape", "KeyP")) {
    if (race.phase !== "finished") state.paused = !state.paused;
  }
  if (state.paused) {
    if (input.hit("KeyR")) startRace();
    if (input.hit("KeyQ")) { state.mode = "menu"; state.paused = false; }
    return;
  }
  if (race.phase === "finished") {
    if (input.hit("Enter", "KeyR")) startRace();
    if (input.hit("KeyQ")) state.mode = "menu";
  }
}

function drainEvents() {
  const race = state.race;
  for (const event of race.events) {
    if (event.type === "countdown") audio.countdownBeep(event.final);
    else if (event.type === "contact") audio.thud(event.force);
    else if (event.type === "playerFinished") {
      audio.finishJingle(event.position === 1);
      statusLine.textContent = "Finished in position " + event.position;
    }
  }
  race.events.length = 0;
}

let accumulator = 0;
let lastStamp = performance.now();

function frame(stamp) {
  requestAnimationFrame(frame);
  let dt = (stamp - lastStamp) / 1000;
  lastStamp = stamp;
  dt = Math.min(dt, 0.1);

  if (input.hit("KeyM")) audio.toggleMute();
  if (input.pressed.size || input.mouse.clicked) audio.ensure();

  if (state.mode === "menu") {
    handleMenuInput();
    drawMenu(ctx, state, input.mouse);
    audio.updateEngine(0, 0, 0, false);
  } else {
    handleRaceInput();
    const race = state.race;
    if (!state.paused && !state.frozen) {
      accumulator += dt;
      const carScreen = { x: VIEW_W / 2, y: VIEW_H / 2 };
      const drive = input.drive(carScreen);
      while (accumulator >= STEP) {
        stepRace(race, drive, STEP);
        accumulator -= STEP;
      }
      drainEvents();
      updateCamera(dt);
    }
    drawRaceWorld();
    const p = race.player;
    audio.updateEngine(
      clamp(carSpeed(p) / p.model.topSpeed, 0, 1),
      input.down("ArrowUp", "KeyW") || input.mouse.down ? 1 : 0,
      p.drift,
      race.phase === "racing" && !state.paused);
  }
  input.endFrame();
}

// Screenshot staging: ?shot=cover|start|drift|menu freezes a real moment.
const shotName = new URLSearchParams(location.search).get("shot");
if (shotName) {
  const staged = stageShot(shotName);
  state.frozen = true;
  if (staged.mode === "race") {
    state.race = staged.race;
    state.trackLayer = renderTrackLayer(staged.race.track);
    state.mode = "race";
    snapCamera();
    updateCamera(1);
    // Settle the camera exactly on the staged action.
    const p = staged.race.player;
    state.camera.x = p.x + p.vx * 0.26;
    state.camera.y = p.y + p.vy * 0.26;
    state.camera.zoom = shotName === "start" ? 0.95 : shotName === "drift" ? 0.92 : 0.9;
  } else {
    state.mode = "menu";
  }
  document.title = "Ember Coast GP — " + shotName;
}

requestAnimationFrame(frame);
