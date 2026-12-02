// The race HUD: position and lap top-left, timing top-right, standings
// tower down the left edge, minimap bottom-left, speed bottom-right.
// Panels hug the corners so the interface stays off the road.

import { KMH_PER_UNIT, UI, VIEW_H, VIEW_W, clamp, formatClock, formatTime } from "./config.js";
import { carSpeed } from "./physics.js";

export function panel(ctx, x, y, w, h, radius = 12) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  ctx.fillStyle = UI.panel;
  ctx.fill();
  ctx.strokeStyle = UI.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawPositionAndLap(ctx, race) {
  const player = race.player;
  panel(ctx, 18, 16, 196, 92);
  ctx.fillStyle = UI.dim;
  ctx.font = "bold 13px " + UI.font;
  ctx.textAlign = "left";
  ctx.fillText("POSITION", 34, 40);
  ctx.fillStyle = UI.ink;
  ctx.font = "bold 44px " + UI.font;
  ctx.fillText(player.position + " / " + race.cars.length, 32, 84);
  panel(ctx, 226, 16, 168, 92);
  ctx.fillStyle = UI.dim;
  ctx.font = "bold 13px " + UI.font;
  ctx.fillText("LAP", 242, 40);
  ctx.fillStyle = UI.accent;
  ctx.font = "bold 44px " + UI.font;
  const lapShown = Math.min(player.lap, race.laps);
  ctx.fillText(lapShown + " / " + race.laps, 240, 84);
}

function drawTiming(ctx, race) {
  const player = race.player;
  panel(ctx, VIEW_W - 250, 16, 232, 92);
  ctx.textAlign = "left";
  ctx.fillStyle = UI.dim;
  ctx.font = "bold 13px " + UI.font;
  ctx.fillText(race.track.def.name.toUpperCase(), VIEW_W - 234, 40);
  ctx.fillStyle = UI.ink;
  ctx.font = "bold 30px " + UI.font;
  ctx.fillText(formatClock(race.time), VIEW_W - 234, 74);
  ctx.fillStyle = UI.dim;
  ctx.font = "15px " + UI.font;
  const best = player.bestLap ? "Best " + formatTime(player.bestLap) : "Best --:--.---";
  const last = player.lastLap ? "  Last " + formatTime(player.lastLap) : "";
  ctx.fillText(best + last, VIEW_W - 234, 98);
}

function drawStandingsTower(ctx, race) {
  const sorted = [...race.cars].sort((a, b) => a.position - b.position);
  const x = 18;
  const y = 124;
  const rowH = 27;
  panel(ctx, x, y, 196, rowH * sorted.length + 14);
  ctx.font = "bold 14.5px " + UI.font;
  sorted.forEach((car, i) => {
    const ry = y + 10 + i * rowH;
    if (car.isPlayer) {
      ctx.fillStyle = "rgba(255,183,92,0.22)";
      ctx.fillRect(x + 6, ry - 3, 184, rowH - 2);
    }
    ctx.fillStyle = car.body;
    ctx.fillRect(x + 14, ry + 3, 10, 12);
    ctx.fillStyle = car.isPlayer ? UI.accent : UI.ink;
    ctx.textAlign = "left";
    ctx.fillText((i + 1) + "  " + car.name, x + 32, ry + 15);
  });
}

// Track outline with a dot per car; the player dot is ringed.
export function drawMinimap(ctx, race, x, y, w, h) {
  const { track } = race;
  panel(ctx, x, y, w, h);
  const pad = 16;
  const bw = track.bounds.maxX - track.bounds.minX;
  const bh = track.bounds.maxY - track.bounds.minY;
  const scale = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh);
  const ox = x + (w - bw * scale) / 2 - track.bounds.minX * scale;
  const oy = y + (h - bh * scale) / 2 - track.bounds.minY * scale;
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = ox + s.x * scale;
    const py = oy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = "rgba(255,247,234,0.85)";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.strokeStyle = "rgba(20,22,30,0.9)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Start line tick.
  const s0 = track.samples[0];
  ctx.fillStyle = UI.accent;
  ctx.fillRect(ox + s0.x * scale - 2, oy + s0.y * scale - 6, 4, 12);
  for (const car of race.cars) {
    const px = ox + car.x * scale;
    const py = oy + car.y * scale;
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.arc(px, py, car.isPlayer ? 5.5 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawSpeedometer(ctx, race) {
  const player = race.player;
  const kmh = Math.round(carSpeed(player) * KMH_PER_UNIT);
  const x = VIEW_W - 250;
  const y = VIEW_H - 128;
  panel(ctx, x, y, 232, 110);
  ctx.textAlign = "right";
  ctx.fillStyle = UI.ink;
  ctx.font = "bold 62px " + UI.font;
  ctx.fillText(String(kmh), x + 168, y + 68);
  ctx.fillStyle = UI.dim;
  ctx.font = "bold 16px " + UI.font;
  ctx.fillText("km/h", x + 216, y + 68);
  // Speed bar, amber into red near the top end.
  const ratio = clamp(carSpeed(player) / player.model.topSpeed, 0, 1);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(x + 18, y + 84, 196, 10);
  const grad = ctx.createLinearGradient(x + 18, 0, x + 214, 0);
  grad.addColorStop(0, "#7ee08a");
  grad.addColorStop(0.65, "#ffb75c");
  grad.addColorStop(1, "#ff5d5d");
  ctx.fillStyle = grad;
  ctx.fillRect(x + 18, y + 84, 196 * ratio, 10);
  if (player.drift > 0.4) {
    ctx.fillStyle = UI.accentHot;
    ctx.font = "bold 17px " + UI.font;
    ctx.textAlign = "left";
    ctx.fillText("DRIFT!", x + 18, y + 30);
  } else if (player.offRoad) {
    ctx.fillStyle = UI.bad;
    ctx.font = "bold 17px " + UI.font;
    ctx.textAlign = "left";
    ctx.fillText("OFF ROAD", x + 18, y + 30);
  }
}

export function drawBanner(ctx, race) {
  if (!race.banner) return;
  const { text, sub } = race.banner;
  ctx.save();
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = UI.ink;
  ctx.font = "bold 84px " + UI.font;
  ctx.fillText(text, VIEW_W / 2, 210);
  if (sub) {
    ctx.fillStyle = UI.accent;
    ctx.font = "bold 28px " + UI.font;
    ctx.fillText(sub, VIEW_W / 2, 252);
  }
  ctx.restore();
}

// Countdown lights: three reds, then green. The start feels like a start.
export function drawCountdown(ctx, race) {
  const t = race.countdown;
  const lit = t > 2.6 ? 1 : t > 1.6 ? 2 : t > 0.6 ? 3 : 0;
  const go = race.phase === "racing" && race.time < 1.1;
  panel(ctx, VIEW_W / 2 - 150, 120, 300, 104);
  ctx.textAlign = "center";
  ctx.fillStyle = UI.dim;
  ctx.font = "bold 16px " + UI.font;
  ctx.fillText(race.track.def.name.toUpperCase() + " — " + race.laps + " LAPS", VIEW_W / 2, 148);
  for (let i = 0; i < 3; i++) {
    const cx = VIEW_W / 2 - 72 + i * 72;
    const cy = 188;
    const on = go || i < lit;
    ctx.beginPath();
    ctx.arc(cx, cy, 25, 0, Math.PI * 2);
    ctx.fillStyle = on ? (go ? "#37d95a" : "#ff3b30") : "rgba(255,255,255,0.13)";
    if (on) {
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 26;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawHud(ctx, race) {
  drawPositionAndLap(ctx, race);
  drawTiming(ctx, race);
  drawStandingsTower(ctx, race);
  drawMinimap(ctx, race, 18, VIEW_H - 196, 196, 178);
  drawSpeedometer(ctx, race);
  if (race.phase === "countdown" || race.time < 1.1) drawCountdown(ctx, race);
  drawBanner(ctx, race);
}
