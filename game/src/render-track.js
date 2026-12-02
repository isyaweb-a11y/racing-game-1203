// The circuit scenery, painted once onto an offscreen canvas per track:
// ground, kerbs, asphalt, start line, trees, grandstand and lamps. The
// race loop then just blits the visible slice, which keeps 60 fps easy.

import { makeRng } from "./config.js";
import { nearestSample, pointAt } from "./tracks.js";

export const WORLD_MARGIN = 560;

function traceCentreline(ctx, track, offset = 0) {
  const samples = track.samples;
  ctx.beginPath();
  for (let i = 0; i <= samples.length; i++) {
    const s = samples[i % samples.length];
    const x = s.x + s.nx * offset;
    const y = s.y + s.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawTree(ctx, kind, x, y, scale, rng) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Soft shadow, offset like late sun.
  ctx.fillStyle = "rgba(40,26,12,0.28)";
  ctx.beginPath();
  ctx.ellipse(14, 10, 30, 13, 0.5, 0, Math.PI * 2);
  ctx.fill();
  if (kind === "palm") {
    ctx.strokeStyle = "#8a6238";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(4, -14, 12, -30);
    ctx.stroke();
    ctx.strokeStyle = "#2f8f4e";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rng() * 0.4;
      ctx.beginPath();
      ctx.moveTo(12, -30);
      ctx.quadraticCurveTo(
        12 + Math.cos(a) * 24, -30 + Math.sin(a) * 16 - 8,
        12 + Math.cos(a) * 40, -30 + Math.sin(a) * 26 + 8);
      ctx.stroke();
    }
  } else if (kind === "pine") {
    ctx.fillStyle = "#6b4a2a";
    ctx.fillRect(-3, 2, 6, 14);
    for (let i = 0; i < 3; i++) {
      const w = 30 - i * 7;
      const yBase = 8 - i * 16;
      ctx.fillStyle = ["#2c5c33", "#35703d", "#40854a"][i];
      ctx.beginPath();
      ctx.moveTo(-w, yBase);
      ctx.lineTo(w, yBase);
      ctx.lineTo(0, yBase - 30);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Cactus with arms, desert style.
    ctx.strokeStyle = "#3e8e5a";
    ctx.lineCap = "round";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -30);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(-16, -12);
    ctx.lineTo(-16, -26);
    ctx.moveTo(0, -20);
    ctx.lineTo(16, -20);
    ctx.lineTo(16, -34);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrandstand(ctx, track) {
  const p = pointAt(track, -40, -(track.halfWidth + 190));
  const angle = Math.atan2(p.ty, p.tx);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(40,26,12,0.3)";
  ctx.fillRect(-196, -58, 400, 130);
  ctx.fillStyle = "#e8e2d4";
  ctx.fillRect(-200, -66, 400, 122);
  const rows = ["#d64541", "#f2b705", "#2c7fe8", "#37b24d", "#e86ab0"];
  for (let r = 0; r < 5; r++) {
    ctx.fillStyle = rows[r];
    for (let i = 0; i < 44; i++) {
      ctx.beginPath();
      ctx.arc(-188 + i * 8.7, -48 + r * 19, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#33363f";
  ctx.fillRect(-212, -84, 424, 16);
  ctx.fillStyle = "#fff7ea";
  ctx.font = "bold 13px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(track.def.name.toUpperCase() + "  GRAND PRIX", 0, -72);
  ctx.restore();
}

function drawTents(ctx, track, rng) {
  const colors = ["#ff7847", "#5cc8ff", "#ffd166", "#f6efe2"];
  for (let i = 0; i < 9; i++) {
    const s = rng() * track.length;
    const side = rng() < 0.5 ? -1 : 1;
    const p = pointAt(track, s, side * (track.halfWidth + 150 + rng() * 130));
    if (nearestSample(track, p.x, p.y).dist < track.halfWidth + 90) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rng() * Math.PI);
    ctx.fillStyle = "rgba(40,26,12,0.25)";
    ctx.beginPath();
    ctx.ellipse(8, 8, 34, 16, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(-34, 16);
    ctx.lineTo(0, -26);
    ctx.lineTo(34, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(-12, 16);
    ctx.lineTo(0, -8);
    ctx.lineTo(12, 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// Paint the whole circuit once. Returns the canvas plus its world origin.
export function renderTrackLayer(track) {
  const { bounds, def } = track;
  const pal = def.palette;
  const originX = bounds.minX - WORLD_MARGIN;
  const originY = bounds.minY - WORLD_MARGIN;
  const width = Math.ceil(bounds.maxX - bounds.minX + WORLD_MARGIN * 2);
  const height = Math.ceil(bounds.maxY - bounds.minY + WORLD_MARGIN * 2);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.translate(-originX, -originY);
  const rng = makeRng(1234 + def.id.length * 97);

  // Ground with mown patches and speckle.
  ctx.fillStyle = pal.ground;
  ctx.fillRect(originX, originY, width, height);
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = i % 2 ? pal.groundAlt : pal.patch;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(
      originX + rng() * width, originY + rng() * height,
      90 + rng() * 260, 60 + rng() * 170, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (def.scenery === "palm") {
    // The sea along the southern edge, with a foam line.
    const seaY = bounds.maxY + 190;
    const grad = ctx.createLinearGradient(0, seaY, 0, originY + height);
    grad.addColorStop(0, pal.sand);
    grad.addColorStop(0.22, pal.water);
    grad.addColorStop(1, "#1d5f7a");
    ctx.fillStyle = grad;
    ctx.fillRect(originX, seaY, width, originY + height - seaY);
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = originX; x <= originX + width; x += 60) {
      const y = seaY + 46 + Math.sin(x * 0.01) * 14;
      if (x === originX) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.06)";
    ctx.fillRect(originX + rng() * width, originY + rng() * height, 3, 3);
  }

  // Run-off apron, then kerbs, then asphalt.
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  traceCentreline(ctx, track);
  ctx.strokeStyle = pal.sand;
  ctx.lineWidth = track.halfWidth * 2 + 150;
  ctx.stroke();
  traceCentreline(ctx, track);
  ctx.strokeStyle = pal.kerbB;
  ctx.lineWidth = track.halfWidth * 2 + 34;
  ctx.stroke();
  traceCentreline(ctx, track);
  ctx.strokeStyle = pal.kerbA;
  ctx.lineWidth = track.halfWidth * 2 + 34;
  ctx.setLineDash([52, 52]);
  ctx.stroke();
  ctx.setLineDash([]);
  traceCentreline(ctx, track);
  ctx.strokeStyle = pal.road;
  ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke();
  // Asphalt wear: a darker polished racing line.
  traceCentreline(ctx, track);
  ctx.strokeStyle = "rgba(0,0,0,0.13)";
  ctx.lineWidth = track.halfWidth * 1.15;
  ctx.stroke();
  // Edge lines and a faint centre dash.
  for (const side of [-1, 1]) {
    traceCentreline(ctx, track, side * (track.halfWidth - 11));
    ctx.strokeStyle = pal.roadEdge;
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.9;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  traceCentreline(ctx, track);
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 4;
  ctx.setLineDash([34, 44]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish chequerboard across the full road width.
  const start = pointAt(track, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(Math.atan2(start.ty, start.tx));
  const rows = 3;
  const cols = 12;
  const cellW = 15;
  const cellH = (track.halfWidth * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? "#14151a" : "#f8f5ec";
      ctx.fillRect(-rows * cellW / 2 + r * cellW, -track.halfWidth + c * cellH, cellW, cellH);
    }
  }
  // Grid slots behind the line.
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 3;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const gx = -(90 + row * 86);
    const gy = side * track.halfWidth * 0.42;
    ctx.strokeRect(gx - 27, gy - 17, 54, 34);
  }
  ctx.restore();

  // Scenery scattered clear of the road and its apron.
  let planted = 0;
  for (let tries = 0; tries < 900 && planted < 240; tries++) {
    const x = originX + rng() * width;
    const y = originY + rng() * height;
    if (nearestSample(track, x, y).dist < track.halfWidth + 105) continue;
    drawTree(ctx, def.scenery, x, y, 0.8 + rng() * 0.75, rng);
    planted++;
  }
  drawTents(ctx, track, rng);
  drawGrandstand(ctx, track);

  // Lamp posts alternating along the straights.
  for (let s = 260; s < track.length; s += 520) {
    const side = (s / 520) % 2 < 1 ? -1 : 1;
    const p = pointAt(track, s, side * (track.halfWidth + 44));
    ctx.fillStyle = "rgba(40,26,12,0.3)";
    ctx.beginPath();
    ctx.ellipse(p.x + 9, p.y + 7, 15, 6, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2e3138";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return { canvas, originX, originY, width, height };
}

// The start gantry beam, drawn over the cars so they pass beneath it.
export function drawGantry(ctx, track) {
  const start = pointAt(track, 0);
  const angle = Math.atan2(start.ty, start.tx);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(angle);
  const span = track.halfWidth + 66;
  ctx.fillStyle = "rgba(30,20,10,0.35)";
  ctx.fillRect(-16, -span + 12, 40, span * 2);
  ctx.fillStyle = "#23262e";
  ctx.fillRect(-13, -span, 26, span * 2);
  ctx.fillStyle = "#ffb75c";
  ctx.fillRect(-13, -span, 26, 7);
  ctx.fillRect(-13, span - 7, 26, 7);
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#fff7ea";
  ctx.font = "bold 25px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(track.def.name.toUpperCase() + "  GP", 0, 1);
  ctx.restore();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#3a3e48";
    ctx.fillRect(-20, side * span - 14, 40, 28);
    ctx.fillStyle = "#d64541";
    ctx.fillRect(-20, side * span - 14, 40, 7);
  }
  ctx.restore();
}
