// Ember Coast GP — shared constants: view size, race format, colours.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;

export const RACE_LAPS = 3;
export const FIELD_SIZE = 8; // the player plus seven rivals
export const KMH_PER_UNIT = 0.36; // world units/second -> displayed km/h

export const UI = {
  ink: "#fff7ea",
  dim: "rgba(255,247,234,0.72)",
  panel: "rgba(16,18,28,0.78)",
  panelEdge: "rgba(255,183,92,0.55)",
  accent: "#ffb75c",
  accentHot: "#ff7847",
  good: "#7ee08a",
  bad: "#ff5d5d",
  font: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif',
};

// Deterministic random source so scenery, grids and screenshot staging
// look the same on every load for a given seed.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Shortest signed turn from angle a to angle b, in (-PI, PI].
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--.---";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ":" + s.toFixed(3).padStart(6, "0");
}

export function formatClock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds - m * 60);
  return m + ":" + String(s).padStart(2, "0");
}
