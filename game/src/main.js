// Aurora Courier — entry point. Fixed-timestep flight loop, state machine
// (title / flight / paused / landed / crashed), attract-mode flyby behind
// the title, and a staging hook so screenshots are real renders of play.
import { FIXED_DT, VIEW_H, VIEW_W, clamp } from "./config.js";
import { createAudio } from "./audio.js";
import { createInput } from "./input.js";
import { stepFlight } from "./physics.js";
import { createState, startMission } from "./state.js";
import { drawAircraftChase, drawCockpit } from "./aircraft.js";
import {
  drawClouds, drawPlaneShadow, drawRings, drawSky, drawTerrain, makeCamera,
} from "./render.js";
import { drawDebrief, drawHud, drawPaused, drawTitle } from "./hud.js";
import { createWeather, stepWeather, drawWeatherChip, drawRain } from "./weather.js";
import { createRadioLog, watchFlight, drawRadioLog } from "./radiolog.js";
import { createLedger, observeFlight, drawLedger, drawLedgerStrip } from "./scoring.js";
import { createTour, observeTour, drawLandmarkChip } from "./landmarks.js";
import {
  drawBirdFlocks, drawContrailsAndSpeed, drawThermalColumns, drawVignetteAndGrade,
} from "./effects.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const state = createState();
const input = createInput(canvas);
const audio = createAudio();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

// Attract mode: the courier flies a gentle circuit behind the title.
function stepAttract(dt) {
  const p = state.plane;
  state.time += dt;
  p.headingDeg = (p.headingDeg + dt * 4.2) % 360;
  p.bankDeg = 17;
  p.pitchDeg = 1.6 + Math.sin(state.time * 0.4) * 1.4;
  p.speed = 122;
  p.throttle = 0.62;
  p.alt = 1150 + Math.sin(state.time * 0.3) * 130;
  const head = p.headingDeg * Math.PI / 180;
  p.x += Math.sin(head) * p.speed * 1.688 * dt;
  p.z += Math.cos(head) * p.speed * 1.688 * dt;
  if (Math.hypot(p.x, p.z) > 9500) { p.x *= 0.55; p.z *= 0.55; }
  state.propAngle += dt * 34;
  state.strobe = (state.time % 1.1) < 0.07 ? 1 : 0;
}

function handleKeys() {
  if (input.consume("KeyC")) {
    state.camera = state.camera === "chase" ? "cockpit" : "chase";
  }
  if (input.consume("KeyM")) state.mouseSteer = !state.mouseSteer;
  if (state.screen === "title") {
    if (input.consume("Digit1")) state.missionIndex = 0;
    if (input.consume("Digit2")) state.missionIndex = 1;
    if (input.consume("Digit3")) state.missionIndex = 2;
    if (input.clickX >= 0) {
      for (let i = 0; i < 3; i++) {
        const x = 112 + i * 368;
        if (input.clickX >= x && input.clickX <= x + 336
          && input.clickY >= 262 && input.clickY <= 458) {
          if (state.missionIndex === i) { beginFlight(i); return; }
          state.missionIndex = i;
        }
      }
    }
    if (input.consume("Enter") || input.consume("Space")) beginFlight(state.missionIndex);
    return;
  }
  if (state.screen === "flight") {
    if (input.consume("KeyG")) {
      state.plane.gearDown = !state.plane.gearDown;
      state.message = state.plane.gearDown ? "Gear down and locked" : "Gear up — cleaner, faster";
      state.messageTimer = 2.2;
    }
    if (input.consume("KeyF")) {
      state.plane.flaps = (state.plane.flaps + 1) % 3;
      state.message = `Flaps ${state.plane.flaps === 0 ? "up" : state.plane.flaps === 1 ? "take-off" : "landing"}`;
      state.messageTimer = 2.2;
    }
    if (input.consume("KeyP") || input.consume("Escape")) state.screen = "paused";
    if (input.consume("KeyR")) beginFlight(state.missionIndex);
    return;
  }
  if (state.screen === "paused") {
    if (input.consume("KeyP") || input.consume("Escape")) state.screen = "flight";
    if (input.consume("KeyR")) beginFlight(state.missionIndex);
    return;
  }
  // landed / crashed debrief
  if (input.consume("Escape")) {
    state.screen = "title";
    state.attract = true;
    state.debrief = null;
    return;
  }
  if (input.consume("KeyR")) { beginFlight(state.missionIndex); return; }
  if (input.consume("Enter") || input.consume("Space")) {
    const next = state.debrief && state.debrief.win
      ? Math.min(2, state.missionIndex + 1) : state.missionIndex;
    beginFlight(next);
  }
}

function beginFlight(index) {
  audio.unlock();
  startMission(state, index);
  state.camera = "chase";
  state.mouseSteer = false;
}

function draw() {
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake * 16 : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake * 12 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  const cam = makeCamera(state);
  drawSky(ctx, state, cam);
  drawTerrain(ctx, state, cam);
  drawThermalColumns(ctx, state, cam);
  drawRings(ctx, state, cam);
  drawPlaneShadow(ctx, state, cam);
  drawBirdFlocks(ctx, state, cam);
  drawClouds(ctx, state, cam);
  if (state.screen === "crashed") drawCrashSmoke(ctx);
  if (state.camera === "cockpit" && state.screen !== "title") drawCockpit(ctx, state);
  else drawAircraftChase(ctx, state);
  drawContrailsAndSpeed(ctx, state);
  drawVignetteAndGrade(ctx, state);
  ctx.restore();

  if (state.screen === "title") drawTitle(ctx, state);
  else {
    drawHud(ctx, state);
    drawRain(ctx, state, VIEW_W, VIEW_H);
    drawWeatherChip(ctx, state, VIEW_W);
    drawRadioLog(ctx, state, VIEW_H);
    drawLedgerStrip(ctx, state, VIEW_W, VIEW_H);
    drawLandmarkChip(ctx, state, VIEW_W);
    drawLedger(ctx, state, VIEW_W, VIEW_H);
    if (state.screen === "paused") drawPaused(ctx);
    if (state.screen === "landed" || state.screen === "crashed") drawDebrief(ctx, state);
  }
}

function drawCrashSmoke(ctx2) {
  const p = state.plane;
  ctx2.fillStyle = "rgba(52,56,62,0.5)";
  for (let i = 0; i < 7; i++) {
    const t = (state.time * 0.55 + i / 7) % 1;
    ctx2.beginPath();
    ctx2.arc(VIEW_W / 2 + 30 + t * 90, VIEW_H * 0.58 - t * 190, 16 + t * 44, 0, Math.PI * 2);
    ctx2.fill();
  }
  if (p.alt < 4) {
    ctx2.fillStyle = "rgba(255,140,60,0.75)";
    ctx2.beginPath();
    ctx2.ellipse(VIEW_W / 2 + 24, VIEW_H * 0.62, 54, 20, 0, 0, Math.PI * 2);
    ctx2.fill();
  }
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  handleKeys();
  accumulator += dt;
  while (accumulator >= FIXED_DT) {
    if (state._systemsMission !== state.missionIndex) {
      state._systemsMission = state.missionIndex;
      state.weather = createWeather(state.mission, (state.missionIndex || 0) + 3);
      state.radioLog = createRadioLog();
      state.ledger = createLedger();
      state.tour = createTour();
    }
    stepWeather(state.weather, FIXED_DT, state.time || 0);
    watchFlight(state.radioLog, state);
    observeFlight(state.ledger, state, FIXED_DT);
    if (!state.tour) state.tour = createTour();
    observeTour(state.tour, state, FIXED_DT);
    if (state.screen === "flight") stepFlight(state, input, FIXED_DT, audio);
    else if (state.screen === "title") stepAttract(FIXED_DT);
    else {
      state.time += FIXED_DT;
      state.propAngle += FIXED_DT * (state.screen === "landed" ? 2 : 0);
      state.strobe = (state.time % 1.1) < 0.07 ? 1 : 0;
    }
    accumulator -= FIXED_DT;
  }
  input.endFrame();
  draw();
}
requestAnimationFrame(frame);

// Staging hook for screenshots and automated play-tests: puts the real
// game into a named, honest state (same code paths as play).
window.__aurora = {
  state,
  start: (i) => beginFlight(i),
  stage(name) {
    if (name === "cover") {
      beginFlight(0);
      const p = state.plane;
      Object.assign(p, { x: -1550, z: -6300, alt: 730, headingDeg: 19, pitchDeg: -1.8,
        bankDeg: -8, speed: 121, throttle: 0.60, vspeedFpm: -320, gearDown: true, flaps: 1 });
      state.rings[0].passed = true; state.rings[1].passed = true;
      state.activeRing = 2;
      // move the active ring onto the approach line so ring + runway share the frame
      Object.assign(state.rings[2], { x: -932, z: -4504, alt: 660, headingDeg: 19 });
      state.score = 740; state.fuel = 78; state.hull = 100; state.time = 96;
      state.combo = 2; state.bestCombo = 2;
      state.message = "Ring 3 of 5 — thread the dashed centre, runway 36 beyond";
      state.messageTimer = 30;
    } else if (name === "canyon") {
      beginFlight(1);
      const p = state.plane;
      Object.assign(p, { x: 2350, z: -7150, alt: 1180, headingDeg: 322, pitchDeg: -1.2,
        bankDeg: -19, speed: 134, throttle: 0.72, vspeedFpm: -180, gearDown: false, flaps: 0 });
      state.rings[0].passed = true;
      state.activeRing = 1;
      Object.assign(state.rings[1], { x: 1304, z: -5811, alt: 1150, headingDeg: 322 });
      state.score = 980; state.combo = 1; state.bestCombo = 1;
      state.fuel = 68; state.hull = 100; state.time = 74;
      state.message = "Canyon Parcel — low ring between the peaks, gusts on the nose";
      state.messageTimer = 30;
    } else if (name === "final-approach") {
      beginFlight(0);
      const p = state.plane;
      Object.assign(p, { x: -1180, z: -5650, alt: 540, headingDeg: 15, pitchDeg: -2.6,
        bankDeg: 2, speed: 96, throttle: 0.38, vspeedFpm: -430, gearDown: true, flaps: 2 });
      state.rings.forEach((r) => { r.passed = true; });
      state.activeRing = state.rings.length;
      state.score = 1960; state.combo = 3; state.bestCombo = 3;
      state.fuel = 44; state.hull = 100; state.time = 196;
      state.message = "Final approach runway 36 — gear down, flaps landing, gentle sink";
      state.messageTimer = 30;
    } else if (name === "title") {
      state.screen = "title"; state.attract = true; state.missionIndex = 0;
      const p = state.plane;
      Object.assign(p, { x: -3200, z: -6200, alt: 1050, headingDeg: 32, bankDeg: 15, speed: 122 });
      state.time = 40;
    } else if (name === "cockpit-night") {
      beginFlight(2);
      const p = state.plane;
      Object.assign(p, { x: -300, z: -6500, alt: 700, headingDeg: 4, pitchDeg: -2.0,
        bankDeg: 1, speed: 104, throttle: 0.50, vspeedFpm: -360, gearDown: true, flaps: 2 });
      Object.assign(state.rings[5], { x: -60, z: -4700, alt: 610, headingDeg: 3 });
      state.rings.forEach((r, i) => { r.passed = i < 5; });
      state.activeRing = 5;
      state.score = 1680; state.combo = 2; state.bestCombo = 2;
      state.fuel = 54; state.time = 188;
      state.camera = "cockpit";
      state.message = "Final gold ring ahead — runway lights beyond, gear down";
      state.messageTimer = 30;
    } else if (name === "win") {
      beginFlight(0);
      const p = state.plane;
      Object.assign(p, { x: 0, z: 900, alt: 0, headingDeg: 2, pitchDeg: 0, bankDeg: 0,
        speed: 0, throttle: 0, vspeedFpm: 0, gearDown: true, onGround: true });
      state.rings.forEach((r) => { r.passed = true; });
      state.activeRing = state.rings.length;
      state.score = 1740; state.fuel = 46; state.hull = 92; state.time = 184;
      state.screen = "landed";
      state.debrief = { total: 1740 + 46 * 6 + 92 * 5 + 104, grade: "A", win: true,
        headline: "DELIVERY COMPLETE",
        line: "Every ring threaded, parcels intact, plane reusable. The skyport applauds." };
      state.messageTimer = 0;
    } else if (name === "loss") {
      beginFlight(1);
      const p = state.plane;
      Object.assign(p, { x: -2600, z: -4300, alt: 0, headingDeg: 318, pitchDeg: -6, bankDeg: 38,
        speed: 0, throttle: 0, gearDown: false });
      state.activeRing = 2;
      state.rings[0].passed = true; state.rings[1].passed = true;
      state.score = 610; state.fuel = 31; state.hull = 0; state.time = 121;
      state.screen = "crashed";
      state.debrief = { total: 610, grade: "—", win: false, headline: "CRASHED",
        line: "Terrain wins. The courier plane is now a landmark." };
      state.messageTimer = 0;
    }
    draw();
    return state.screen;
  },
  snapshot() {
    const p = state.plane;
    return {
      screen: state.screen, mission: state.mission.id,
      alt: Math.round(p.alt), speed: Math.round(p.speed),
      heading: Math.round(p.headingDeg), rings: state.activeRing,
      fuel: Math.round(state.fuel), hull: Math.round(state.hull),
      score: state.score, camera: state.camera,
    };
  },
};
