// The three circuits and the spline maths every other module shares.
// A track definition is a closed loop of control points; buildTrack turns
// it into evenly spaced samples with tangents, normals and curvature, so
// physics, AI, rendering and the minimap all read the same road.

import { clamp } from "./config.js";

export const TRACKS = [
  {
    id: "ember-coast",
    name: "Ember Coast",
    place: "Sunset shoreline circuit",
    blurb: "Fast sweepers, one tight final corner.",
    halfWidth: 96,
    scenery: "palm",
    palette: {
      ground: "#c98f4e", groundAlt: "#bd8143", patch: "#d9a35c",
      road: "#3c3f47", roadEdge: "#f4ead8", kerbA: "#d64541", kerbB: "#f6efe2",
      water: "#2e7f9e", sand: "#ecc27f",
    },
    points: [
      [-120, 680], [520, 650], [920, 470], [1010, 90],
      [760, -170], [830, -520], [470, -760], [60, -620], [-300, -830],
      [-680, -700], [-860, -380], [-880, -40], [-960, 300],
      [-920, 590], [-760, 600],
    ],
  },
  {
    id: "pinewood-ring",
    name: "Pinewood Ring",
    place: "Forest club circuit",
    blurb: "Narrow and twisty. Brake early.",
    halfWidth: 84,
    scenery: "pine",
    palette: {
      ground: "#4d7a3d", groundAlt: "#446e35", patch: "#5c8a47",
      road: "#383b40", roadEdge: "#eef2e2", kerbA: "#c93b3b", kerbB: "#f2f0e4",
      water: "#3d6e8c", sand: "#9aa06b",
    },
    points: [
      [-40, 600], [470, 520], [720, 260], [520, -40],
      [760, -330], [430, -610], [30, -470], [-330, -660], [-700, -480],
      [-560, -150], [-820, 90], [-760, 420], [-620, 520],
    ],
  },
  {
    id: "dune-mirage",
    name: "Dune Mirage",
    place: "Desert speed bowl",
    blurb: "Long straights, brave sweepers.",
    halfWidth: 104,
    scenery: "cactus",
    palette: {
      ground: "#dfae62", groundAlt: "#d29f52", patch: "#eabd76",
      road: "#43414a", roadEdge: "#f7ecd4", kerbA: "#b84a8c", kerbB: "#f6efe2",
      water: "#4d9db4", sand: "#f0cd8a",
    },
    points: [
      [-200, 660], [560, 620], [1020, 380], [1080, -60],
      [820, -420], [380, -560], [120, -800], [-380, -760], [-760, -520],
      [-620, -160], [-980, 60], [-1040, 380], [-880, 560],
    ],
  },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centreline. Sample 0 is the start/finish line, placed
// on the first control point so the grid sits on a straight.
export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(8, Math.round(segLen / 14));
    for (let j = 0; j < steps; j++) raw.push(catmullRom(p0, p1, p2, p3, j / steps));
  }
  // Resample to near-even spacing so index distance tracks road distance.
  const samples = [];
  let acc = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    if (i === 0 || acc >= 16) {
      samples.push({ x: a[0], y: a[1], s: 0 });
      acc = 0;
    }
    acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const m = samples.length;
  let length = 0;
  for (let i = 0; i < m; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % m];
    a.s = length;
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    length += a.seg;
  }
  for (let i = 0; i < m; i++) {
    const prev = samples[(i - 3 + m) % m];
    const next = samples[(i + 3) % m];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / d;
    samples[i].ty = dy / d;
    samples[i].nx = -samples[i].ty;
    samples[i].ny = samples[i].tx;
  }
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 6 + m) % m];
    const b = samples[(i + 6) % m];
    const turn = Math.atan2(
      a.tx * b.ty - a.ty * b.tx,
      a.tx * b.tx + a.ty * b.ty,
    );
    samples[i].curve = turn / Math.max(60, b.s - a.s + (b.s < a.s ? length : 0));
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return {
    def, samples, length, halfWidth: def.halfWidth,
    bounds: { minX, minY, maxX, maxY },
  };
}

// Point at road distance s (wraps), shifted sideways by offset.
export function pointAt(track, s, offset = 0) {
  const len = track.length;
  const wrapped = ((s % len) + len) % len;
  const samples = track.samples;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const t = a.seg > 0 ? clamp((wrapped - a.s) / a.seg, 0, 1) : 0;
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  return {
    x: x + a.nx * offset,
    y: y + a.ny * offset,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    curve: a.curve, index: lo,
  };
}

// Nearest centreline sample to (x, y). Searches a window around the hint
// first (cars move continuously), falling back to a coarse global scan.
export function nearestSample(track, x, y, hint = -1) {
  const samples = track.samples;
  const m = samples.length;
  let best = -1;
  let bestD = Infinity;
  const consider = (i) => {
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  };
  if (hint >= 0) {
    // A narrow window: the car moves a few units per step, and a wide
    // window would snap to a different part of the circuit where the
    // track folds back near itself.
    for (let k = -20; k <= 20; k++) consider(((hint + k) % m + m) % m);
    if (bestD < 170 * 170) return { index: best, dist: Math.sqrt(bestD), reanchored: false };
    // Far from the hinted road (cut across the infield, spun into a
    // pocket): re-anchor to the truly nearest road so lateral distance,
    // the barrier and the AI target all agree with where the car is.
    const windowBest = best;
    const windowD = bestD;
    best = -1;
    bestD = Infinity;
    for (let i = 0; i < m; i += 3) consider(i);
    const coarse = best;
    for (let k = -5; k <= 5; k++) consider(((coarse + k) % m + m) % m);
    if (bestD < windowD - 60 * 60) {
      return { index: best, dist: Math.sqrt(bestD), reanchored: true };
    }
    return { index: windowBest, dist: Math.sqrt(windowD), reanchored: false };
  }
  for (let i = 0; i < m; i += 4) consider(i);
  const coarse = best;
  for (let k = -6; k <= 6; k++) consider(((coarse + k) % m + m) % m);
  return { index: best, dist: Math.sqrt(bestD), reanchored: false };
}

// Signed sideways distance from the centreline (positive = left of travel
// direction is negative normal side; only magnitude matters to physics).
export function lateralOffset(track, sampleIndex, x, y) {
  const s = track.samples[sampleIndex];
  return (x - s.x) * s.nx + (y - s.y) * s.ny;
}

// Sharpest curvature within the next `ahead` units of road, and where.
export function worstCurveAhead(track, s, ahead) {
  let worst = 0;
  let at = 0;
  for (let d = 40; d <= ahead; d += 40) {
    const p = pointAt(track, s + d);
    if (Math.abs(p.curve) > Math.abs(worst)) { worst = p.curve; at = d; }
  }
  return { curve: worst, at };
}
