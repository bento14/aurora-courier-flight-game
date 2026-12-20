// The courier plane herself: a built-looking high-wing single with lit
// cabin windows, nav lights and a blurred prop in chase view, and a lit
// instrument panel with moving yoke in cockpit view.
import { VIEW_H, VIEW_W, clamp, pad3 } from "./config.js";

export function drawAircraftChase(ctx, state) {
  const p = state.plane;
  const cx = VIEW_W / 2 - 46, cy = VIEW_H * 0.66;
  const bank = p.bankDeg * Math.PI / 180;
  const scale = state.screen === "crashed" ? 0.95 : 0.86;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.82);
  ctx.scale(scale, scale * (1 - Math.abs(p.pitchDeg) * 0.004));

  // tailplane + fin (behind fuselage)
  ctx.fillStyle = "#b3402f";
  ctx.beginPath();
  ctx.moveTo(-118, 58); ctx.lineTo(-30, 34); ctx.lineTo(30, 34); ctx.lineTo(118, 58);
  ctx.lineTo(104, 74); ctx.lineTo(-104, 74); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#cf4c36";
  ctx.beginPath();
  ctx.moveTo(-14, 42); ctx.lineTo(0, -66); ctx.lineTo(16, 42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f3e3c2";
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("AC", 1, 8);

  // main wing with ailerons and parcel pods
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, "#d8543c"); wingGrad.addColorStop(0.5, "#f0704f");
  wingGrad.addColorStop(1, "#d8543c");
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-338, 6); ctx.lineTo(-70, -22); ctx.lineTo(70, -22); ctx.lineTo(338, 6);
  ctx.lineTo(322, 30); ctx.lineTo(70, 8); ctx.lineTo(-70, 8); ctx.lineTo(-322, 30);
  ctx.closePath(); ctx.fill();
  // cream wing stripes + shaded trailing edge, so the wing reads built
  ctx.fillStyle = "rgba(243,227,194,0.92)";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 236, -8); ctx.lineTo(s * 286, -1); ctx.lineTo(s * 282, 19);
    ctx.lineTo(s * 232, 13); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "rgba(120,36,24,0.55)";
  ctx.beginPath();
  ctx.moveTo(-322, 30); ctx.lineTo(-70, 8); ctx.lineTo(70, 8); ctx.lineTo(322, 30);
  ctx.lineTo(316, 38); ctx.lineTo(70, 16); ctx.lineTo(-70, 16); ctx.lineTo(-316, 38);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,30,20,0.45)"; ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 210, -6); ctx.lineTo(s * 318, 12); ctx.stroke();
    // wing strut + parcel pod
    ctx.strokeStyle = "#7a3a2c"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(s * 44, 66); ctx.lineTo(s * 176, 2); ctx.stroke();
    ctx.fillStyle = "#e8b64c";
    roundRect(ctx, s * 150 - 34, 16, 68, 26, 9); ctx.fill();
    ctx.fillStyle = "#8a5a1e";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillText("POST", s * 150, 33);
    // nav light: red left, green right
    ctx.fillStyle = s < 0 ? "#ff3b30" : "#2ee66b";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(s * 334, 14, 6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (state.strobe) {
    ctx.fillStyle = "#ffffff"; ctx.shadowColor = "#fff"; ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(0, -68, 5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  // fuselage with cream cheatline
  const bodyGrad = ctx.createLinearGradient(-62, 0, 62, 0);
  bodyGrad.addColorStop(0, "#c9d4dc"); bodyGrad.addColorStop(0.42, "#f4f7f9");
  bodyGrad.addColorStop(0.62, "#e2eaf0"); bodyGrad.addColorStop(1, "#aebfc9");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-58, 74);
  ctx.bezierCurveTo(-66, 10, -52, -58, -30, -96);
  ctx.bezierCurveTo(-14, -118, 14, -118, 30, -96);
  ctx.bezierCurveTo(52, -58, 66, 10, 58, 74);
  ctx.bezierCurveTo(34, 92, -34, 92, -58, 74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d8543c";
  ctx.beginPath();
  ctx.moveTo(-60, 44); ctx.lineTo(60, 44); ctx.lineTo(56, 66); ctx.lineTo(-56, 66);
  ctx.closePath(); ctx.fill();

  // lit cabin windows + windscreen
  const winGrad = ctx.createLinearGradient(0, -104, 0, -40);
  winGrad.addColorStop(0, "#ffe9b8"); winGrad.addColorStop(1, "#7fb6d9");
  ctx.fillStyle = winGrad;
  ctx.beginPath();
  ctx.moveTo(-34, -52); ctx.bezierCurveTo(-30, -92, -14, -106, 0, -106);
  ctx.bezierCurveTo(14, -106, 30, -92, 34, -52);
  ctx.bezierCurveTo(16, -42, -16, -42, -34, -52);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(40,60,80,0.65)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -106); ctx.lineTo(0, -46); ctx.stroke();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = "#ffdf9e";
      roundRect(ctx, s * 40 - 9, -34 + i * 27, 18, 17, 5); ctx.fill();
      ctx.strokeStyle = "rgba(40,60,80,0.5)"; ctx.lineWidth = 1.6;
      roundRect(ctx, s * 40 - 9, -34 + i * 27, 18, 17, 5); ctx.stroke();
    }
  }

  // landing gear
  if (p.gearDown) {
    ctx.strokeStyle = "#3c4650"; ctx.lineWidth = 7; ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 34, 78); ctx.lineTo(s * 58, 122); ctx.stroke();
      ctx.fillStyle = "#20262c";
      ctx.beginPath(); ctx.ellipse(s * 60, 130, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#9fb2bf";
      ctx.beginPath(); ctx.arc(s * 60, 130, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "#3c4650";
    ctx.beginPath(); ctx.moveTo(0, 84); ctx.lineTo(0, 118); ctx.stroke();
    ctx.fillStyle = "#20262c";
    ctx.beginPath(); ctx.ellipse(0, 125, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
  }

  // prop blur disc + spinner, ahead of the nose (top of frame)
  ctx.save();
  ctx.translate(0, -118);
  ctx.fillStyle = "rgba(30,40,52,0.20)";
  ctx.beginPath(); ctx.ellipse(0, 0, 128, 21, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(240,246,250,0.5)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 128, 21, 0, 0, Math.PI * 2); ctx.stroke();
  const blade = Math.sin(state.propAngle) * 120;
  ctx.strokeStyle = "rgba(24,32,42,0.75)"; ctx.lineWidth = 9; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-blade, -blade * 0.16); ctx.lineTo(blade, blade * 0.16); ctx.stroke();
  ctx.fillStyle = "#d8543c";
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // landing-light beam when gear is down: a lit cone ahead of the nose
  if (p.gearDown && !p.onGround && state.screen === "flight") {
    const beam = ctx.createLinearGradient(0, -110, 0, -330);
    beam.addColorStop(0, "rgba(255,240,190,0.34)");
    beam.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-16, -112); ctx.lineTo(16, -112);
    ctx.lineTo(118, -330); ctx.lineTo(-118, -330);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3cf";
    ctx.shadowColor = "#ffe9a8"; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(0, -112, 6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // registration on the rear fuselage
  ctx.fillStyle = "rgba(40,60,80,0.75)";
  ctx.font = "800 13px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText("AC-36 · SKYPORT POST", 0, 86);
  // exhaust puffs
  if (!p.engineOut && state.screen === "flight") {
    ctx.fillStyle = "rgba(235,242,248,0.35)";
    for (let i = 0; i < 3; i++) {
      const t = (state.time * 2.2 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(38 + t * 26, 86 + t * 44, 5 + t * 13, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawCockpit(ctx, state) {
  const p = state.plane;
  // nose + prop blur low in the windscreen
  ctx.fillStyle = "#d8543c";
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 190, VIEW_H);
  ctx.bezierCurveTo(VIEW_W / 2 - 150, VIEW_H - 150, VIEW_W / 2 - 60, VIEW_H - 196, VIEW_W / 2, VIEW_H - 198);
  ctx.bezierCurveTo(VIEW_W / 2 + 60, VIEW_H - 196, VIEW_W / 2 + 150, VIEW_H - 150, VIEW_W / 2 + 190, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(30,40,52,0.18)";
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2, VIEW_H - 206, 300, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(240,246,250,0.45)"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2, VIEW_H - 206, 300, 34, 0, 0, Math.PI * 2); ctx.stroke();

  // windscreen pillars + glareshield
  ctx.fillStyle = "#1c242e";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s < 0 ? 0 : VIEW_W, 0);
    ctx.lineTo(s < 0 ? 96 : VIEW_W - 96, 0);
    ctx.lineTo(s < 0 ? 196 : VIEW_W - 196, VIEW_H);
    ctx.lineTo(s < 0 ? 0 : VIEW_W, VIEW_H);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, VIEW_W, 44);
  const panelGrad = ctx.createLinearGradient(0, VIEW_H - 190, 0, VIEW_H);
  panelGrad.addColorStop(0, "#2b3542"); panelGrad.addColorStop(1, "#141b24");
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.moveTo(120, VIEW_H);
  ctx.lineTo(210, VIEW_H - 168);
  ctx.quadraticCurveTo(VIEW_W / 2, VIEW_H - 206, VIEW_W - 210, VIEW_H - 168);
  ctx.lineTo(VIEW_W - 120, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.35)"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(210, VIEW_H - 168);
  ctx.quadraticCurveTo(VIEW_W / 2, VIEW_H - 206, VIEW_W - 210, VIEW_H - 168);
  ctx.stroke();

  drawGaugeCluster(ctx, state, VIEW_W / 2 - 330, VIEW_H - 128, 1.18);
  // throttle quadrant
  const tx = VIEW_W / 2 + 268, ty = VIEW_H - 128;
  ctx.fillStyle = "#0e141c";
  roundRect(ctx, tx - 52, ty - 62, 104, 124, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.4)"; roundRect(ctx, tx - 52, ty - 62, 104, 124, 12); ctx.stroke();
  ctx.fillStyle = "#ffd98a"; ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("THROTTLE", tx, ty - 40);
  ctx.strokeStyle = "#5a6a7a"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(tx, ty + 44); ctx.lineTo(tx, ty - 26); ctx.stroke();
  const leverY = ty + 44 - p.throttle * 70;
  ctx.strokeStyle = "#d8e2ea"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(tx, ty + 48); ctx.lineTo(tx, leverY); ctx.stroke();
  ctx.fillStyle = "#d8543c";
  ctx.beginPath(); ctx.arc(tx, leverY, 13, 0, Math.PI * 2); ctx.fill();
  // yoke that moves with bank/pitch
  const yx = VIEW_W / 2 + p.bankDeg * 1.5, yy = VIEW_H - 52 - p.pitchDeg * 1.1;
  ctx.strokeStyle = "#0e141c"; ctx.lineWidth = 13; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(VIEW_W / 2, VIEW_H + 6); ctx.lineTo(yx, yy); ctx.stroke();
  ctx.save();
  ctx.translate(yx, yy); ctx.rotate(p.bankDeg * Math.PI / 180 * 0.8);
  ctx.strokeStyle = "#232e3a"; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(-86, 0); ctx.quadraticCurveTo(0, 26, 86, 0); ctx.stroke();
  ctx.fillStyle = "#d8543c";
  ctx.beginPath(); ctx.arc(0, 8, 13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawGaugeCluster(ctx, state, cx, cy, scale = 1) {
  const p = state.plane;
  const gauges = [
    { label: "SPEED kt", value: Math.round(p.speed), frac: clamp(p.speed / 200, 0, 1), color: "#7fe3ff" },
    { label: "ALT ft", value: Math.round(Math.max(0, p.alt)).toLocaleString("en-US"), frac: clamp(p.alt / 4000, 0, 1), color: "#ffd98a" },
    { label: "HDG", value: pad3(p.headingDeg) + "°", frac: (p.headingDeg % 360) / 360, color: "#9dffb0" },
    { label: "V/S fpm", value: Math.round(p.vspeedFpm / 10) * 10, frac: clamp(0.5 + p.vspeedFpm / 4000, 0, 1), color: "#ffb08a" },
  ];
  gauges.forEach((g, i) => {
    const x = cx + i * 118 * scale, r = 50 * scale;
    ctx.fillStyle = "#0b1119";
    ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,205,120,0.55)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.stroke();
    for (let t = 0; t <= 10; t++) {
      const a = Math.PI * 0.75 + t / 10 * Math.PI * 1.5;
      ctx.strokeStyle = "rgba(230,240,250,0.65)"; ctx.lineWidth = t % 5 ? 1.4 : 2.6;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
      ctx.lineTo(x + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + clamp(g.frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = g.color; ctx.lineWidth = 3.4; ctx.lineCap = "round";
    ctx.shadowColor = g.color; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(x, cy);
    ctx.lineTo(x + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#f4f7fa";
    ctx.beginPath(); ctx.arc(x, cy, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd98a";
    ctx.font = `700 ${11.5 * scale}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(g.label, x, cy + r * 0.44);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${16 * scale}px ui-monospace, monospace`;
    ctx.fillText(String(g.value), x, cy + r * 0.76);
  });
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
