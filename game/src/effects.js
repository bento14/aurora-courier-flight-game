// Atmosphere and feedback effects: wingtip contrails, thermal lift
// columns the pilot can ride, bird flocks over the coast, and speed
// streaks. Pure canvas, deterministic, no assets.
import { VIEW_H, VIEW_W, clamp } from "./config.js";
import { project } from "./render.js";
import { hash2 } from "./random.js";

// Fixed thermal columns: visible spirals that genuinely lift the plane
// (physics.js reads the same list), so a screenshot promise is a mechanic.
export const THERMALS = [
  { x: -900, z: -5600, radius: 850, liftFpm: 950 },
  { x: 2100, z: -2600, radius: 800, liftFpm: 900 },
  { x: -3200, z: -1400, radius: 900, liftFpm: 1000 },
  { x: 900, z: 2400, radius: 800, liftFpm: 900 },
];

export function thermalLiftAt(plane) {
  if (plane.onGround || plane.alt > 3400) return 0;
  for (const t of THERMALS) {
    const d = Math.hypot(plane.x - t.x, plane.z - t.z);
    if (d < t.radius) return t.liftFpm * (1 - d / t.radius);
  }
  return 0;
}

export function drawThermalColumns(ctx, state, cam) {
  for (const t of THERMALS) {
    const base = project(cam, t.x, 0, t.z);
    if (!base || base.z > 16000) continue;
    const w = clamp(520000 / base.z, 14, 190);
    // translucent rising spiral: stacked arcs climbing and rotating
    for (let i = 0; i < 6; i++) {
      const frac = i / 6;
      const alt = 120 + frac * 2300;
      const s = project(cam, t.x, alt, t.z);
      if (!s) continue;
      const r = w * (0.42 + frac * 0.55);
      const phase = state.time * 1.7 + frac * 5.2;
      ctx.strokeStyle = `rgba(255,236,190,${0.20 - frac * 0.11})`;
      ctx.lineWidth = clamp(9000 / s.z, 1.6, 6);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, r, r * 0.30, 0, phase, phase + Math.PI * 1.25);
      ctx.stroke();
    }
    // chevron markers pointing up the column
    ctx.fillStyle = "rgba(255,214,120,0.85)";
    for (let i = 0; i < 3; i++) {
      const alt = 500 + i * 750 + Math.sin(state.time * 2 + i) * 60;
      const s = project(cam, t.x, alt, t.z);
      if (!s) continue;
      const k = clamp(26000 / s.z, 4, 20);
      ctx.beginPath();
      ctx.moveTo(s.x - k, s.y); ctx.lineTo(s.x, s.y - k * 0.9); ctx.lineTo(s.x + k, s.y);
      ctx.lineTo(s.x + k * 0.55, s.y); ctx.lineTo(s.x, s.y - k * 0.42);
      ctx.lineTo(s.x - k * 0.55, s.y); ctx.closePath(); ctx.fill();
    }
  }
}

export function drawBirdFlocks(ctx, state, cam) {
  // Two flocks circling the coast thermals; simple flapping silhouettes.
  for (let flock = 0; flock < 2; flock++) {
    const cx = -3600 + flock * 5200, cz = -5200 + flock * 3600;
    for (let i = 0; i < 7; i++) {
      const a = state.time * 0.16 + i * 0.9 + flock * 2.1;
      const r = 620 + (i % 3) * 260;
      const s = project(cam, cx + Math.cos(a) * r, 980 + i * 55, cz + Math.sin(a) * r);
      if (!s || s.z > 12000) continue;
      const k = clamp(15000 / s.z, 3, 15);
      const flap = Math.sin(state.time * 7 + i * 1.7) * k * 0.55;
      ctx.strokeStyle = "rgba(24,38,54,0.82)";
      ctx.lineWidth = Math.max(1.4, k * 0.16);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x - k, s.y - flap);
      ctx.quadraticCurveTo(s.x - k * 0.35, s.y + k * 0.25, s.x, s.y);
      ctx.quadraticCurveTo(s.x + k * 0.35, s.y + k * 0.25, s.x + k, s.y - flap);
      ctx.stroke();
    }
  }
}

export function drawContrailsAndSpeed(ctx, state) {
  const p = state.plane;
  if (state.camera !== "chase" || state.screen === "title") return;
  const cx = VIEW_W / 2 - 46, cy = VIEW_H * 0.66;
  const bank = p.bankDeg * Math.PI / 180 * 0.82;
  // wingtip contrails streaming back toward the viewer, widening + fading
  if (!p.onGround && p.speed > 78) {
    for (const side of [-1, 1]) {
      const tipX = cx + Math.cos(bank) * side * 262 - Math.sin(bank) * 10;
      const tipY = cy + Math.sin(bank) * side * 262 + Math.cos(bank) * 10;
      for (let i = 0; i < 16; i++) {
        const t = i / 16;
        const wob = Math.sin(state.time * 3.1 + i * 0.8 + side) * 7 * t;
        ctx.fillStyle = `rgba(246,250,255,${0.17 * (1 - t)})`;
        ctx.beginPath();
        ctx.ellipse(tipX + side * t * 58 + wob, tipY + t * 96,
          4 + t * 20, 3 + t * 9, bank, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // speed streaks at the frame edges when fast
  if (p.speed > 138 && !p.onGround) {
    const strength = clamp((p.speed - 138) / 60, 0, 1);
    ctx.strokeStyle = `rgba(240,248,255,${0.35 * strength})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (let i = 0; i < 18; i++) {
      const edge = hash2(i, 77);
      const x = edge < 0.5 ? hash2(i, 3) * 190 : VIEW_W - hash2(i, 3) * 190;
      const y = ((hash2(i, 9) + state.time * (0.55 + hash2(i, 5) * 0.5)) % 1) * VIEW_H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (x < VIEW_W / 2 ? -16 : 16), y + 52);
      ctx.stroke();
    }
  }
}

export function drawVignetteAndGrade(ctx, state) {
  // Gentle cinematic grade: warm centre, darker corners, no HUD dimming
  // because this runs under the HUD layer.
  const night = state.mission.palette === "night";
  const grad = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H * 0.46, VIEW_H * 0.34,
    VIEW_W / 2, VIEW_H * 0.52, VIEW_H * 0.98);
  grad.addColorStop(0, night ? "rgba(70,110,200,0.05)" : "rgba(255,190,110,0.07)");
  grad.addColorStop(1, "rgba(6,14,26,0.30)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
