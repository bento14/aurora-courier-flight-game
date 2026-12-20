// Chase / cockpit renderer: a small hand-rolled 3D projection over the
// coast, river, fields, town, peaks and runway. Painter-sorted polygons,
// no engine, no assets — every pixel is drawn from the world model.
import { PALETTES, RING_RADIUS, RUNWAY, VIEW_H, VIEW_W, clamp } from "./config.js";
import { PEAKS, biomeAt, cloudsAround, coastX, forestTrees, riverX, townBuildings } from "./world.js";
import { hash2 } from "./random.js";

export function makeCamera(state) {
  const p = state.plane;
  const head = p.headingDeg * Math.PI / 180;
  const pitch = (p.pitchDeg * 0.55) * Math.PI / 180;
  const back = state.camera === "cockpit" ? 0 : 150;
  const up = state.camera === "cockpit" ? 14 : 46;
  const lateral = state.camera === "cockpit" ? 0 : 36;
  const cam = {
    x: p.x - Math.sin(head) * back + Math.cos(head) * lateral,
    y: Math.max(26, p.alt + up),
    z: p.z - Math.cos(head) * back - Math.sin(head) * lateral,
    head, pitch,
    roll: p.bankDeg * (state.camera === "cockpit" ? 0.92 : 0.55) * Math.PI / 180,
    focal: 620 + p.speed * 0.55,
  };
  cam.fwd = { x: Math.sin(head) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(head) * Math.cos(pitch) };
  const right0 = { x: Math.cos(head), y: 0, z: -Math.sin(head) };
  const up0 = {
    x: -Math.sin(head) * Math.sin(pitch), y: Math.cos(pitch), z: -Math.cos(head) * Math.sin(pitch),
  };
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  cam.right = { x: right0.x * cr + up0.x * sr, y: right0.y * cr + up0.y * sr, z: right0.z * cr + up0.z * sr };
  cam.upv = { x: up0.x * cr - right0.x * sr, y: up0.y * cr - right0.y * sr, z: up0.z * cr - right0.z * sr };
  return cam;
}

export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const cy = dx * cam.upv.x + dy * cam.upv.y + dz * cam.upv.z;
  const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  if (cz < 24) return null;
  return { x: VIEW_W / 2 + cx / cz * cam.focal, y: VIEW_H / 2 - cy / cz * cam.focal, z: cz };
}

function poly(ctx, cam, pts, fill, alpha = 1) {
  const sp = [];
  for (const [x, y, z] of pts) {
    const s = project(cam, x, y, z);
    if (!s) return;
    sp.push(s);
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(sp[0].x, sp[0].y);
  for (let i = 1; i < sp.length; i++) ctx.lineTo(sp[i].x, sp[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawSky(ctx, state, cam) {
  const pal = PALETTES[state.mission.palette];
  const horizonY = VIEW_H / 2 + Math.tan(cam.pitch) * cam.focal + 40;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.52, pal.skyMid);
  grad.addColorStop(0.78, pal.skyLow);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (pal.night) drawStarsAndAurora(ctx, state);
  // sun / moon disc placed by azimuth relative to heading
  const rel = pal.sunAzimuth - cam.head;
  const sx = VIEW_W / 2 + Math.tan(rel) * cam.focal * 0.72;
  const sy = horizonY - pal.sunElevation * 430;
  if (sx > -160 && sx < VIEW_W + 160) {
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, pal.night ? 90 : 190);
    glow.addColorStop(0, pal.sun);
    glow.addColorStop(0.25, pal.night ? "rgba(210,225,250,0.35)" : "rgba(255,205,130,0.55)");
    glow.addColorStop(1, "rgba(255,205,130,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sx, sy, pal.night ? 26 : 34, 0, Math.PI * 2); ctx.fill();
    if (pal.night) {
      ctx.fillStyle = pal.skyMid;
      ctx.beginPath(); ctx.arc(sx + 13, sy - 7, 22, 0, Math.PI * 2); ctx.fill();
    }
  }
  return horizonY;
}

function drawStarsAndAurora(ctx, state) {
  for (let i = 0; i < 150; i++) {
    const x = hash2(i, 41) * VIEW_W, y = hash2(i, 97) * VIEW_H * 0.55;
    ctx.fillStyle = `rgba(230,240,255,${0.35 + hash2(i, 7) * 0.6})`;
    ctx.fillRect(x, y, hash2(i, 3) > 0.9 ? 2.4 : 1.4, 1.4);
  }
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = -40; x <= VIEW_W + 40; x += 32) {
      const y = 96 + band * 32 + Math.sin(x / 210 + state.time * 0.24 + band * 1.7) * 30
        + Math.sin(x / 67 + band) * 9;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1 ? "rgba(120,255,205,0.30)" : "rgba(90,220,190,0.18)";
    ctx.lineWidth = 19 - band * 4;
    ctx.lineCap = "round";
    ctx.stroke();
  }
}

export function drawTerrain(ctx, state, cam) {
  const pal = PALETTES[state.mission.palette];
  const p = state.plane;
  const step = 1000, range = 15;
  const bx = Math.round(p.x / step), bz = Math.round(p.z / step);
  const tiles = [];
  for (let i = -range; i <= range; i++) {
    for (let j = -range; j <= range; j++) {
      const x0 = (bx + i) * step, z0 = (bz + j) * step;
      const cx = x0 + step / 2, cz = z0 + step / 2;
      const d = Math.hypot(cx - cam.x, cz - cam.z);
      if (d > 17500) continue;
      tiles.push({ x0, z0, cx, cz, d });
    }
  }
  tiles.sort((a, b) => b.d - a.d);
  for (const t of tiles) {
    poly(ctx, cam, [[t.x0, 0, t.z0], [t.x0 + step, 0, t.z0],
      [t.x0 + step, 0, t.z0 + step], [t.x0, 0, t.z0 + step]],
      biomeAt(t.cx, t.cz, pal));
  }
  // shoreline foam line
  ctx.strokeStyle = pal.night ? "rgba(170,210,255,0.5)" : "rgba(255,255,255,0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  let started = false;
  for (let z = p.z - 15000; z <= p.z + 15000; z += 750) {
    const s = project(cam, coastX(z) - 120, 2, z);
    if (!s) { started = false; continue; }
    if (!started) { ctx.moveTo(s.x, s.y); started = true; } else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  drawRoadsAndRiverShine(ctx, state, cam);
  drawPeaks(ctx, state, cam);
  drawTownAndTrees(ctx, state, cam);
  drawRunway(ctx, state, cam);
}

function drawPeaks(ctx, state, cam) {
  const pal = PALETTES[state.mission.palette];
  const sorted = [...PEAKS].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const peak of sorted) {
    const base = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + peak.x * 0.001;
      base.push([peak.x + Math.cos(a) * peak.r, 0, peak.z + Math.sin(a) * peak.r]);
    }
    for (let i = 0; i < 7; i++) {
      const shade = i % 2 ? pal.mountain : shadeColor(pal.mountain, pal.night ? 14 : -16);
      poly(ctx, cam, [base[i], base[(i + 1) % 7], [peak.x, peak.h, peak.z]], shade);
    }
    const capY = peak.h * 0.72, capR = peak.r * 0.30;
    const cap = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + peak.x * 0.001;
      cap.push([peak.x + Math.cos(a) * capR, capY, peak.z + Math.sin(a) * capR]);
    }
    for (let i = 0; i < 7; i++) {
      poly(ctx, cam, [cap[i], cap[(i + 1) % 7], [peak.x, peak.h, peak.z]], pal.snow);
    }
  }
}

export function shadeColor(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp((n >> 8 & 255) + amt, 0, 255),
    b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

function drawTownAndTrees(ctx, state, cam) {
  const pal = PALETTES[state.mission.palette];
  const items = [];
  for (const b of townBuildings()) items.push({ ...b, kind: "building" });
  for (const t of forestTrees(state.plane.x, state.plane.z)) items.push({ ...t, kind: "tree" });
  items.sort((a, b) => Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const it of items) {
    const d = Math.hypot(it.x - cam.x, it.z - cam.z);
    if (d > 15000) continue;
    if (it.kind === "tree") {
      const s = project(cam, it.x, 0, it.z), top = project(cam, it.x, it.h, it.z);
      if (!s || !top) continue;
      const w = Math.max(2, 90 / s.z * cam.focal * 0.09);
      ctx.fillStyle = shadeColor(pal.forest, Math.round(it.tone * 26 - 8));
      ctx.beginPath();
      ctx.moveTo(s.x - w, s.y); ctx.lineTo(s.x + w, s.y); ctx.lineTo(top.x, top.y);
      ctx.closePath(); ctx.fill();
    } else {
      const c = ["#cbb79a", "#b7a58c", "#d6c4a4", "#a89a86"][Math.floor(it.tone * 4) % 4];
      const body = pal.night ? shadeColor("#5a5044", Math.round(it.tone * 18)) : c;
      const { x, z, w, d: dep, h } = it;
      poly(ctx, cam, [[x - w / 2, 0, z - dep / 2], [x + w / 2, 0, z - dep / 2],
        [x + w / 2, h, z - dep / 2], [x - w / 2, h, z - dep / 2]], shadeColor(body.startsWith("#") ? body : "#8a7a66", -18));
      poly(ctx, cam, [[x + w / 2, 0, z - dep / 2], [x + w / 2, 0, z + dep / 2],
        [x + w / 2, h, z + dep / 2], [x + w / 2, h, z - dep / 2]], shadeColor(body.startsWith("#") ? body : "#8a7a66", -34));
      poly(ctx, cam, [[x - w / 2, h, z - dep / 2], [x + w / 2, h, z - dep / 2],
        [x + w / 2, h, z + dep / 2], [x - w / 2, h, z + dep / 2]],
        it.tower ? "#c94f42" : shadeColor(body.startsWith("#") ? body : "#8a7a66", 22));
      if (pal.night && d < 9000) drawLitWindows(ctx, cam, it);
      if (it.tower) {
        const top = project(cam, x, h + 30, z);
        if (top && state.strobe) {
          ctx.fillStyle = "#ff5544";
          ctx.beginPath(); ctx.arc(top.x, top.y, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
}

function drawLitWindows(ctx, cam, b) {
  ctx.fillStyle = "rgba(255,205,120,0.9)";
  for (let i = 0; i < 7; i++) {
    const wx = b.x - b.w / 3 + hash2(b.x + i, b.z) * b.w * 0.66;
    const wy = 40 + hash2(b.z + i, b.x) * Math.max(30, b.h - 70);
    const s = project(cam, wx, wy, b.z - b.d / 2 - 2);
    if (s) ctx.fillRect(s.x - 1.6, s.y - 1.6, 3.2, 3.2);
  }
}

export function drawRunway(ctx, state, cam) {
  const pal = PALETTES[state.mission.palette];
  const hw = RUNWAY.halfWidth;
  poly(ctx, cam, [[-hw - 130, 1, RUNWAY.z0 - 260], [hw + 130, 1, RUNWAY.z0 - 260],
    [hw + 130, 1, RUNWAY.z1 + 260], [-hw - 130, 1, RUNWAY.z1 + 260]],
    pal.night ? "#24382c" : "#5d8a4c");
  poly(ctx, cam, [[-hw, 2, RUNWAY.z0], [hw, 2, RUNWAY.z0],
    [hw, 2, RUNWAY.z1], [-hw, 2, RUNWAY.z1]], pal.night ? "#2c3138" : "#3c4249");
  // apron, parallel taxiway and hangars west of the strip
  poly(ctx, cam, [[-980, 1.5, -900], [-hw - 60, 1.5, -900],
    [-hw - 60, 1.5, 1500], [-980, 1.5, 1500]], pal.night ? "#333a42" : "#565e66");
  poly(ctx, cam, [[-330, 1.6, RUNWAY.z0], [-262, 1.6, RUNWAY.z0],
    [-262, 1.6, RUNWAY.z1], [-330, 1.6, RUNWAY.z1]], pal.night ? "#2c3138" : "#454c54");
  for (let i = 0; i < 4; i++) {
    const hz = -600 + i * 620, hx = -760;
    poly(ctx, cam, [[hx - 170, 0, hz - 190], [hx + 170, 0, hz - 190],
      [hx + 170, 150, hz - 190], [hx - 170, 150, hz - 190]],
      ["#b8543f", "#c9a24c", "#7d94a8", "#a85f45"][i]);
    poly(ctx, cam, [[hx - 185, 150, hz - 205], [hx + 185, 150, hz - 205],
      [hx + 185, 150, hz + 205], [hx - 185, 150, hz + 205]],
      pal.night ? "#3d4652" : "#6b7681");
  }
  // threshold piano keys + centreline dashes
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    poly(ctx, cam, [[i * 24 - 8, 3, RUNWAY.z0 + 90], [i * 24 + 8, 3, RUNWAY.z0 + 90],
      [i * 24 + 8, 3, RUNWAY.z0 + 430], [i * 24 - 8, 3, RUNWAY.z0 + 430]], "#f2f4f6");
  }
  for (let z = RUNWAY.z0 + 700; z < RUNWAY.z1 - 500; z += 620) {
    poly(ctx, cam, [[-7, 3, z], [7, 3, z], [7, 3, z + 300], [-7, 3, z + 300]], "#eef1f4");
  }
  // edge + approach lights, PAPI
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 500) {
    for (const side of [-1, 1]) {
      const s = project(cam, side * (hw + 26), 8, z);
      if (!s) continue;
      ctx.fillStyle = pal.night ? "#ffd98a" : "#fff6da";
      ctx.beginPath(); ctx.arc(s.x, s.y, clamp(900 / s.z, 1.4, 4.2), 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 1; i <= 6; i++) {
    const s = project(cam, 0, 6, RUNWAY.z0 - i * 330);
    if (!s) continue;
    ctx.fillStyle = state.strobe && i % 2 ? "#ffffff" : "#ffe9b0";
    ctx.beginPath(); ctx.arc(s.x, s.y, clamp(1100 / s.z, 1.6, 5), 0, Math.PI * 2); ctx.fill();
  }
  const num = project(cam, 0, 4, RUNWAY.z0 + 760);
  if (num && num.z < 9000) {
    ctx.fillStyle = "rgba(242,244,246,0.92)";
    ctx.font = `700 ${clamp(26000 / num.z, 10, 54)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("36", num.x, num.y);
  }
}

export function drawRings(ctx, state, cam) {
  const sorted = [...state.rings].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const ring of sorted) {
    const active = ring.index === state.activeRing;
    const distToRing = Math.hypot(ring.x - cam.x, ring.z - cam.z);
    if (ring.passed) continue;
    if (!active && !ring.passed && ring.index > state.activeRing + 1) continue;
    const head = ring.headingDeg * Math.PI / 180;
    const right = { x: Math.cos(head), z: -Math.sin(head) };
    // beacon pillar on the active ring
    if (active) {
      const base = project(cam, ring.x, 0, ring.z);
      const top = project(cam, ring.x, ring.alt + RING_RADIUS, ring.z);
      if (base && top) {
        const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
        grad.addColorStop(0, "rgba(255,205,80,0)");
        grad.addColorStop(1, "rgba(255,205,80,0.30)");
        ctx.fillStyle = grad;
        const w = clamp(16000 / base.z, 3, 26);
        ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
      }
    }
    const pts = [];
    let ok = true;
    for (let i = 0; i <= 36; i++) {
      const a = i / 36 * Math.PI * 2;
      const s = project(cam,
        ring.x + right.x * Math.cos(a) * RING_RADIUS,
        ring.alt + Math.sin(a) * RING_RADIUS,
        ring.z + right.z * Math.cos(a) * RING_RADIUS);
      if (!s) { ok = false; break; }
      pts.push(s);
    }
    if (!ok) continue;
    const pulse = active ? 1 + Math.sin(state.time * 4) * 0.16 : 1;
    ctx.beginPath();
    pts.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y));
    ctx.strokeStyle = ring.passed ? "rgba(90,230,150,0.85)"
      : active ? "#ffcf4d" : "rgba(110,220,255,0.75)";
    ctx.lineWidth = clamp(5200 / pts[0].z, 2.5, 15) * pulse;
    ctx.shadowColor = active ? "rgba(255,190,60,0.9)" : "transparent";
    ctx.shadowBlur = active ? 18 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (active) {
      // inner dashed guide ring: the clean-centre combo zone, made visible
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const a = i / 36 * Math.PI * 2;
        const s2 = project(cam,
          ring.x + right.x * Math.cos(a) * RING_RADIUS * 0.42,
          ring.alt + Math.sin(a) * RING_RADIUS * 0.42,
          ring.z + right.z * Math.cos(a) * RING_RADIUS * 0.42);
        if (!s2) break;
        if (i) ctx.lineTo(s2.x, s2.y); else ctx.moveTo(s2.x, s2.y);
      }
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = "rgba(255,243,207,0.85)";
      ctx.lineWidth = clamp(2600 / pts[0].z, 1.4, 5);
      ctx.stroke();
      ctx.setLineDash([]);
      // numbered badge on top of the ring
      const badge = project(cam, ring.x, ring.alt + RING_RADIUS + 60, ring.z);
      if (badge) {
        const br = clamp(30000 / badge.z, 11, 30);
        ctx.fillStyle = "#ffcf4d";
        ctx.strokeStyle = "rgba(90,55,0,0.8)"; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(badge.x, badge.y, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#3a2a00";
        ctx.font = `900 ${br * 1.15}px system-ui, sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(ring.index + 1), badge.x, badge.y + 1);
        ctx.textBaseline = "alphabetic";
      }
    }
    // chevrons on the active ring
    if (active) {
      ctx.fillStyle = "#fff3cf";
      for (const a of [Math.PI / 2, -Math.PI / 2]) {
        const s = project(cam, ring.x, ring.alt + Math.sin(a) * RING_RADIUS, ring.z);
        if (s) {
          ctx.beginPath();
          ctx.moveTo(s.x - 9, s.y); ctx.lineTo(s.x + 9, s.y);
          ctx.lineTo(s.x, s.y + (a > 0 ? 12 : -12));
          ctx.closePath(); ctx.fill();
        }
      }
    }
  }
}

export function drawClouds(ctx, state, cam) {
  const pal = PALETTES[state.mission.palette];
  const clouds = cloudsAround(state.plane.x, state.plane.z, state.missionIndex * 7)
    .sort((a, b) => Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const c of clouds) {
    const s = project(cam, c.x, c.alt, c.z);
    if (!s || s.z > 22000) continue;
    const w = c.size / s.z * cam.focal;
    if (w < 26) continue;
    for (let i = 0; i < 11; i++) {
      const ox = (hash2(c.seed, i) - 0.5) * w * 1.05;
      const oy = (hash2(c.seed + 9, i) - 0.5) * w * 0.30 - Math.abs(ox) * 0.10;
      const r = w * (0.13 + hash2(c.seed, i + 20) * 0.15);
      ctx.fillStyle = oy > w * 0.05 ? pal.cloudShade : pal.cloud;
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.ellipse(s.x + ox, s.y + oy, r * 1.65, r * 0.60, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

export function drawPlaneShadow(ctx, state, cam) {
  const p = state.plane;
  if (p.alt > 2600) return;
  const s = project(cam, p.x + p.alt * 0.22, 4, p.z + p.alt * 0.1);
  if (!s) return;
  const w = clamp(19000 / s.z, 8, 130) * clamp(1 - p.alt / 3200, 0.25, 1);
  ctx.fillStyle = "rgba(10,25,35,0.34)";
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, w, w * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRoadsAndRiverShine(ctx, state, cam) {
  const pal = PALETTES[state.mission.palette];
  const p = state.plane;
  // coast road + town road: pale ribbons with a dashed centreline feel
  const roads = [
    (z) => coastX(z) + 900,
    (z) => 1650 + Math.sin(z / 4200) * 500,
  ];
  for (const roadX of roads) {
    for (const [width, color] of [[46, pal.night ? "#3a4149" : "#8d9299"],
                                  [7, pal.night ? "#c9b98a" : "#f2e7c8"]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width === 46 ? 5 : 1.8;
      ctx.beginPath();
      let started = false;
      for (let z = p.z - 14000; z <= p.z + 14000; z += 700) {
        const s = project(cam, roadX(z), 3, z);
        if (!s) { started = false; continue; }
        if (!started) { ctx.moveTo(s.x, s.y); started = true; }
        else ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
    }
  }
  // sun glitter down the river
  ctx.strokeStyle = pal.night ? "rgba(170,210,255,0.55)" : "rgba(255,246,214,0.85)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  let started = false;
  for (let z = p.z - 14000; z <= p.z + 14000; z += 600) {
    const s = project(cam, riverX(z) + Math.sin(z / 900 + state.time * 1.4) * 90, 3, z);
    if (!s) { started = false; continue; }
    if (!started) { ctx.moveTo(s.x, s.y); started = true; }
    else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
}
