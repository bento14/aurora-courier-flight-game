// scoring.js — the courier ledger: where every point came from.
//
// One job: turn a flight into an itemised score breakdown a pilot can
// argue with. Ring threading, clean-centre combos, thermal time, fuel
// economy, hull care and the landing itself each earn their own line, so
// the debrief screen shows WHY the grade landed where it did instead of
// one opaque number. The live HUD keeps using the headline score; this
// module only observes and itemises.

import { clamp } from "./config.js";

export const SCORE_LINES = [
  { key: "rings", label: "Rings threaded", perUnit: 250, unit: "ring" },
  { key: "cleanCentres", label: "Clean-centre passes", perUnit: 140, unit: "pass" },
  { key: "bestCombo", label: "Best combo streak", perUnit: 90, unit: "streak" },
  { key: "thermalSeconds", label: "Thermal lift ridden", perUnit: 6, unit: "sec" },
  { key: "fuelSaved", label: "Fuel brought home", perUnit: 4, unit: "%" },
  { key: "hullKept", label: "Hull kept intact", perUnit: 3, unit: "%" },
  { key: "landing", label: "Landing at Skyport", perUnit: 600, unit: "landing" },
  { key: "weatherBonus", label: "Weather flown through", perUnit: 120, unit: "front" },
];

export function createLedger() {
  return {
    rings: 0,
    cleanCentres: 0,
    bestCombo: 0,
    thermalSeconds: 0,
    frontsWeathered: 0,
    seenRing: 0,
    seenCombo: 0,
    seenPhase: null,
    landed: false,
    startedAt: null,
    finishedAt: null,
  };
}

// Observe one fixed step. Counts events by diffing, exactly like the radio
// log, so the ledger can never disagree with the flight itself.
export function observeFlight(ledger, state, dt) {
  if (!ledger || !state) return;
  if (ledger.startedAt === null && state.screen === "flight") {
    ledger.startedAt = state.time || 0;
  }
  const active = state.activeRing || 0;
  if (active > ledger.seenRing) {
    ledger.rings += active - ledger.seenRing;
    if ((state.combo || 0) >= 1) ledger.cleanCentres += 1;
    ledger.seenRing = active;
  }
  const combo = state.combo || 0;
  if (combo > ledger.bestCombo) ledger.bestCombo = combo;
  if (state.bestCombo != null && state.bestCombo > ledger.bestCombo) {
    ledger.bestCombo = state.bestCombo;
  }
  if (state.inThermal && state.screen === "flight") {
    ledger.thermalSeconds += dt;
  }
  const phase = state.weather ? state.weather.phase : null;
  if (phase === "front" && ledger.seenPhase !== "front" && state.screen === "flight") {
    ledger.frontsWeathered += 1;
  }
  if (phase) ledger.seenPhase = phase;
  if (state.screen === "landed" && !ledger.landed) {
    ledger.landed = true;
    ledger.finishedAt = state.time || 0;
  }
}

// Build the itemised rows for display. Fuel/hull lines only settle once
// the flight ends, so mid-flight they show as projected values.
export function breakdownRows(ledger, state) {
  const fuel = state && state.fuel != null ? Math.round(state.fuel) : 0;
  const hull = state && state.hull != null ? Math.round(state.hull) : 0;
  const values = {
    rings: ledger.rings,
    cleanCentres: ledger.cleanCentres,
    bestCombo: ledger.bestCombo,
    thermalSeconds: Math.round(ledger.thermalSeconds),
    fuelSaved: fuel,
    hullKept: hull,
    landing: ledger.landed ? 1 : 0,
    weatherBonus: ledger.frontsWeathered,
  };
  return SCORE_LINES.map((line) => {
    const count = values[line.key] || 0;
    return {
      key: line.key,
      label: line.label,
      detail:
        count > 0
          ? line.unit === "%"
            ? `${count}%`
            : `${count} ${line.unit}${count === 1 ? "" : "s"}`
          : "—",
      points: count * line.perUnit,
      count,
    };
  });
}

export function ledgerTotal(ledger, state) {
  return breakdownRows(ledger, state).reduce((sum, row) => sum + row.points, 0);
}

// Efficiency read-outs for the debrief: points per minute, clean-pass
// rate, and a one-word verdict a courier dispatcher would actually use.
export function flightVerdict(ledger, state) {
  const rows = breakdownRows(ledger, state);
  const total = rows.reduce((sum, row) => sum + row.points, 0);
  const minutes =
    ledger.startedAt !== null
      ? Math.max(0.25, ((ledger.finishedAt ?? state.time ?? 0) - ledger.startedAt) / 60)
      : 1;
  const cleanRate =
    ledger.rings > 0 ? ledger.cleanCentres / ledger.rings : 0;
  let word = "ROUTE FLOWN";
  if (!ledger.landed && state.screen === "crashed") word = "PARCEL LOST";
  else if (cleanRate >= 0.75 && ledger.bestCombo >= 3) word = "SKYPORT ACE";
  else if (cleanRate >= 0.5) word = "SHARP COURIER";
  else if (ledger.landed) word = "DELIVERED SAFE";
  else if (ledger.rings > 0) word = "STILL AIRBORNE";
  return {
    total,
    pointsPerMinute: Math.round(total / minutes),
    cleanRatePct: Math.round(cleanRate * 100),
    minutes: Math.round(minutes * 10) / 10,
    word,
  };
}

// Personal-best comparison against the stored best, phrased plainly.
export function bestDeltaLine(ledger, state) {
  const total = ledgerTotal(ledger, state);
  const best = state && state.best != null ? state.best : null;
  if (best === null || best === 0) return "First logged run on this route";
  const diff = total - best;
  if (diff > 0) return `New personal best by ${diff.toLocaleString()} pts`;
  if (diff === 0) return "Matches your personal best exactly";
  return `${Math.abs(diff).toLocaleString()} pts short of your best`;
}

// Draw the ledger panel on the debrief screens (landed / crashed), right
// side, so it sits beside the existing debrief card instead of over it.
export function drawLedger(ctx, state, viewW, viewH) {
  const ledger = state.ledger;
  if (!ledger) return;
  if (state.screen !== "landed" && state.screen !== "crashed") return;
  const rows = breakdownRows(ledger, state);
  const verdict = flightVerdict(ledger, state);

  const w = 308;
  const rowH = 23;
  const h = 96 + rows.length * rowH + 58;
  const x = viewW - w - 26;
  const y = Math.max(70, (viewH - h) / 2);

  ctx.save();
  ctx.fillStyle = "rgba(9, 20, 36, 0.82)";
  roundRectPath(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 212, 121, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd479";
  ctx.font = "700 13px ui-monospace, monospace";
  ctx.fillText("COURIER LEDGER", x + 18, y + 30);
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText(verdict.word, x + 18, y + 58);
  ctx.font = "600 11.5px system-ui, sans-serif";
  ctx.fillStyle = "rgba(190, 220, 250, 0.9)";
  ctx.fillText(
    `${verdict.minutes} min · ${verdict.cleanRatePct}% clean · ${verdict.pointsPerMinute} pts/min`,
    x + 18,
    y + 76,
  );

  let rowY = y + 104;
  for (const row of rows) {
    const earned = row.points > 0;
    ctx.font = "600 12.5px system-ui, sans-serif";
    ctx.fillStyle = earned ? "rgba(238, 246, 255, 0.96)" : "rgba(160, 185, 215, 0.55)";
    ctx.textAlign = "left";
    ctx.fillText(row.label, x + 18, rowY);
    ctx.font = "500 11px ui-monospace, monospace";
    ctx.fillStyle = "rgba(170, 205, 240, 0.8)";
    ctx.fillText(row.detail, x + 196, rowY);
    ctx.textAlign = "right";
    ctx.font = "700 12.5px ui-monospace, monospace";
    ctx.fillStyle = earned ? "#8fe3b0" : "rgba(160, 185, 215, 0.55)";
    ctx.fillText(earned ? `+${row.points}` : "0", x + w - 18, rowY);
    rowY += rowH;
  }

  ctx.strokeStyle = "rgba(150, 200, 255, 0.3)";
  ctx.beginPath();
  ctx.moveTo(x + 18, rowY + 2);
  ctx.lineTo(x + w - 18, rowY + 2);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillText("Ledger total", x + 18, rowY + 26);
  ctx.textAlign = "right";
  ctx.font = "800 17px ui-monospace, monospace";
  ctx.fillStyle = "#ffd479";
  ctx.fillText(verdict.total.toLocaleString(), x + w - 18, rowY + 26);

  ctx.textAlign = "left";
  ctx.font = "600 11.5px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255, 212, 121, 0.92)";
  ctx.fillText(bestDeltaLine(ledger, state), x + 18, rowY + 46);
  ctx.restore();
}

// Compact live strip for the flight HUD: ledger total so far plus the
// clean-pass rate, bottom-right, small enough to never fight the rings.
export function drawLedgerStrip(ctx, state, viewW, viewH) {
  const ledger = state.ledger;
  if (!ledger || state.screen !== "flight") return;
  const total = ledgerTotal(ledger, state);
  const cleanRate =
    ledger.rings > 0 ? Math.round((ledger.cleanCentres / ledger.rings) * 100) : 0;
  const text = `LEDGER ${total.toLocaleString()} · CLEAN ${cleanRate}%`;
  ctx.save();
  ctx.font = "700 11.5px ui-monospace, monospace";
  const w = ctx.measureText(text).width + 26;
  const x = viewW - w - 18;
  const y = viewH - 44;
  ctx.fillStyle = "rgba(10, 22, 38, 0.58)";
  roundRectPath(ctx, x, y, w, 28, 9);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 212, 121, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 228, 170, 0.97)";
  ctx.textAlign = "center";
  ctx.fillText(text, x + w / 2, y + 18);
  ctx.restore();
}

export function ledgerShare(ledger, state) {
  const rows = breakdownRows(ledger, state);
  const total = Math.max(1, rows.reduce((sum, row) => sum + row.points, 0));
  return rows.map((row) => ({
    key: row.key,
    label: row.label,
    sharePct: Math.round(clamp(row.points / total, 0, 1) * 100),
  }));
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
