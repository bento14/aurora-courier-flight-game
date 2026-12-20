// Game state and the state machine: title -> flight -> landed / crashed.
// One state object, mutated by physics, read by the renderer and HUD.
import { MISSIONS } from "./missions.js";
import { ringCourse } from "./world.js";

export function createState() {
  return {
    screen: "title",            // title | flight | landed | crashed | paused
    missionIndex: 0,
    mission: MISSIONS[0],
    rings: ringCourse(MISSIONS[0]),
    activeRing: 0,
    plane: freshPlane(MISSIONS[0]),
    fuel: MISSIONS[0].fuel,
    hull: 100,
    score: 0,
    combo: 0,            // clean-centre ring streak, pays bonus points
    bestCombo: 0,
    inThermal: false,
    time: 0,
    message: "",
    messageTimer: 0,
    camera: "chase",            // chase | cockpit
    mouseSteer: false,
    attract: true,
    best: [0, 0, 0],
    debrief: null,
    shake: 0,
    propAngle: 0,
    strobe: 0,
  };
}

export function freshPlane(mission) {
  const s = mission.start;
  return {
    x: s.x, z: s.z, alt: s.alt,
    headingDeg: s.headingDeg, pitchDeg: 1.5, bankDeg: 0,
    speed: s.speed, throttle: s.throttle,
    vspeedFpm: 0, gearDown: true, flaps: 0,
    onGround: false, stalled: false, engineOut: false,
  };
}

export function startMission(state, index) {
  state.missionIndex = index;
  state.mission = MISSIONS[index];
  state.rings = ringCourse(state.mission);
  state.activeRing = 0;
  state.plane = freshPlane(state.mission);
  state.fuel = state.mission.fuel;
  state.hull = 100;
  state.score = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.inThermal = false;
  state.time = 0;
  state.screen = "flight";
  state.attract = false;
  state.debrief = null;
  state.message = `Thread ${state.rings.length} gold rings, then land on runway 36`;
  state.messageTimer = 5;
  return state;
}

export function gradeFor(state) {
  const m = state.mission;
  const timeBonus = Math.max(0, Math.round((m.parSeconds - state.time) * 4));
  const total = state.score + Math.round(state.fuel) * 6 + Math.round(state.hull) * 5 + timeBonus;
  const grade = total >= 2600 ? "S" : total >= 2100 ? "A" : total >= 1600 ? "B" : "C";
  return { total, grade, timeBonus };
}
