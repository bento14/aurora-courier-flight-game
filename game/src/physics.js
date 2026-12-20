// Flight model: throttle and turn discipline matter. Speed bleeds in a
// climb, the wing stalls slow and steep, bank turns the nose, wind pushes
// the airframe, fuel burns, and landings are judged by sink rate and gear.
import { KNOTS_TO_FTPS, MAX_SPEED, RING_RADIUS, STALL_SPEED, clamp, wrapDeg } from "./config.js";
import { gradeFor } from "./state.js";
import { onRunway, terrainHeightAt } from "./world.js";
import { thermalLiftAt } from "./effects.js";

export function stepFlight(state, input, dt, audio) {
  const p = state.plane, m = state.mission;
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;

  // --- controls ---------------------------------------------------------
  if (input.action("throttleUp")) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.action("throttleDown")) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  let pitchInput = 0, bankInput = 0;
  if (input.action("pitchUp")) pitchInput += 1;
  if (input.action("pitchDown")) pitchInput -= 1;
  if (input.action("bankLeft")) bankInput -= 1;
  if (input.action("bankRight")) bankInput += 1;
  if (state.mouseSteer) {
    bankInput += clamp((input.mouseX - 0.5) * 3.2, -1, 1);
    pitchInput += clamp((0.5 - input.mouseY) * 3.0, -1, 1);
  }
  const authority = clamp(p.speed / 95, 0.35, 1.15);
  p.pitchDeg = clamp(p.pitchDeg + pitchInput * 26 * authority * dt, -24, 22);
  if (!pitchInput) p.pitchDeg += (1.2 - p.pitchDeg) * dt * 0.35;
  const targetBank = bankInput * 52;
  p.bankDeg += (targetBank - p.bankDeg) * Math.min(1, dt * 3.4);

  // --- engine, fuel, speed ----------------------------------------------
  state.fuel = Math.max(0, state.fuel - dt * (0.16 + p.throttle * 0.85));
  p.engineOut = state.fuel <= 0;
  const thrust = p.engineOut ? 0 : p.throttle;
  const flapDrag = p.flaps * 9, gearDrag = p.gearDown ? 5 : 0;
  const targetSpeed = 34 + thrust * (MAX_SPEED - 34) - flapDrag - gearDrag
    - Math.max(0, p.pitchDeg) * 1.9 + Math.max(0, -p.pitchDeg) * 2.6;
  p.speed += (clamp(targetSpeed, 0, MAX_SPEED + 18) - p.speed) * Math.min(1, dt * 0.55);
  p.stalled = !p.onGround && p.speed < STALL_SPEED - p.flaps * 5 && p.alt > 60;

  // --- turn, climb, wind --------------------------------------------------
  const turnRate = p.onGround ? bankInput * 14
    : Math.tan(p.bankDeg * Math.PI / 180) * 1091 / Math.max(48, p.speed);
  p.headingDeg = wrapDeg(p.headingDeg + turnRate * dt);
  const lift = thermalLiftAt(p);
  state.inThermal = lift > 120;
  let vspeed = Math.sin(p.pitchDeg * Math.PI / 180) * p.speed * KNOTS_TO_FTPS * 60 + lift;
  if (p.stalled) vspeed -= 1500;
  if (p.engineOut && !p.onGround) vspeed -= 420;
  p.vspeedFpm += (vspeed - p.vspeedFpm) * Math.min(1, dt * 2.2);

  const headRad = p.headingDeg * Math.PI / 180;
  const gust = Math.sin(state.time * 0.7 + p.z / 3000) * m.gust;
  const windRad = (m.windFromDeg + 180) * Math.PI / 180;
  const windFtps = (m.windKnots + gust) * KNOTS_TO_FTPS;
  if (!p.onGround) {
    p.x += (Math.sin(headRad) * p.speed * KNOTS_TO_FTPS + Math.sin(windRad) * windFtps) * dt;
    p.z += (Math.cos(headRad) * p.speed * KNOTS_TO_FTPS + Math.cos(windRad) * windFtps) * dt;
    p.alt += p.vspeedFpm / 60 * dt;
  } else {
    p.x += Math.sin(headRad) * p.speed * KNOTS_TO_FTPS * dt;
    p.z += Math.cos(headRad) * p.speed * KNOTS_TO_FTPS * dt;
    p.alt = 0;
    const brake = input.action("brake") ? 26 : 4.5;
    p.speed = Math.max(0, p.speed - brake * dt - p.throttle * -6 * dt);
    if (p.speed > 74 && p.pitchDeg > 7) { p.onGround = false; p.alt = 24; }
  }
  p.alt = Math.min(p.alt, 7200);
  state.propAngle += dt * (6 + thrust * 46);
  state.strobe = (state.time % 1.1) < 0.07 ? 1 : 0;
  state.shake = Math.max(0, state.shake - dt * 2.4);
  audio.setEngine(p.throttle, p.speed, !p.engineOut && state.screen === "flight");

  checkRings(state, audio);
  checkGround(state, audio);
  if (p.onGround && p.speed < 3 && state.screen === "flight") finishLanding(state, audio);
}

function checkRings(state, audio) {
  const ring = state.rings[state.activeRing];
  if (!ring) return;
  const p = state.plane;
  const d = Math.hypot(p.x - ring.x, p.z - ring.z, (p.alt - ring.alt) * 1.15);
  if (d < RING_RADIUS) {
    ring.passed = true;
    state.activeRing += 1;
    const centreBonus = Math.round(120 * (1 - d / RING_RADIUS));
    // Threading near the centre builds a combo streak; a sloppy edge
    // pass resets it. Combo pays +60 per streak level on top.
    const clean = d < RING_RADIUS * 0.42;
    state.combo = clean ? state.combo + 1 : 0;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const comboBonus = state.combo * 60;
    state.score += 220 + centreBonus + comboBonus;
    state.message = state.activeRing >= state.rings.length
      ? "All rings threaded — land on runway 36, gear down, gentle sink"
      : `Ring ${state.activeRing}/${state.rings.length}  +${220 + centreBonus + comboBonus}${clean ? `  CLEAN CENTRE · COMBO x${state.combo}` : ""} — next beacon lit`;
    state.messageTimer = 4;
    audio.ring();
  }
}

function checkGround(state, audio) {
  const p = state.plane;
  if (p.onGround || state.screen !== "flight") return;
  const ground = terrainHeightAt(p.x, p.z);
  const overRunway = onRunway(p.x, p.z);
  const floor = overRunway ? 0 : Math.max(0, ground);
  if (p.alt > floor + 6) return;

  const gentle = p.vspeedFpm > -620;
  const aligned = Math.abs(((p.headingDeg + 180) % 360) - 180) < 24 || p.headingDeg > 336 || p.headingDeg < 24;
  if (overRunway && p.gearDown && gentle && p.speed < 138 && aligned) {
    p.onGround = true;
    p.alt = 0;
    p.pitchDeg = 0; p.bankDeg = 0;
    const hard = p.vspeedFpm < -380;
    if (hard) { state.hull = Math.max(0, state.hull - 18); state.shake = 0.7; }
    state.message = hard ? "Hard touchdown — hull dented. Brake with B / Space"
      : "Touchdown. Brake with B / Space and roll to a stop";
    state.messageTimer = 4;
    audio.touchdown(hard);
    return;
  }
  if (!overRunway && ground < 40 && p.gearDown && gentle && p.speed < 105) {
    p.onGround = true; p.alt = 0; p.pitchDeg = 0; p.bankDeg = 0;
    state.hull = Math.max(0, state.hull - 26);
    state.shake = 0.9;
    state.message = "Rough-field landing — the parcels survived, barely";
    state.messageTimer = 4;
    audio.touchdown(true);
    return;
  }
  crash(state, audio, !p.gearDown && overRunway
    ? "Gear-up arrival on runway 36. The parcels are confetti."
    : p.vspeedFpm <= -620
      ? "You arrived vertically. The skyport sends its condolences."
      : "Terrain wins. The courier plane is now a landmark.");
}

function finishLanding(state, audio) {
  const allRings = state.activeRing >= state.rings.length;
  const onStrip = onRunway(state.plane.x, state.plane.z);
  if (allRings && onStrip) {
    state.screen = "landed";
    state.debrief = { ...gradeFor(state), win: true,
      headline: "DELIVERY COMPLETE",
      line: "Every ring threaded, parcels intact, plane reusable. The skyport applauds." };
    state.best[state.missionIndex] = Math.max(state.best[state.missionIndex], state.debrief.total);
    audio.fanfare();
  } else {
    state.screen = "crashed";
    state.debrief = { total: state.score, grade: "—", win: false,
      headline: allRings ? "WRONG FIELD" : "UNDELIVERED",
      line: allRings
        ? "Down safely, but not on runway 36. The post office is unimpressed."
        : `Landed with ${state.rings.length - state.activeRing} ring(s) still lit. The parcels go back.` };
    audio.crash();
  }
  audio.setEngine(0, 0, false);
}

export function crash(state, audio, line) {
  state.screen = "crashed";
  state.hull = 0;
  state.shake = 1.4;
  state.debrief = { total: state.score, grade: "—", win: false, headline: "CRASHED", line };
  audio.crash();
  audio.setEngine(0, 0, false);
}
