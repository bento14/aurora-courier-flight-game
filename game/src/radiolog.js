// radiolog.js — co-pilot callouts and the tower radio log.
//
// One job: give the courier run a voice. A small event watcher diffs the
// flight state once per fixed step (ring threaded, combo climbing, fuel
// low, gear forgotten on final, thermal found, weather turning) and turns
// each change into a short callout from "Mira" in the right seat or from
// Skyport Tower. Lines queue, fade, and never repeat the same warning
// twice in a row — the log reads like a crew, not a klaxon.

import { clamp } from "./config.js";

const MAX_LINES = 4;
const LINE_LIFETIME = 7.5; // seconds before a line starts fading
const FADE_SECONDS = 1.6;

const PHRASES = {
  ringClean: [
    "Dead centre. The parcel barely felt that one.",
    "Threaded it clean — that's the courier line.",
    "Centre punch. Tower saw that, nice.",
  ],
  ringEdge: [
    "Clipped the edge, still counts. Centre it next time.",
    "Through, but scruffy. The guide ring is your friend.",
    "Edge pass — combo's gone, pride intact.",
  ],
  comboHot: [
    "Combo's cooking. Keep the nose honest.",
    "Streak alive — don't go chasing it into a peak.",
    "That's a run. Smooth hands, same again.",
  ],
  thermal: [
    "Thermal! Ride it, save the fuel.",
    "Lift under the wing — climb's free here.",
    "There's the valley breathing. Take the height.",
  ],
  lowFuel: [
    "Fuel's getting chatty. Plan the landing, not the tour.",
    "Tank says hurry. Skyport's the priority now.",
  ],
  gearReminder: [
    "Gear's still up and the runway's close. Just saying.",
    "Final approach, wheels tucked away — bold choice.",
  ],
  stallRisk: [
    "Speed's bleeding off. Nose down or throttle up.",
    "That's stall country. Give her some airspeed.",
  ],
  frontArriving: [
    "Tower: front's on the ridge, expect gusts on final.",
    "Weather's turning. Crosswind's building, crab it in.",
  ],
  clearing: [
    "Front's passed. Sky's washing clean behind it.",
    "Tower: conditions improving, wind easing off.",
  ],
  halfway: [
    "Half the rings gone. Parcel's still smiling.",
    "Mid-run check: hull good, spirits better.",
  ],
  finalRing: [
    "Last ring, then it's runway 36 and tea.",
    "One ring between us and home.",
  ],
  landed: [
    "Tower: Aurora Courier, welcome home. Parcel intact.",
    "Down and rolling. Somebody sign for this thing.",
  ],
};

export function createRadioLog() {
  return {
    lines: [], // { speaker, text, bornAt, tone }
    seen: {
      activeRing: 0,
      combo: 0,
      inThermal: false,
      fuelWarned: false,
      gearWarned: false,
      stallWarnedAt: -99,
      weatherPhase: null,
      halfwaySaid: false,
      finalSaid: false,
      landedSaid: false,
    },
    phraseCursor: {},
    totalCallouts: 0,
  };
}

function nextPhrase(log, key) {
  const bank = PHRASES[key];
  if (!bank || bank.length === 0) return "";
  const cursor = log.phraseCursor[key] || 0;
  log.phraseCursor[key] = cursor + 1;
  return bank[cursor % bank.length];
}

export function pushCallout(log, speaker, text, tone, timeNow) {
  if (!log || !text) return;
  const last = log.lines[log.lines.length - 1];
  if (last && last.text === text) return; // never stutter the same line
  log.lines.push({ speaker, text, bornAt: timeNow, tone: tone || "info" });
  if (log.lines.length > MAX_LINES) log.lines.shift();
  log.totalCallouts += 1;
}

// Diff the flight state and speak when something meaningful changed.
// Pure observation: this never mutates flight state, only the log.
export function watchFlight(log, state) {
  if (!log || !state || state.screen === "title") return;
  const seen = log.seen;
  const now = state.time || 0;
  const plane = state.plane || {};
  const ringsTotal = state.rings ? state.rings.length : 0;
  const active = state.activeRing || 0;

  if (active > seen.activeRing) {
    const combo = state.combo || 0;
    if (combo >= 2) {
      pushCallout(log, "MIRA", nextPhrase(log, "ringClean"), "good", now);
      if (combo >= 3) {
        pushCallout(log, "MIRA", nextPhrase(log, "comboHot"), "good", now);
      }
    } else if (combo === 0 && active > 1) {
      pushCallout(log, "MIRA", nextPhrase(log, "ringEdge"), "warn", now);
    } else {
      pushCallout(log, "MIRA", nextPhrase(log, "ringClean"), "good", now);
    }
    seen.activeRing = active;
  }

  if (!seen.halfwaySaid && ringsTotal > 2 && active >= Math.ceil(ringsTotal / 2)) {
    seen.halfwaySaid = true;
    pushCallout(log, "MIRA", nextPhrase(log, "halfway"), "info", now);
  }
  if (!seen.finalSaid && ringsTotal > 1 && active === ringsTotal - 1) {
    seen.finalSaid = true;
    pushCallout(log, "TOWER", nextPhrase(log, "finalRing"), "info", now);
  }

  if (state.inThermal && !seen.inThermal) {
    pushCallout(log, "MIRA", nextPhrase(log, "thermal"), "good", now);
  }
  seen.inThermal = Boolean(state.inThermal);

  if (!seen.fuelWarned && state.fuel != null && state.fuel < 22 && state.screen === "flight") {
    seen.fuelWarned = true;
    pushCallout(log, "MIRA", nextPhrase(log, "lowFuel"), "warn", now);
  }

  const lowAndSlow =
    state.screen === "flight" &&
    plane.alt != null && plane.alt < 900 &&
    plane.gearDown === false &&
    active >= Math.max(0, ringsTotal - 1);
  if (lowAndSlow && !seen.gearWarned) {
    seen.gearWarned = true;
    pushCallout(log, "MIRA", nextPhrase(log, "gearReminder"), "warn", now);
  }
  if (plane.gearDown) seen.gearWarned = false;

  const speed = plane.speed != null ? plane.speed : 999;
  if (
    state.screen === "flight" &&
    speed < 70 &&
    !plane.onGround &&
    now - seen.stallWarnedAt > 9
  ) {
    seen.stallWarnedAt = now;
    pushCallout(log, "MIRA", nextPhrase(log, "stallRisk"), "warn", now);
  }

  const phase = state.weather ? state.weather.phase : null;
  if (phase && seen.weatherPhase && phase !== seen.weatherPhase) {
    if (phase === "front") {
      pushCallout(log, "TOWER", nextPhrase(log, "frontArriving"), "warn", now);
    } else if (phase === "clearing") {
      pushCallout(log, "TOWER", nextPhrase(log, "clearing"), "info", now);
    }
  }
  if (phase) seen.weatherPhase = phase;

  if (state.screen === "landed" && !seen.landedSaid) {
    seen.landedSaid = true;
    pushCallout(log, "TOWER", nextPhrase(log, "landed"), "good", now);
  }

  // Age out old lines.
  log.lines = log.lines.filter(
    (line) => now - line.bornAt < LINE_LIFETIME + FADE_SECONDS,
  );
}

// Draw the log bottom-left: speaker tag in colour, text beside it, newest
// at the bottom, fading with age. Kept clear of the centre guide ring.
export function drawRadioLog(ctx, state, viewH) {
  const log = state.radioLog;
  if (!log || log.lines.length === 0 || state.screen === "title") return;
  const now = state.time || 0;
  const x = 18;
  const lineH = 21;
  const baseY = viewH - 118;

  ctx.save();
  ctx.font = "600 12.5px system-ui, sans-serif";
  const widths = log.lines.map(
    (line) => 62 + ctx.measureText(line.text).width + 18,
  );
  const panelW = Math.min(560, Math.max(...widths));
  const panelH = log.lines.length * lineH + 14;
  const panelY = baseY - panelH + lineH;

  ctx.fillStyle = "rgba(8, 18, 32, 0.55)";
  roundRectPath(ctx, x - 8, panelY - 8, panelW, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(150, 200, 255, 0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();

  log.lines.forEach((line, i) => {
    const age = now - line.bornAt;
    const alpha =
      age < LINE_LIFETIME
        ? 1
        : clamp(1 - (age - LINE_LIFETIME) / FADE_SECONDS, 0, 1);
    const y = panelY + 12 + i * lineH;
    ctx.globalAlpha = alpha;
    ctx.fillStyle =
      line.tone === "warn"
        ? "#ffb35c"
        : line.tone === "good"
          ? "#8fe3b0"
          : "#9fd0ff";
    ctx.font = "700 11px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(line.speaker, x, y);
    ctx.fillStyle = "rgba(238, 246, 255, 0.96)";
    ctx.font = "600 12.5px system-ui, sans-serif";
    ctx.fillText(line.text, x + 62, y);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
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
