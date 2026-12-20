// weather.js — dynamic skyport weather for Aurora Courier.
//
// One job: own the living weather. A slow state machine walks the valley
// through calm / breezy / front / clearing phases, gusts ride on top of the
// mission's base wind, and everything the pilot sees (HUD chip, windsock,
// rain streaks, turbulence shake) is derived from that single source of
// truth. Deterministic per mission seed so a screenshot staging run and a
// real flight agree about what the sky was doing.

import { clamp, lerp, wrapDeg } from "./config.js";
import { seededRandom } from "./random.js";

// Phase table: each phase has a wind multiplier over the mission base wind,
// a gust amplitude in knots, a turbulence factor 0..1, a visibility label
// for the METAR-style readout, and how long it tends to last in seconds.
export const WEATHER_PHASES = {
  calm: {
    label: "CALM",
    windScale: 0.55,
    gustKnots: 1.5,
    turbulence: 0.08,
    visibilityKm: 24,
    ceilingFt: 6500,
    minSeconds: 26,
    maxSeconds: 44,
    next: ["breezy", "breezy", "calm"],
  },
  breezy: {
    label: "BREEZY",
    windScale: 1.0,
    gustKnots: 4,
    turbulence: 0.3,
    visibilityKm: 18,
    ceilingFt: 5200,
    minSeconds: 30,
    maxSeconds: 52,
    next: ["front", "calm", "breezy"],
  },
  front: {
    label: "FRONT PASSING",
    windScale: 1.65,
    gustKnots: 9,
    turbulence: 0.72,
    visibilityKm: 9,
    ceilingFt: 3100,
    minSeconds: 20,
    maxSeconds: 34,
    next: ["clearing", "clearing", "breezy"],
  },
  clearing: {
    label: "CLEARING",
    windScale: 0.8,
    gustKnots: 3,
    turbulence: 0.22,
    visibilityKm: 21,
    ceilingFt: 5800,
    minSeconds: 24,
    maxSeconds: 40,
    next: ["calm", "breezy", "calm"],
  },
};

const COMPASS_POINTS = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
];

export function compassPoint(deg) {
  const idx = Math.round(wrapDeg(deg) / 22.5) % 16;
  return COMPASS_POINTS[idx];
}

// Create the weather state for a mission. The mission supplies the base
// wind (windFromDeg / windKnots); everything else evolves from the seed.
export function createWeather(mission, seed = 7) {
  const rand = seededRandom(seed * 1013 + 17);
  const baseFrom = mission && mission.windFromDeg != null ? mission.windFromDeg : 320;
  const baseKnots = mission && mission.windKnots != null ? mission.windKnots : 8;
  return {
    phase: "breezy",
    phaseTimer: 34,
    phaseBlend: 1, // 0..1 ease into the current phase after a change
    fromDeg: baseFrom,
    knots: baseKnots,
    gustKnotsNow: 0,
    turbulence: WEATHER_PHASES.breezy.turbulence,
    visibilityKm: WEATHER_PHASES.breezy.visibilityKm,
    ceilingFt: WEATHER_PHASES.breezy.ceilingFt,
    baseFromDeg: baseFrom,
    baseKnots,
    rand,
    gustPhase: rand() * Math.PI * 2,
    veerPhase: rand() * Math.PI * 2,
    rainDrops: makeRainField(rand),
    lastChangeAt: 0,
    changes: 0,
  };
}

function makeRainField(rand) {
  const drops = [];
  for (let i = 0; i < 90; i++) {
    drops.push({
      x: rand(),
      y: rand(),
      len: 0.012 + rand() * 0.02,
      speed: 0.55 + rand() * 0.5,
      drift: (rand() - 0.5) * 0.08,
    });
  }
  return drops;
}

// Advance the weather by dt seconds. Called from the fixed-step loop so
// gusts and turbulence are frame-rate independent.
export function stepWeather(weather, dt, timeNow) {
  if (!weather) return weather;
  const spec = WEATHER_PHASES[weather.phase];
  weather.phaseTimer -= dt;
  weather.phaseBlend = clamp(weather.phaseBlend + dt / 6, 0, 1);

  if (weather.phaseTimer <= 0) {
    const options = spec.next;
    const pick = options[Math.floor(weather.rand() * options.length)];
    weather.phase = pick;
    const nextSpec = WEATHER_PHASES[pick];
    weather.phaseTimer =
      nextSpec.minSeconds +
      weather.rand() * (nextSpec.maxSeconds - nextSpec.minSeconds);
    weather.phaseBlend = 0;
    weather.lastChangeAt = timeNow;
    weather.changes += 1;
  }

  const active = WEATHER_PHASES[weather.phase];
  const blend = weather.phaseBlend;

  // Gusts: two detuned sines so the needle never looks metronomic.
  weather.gustPhase += dt * 0.9;
  weather.veerPhase += dt * 0.23;
  const gustWave =
    Math.sin(weather.gustPhase) * 0.62 +
    Math.sin(weather.gustPhase * 2.37 + 1.4) * 0.38;
  weather.gustKnotsNow = Math.max(0, gustWave) * active.gustKnots * blend;

  // Wind direction veers slowly around the mission base, more in a front.
  const veerAmp = weather.phase === "front" ? 26 : 11;
  const targetFrom = wrapDeg(
    weather.baseFromDeg + Math.sin(weather.veerPhase) * veerAmp,
  );
  weather.fromDeg = wrapDeg(
    lerpAngle(weather.fromDeg, targetFrom, clamp(dt * 0.35, 0, 1)),
  );

  const targetKnots =
    weather.baseKnots * active.windScale + weather.gustKnotsNow;
  weather.knots = lerp(weather.knots, targetKnots, clamp(dt * 0.8, 0, 1));
  weather.turbulence = lerp(
    weather.turbulence,
    active.turbulence * (0.75 + 0.25 * Math.abs(gustWave)),
    clamp(dt * 0.6, 0, 1),
  );
  weather.visibilityKm = lerp(
    weather.visibilityKm,
    active.visibilityKm,
    clamp(dt * 0.25, 0, 1),
  );
  weather.ceilingFt = lerp(
    weather.ceilingFt,
    active.ceilingFt,
    clamp(dt * 0.25, 0, 1),
  );

  // Rain only while a front is actually overhead.
  if (weather.phase === "front") {
    for (const drop of weather.rainDrops) {
      drop.y += drop.speed * dt;
      drop.x += drop.drift * dt + weather.knots * 0.0006 * dt;
      if (drop.y > 1.05) {
        drop.y = -0.05;
        drop.x = weather.rand();
      }
      if (drop.x > 1.05) drop.x -= 1.1;
      if (drop.x < -0.05) drop.x += 1.1;
    }
  }
  return weather;
}

function lerpAngle(a, b, t) {
  let diff = wrapDeg(b - a);
  if (diff > 180) diff -= 360;
  return a + diff * t;
}

// Headwind (+) / tailwind (-) component for a given aircraft heading.
export function headwindComponent(weather, headingDeg) {
  if (!weather) return 0;
  const rel = ((weather.fromDeg - headingDeg) * Math.PI) / 180;
  return weather.knots * Math.cos(rel);
}

// Crosswind component, signed: positive pushes the nose right of track.
export function crosswindComponent(weather, headingDeg) {
  if (!weather) return 0;
  const rel = ((weather.fromDeg - headingDeg) * Math.PI) / 180;
  return weather.knots * Math.sin(rel);
}

// Crab angle a pilot would hold to track straight, in degrees.
export function crabAngleDeg(weather, headingDeg, speedKnots) {
  if (!weather || speedKnots < 20) return 0;
  const cross = crosswindComponent(weather, headingDeg);
  return (Math.asin(clamp(cross / speedKnots, -0.6, 0.6)) * 180) / Math.PI;
}

// One-line METAR-flavoured readout, e.g. "WIND 320/12G19 KT · VIS 18KM".
export function metarLine(weather) {
  if (!weather) return "WIND ---/-- KT";
  const dir = String(Math.round(wrapDeg(weather.fromDeg)) || 360).padStart(3, "0");
  const steady = Math.round(weather.knots - weather.gustKnotsNow * 0.4);
  const gust = Math.round(weather.knots + weather.gustKnotsNow * 0.6);
  const gustPart = gust > steady + 2 ? `G${gust}` : "";
  const vis = Math.round(weather.visibilityKm);
  return `${dir}/${steady}${gustPart} KT · VIS ${vis}KM`;
}

export function weatherAdvice(weather, headingDeg, speedKnots) {
  if (!weather) return "";
  const cross = Math.abs(crosswindComponent(weather, headingDeg));
  const head = headwindComponent(weather, headingDeg);
  if (weather.phase === "front" && cross > 9) return "Strong crosswind — crab into it, land firm";
  if (head < -6) return "Tailwind pushing you — watch groundspeed on final";
  if (head > 9) return "Healthy headwind — short landing roll today";
  if (weather.turbulence > 0.55) return "Rough air — ease off the pitch, ride it out";
  if (speedKnots < 78 && weather.gustKnotsNow > 5) return "Gusty at low speed — keep a margin over stall";
  return "Conditions fair for the courier run";
}

// Draw the weather chip: phase label, wind arrow relative to heading,
// METAR line, and a tiny windsock that streams with the gust strength.
// Positioned top-centre-right so it never covers the ring guide.
export function drawWeatherChip(ctx, state, viewW) {
  const weather = state.weather;
  if (!weather || state.screen === "title") return;
  const plane = state.plane || {};
  const heading = plane.headingDeg != null ? plane.headingDeg : 0;
  const w = 252;
  const h = 64;
  // Clear sky right of the altitude tape, below the mission card: the
  // top-right corner already belongs to throttle/fuel/hull/gear.
  const x = Math.min(272, viewW - w - 18);
  const y = 198;

  ctx.save();
  ctx.fillStyle = "rgba(10, 22, 38, 0.62)";
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(150, 200, 255, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Wind arrow: points where the wind blows TO, relative to the nose.
  const relRad = (((weather.fromDeg + 180 - heading) * Math.PI) / 180);
  const cx = x + 30;
  const cy = y + 32;
  ctx.strokeStyle = "rgba(170, 220, 255, 0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.stroke();
  const ax = cx + Math.sin(relRad) * 13;
  const ay = cy - Math.cos(relRad) * 13;
  ctx.beginPath();
  ctx.moveTo(cx - Math.sin(relRad) * 9, cy + Math.cos(relRad) * 9);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = "#ffd479";
  ctx.beginPath();
  ctx.arc(ax, ay, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(220, 238, 255, 0.85)";
  ctx.font = "600 9px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("WIND", cx, cy + 27);

  ctx.textAlign = "left";
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "700 13px system-ui, sans-serif";
  const spec = WEATHER_PHASES[weather.phase];
  ctx.fillText(`${spec.label} · ${compassPoint(weather.fromDeg)} ${Math.round(weather.knots)}KT`, x + 58, y + 22);
  ctx.font = "500 10.5px ui-monospace, monospace";
  ctx.fillStyle = "rgba(190, 220, 250, 0.92)";
  ctx.fillText(metarLine(weather), x + 58, y + 39);
  ctx.font = "500 10.5px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255, 212, 121, 0.95)";
  const advice = weatherAdvice(weather, heading, plane.speed || 0);
  ctx.fillText(trimToWidth(ctx, advice, w - 66), x + 58, y + 55);

  drawWindsock(ctx, x + w - 34, y + 14, weather);
  ctx.restore();
}

function drawWindsock(ctx, x, y, weather) {
  const strength = clamp(weather.knots / 26, 0.15, 1);
  const droop = (1 - strength) * 0.85;
  const len = 26;
  const flutter = Math.sin(weather.gustPhase * 3.1) * 2.2 * strength;
  ctx.save();
  ctx.strokeStyle = "rgba(230, 240, 255, 0.8)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y + 16);
  ctx.lineTo(x, y);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const t0 = i / 4;
    const t1 = (i + 1) / 4;
    const x0 = x + Math.cos(droop) * len * t0;
    const y0 = y + Math.sin(droop) * len * t0 + flutter * t0 * t0;
    const x1 = x + Math.cos(droop) * len * t1;
    const y1 = y + Math.sin(droop) * len * t1 + flutter * t1 * t1;
    ctx.strokeStyle = i % 2 === 0 ? "#ff8a4c" : "#f4f7fb";
    ctx.lineWidth = 5 - i * 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

// Rain streaks across the whole frame while a front passes. Alpha scales
// with phase blend so the front arrives and leaves gradually.
export function drawRain(ctx, state, viewW, viewH) {
  const weather = state.weather;
  if (!weather || weather.phase !== "front" || state.screen === "title") return;
  const alpha = 0.16 + 0.3 * weather.phaseBlend;
  ctx.save();
  ctx.strokeStyle = `rgba(180, 215, 255, ${alpha})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  const slant = clamp(weather.knots / 60, 0.1, 0.5);
  for (const drop of weather.rainDrops) {
    const x = drop.x * viewW;
    const y = drop.y * viewH;
    ctx.moveTo(x, y);
    ctx.lineTo(x + drop.len * viewH * slant, y + drop.len * viewH);
  }
  ctx.stroke();
  ctx.restore();
}

function trimToWidth(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 4 && ctx.measureText(out + "…").width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + "…";
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
