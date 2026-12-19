// Aurora Courier — tuning constants and sky palettes for each sortie.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FIXED_DT = 1 / 60;
export const KNOTS_TO_FTPS = 1.68781;
export const STALL_SPEED = 62;
export const MAX_SPEED = 196;
export const RUNWAY = { x: 0, z0: -3000, z1: 3000, halfWidth: 132, headingDeg: 360 };
export const RING_RADIUS = 330;

export const PALETTES = {
  dawn: {
    skyTop: "#2b5ea7", skyMid: "#7fb2dd", skyLow: "#f6c177", sun: "#ffd9a0",
    sunAzimuth: 0.9, sunElevation: 0.16, fog: "rgba(246,193,119,0.20)",
    water: "#2e6f9e", waterDeep: "#24597f", sand: "#e3cf9e",
    fields: ["#7fae56", "#93bd5f", "#c9b458", "#6d9c4c", "#a8c46a", "#8a9a4e"],
    forest: "#3f6b3a", town: "#b8a88e", mountain: "#7d8aa0", snow: "#f4f7fb",
    cloud: "rgba(255,244,230,0.92)", cloudShade: "rgba(214,178,160,0.55)",
    night: 0,
  },
  noon: {
    skyTop: "#1f6fd0", skyMid: "#63a8e8", skyLow: "#cfe8f7", sun: "#fff3c4",
    sunAzimuth: 2.4, sunElevation: 0.72, fog: "rgba(207,232,247,0.16)",
    water: "#2b7fb8", waterDeep: "#1f6395", sand: "#ecd9a8",
    fields: ["#79b84f", "#8fc65a", "#d3bd5c", "#679e45", "#a5cb6b", "#7f9c4a"],
    forest: "#38663a", town: "#c2b096", mountain: "#8296ad", snow: "#ffffff",
    cloud: "rgba(255,255,255,0.95)", cloudShade: "rgba(180,205,230,0.55)",
    night: 0,
  },
  night: {
    skyTop: "#060d24", skyMid: "#10224a", skyLow: "#274a6e", sun: "#e8eef7",
    sunAzimuth: 4.4, sunElevation: 0.5, fog: "rgba(16,34,74,0.30)",
    water: "#123a5e", waterDeep: "#0d2c49", sand: "#6d6248",
    fields: ["#2c4a34", "#33543a", "#4a4a30", "#27422e", "#39543c", "#2e4630"],
    forest: "#1d3524", town: "#4c4438", mountain: "#33415c", snow: "#c9d6ea",
    cloud: "rgba(120,150,200,0.35)", cloudShade: "rgba(60,90,140,0.35)",
    night: 1,
  },
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapDeg(d) { return ((d % 360) + 360) % 360; }
export function angleDiffDeg(a, b) {
  let d = wrapDeg(a - b);
  return d > 180 ? d - 360 : d;
}
export function pad3(n) { return String(Math.round(wrapDeg(n)) || 360).padStart(3, "0"); }
