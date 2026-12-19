// The recognisable terrain: a coast with a river mouth, patchwork fields,
// a harbour town east of the runway, forest belts and snow-capped peaks.
// Everything is placed by deterministic hashes — no assets, no network.
import { RUNWAY } from "./config.js";
import { hash2 } from "./random.js";

export const PEAKS = [
  { x: -12500, z: 6500, h: 3400, r: 5200 }, { x: -8200, z: 9800, h: 2900, r: 4400 },
  { x: 9800, z: 8200, h: 3600, r: 5600 }, { x: 13800, z: 2600, h: 3000, r: 4800 },
  { x: 11200, z: -5200, h: 2600, r: 4200 }, { x: -11800, z: -4200, h: 2400, r: 4000 },
  { x: 6200, z: 12800, h: 3200, r: 5000 }, { x: -4200, z: 14200, h: 2800, r: 4600 },
  { x: 16200, z: -10800, h: 3300, r: 5400 }, { x: -15800, z: 11800, h: 3100, r: 5000 },
];

export function coastX(z) { return -6800 + Math.sin(z / 5200) * 1500 + Math.sin(z / 1900) * 420; }
export function riverX(z) { return 3400 + Math.sin(z / 3600 + 1.2) * 1250; }

export function terrainHeightAt(x, z) {
  let h = 0;
  for (const p of PEAKS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r) h = Math.max(h, p.h * (1 - d / p.r) ** 1.6);
  }
  return h;
}

export function biomeAt(x, z, palette) {
  const cx = coastX(z);
  if (x < cx - 500) return hash2(Math.floor(x / 1000), Math.floor(z / 1000)) > 0.5 ? palette.water : palette.waterDeep;
  if (x < cx + 350) return palette.sand;
  if (Math.abs(x - riverX(z)) < 330 && z > -13500) return palette.water;
  const gx = Math.floor(x / 1000), gz = Math.floor(z / 1000);
  const h = hash2(gx, gz);
  if (Math.abs(x - 3300) < 1700 && Math.abs(z - 600) < 2200) return palette.town;
  if (h > 0.78) return palette.forest;
  return palette.fields[Math.floor(h * palette.fields.length * 3) % palette.fields.length];
}

export function townBuildings() {
  const out = [];
  for (let i = 0; i < 64; i++) {
    const gx = 2100 + (i % 8) * 330 + hash2(i, 7) * 120;
    const gz = -1300 + Math.floor(i / 8) * 480 + hash2(i, 13) * 160;
    out.push({ x: gx, z: gz, w: 150 + hash2(i, 3) * 130, d: 150 + hash2(i, 5) * 130,
               h: 90 + hash2(i, 11) * 330, tone: hash2(i, 17) });
  }
  out.push({ x: 3050, z: 2450, w: 130, d: 130, h: 760, tone: 0.9, tower: true });
  return out;
}

export function forestTrees(cx, cz) {
  const out = [];
  const step = 620, range = 7;
  const bx = Math.round(cx / step), bz = Math.round(cz / step);
  for (let i = -range; i <= range; i++) {
    for (let j = -range; j <= range; j++) {
      const gx = bx + i, gz = bz + j, h = hash2(gx * 3, gz * 5);
      if (h < 0.62) continue;
      const x = gx * step + h * 380, z = gz * step + hash2(gx, gz * 9) * 380;
      if (x < coastX(z) + 500 || Math.abs(x) < 700) continue;
      if (Math.abs(x - riverX(z)) < 420) continue;
      out.push({ x, z, h: 130 + h * 170, tone: hash2(gx * 7, gz) });
    }
  }
  return out;
}

export function cloudsAround(cx, cz, seedShift) {
  const out = [];
  const step = 5200, range = 3;
  const bx = Math.round(cx / step), bz = Math.round(cz / step);
  for (let i = -range; i <= range; i++) {
    for (let j = -range; j <= range; j++) {
      const gx = bx + i, gz = bz + j, h = hash2(gx + seedShift, gz - seedShift);
      if (h < 0.34) continue;
      out.push({
        x: gx * step + h * 2600, z: gz * step + hash2(gx, gz + seedShift) * 2600,
        alt: 2600 + h * 1500, size: 900 + h * 1500, seed: gx * 31 + gz,
      });
    }
  }
  return out;
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.z0 && z <= RUNWAY.z1;
}

export function ringCourse(mission) {
  return mission.rings.map((r, i) => {
    const next = mission.rings[i + 1] || { x: RUNWAY.x, z: RUNWAY.z0 };
    const prev = mission.rings[i - 1] || mission.start;
    const headingDeg = Math.atan2(next.x - prev.x, next.z - prev.z) * 180 / Math.PI;
    return { ...r, headingDeg, passed: false, index: i };
  });
}
