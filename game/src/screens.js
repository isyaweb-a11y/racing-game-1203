// Menu, pause and results screens. The menu is the garage: pick one of
// three circuits (each card shows its real outline) and one of three
// cars (each with honest stat bars), then race.

import { UI, VIEW_H, VIEW_W, formatTime } from "./config.js";
import { buildTrack } from "./tracks.js";
import { panel } from "./hud.js";
import { drawCarPortrait } from "./render-cars.js";
import { standings } from "./race.js";

const trackCache = new Map();
function outlineOf(def) {
  if (!trackCache.has(def.id)) trackCache.set(def.id, buildTrack(def));
  return trackCache.get(def.id);
}

export function menuLayout() {
  return {
    trackCards: [0, 1, 2].map((i) => ({ x: 90 + i * 380, y: 196, w: 340, h: 218 })),
    carCards: [0, 1, 2].map((i) => ({ x: 90 + i * 380, y: 452, w: 340, h: 168 })),
    startButton: { x: VIEW_W / 2 - 170, y: 640, w: 340, h: 56 },
  };
}

function drawTrackOutline(ctx, def, x, y, w, h) {
  const track = outlineOf(def);
  const bw = track.bounds.maxX - track.bounds.minX;
  const bh = track.bounds.maxY - track.bounds.minY;
  const scale = Math.min(w / bw, h / bh);
  const ox = x + (w - bw * scale) / 2 - track.bounds.minX * scale;
  const oy = y + (h - bh * scale) / 2 - track.bounds.minY * scale;
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = ox + s.x * scale;
    const py = oy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = def.palette.kerbA;
  ctx.lineWidth = 9;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.strokeStyle = "#f4ead8";
  ctx.lineWidth = 5;
  ctx.stroke();
  const s0 = track.samples[0];
  ctx.fillStyle = UI.accent;
  ctx.fillRect(ox + s0.x * scale - 2.5, oy + s0.y * scale - 7, 5, 14);
}

function card(ctx, rect, selected, hover) {
  panel(ctx, rect.x, rect.y, rect.w, rect.h, 16);
  if (selected || hover) {
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 16);
    ctx.strokeStyle = selected ? UI.accent : "rgba(255,255,255,0.5)";
    ctx.lineWidth = selected ? 3.5 : 2;
    ctx.stroke();
  }
}

function statBar(ctx, x, y, label, value) {
  ctx.fillStyle = UI.dim;
  ctx.font = "bold 12.5px " + UI.font;
  ctx.textAlign = "left";
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.fillRect(x + 62, y - 6, 118, 9);
  ctx.fillStyle = UI.accent;
  ctx.fillRect(x + 62, y - 6, 118 * value, 9);
}

export function drawMenu(ctx, state, mouse) {
  // Sunset backdrop painted fresh each frame (cheap gradients only).
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, "#2b2350");
  sky.addColorStop(0.45, "#8c3b5e");
  sky.addColorStop(0.78, "#e86a3c");
  sky.addColorStop(1, "#f7b267");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "rgba(255,214,150,0.85)";
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 585, 105, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(30,22,48,0.92)";
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  ctx.lineTo(0, 610);
  ctx.quadraticCurveTo(320, 545, 640, 600);
  ctx.quadraticCurveTo(960, 655, VIEW_W, 585);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 16;
  ctx.fillStyle = UI.ink;
  ctx.font = "bold 76px " + UI.font;
  ctx.fillText("EMBER COAST GP", VIEW_W / 2, 96);
  ctx.shadowBlur = 0;
  ctx.fillStyle = UI.accent;
  ctx.font = "bold 21px " + UI.font;
  ctx.fillText("Three circuits · three cars · eight drivers · three laps", VIEW_W / 2, 132);

  ctx.textAlign = "left";
  ctx.fillStyle = UI.ink;
  ctx.font = "bold 19px " + UI.font;
  ctx.fillText("1 · CHOOSE YOUR CIRCUIT", 92, 180);
  ctx.fillText("2 · CHOOSE YOUR CAR", 92, 440);

  const layout = menuLayout();
  state.tracks.forEach((def, i) => {
    const r = layout.trackCards[i];
    const hover = mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
    card(ctx, r, state.trackIndex === i, hover);
    drawTrackOutline(ctx, def, r.x + 26, r.y + 16, r.w - 52, 118);
    ctx.fillStyle = UI.ink;
    ctx.font = "bold 24px " + UI.font;
    ctx.fillText(def.name, r.x + 22, r.y + 162);
    ctx.fillStyle = UI.dim;
    ctx.font = "15.5px " + UI.font;
    ctx.fillText(def.place, r.x + 22, r.y + 186);
    ctx.fillText(def.blurb, r.x + 22, r.y + 206);
  });

  state.models.forEach((model, i) => {
    const r = layout.carCards[i];
    const hover = mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
    card(ctx, r, state.modelIndex === i, hover);
    drawCarPortrait(ctx, model, r.x + 92, r.y + 52, 2.15);
    ctx.fillStyle = UI.ink;
    ctx.font = "bold 23px " + UI.font;
    ctx.fillText(model.name, r.x + 172, r.y + 44);
    ctx.fillStyle = UI.dim;
    ctx.font = "14.5px " + UI.font;
    wrapText(ctx, model.blurb, r.x + 172, r.y + 68, 152, 19);
    statBar(ctx, r.x + 24, r.y + 112, "SPEED", model.stats.speed);
    statBar(ctx, r.x + 24, r.y + 134, "ACCEL", model.stats.accel);
    statBar(ctx, r.x + 24, r.y + 156, "GRIP", model.stats.grip);
  });

  const b = layout.startButton;
  const hoverStart = mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 14);
  ctx.fillStyle = hoverStart ? "#ff8a4c" : UI.accentHot;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 27px " + UI.font;
  ctx.textAlign = "center";
  ctx.fillText("START RACE", VIEW_W / 2, b.y + 38);

  ctx.fillStyle = "rgba(255,247,234,0.85)";
  ctx.font = "16px " + UI.font;
  ctx.fillText(
    "Drive: WASD / arrows · Handbrake: Space · Pause: Esc · Mute: M · or hold the mouse and steer",
    VIEW_W / 2, VIEW_H - 14);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

export function drawPause(ctx) {
  ctx.fillStyle = "rgba(10,10,18,0.62)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 240, VIEW_H / 2 - 130, 480, 260, 18);
  ctx.textAlign = "center";
  ctx.fillStyle = UI.ink;
  ctx.font = "bold 46px " + UI.font;
  ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2 - 52);
  ctx.fillStyle = UI.dim;
  ctx.font = "20px " + UI.font;
  ctx.fillText("Esc — resume", VIEW_W / 2, VIEW_H / 2 + 6);
  ctx.fillText("R — restart race", VIEW_W / 2, VIEW_H / 2 + 42);
  ctx.fillText("Q — back to garage", VIEW_W / 2, VIEW_H / 2 + 78);
}

export function drawResults(ctx, race) {
  ctx.fillStyle = "rgba(10,10,18,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const rows = standings(race);
  const player = race.player;
  const w = 640;
  const h = 118 + rows.length * 40 + 64;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  panel(ctx, x, y, w, h, 20);
  ctx.textAlign = "center";
  ctx.fillStyle = UI.accent;
  ctx.font = "bold 20px " + UI.font;
  ctx.fillText(race.track.def.name.toUpperCase() + " — FINAL STANDINGS", VIEW_W / 2, y + 44);
  ctx.fillStyle = UI.ink;
  ctx.font = "bold 48px " + UI.font;
  const headline = player.position === 1
    ? "YOU WIN THE GP!"
    : "You finish P" + player.position;
  ctx.fillText(headline, VIEW_W / 2, y + 96);

  ctx.font = "bold 19px " + UI.font;
  rows.forEach((row, i) => {
    const ry = y + 140 + i * 40;
    if (row.car.isPlayer) {
      ctx.fillStyle = "rgba(255,183,92,0.22)";
      ctx.fillRect(x + 22, ry - 24, w - 44, 34);
    }
    ctx.fillStyle = row.car.body;
    ctx.fillRect(x + 44, ry - 16, 14, 16);
    ctx.fillStyle = row.car.isPlayer ? UI.accent : UI.ink;
    ctx.textAlign = "left";
    ctx.fillText(row.position + ".  " + row.car.name, x + 72, ry);
    ctx.textAlign = "right";
    ctx.fillStyle = UI.dim;
    const gapText = row.position === 1
      ? formatTime(row.car.finishTime ?? race.time)
      : "+" + row.gap.toFixed(1) + "s";
    ctx.fillText(gapText, x + w - 150, ry);
    ctx.fillText(row.bestLap ? "best " + formatTime(row.bestLap) : "", x + w - 36, ry);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = UI.dim;
  ctx.font = "19px " + UI.font;
  ctx.fillText("Enter — race again      Q — garage", VIEW_W / 2, y + h - 26);
}
