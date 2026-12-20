// Landmark tour guide: named places scattered across the courier map, with
// live bearings and distances so a pilot can navigate by eye and compass
// instead of only chasing the next ring. Visiting a landmark (passing close
// and low enough to actually see it) stamps it into the tour log, which the
// HUD chip shows as progress pips plus the three nearest unvisited sights.

import { angleDiffDeg, clamp, pad3, wrapDeg } from "./config.js";

const FEET_PER_NAUTICAL_MILE = 6076;
const VISIT_RADIUS_FT = 2600;
const VISIT_MAX_ALT_FT = 3200;

export const LANDMARKS = [
  { id: "harbor-light", name: "Harbor Light", x: -6100, z: 2400, blurb: "striped lighthouse on the point" },
  { id: "salt-flats", name: "Salt Flats", x: -2400, z: -5200, blurb: "white pan that mirrors the sky" },
  { id: "copper-mine", name: "Copper Mine", x: 5200, z: -3800, blurb: "terraced pit, rust-red benches" },
  { id: "river-bend", name: "River Bend", x: 3600, z: 1800, blurb: "oxbow loop under the bluffs" },
  { id: "old-fort", name: "Old Fort", x: -900, z: 6400, blurb: "stone walls on the north ridge" },
  { id: "wind-farm", name: "Wind Farm", x: 6800, z: 4200, blurb: "nine turbines turning in a row" },
  { id: "glass-lake", name: "Glass Lake", x: -4200, z: -900, blurb: "still water, perfect reflection" },
  { id: "signal-hill", name: "Signal Hill", x: 1400, z: -6800, blurb: "relay mast with a red beacon" },
];

const COMPASS_16 = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
];

export function compass16(deg) {
  return COMPASS_16[Math.round(wrapDeg(deg) / 22.5) % 16];
}

export function bearingTo(plane, spot) {
  return wrapDeg(Math.atan2(spot.x - plane.x, spot.z - plane.z) * 180 / Math.PI);
}

export function distanceNm(plane, spot) {
  return Math.hypot(spot.x - plane.x, spot.z - plane.z) / FEET_PER_NAUTICAL_MILE;
}

// Arrow glyph pointing where the landmark sits relative to the nose:
// ahead, abeam, or behind, in eight coarse sectors a pilot can read fast.
export function relativeArrow(plane, spot) {
  const rel = angleDiffDeg(bearingTo(plane, spot), plane.headingDeg || 0);
  const arrows = ["\u2191", "\u2197", "\u2192", "\u2198", "\u2193", "\u2199", "\u2190", "\u2196"];
  return arrows[Math.round(wrapDeg(rel) / 45) % 8];
}

export function createTour() {
  return { visited: {}, lastStamp: null, stampTimer: 0 };
}

export function tourProgress(tour) {
  const done = LANDMARKS.filter((spot) => tour.visited[spot.id]).length;
  return { done, total: LANDMARKS.length, complete: done === LANDMARKS.length };
}

// Stamp any landmark the pilot flies close to at sightseeing altitude.
// Returns the freshly stamped landmark (or null) so callers can celebrate.
export function observeTour(tour, state, dt) {
  if (tour.stampTimer > 0) tour.stampTimer = Math.max(0, tour.stampTimer - dt);
  const plane = state.plane;
  if (!plane || plane.onGround || plane.alt > VISIT_MAX_ALT_FT) return null;
  for (const spot of LANDMARKS) {
    if (tour.visited[spot.id]) continue;
    const rangeFt = Math.hypot(spot.x - plane.x, spot.z - plane.z);
    if (rangeFt <= VISIT_RADIUS_FT) {
      tour.visited[spot.id] = Math.round(state.time || 0);
      tour.lastStamp = spot;
      tour.stampTimer = 6;
      return spot;
    }
  }
  return null;
}

export function nearestLandmarks(tour, plane, limit = 3) {
  return LANDMARKS
    .map((spot) => ({
      spot,
      bearing: bearingTo(plane, spot),
      nm: distanceNm(plane, spot),
      arrow: relativeArrow(plane, spot),
      visited: Boolean(tour.visited[spot.id]),
    }))
    .sort((a, b) => (a.visited - b.visited) || (a.nm - b.nm))
    .slice(0, limit);
}

function chipPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = "rgba(10, 18, 34, 0.72)";
  ctx.strokeStyle = "rgba(255, 217, 138, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawLandmarkChip(ctx, state, viewW) {
  const tour = state.tour || createTour();
  const plane = state.plane;
  if (!plane) return;
  const progress = tourProgress(tour);
  const rows = nearestLandmarks(tour, plane, 3);
  const w = 308;
  const h = 118;
  const x = viewW - w - 18;
  const y = 176;
  chipPanel(ctx, x, y, w, h);

  ctx.save();
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd98a";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("LANDMARK TOUR", x + 14, y + 18);
  ctx.textAlign = "right";
  ctx.fillStyle = progress.complete ? "#9dffb0" : "#cfe6ff";
  ctx.fillText(progress.done + " / " + progress.total, x + w - 14, y + 18);

  // Progress pips: one per landmark, filled gold once stamped.
  LANDMARKS.forEach((spot, i) => {
    ctx.beginPath();
    ctx.arc(x + 20 + i * 22, y + 38, 6, 0, Math.PI * 2);
    ctx.fillStyle = tour.visited[spot.id] ? "#ffd98a" : "rgba(207, 230, 255, 0.28)";
    ctx.fill();
  });

  ctx.font = "13px system-ui, sans-serif";
  rows.forEach((row, i) => {
    const ry = y + 60 + i * 19;
    ctx.textAlign = "left";
    ctx.fillStyle = row.visited ? "rgba(207, 230, 255, 0.55)" : "#ffffff";
    ctx.fillText(row.arrow + " " + row.spot.name, x + 14, ry);
    ctx.textAlign = "right";
    ctx.fillStyle = "#9fd0ff";
    const dist = row.nm < 10 ? row.nm.toFixed(1) : String(Math.round(row.nm));
    ctx.fillText(pad3(row.bearing) + "\u00B0 " + compass16(row.bearing) + "  " + dist + " nm", x + w - 14, ry);
  });

  if (tour.stampTimer > 0 && tour.lastStamp) {
    const fade = clamp(tour.stampTimer / 1.2, 0, 1);
    ctx.globalAlpha = fade;
    ctx.textAlign = "center";
    ctx.fillStyle = "#9dffb0";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText("Stamped: " + tour.lastStamp.name + " \u2014 " + tour.lastStamp.blurb, viewW / 2, 96);
  }
  ctx.restore();
}
