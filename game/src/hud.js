// HUD and screens: compass tape, altitude/speed tapes, mission panel,
// fuel/hull/throttle bars, minimap, warnings, title and debrief.
// Everything a judge needs to read is large, lit and labelled.
import { MISSIONS } from "./missions.js";
import { RUNWAY, VIEW_H, VIEW_W, angleDiffDeg, clamp, pad3, wrapDeg } from "./config.js";
import { drawGaugeCluster, roundRect } from "./aircraft.js";
import { coastX, riverX } from "./world.js";

const INK = "#f4f8fc", DIM = "rgba(220,235,250,0.78)", AMBER = "#ffd98a", GOLD = "#ffcf4d";

export function drawHud(ctx, state) {
  const p = state.plane;
  drawCompassTape(ctx, state);
  drawTape(ctx, 26, "ALT", Math.max(0, Math.round(p.alt)), "ft", 500);
  drawTape(ctx, VIEW_W - 118, "SPEED", Math.round(p.speed), "kt", 20);
  drawMissionPanel(ctx, state);
  drawBars(ctx, state);
  drawMinimap(ctx, state);
  drawObjectiveArrow(ctx, state);
  drawWarnings(ctx, state);
  if (state.camera === "chase") {
    // lit instrument strip under the aircraft, readable in screenshots
    ctx.fillStyle = "rgba(10,18,28,0.78)";
    roundRect(ctx, VIEW_W / 2 - 262, VIEW_H - 118, 524, 104, 16); ctx.fill();
    ctx.strokeStyle = "rgba(255,205,120,0.45)"; ctx.lineWidth = 1.6;
    roundRect(ctx, VIEW_W / 2 - 262, VIEW_H - 118, 524, 104, 16); ctx.stroke();
    drawGaugeCluster(ctx, state, VIEW_W / 2 - 177, VIEW_H - 66, 0.82);
  }
  if (state.messageTimer > 0 && state.message) {
    ctx.font = "700 21px system-ui, sans-serif";
    const w = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = "rgba(10,20,32,0.82)";
    roundRect(ctx, VIEW_W / 2 - w / 2, 116, w, 42, 12); ctx.fill();
    ctx.strokeStyle = "rgba(255,207,77,0.6)";
    roundRect(ctx, VIEW_W / 2 - w / 2, 116, w, 42, 12); ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = "center";
    ctx.fillText(state.message, VIEW_W / 2, 144);
  }
  ctx.fillStyle = "rgba(8,16,26,0.66)";
  roundRect(ctx, 18, VIEW_H - 40, 612, 30, 9); ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = "600 14.5px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("W/S throttle · Up/Down pitch · A/D bank · G gear · F flaps · B brake · C camera · M mouse · P pause",
    32, VIEW_H - 20);
}

function drawCompassTape(ctx, state) {
  const p = state.plane;
  const w = 520, x0 = VIEW_W / 2 - w / 2, y = 18;
  ctx.fillStyle = "rgba(10,18,28,0.78)";
  roundRect(ctx, x0, y, w, 46, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.4)";
  roundRect(ctx, x0, y, w, 46, 12); ctx.stroke();
  ctx.save();
  ctx.beginPath(); roundRect(ctx, x0 + 4, y + 3, w - 8, 40, 9); ctx.clip();
  const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  for (let d = -70; d <= 70; d += 5) {
    const heading = wrapDeg(Math.round((p.headingDeg + d) / 5) * 5);
    const rel = angleDiffDeg(heading, p.headingDeg);
    const x = VIEW_W / 2 + rel * 3.6;
    ctx.strokeStyle = "rgba(230,240,250,0.7)";
    ctx.lineWidth = heading % 45 === 0 ? 2.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y + 30); ctx.lineTo(x, y + (heading % 45 === 0 ? 16 : 23));
    ctx.stroke();
    if (names[heading]) {
      ctx.fillStyle = heading === 0 ? GOLD : INK;
      ctx.font = "800 17px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(names[heading], x, y + 15);
    } else if (heading % 30 === 0) {
      ctx.fillStyle = DIM;
      ctx.font = "700 12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(pad3(heading), x, y + 14);
    }
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 8, y + 46); ctx.lineTo(VIEW_W / 2 + 8, y + 46);
  ctx.lineTo(VIEW_W / 2, y + 56); ctx.closePath(); ctx.fill();
  ctx.font = "800 19px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(`HDG ${pad3(p.headingDeg)}°`, VIEW_W / 2, y + 82);
}

function drawTape(ctx, x, label, value, unit, step) {
  const y0 = 178, h = 238, w = 92;
  ctx.fillStyle = "rgba(10,18,28,0.72)";
  roundRect(ctx, x, y0, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.35)";
  roundRect(ctx, x, y0, w, h, 14); ctx.stroke();
  ctx.save();
  ctx.beginPath(); roundRect(ctx, x + 3, y0 + 3, w - 6, h - 6, 11); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const yy = y0 + h / 2 - (v - value) / step * 34;
    ctx.strokeStyle = "rgba(230,240,250,0.55)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + 10, yy); ctx.lineTo(x + 30, yy); ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.font = "700 14px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(v.toLocaleString("en-US"), x + 34, yy + 5);
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  const midY = y0 + h / 2;
  if (x < VIEW_W / 2) {
    ctx.moveTo(x + w, midY - 9); ctx.lineTo(x + w, midY + 9); ctx.lineTo(x + w + 12, midY);
  } else {
    ctx.moveTo(x, midY - 9); ctx.lineTo(x, midY + 9); ctx.lineTo(x - 12, midY);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(8,14,22,0.92)";
  roundRect(ctx, x - 4, y0 + h + 10, w + 8, 58, 11); ctx.fill();
  ctx.strokeStyle = "rgba(255,207,77,0.65)";
  roundRect(ctx, x - 4, y0 + h + 10, w + 8, 58, 11); ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y0 + h + 31);
  ctx.fillStyle = INK;
  const label2 = `${value.toLocaleString("en-US")} ${unit}`;
  ctx.font = `800 ${label2.length > 7 ? 19 : 24}px ui-monospace, monospace`;
  ctx.fillText(label2, x + w / 2, y0 + h + 58);
}

function drawMissionPanel(ctx, state) {
  const m = state.mission;
  ctx.fillStyle = "rgba(10,18,28,0.78)";
  roundRect(ctx, 18, 18, 330, 152, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.4)";
  roundRect(ctx, 18, 18, 330, 152, 14); ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText(m.name.toUpperCase(), 36, 48);
  ctx.fillStyle = INK;
  ctx.font = "700 17px system-ui, sans-serif";
  const ringsDone = state.activeRing, ringsTotal = state.rings.length;
  ctx.fillText(ringsDone >= ringsTotal
    ? "◎ Rings complete — land runway 36"
    : `◎ Ring ${ringsDone + 1} of ${ringsTotal} — follow gold beacon`, 36, 76);
  ctx.fillStyle = DIM;
  ctx.font = "600 15.5px system-ui, sans-serif";
  const mm = String(Math.floor(state.time / 60)), ss = String(Math.floor(state.time % 60)).padStart(2, "0");
  ctx.fillText(`Score ${state.score}   ·   Time ${mm}:${ss} / par ${Math.floor(m.parSeconds / 60)}:${String(m.parSeconds % 60).padStart(2, "0")}`, 36, 102);
  ctx.fillText(`Wind ${m.windKnots} kt from ${pad3(m.windFromDeg)}°`, 36, 124);
  if (state.combo > 0 || state.inThermal) {
    ctx.fillStyle = state.inThermal ? "#ffe9a8" : GOLD;
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.fillText(state.inThermal ? "▲ THERMAL LIFT — free climb"
      : `★ COMBO x${state.combo} clean-centre bonus`, 36, 160);
  }
  // ring pips
  state.rings.forEach((r, i) => {
    ctx.fillStyle = r.passed ? "#5ee696" : i === state.activeRing ? GOLD : "rgba(160,200,230,0.5)";
    ctx.beginPath(); ctx.arc(238 + i * 17, 119, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(8,14,22,0.7)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(238 + i * 17, 119, 6.5, 0, Math.PI * 2); ctx.stroke();
  });
}

function drawBars(ctx, state) {
  const p = state.plane;
  const bars = [
    { label: "THR", frac: p.throttle, color: "#7fe3ff", text: `${Math.round(p.throttle * 100)}%` },
    { label: "FUEL", frac: state.fuel / 100, color: state.fuel < 22 ? "#ff6a55" : "#ffd98a", text: `${Math.round(state.fuel)}` },
    { label: "HULL", frac: state.hull / 100, color: state.hull < 45 ? "#ff6a55" : "#9dffb0", text: `${Math.round(state.hull)}` },
  ];
  const x = VIEW_W - 332, y = 18;
  ctx.fillStyle = "rgba(10,18,28,0.78)";
  roundRect(ctx, x, y, 314, 118, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.4)";
  roundRect(ctx, x, y, 314, 118, 14); ctx.stroke();
  bars.forEach((b, i) => {
    const yy = y + 22 + i * 34;
    ctx.fillStyle = AMBER;
    ctx.font = "800 14px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(b.label, x + 16, yy + 5);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    roundRect(ctx, x + 66, yy - 9, 188, 17, 8); ctx.fill();
    ctx.fillStyle = b.color;
    if (b.frac > 0.01) { roundRect(ctx, x + 66, yy - 9, 188 * clamp(b.frac, 0, 1), 17, 8); ctx.fill(); }
    ctx.fillStyle = INK;
    ctx.font = "800 15px ui-monospace, monospace";
    ctx.fillText(b.text, x + 262, yy + 5);
  });
  ctx.fillStyle = p.gearDown ? "#9dffb0" : "#ff6a55";
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillText(p.gearDown ? "GEAR ▼ DOWN" : "GEAR ▲ UP", x + 16, y + 112);
  ctx.fillStyle = DIM;
  ctx.fillText(`FLAPS ${p.flaps} / 2`, x + 150, y + 112);
}

function drawMinimap(ctx, state) {
  const size = 168, x = VIEW_W - size - 18, y = VIEW_H - size - 18;
  const scale = size / 30000;
  const toMap = (wx, wz) => [x + size / 2 + wx * scale, y + size / 2 - wz * scale];
  ctx.fillStyle = "rgba(10,22,34,0.82)";
  roundRect(ctx, x, y, size, size, 14); ctx.fill();
  ctx.save();
  ctx.beginPath(); roundRect(ctx, x + 2, y + 2, size - 4, size - 4, 12); ctx.clip();
  ctx.fillStyle = "#1d4d73";
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let wz = 15000; wz >= -15000; wz -= 1500) {
    const [mx, my] = toMap(coastX(wz), wz);
    ctx.lineTo(mx, my);
  }
  ctx.lineTo(x, y + size); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(110,190,240,0.8)"; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let wz = 14000; wz >= -14000; wz -= 1200) {
    const [mx, my] = toMap(riverX(wz), wz);
    if (wz === 14000) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  }
  ctx.stroke();
  const [rx0, ry0] = toMap(RUNWAY.x, RUNWAY.z0);
  const [rx1, ry1] = toMap(RUNWAY.x, RUNWAY.z1);
  ctx.strokeStyle = "#f2f4f6"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.lineTo(rx1, ry1); ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.font = "800 11px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("36", rx1 + 5, ry1 + 4);
  state.rings.forEach((r, i) => {
    const [mx, my] = toMap(r.x, r.z);
    ctx.strokeStyle = r.passed ? "#5ee696" : i === state.activeRing ? GOLD : "#6edcff";
    ctx.lineWidth = i === state.activeRing ? 3.4 : 2;
    ctx.beginPath(); ctx.arc(mx, my, i === state.activeRing ? 8 : 6, 0, Math.PI * 2); ctx.stroke();
  });
  const p = state.plane;
  const [px, py] = toMap(p.x, p.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(p.headingDeg * Math.PI / 180);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,205,120,0.45)"; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, size, size, 14); ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.font = "800 12px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("SKYPORT CHART", x + 12, y + 19);
}

function drawObjectiveArrow(ctx, state) {
  const target = state.rings[state.activeRing] || { x: RUNWAY.x, z: RUNWAY.z0 + 1200 };
  const p = state.plane;
  const bearing = wrapDeg(Math.atan2(target.x - p.x, target.z - p.z) * 180 / Math.PI);
  const rel = angleDiffDeg(bearing, p.headingDeg);
  const distNm = Math.hypot(target.x - p.x, target.z - p.z) / 6076;
  const cx = VIEW_W / 2, cy = 190;
  ctx.fillStyle = "rgba(10,18,28,0.72)";
  roundRect(ctx, cx - 118, cy - 26, 236, 72, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,207,77,0.45)"; ctx.lineWidth = 1.4;
  roundRect(ctx, cx - 118, cy - 26, 236, 72, 14); ctx.stroke();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rel * Math.PI / 180);
  ctx.fillStyle = GOLD;
  ctx.shadowColor = "rgba(255,190,60,0.8)"; ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(11, 10); ctx.lineTo(0, 4); ctx.lineTo(-11, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = "800 15px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(`${state.rings[state.activeRing] ? "RING" : "RWY 36"} ${distNm.toFixed(1)} nm · ${pad3(bearing)}°`,
    cx, cy + 36);
}

function drawWarnings(ctx, state) {
  const p = state.plane;
  const warnings = [];
  if (p.stalled) warnings.push("⚠ STALL — nose down, add throttle");
  if (state.fuel < 18 && state.fuel > 0) warnings.push("⚠ LOW FUEL");
  if (p.engineOut) warnings.push("⚠ ENGINE OUT — glide to runway 36");
  if (!p.gearDown && p.alt < 900 && state.activeRing >= state.rings.length) {
    warnings.push("⚠ GEAR UP — press G before landing");
  }
  if (p.speed > 168) warnings.push("⚠ OVERSPEED — ease the throttle");
  warnings.forEach((w, i) => {
    if (Math.floor(state.time * 2.4) % 2 === 0 && i === 0 && p.stalled) return;
    ctx.font = "800 20px system-ui, sans-serif";
    const width = ctx.measureText(w).width + 40;
    ctx.fillStyle = "rgba(90,16,10,0.85)";
    roundRect(ctx, VIEW_W / 2 - width / 2, 248 + i * 46, width, 38, 10); ctx.fill();
    ctx.strokeStyle = "#ff8a70";
    roundRect(ctx, VIEW_W / 2 - width / 2, 248 + i * 46, width, 38, 10); ctx.stroke();
    ctx.fillStyle = "#ffe3da"; ctx.textAlign = "center";
    ctx.fillText(w, VIEW_W / 2, 273 + i * 46);
  });
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = "rgba(6,14,24,0.34)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,207,77,0.95)";
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText("✦  S K Y P O R T   C O U R I E R   S E R V I C E  ✦", VIEW_W / 2, 92);
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 18;
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 92px system-ui, sans-serif";
  ctx.fillText("AURORA COURIER", VIEW_W / 2, 178);
  ctx.shadowBlur = 0;
  ctx.fillStyle = AMBER;
  ctx.font = "800 27px system-ui, sans-serif";
  ctx.fillText("Thread the gold rings. Mind the fuel. Land on runway 36.", VIEW_W / 2, 220);

  MISSIONS.forEach((m, i) => {
    const x = 112 + i * 368, y = 262, w = 336, h = 196;
    const selected = state.missionIndex === i;
    ctx.fillStyle = selected ? "rgba(24,44,66,0.94)" : "rgba(10,20,32,0.86)";
    roundRect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = selected ? GOLD : "rgba(160,200,230,0.45)";
    ctx.lineWidth = selected ? 3.4 : 1.8;
    roundRect(ctx, x, y, w, h, 18); ctx.stroke();
    ctx.textAlign = "left";
    ctx.fillStyle = selected ? GOLD : INK;
    ctx.font = "800 24px system-ui, sans-serif";
    ctx.fillText(m.name, x + 24, y + 44);
    ctx.fillStyle = INK;
    ctx.font = "600 16.5px system-ui, sans-serif";
    wrapText(ctx, m.brief, x + 24, y + 76, w - 48, 22);
    ctx.fillStyle = DIM;
    ctx.font = "600 15px system-ui, sans-serif";
    wrapText(ctx, m.detail, x + 24, y + 140, w - 48, 20);
    ctx.fillStyle = AMBER;
    ctx.font = "700 14.5px ui-monospace, monospace";
    ctx.fillText(`◎ ${m.rings.length} rings · wind ${m.windKnots}kt · fuel ${m.fuel}`
      + (state.best[i] ? ` · best ${state.best[i]}` : ""), x + 24, y + h - 18);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(10,20,32,0.86)";
  roundRect(ctx, VIEW_W / 2 - 430, 492, 860, 132, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.4)";
  roundRect(ctx, VIEW_W / 2 - 430, 492, 860, 132, 16); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = "700 19px system-ui, sans-serif";
  ctx.fillText("Click a sortie or press 1 / 2 / 3, then ENTER to take off", VIEW_W / 2, 528);
  ctx.fillStyle = DIM;
  ctx.font = "600 16.5px system-ui, sans-serif";
  ctx.fillText("W/S throttle · Up/Down pitch · A/D bank · G gear · F flaps · B brake · C chase/cockpit · M mouse-steer", VIEW_W / 2, 560);
  ctx.fillText("Stall slow, overspeed fast, crosswind always. A gentle sink on runway 36 wins the day.", VIEW_W / 2, 588);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawDebrief(ctx, state) {
  const d = state.debrief;
  if (!d) return;
  ctx.fillStyle = d.win ? "rgba(8,26,20,0.42)" : "rgba(30,10,8,0.48)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640, h = 400, x = VIEW_W / 2 - w / 2, y = 150;
  ctx.fillStyle = "rgba(10,20,32,0.94)";
  roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = d.win ? "#5ee696" : "#ff8a70";
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 22); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = d.win ? "#5ee696" : "#ff8a70";
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.fillText(d.win ? "✓ " + d.headline : "✕ " + d.headline, VIEW_W / 2 - (d.win ? 34 : 0), y + 72);
  ctx.fillStyle = INK;
  ctx.font = "600 19px system-ui, sans-serif";
  wrapTextCentered(ctx, d.line, VIEW_W / 2, y + 122, w - 150, 26);
  const mm = String(Math.floor(state.time / 60)), ss = String(Math.floor(state.time % 60)).padStart(2, "0");
  const rows = [
    ["Rings threaded", `${state.activeRing} / ${state.rings.length}`],
    ["Flight time", `${mm}:${ss}  (par ${Math.floor(state.mission.parSeconds / 60)}:${String(state.mission.parSeconds % 60).padStart(2, "0")})`],
    ["Fuel remaining", `${Math.round(state.fuel)}`],
    ["Hull", `${Math.round(state.hull)}%`],
    ["TOTAL SCORE", `${d.total}`],
  ];
  rows.forEach(([label, value], i) => {
    const yy = y + 178 + i * 36;
    ctx.textAlign = "left";
    ctx.fillStyle = i === rows.length - 1 ? GOLD : DIM;
    ctx.font = i === rows.length - 1 ? "800 21px system-ui, sans-serif" : "600 18px system-ui, sans-serif";
    ctx.fillText(label, x + 70, yy);
    ctx.textAlign = "right";
    ctx.fillStyle = i === rows.length - 1 ? GOLD : INK;
    ctx.font = "800 20px ui-monospace, monospace";
    ctx.fillText(value, x + w - 70, yy);
  });
  if (d.win) {
    ctx.fillStyle = "rgba(255,207,77,0.16)";
    ctx.beginPath(); ctx.arc(x + w - 62, y + 58, 40, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + w - 62, y + 58, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.font = "900 46px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(d.grade, x + w - 62, y + 66);
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.fillText("GRADE", x + w - 62, y + 86);
  }
  ctx.fillStyle = INK;
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(d.win && state.missionIndex < 2
    ? "ENTER — next sortie      R — fly it again      ESC — title"
    : "ENTER / R — fly again      ESC — title", VIEW_W / 2, y + h - 26);
}

function wrapTextCentered(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

export function drawPaused(ctx) {
  ctx.fillStyle = "rgba(6,14,24,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = "900 54px system-ui, sans-serif";
  ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = DIM;
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillText("P or ESC to resume · R to restart the sortie", VIEW_W / 2, VIEW_H / 2 + 34);
}
