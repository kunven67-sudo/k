/* RUBBLE drawing: 2.5D side view */
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d', { alpha: false });
let W = innerWidth, H = innerHeight, DPR = 1;
const CAM = { x: 0, y: 12, z: 14, shake: 0, sx: 0, sy: 0, follow: null };
const OB = { x: 0.5, y: 0.36 };      // how far "depth" goes up-right per meter
const BDEP = 1.6, GDEP = 6;         // building depth, street depth
const PAT = {};
let lightCv, lightCx;
function resize() {
  W = innerWidth; H = innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, QUAL.dpr);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  lightCv = document.createElement('canvas'); lightCv.width = Math.ceil(W / 3); lightCv.height = Math.ceil(H / 3); lightCx = lightCv.getContext('2d');
}
function makePatterns() {
  for (const [k, img] of Object.entries(TEX)) { const p = ctx.createPattern(img, 'repeat'); if (p.setTransform) p.setTransform(new DOMMatrix().scale(k === 'asphalt_01' ? 1 / 40 : k === 'aerial_rocks_02' ? 1 / 30 : 1 / 70)); PAT[k] = p; }
}
function worldXf() { const z = CAM.z * DPR; ctx.setTransform(z, 0, 0, -z, (W / 2 - (CAM.x + CAM.sx) * CAM.z) * DPR, (H / 2 + (CAM.y + CAM.sy) * CAM.z) * DPR); }
function w2s(x, y) { return [(x - CAM.x - CAM.sx) * CAM.z + W / 2, H / 2 - (y - CAM.y - CAM.sy) * CAM.z]; }
function s2w(sx, sy) { return [(sx - W / 2) / CAM.z + CAM.x, (H / 2 - sy) / CAM.z + CAM.y]; }
let VIEW = { l: 0, r: 0, b: 0, t: 0 };

/* ---------- shapes ---------- */
function rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function boxCorners(b, w, h) { const p = b.getPosition(), a = b.getAngle(), c = Math.cos(a), s = Math.sin(a), hw = w / 2, hh = h / 2; return [[p.x + (-hw) * c - (-hh) * s, p.y + (-hw) * s + (-hh) * c], [p.x + hw * c - (-hh) * s, p.y + hw * s + (-hh) * c], [p.x + hw * c - hh * s, p.y + hw * s + hh * c], [p.x + (-hw) * c - hh * s, p.y + (-hw) * s + hh * c]]; }
function drawSides(cs, d, col) {
  const ox = OB.x * d, oy = OB.y * d; ctx.fillStyle = col;
  for (let i = 0; i < 4; i++) {
    const a = cs[i], b = cs[(i + 1) % 4]; const nx = b[1] - a[1], ny = -(b[0] - a[0]);
    if (nx * ox + ny * oy <= 0) continue;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0] + ox, b[1] + oy); ctx.lineTo(a[0] + ox, a[1] + oy); ctx.closePath(); ctx.fill();
  }
}
function pieceFront(pc) {
  const b = pc.body, p = b.getPosition(), w = pc.w, h = pc.h, m = pc.m;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(b.getAngle());
  if (pc.mat === 'glass') { ctx.fillStyle = 'rgba(160,205,230,.5)'; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-w / 2, -h / 2, w * 0.3, h); ctx.restore(); return; }
  if (pc.flesh) { ctx.fillStyle = '#6a2a2a'; rr(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.4); ctx.fill(); ctx.fillStyle = '#3b3a33'; ctx.fillRect(-w / 2, h * 0.1, w, h * 0.4); ctx.restore(); return; }
  if (!pc.loose && pc.build) ctx.rotate(-b.getAngle()), ctx.translate(-p.x, -p.y), ctx.fillStyle = PAT[m.tex] || m.col, ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h), ctx.translate(p.x, p.y);
  else { ctx.fillStyle = m.col; ctx.fillRect(-w / 2, -h / 2, w, h); if (PAT[m.tex]) { ctx.globalAlpha = 0.85; ctx.fillStyle = PAT[m.tex]; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.globalAlpha = 1; } }
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-w / 2, -h / 2, w, Math.min(h, 0.12));
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(-w / 2, h / 2 - Math.min(h, 0.08), w, Math.min(h, 0.08));
  if (pc.burn) { ctx.fillStyle = 'rgba(20,14,10,' + (pc.burn * 0.85) + ')'; ctx.fillRect(-w / 2, -h / 2, w, h); }
  if (pc.cracks && CAM.z > 6) { ctx.strokeStyle = 'rgba(20,18,15,.75)'; ctx.lineWidth = 1.4 / CAM.z; ctx.beginPath(); for (const c of pc.cracks) { ctx.moveTo(c[0] * w, c[1] * h); for (let i = 2; i < c.length; i += 2) ctx.lineTo(c[i] * w, c[i + 1] * h); } ctx.stroke(); }
  if (pc.decals) drawDecals(pc.decals, pc.body.isStatic());
  ctx.restore();
}
function drawDecals(ds, drips) {
  ctx.fillStyle = '#7d0a0f';
  for (const d of ds) {
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill();
    if (d.drip && drips) { d.drip = Math.min(0.7, d.drip + 0.0015); ctx.fillRect(d.x - d.r * 0.35, d.y - d.drip, d.r * 0.7, d.drip); ctx.beginPath(); ctx.arc(d.x, d.y - d.drip, d.r * 0.45, 0, TAU); ctx.fill(); }
  }
}

/* ---------- sky + backdrop ---------- */
let SKYLINE = null, CLOUDS = null;
function makeBackdrop() {
  SKYLINE = [];
  for (let L = 0; L < 2; L++) {
    const arr = []; let x = 0;
    while (x < 3000) { const w = rnd(40, 110), h = rnd(80, 260) * (L ? 0.7 : 1); const wins = []; for (let i = 0; i < 18; i++) wins.push([rnd(0.1, 0.9), rnd(0.05, 0.95), Math.random() < 0.45]); arr.push({ x, w, h, wins, ant: Math.random() < 0.2 }); x += w + rnd(0, 18); }
    SKYLINE.push({ arr, len: x });
  }
  CLOUDS = [];
  for (let i = 0; i < 7; i++) {
    const c = document.createElement('canvas'); c.width = 300; c.height = 110; const g = c.getContext('2d');
    for (let k = 0; k < 14; k++) { const x = rnd(40, 260), y = rnd(45, 80), r = rnd(22, 45); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    CLOUDS.push({ c, x: rnd(0, 2400), y: rnd(0.05, 0.3), s: rnd(0.8, 1.6) });
  }
}
function skyColors() { if (ENV.night) return ['#03060d', '#0e1626', '#1b2438']; if (ENV.dusk) return ['#22264f', '#7b4a6a', '#ee8b4c']; return ['#3f78c4', '#86b5e2', '#d5e7f2']; }
function drawSky() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const [a, b, c] = skyColors(); const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(0.6, b); g.addColorStop(1, c); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (ENV.rainAmt > 0.05) { ctx.fillStyle = 'rgba(70,78,90,' + ENV.rainAmt * 0.6 + ')'; ctx.fillRect(0, 0, W, H); }
  if (ENV.night) { ctx.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const x = (i * 197.3 - CAM.x * 0.4) % W, y = (i * 73.1) % (H * 0.6); ctx.globalAlpha = 0.3 + (i % 5) * 0.12; ctx.fillRect((x + W) % W, y, 1.4, 1.4); } ctx.globalAlpha = 1; ctx.fillStyle = '#e8e6d6'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.16, 24, 0, TAU); ctx.fill(); }
  else { const sx = W * (ENV.dusk ? 0.2 : 0.78), sy = H * (ENV.dusk ? 0.55 : 0.14); const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 120); sg.addColorStop(0, ENV.dusk ? 'rgba(255,200,120,.95)' : 'rgba(255,252,230,1)'); sg.addColorStop(0.15, ENV.dusk ? 'rgba(255,170,90,.6)' : 'rgba(255,248,210,.6)'); sg.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = sg; ctx.fillRect(sx - 120, sy - 120, 240, 240); }
  ctx.globalAlpha = ENV.night ? 0.12 : ENV.rainAmt > 0.3 ? 0.9 : 0.75;
  for (const cl of CLOUDS) { cl.x += (0.08 + ENV.wind * 0.3); const x = ((cl.x - CAM.x * CAM.z * 0.05) % 2600 + 2600) % 2600 - 300; ctx.drawImage(cl.c, x, H * cl.y, 300 * cl.s, 110 * cl.s); }
  ctx.globalAlpha = 1;
  // skyline layers
  const gy = H / 2 + (CAM.y + CAM.sy) * CAM.z - GDEP / 2 * OB.y * CAM.z;
  for (let L = 0; L < 2; L++) {
    const S = SKYLINE[L], par = L ? 0.3 : 0.12, base = Math.min(H * 0.98, gy + (L ? 0 : -10));
    const off = ((CAM.x * CAM.z * par) % S.len + S.len) % S.len;
    const col = ENV.night ? (L ? '#151b28' : '#0d1220') : ENV.dusk ? (L ? '#4a3b55' : '#3a3150') : (L ? '#8ea4bd' : '#a9bdd2');
    ctx.fillStyle = col;
    for (let rep = -1; rep < 2; rep++) for (const bd of S.arr) {
      const x = bd.x - off + rep * S.len; if (x > W || x + bd.w < 0) continue; const h = bd.h * (H / 700);
      ctx.fillRect(x, base - h, bd.w, h + 400); if (bd.ant) ctx.fillRect(x + bd.w / 2 - 1, base - h - 30, 2, 30);
      if (ENV.night || ENV.dusk) { ctx.fillStyle = ENV.night ? 'rgba(255,214,130,.55)' : 'rgba(255,214,150,.25)'; for (const w of bd.wins) if (w[2]) ctx.fillRect(x + w[0] * bd.w, base - h + w[1] * h, 3, 4); ctx.fillStyle = col; }
    }
  }
}

/* ---------- ground ---------- */
function drawGround() {
  const ox = OB.x * GDEP / 2, oy = OB.y * GDEP / 2;
  const l = VIEW.l - 10, r = VIEW.r + 10;
  // street top (asphalt)
  ctx.fillStyle = PAT.asphalt_01 || '#444'; ctx.beginPath(); ctx.moveTo(l - ox, -oy); ctx.lineTo(r - ox, -oy); ctx.lineTo(r + ox, oy); ctx.lineTo(l + ox, oy); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();
  // sidewalk at the back + lane line
  ctx.fillStyle = '#8d8a83'; ctx.beginPath(); ctx.moveTo(l + ox * 0.55, oy * 0.55); ctx.lineTo(r + ox * 0.55, oy * 0.55); ctx.lineTo(r + ox, oy); ctx.lineTo(l + ox, oy); ctx.fill();
  ctx.fillStyle = 'rgba(240,210,60,.7)'; for (let x = Math.floor(l / 6) * 6; x < r; x += 6) { ctx.beginPath(); ctx.moveTo(x - ox * 0.35, -oy * 0.35); ctx.lineTo(x + 2.6 - ox * 0.35, -oy * 0.35); ctx.lineTo(x + 2.6 - ox * 0.25, -oy * 0.25); ctx.lineTo(x - ox * 0.25, -oy * 0.25); ctx.fill(); }
  // decals on the street
  for (const d of GDECALS) {
    if (d.x + d.r < l || d.x - d.r > r) continue;
    if (d.c === 'scorch') { const g = ctx.createRadialGradient(d.x, 0, 0, d.x, 0, d.r); g.addColorStop(0, 'rgba(10,8,6,.85)'); g.addColorStop(1, 'rgba(10,8,6,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(d.x, 0, d.r, d.r * 0.32, 0, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = '#6b070c'; ctx.beginPath(); ctx.ellipse(d.x, 0.05, d.r, d.r * 0.3 + 0.03, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(160,20,30,.35)'; ctx.beginPath(); ctx.ellipse(d.x - d.r * 0.2, 0.08, d.r * 0.5, d.r * 0.12, 0, 0, TAU); ctx.fill(); }
  }
  // lava on the street
  if (LAVA && LAVA.any) {
    const i0 = Math.max(0, Math.floor((l - LAVA_X0) / LCELL)), i1 = Math.min(LAVA.length - 1, Math.ceil((r - LAVA_X0) / LCELL));
    ctx.beginPath(); let started = false;
    for (let i = i0; i <= i1; i++) { const h = LAVA[i]; const x = LAVA_X0 + i * LCELL; if (h > 0.01) { if (!started) { ctx.moveTo(x, -0.2); started = true; } ctx.lineTo(x, h + Math.sin(TIME.t * 3 + i) * 0.03); } else if (started) { ctx.lineTo(x, -0.2); ctx.closePath(); started = false; } }
    if (started) { ctx.lineTo(LAVA_X0 + i1 * LCELL, -0.2); ctx.closePath(); }
    const g = ctx.createLinearGradient(0, 2, 0, 0); g.addColorStop(0, '#ffd23f'); g.addColorStop(0.5, '#ff7b00'); g.addColorStop(1, '#a31800'); ctx.fillStyle = g; ctx.fill();
  }
}
function drawGroundFront() {
  const ox = OB.x * GDEP / 2, oy = OB.y * GDEP / 2; const l = VIEW.l - 10, r = VIEW.r + 10;
  ctx.fillStyle = PAT.aerial_rocks_02 || '#3a332c'; ctx.fillRect(l - ox, -oy - 300, r - l, 300);
  ctx.fillStyle = 'rgba(20,14,10,.55)'; ctx.fillRect(l - ox, -oy - 300, r - l, 300);
  ctx.fillStyle = '#5a5650'; ctx.fillRect(l - ox, -oy - 0.35, r - l, 0.35);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(l - ox, -oy - 0.06, r - l, 0.06);
}

/* ---------- buildings ---------- */
function bayBack(bay) {
  const B = bay.B, x = bay.x0, y = bay.y0, w = bay.x1 - bay.x0, h = bay.y1 - bay.y0;
  ctx.fillStyle = B.T.back; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x, y, w, 0.35);
  const on = bay.lit && (ENV.night || ENV.dusk);
  if (on) { const g = ctx.createRadialGradient(x + w / 2, y + h - 0.4, 0, x + w / 2, y + h - 0.4, w * 0.8); g.addColorStop(0, 'rgba(255,220,150,.55)'); g.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  const f = bay.furn, cx = x + w * (0.25 + (bay.seed % 1) * 0.4);
  if (f === 0) { ctx.fillRect(cx, y + 0.35, 1.3, 0.45); ctx.fillRect(cx, y + 0.35, 0.2, 0.75); ctx.fillRect(cx + 1.1, y + 0.35, 0.2, 0.6); }
  else if (f === 1) { ctx.fillRect(cx, y + 0.72, 1.2, 0.08); ctx.fillRect(cx + 0.05, y + 0.35, 0.06, 0.4); ctx.fillRect(cx + 1.05, y + 0.35, 0.06, 0.4); ctx.fillRect(cx + 0.3, y + 0.8, 0.45, 0.32); }
  else if (f === 2) { ctx.fillRect(cx, y + 0.35, 0.5, 1.9); ctx.fillRect(cx + 0.7, y + 0.35, 0.5, 1.4); }
  else if (f === 3) { ctx.fillRect(cx + 0.4, y + 0.35, 0.06, 1.3); ctx.beginPath(); ctx.moveTo(cx + 0.15, y + 1.65); ctx.lineTo(cx + 0.75, y + 1.65); ctx.lineTo(cx + 0.6, y + 1.95); ctx.lineTo(cx + 0.3, y + 1.95); ctx.fill(); }
  ctx.fillRect(x + w * 0.1, y + h - 0.12, w * 0.8, 0.12);
}
function bayFront(bay) {
  const x = bay.x0, y = bay.y0, w = bay.x1 - bay.x0, h = bay.y1 - bay.y0, k = bay.kind, gone = bay.glassGone;
  const glass = (gx, gy, gw, gh) => {
    if (gone) { ctx.strokeStyle = 'rgba(200,230,245,.5)'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(gx, gy + gh); ctx.lineTo(gx + gw * 0.15, gy + gh * 0.8); ctx.lineTo(gx + gw * 0.3, gy + gh); ctx.moveTo(gx + gw, gy); ctx.lineTo(gx + gw * 0.85, gy + gh * 0.12); ctx.lineTo(gx + gw * 0.7, gy); ctx.stroke(); return; }
    const on = bay.lit && (ENV.night || ENV.dusk);
    ctx.fillStyle = on ? 'rgba(255,225,160,.22)' : ENV.night ? 'rgba(30,45,70,.55)' : 'rgba(120,170,205,.42)'; ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = 'rgba(255,255,255,' + (ENV.night ? 0.06 : 0.22) + ')'; ctx.beginPath(); ctx.moveTo(gx + gw * 0.1, gy); ctx.lineTo(gx + gw * 0.35, gy); ctx.lineTo(gx + gw * 0.05, gy + gh); ctx.lineTo(gx - gw * 0.2 > gx ? gx : gx, gy + gh); ctx.fill();
  };
  const tex = PAT[MAT[bay.infill].tex] || MAT[bay.infill].col;
  if (k === 'glass' || k === 'lobby') {
    glass(x, y, w, h); ctx.fillStyle = '#2c3238'; ctx.fillRect(x + w / 2 - 0.04, y, 0.08, h); ctx.fillRect(x, y + h - 0.12, w, 0.12);
    if (k === 'lobby') { ctx.fillStyle = '#1d2226'; ctx.fillRect(x + w * 0.35, y, 0.06, h * 0.75); ctx.fillRect(x + w * 0.65, y, 0.06, h * 0.75); }
  } else if (k === 'shopfront') {
    ctx.fillStyle = tex; ctx.fillRect(x, y + h * 0.78, w, h * 0.22); glass(x + 0.1, y + 0.3, w - 0.2, h * 0.75 - 0.3); ctx.fillStyle = tex; ctx.fillRect(x, y, w, 0.3);
    ctx.fillStyle = 'hsl(' + ((bay.B.sign && bay.B.sign.hue) || 0) + ',55%,38%)'; ctx.fillRect(x, y + h * 0.74, w, 0.14);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.8)' : 'hsla(' + ((bay.B.sign && bay.B.sign.hue) || 0) + ',60%,45%,.9)'; ctx.beginPath(); ctx.moveTo(x + i * w / 6, y + h * 0.74); ctx.lineTo(x + (i + 1) * w / 6, y + h * 0.74); ctx.lineTo(x + (i + 1) * w / 6, y + h * 0.66); ctx.lineTo(x + i * w / 6, y + h * 0.66); ctx.fill(); }
  } else {
    // wall with a window (or a door)
    const door = k === 'door';
    const wx = door ? x + w * 0.3 : x + w * 0.2, wy = door ? y : y + h * 0.3, ww = door ? w * 0.4 : w * 0.6, wh = door ? h * 0.78 : h * 0.5;
    ctx.fillStyle = tex; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(wx + ww, wy, -ww, wh); ctx.fill('evenodd');
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x, y, w, h);
    if (door) { ctx.fillStyle = '#5a3b26'; ctx.fillRect(wx, wy, ww, wh); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(wx + ww * 0.12, wy + wh * 0.55, ww * 0.76, wh * 0.33); ctx.fillStyle = '#d4b24a'; ctx.beginPath(); ctx.arc(wx + ww * 0.82, wy + wh * 0.45, 0.05, 0, TAU); ctx.fill(); }
    else {
      glass(wx, wy, ww, wh); ctx.fillStyle = '#e8e2d2'; ctx.fillRect(wx - 0.08, wy - 0.12, ww + 0.16, 0.12); ctx.fillStyle = 'rgba(230,225,210,.9)'; ctx.fillRect(wx + ww / 2 - 0.03, wy, 0.06, wh);
      if (bay.seed % 3 < 1 && !gone) { ctx.fillStyle = 'rgba(160,40,40,.45)'; ctx.fillRect(wx, wy + wh * 0.6, ww * 0.25, wh * 0.4); ctx.fillRect(wx + ww * 0.75, wy + wh * 0.6, ww * 0.25, wh * 0.4); }
    }
  }
}
function drawBuildingsBack(inside) {
  for (const B of BUILDINGS) { if (B.x1 < VIEW.l - 3 || B.x0 > VIEW.r + 3) continue; for (const bay of B.bays) if (!bay.broken) bayBack(bay); }
}
function drawBuildingsFront() {
  for (const B of BUILDINGS) { if (B.x1 < VIEW.l - 3 || B.x0 > VIEW.r + 3) continue; for (const bay of B.bays) if (!bay.broken) bayFront(bay); }
  // structure: sides then fronts
  const list = [];
  for (const pc of PIECES) { if (pc.loose) continue; const x = pc.x; if (x + pc.w < VIEW.l - 2 || x - pc.w > VIEW.r + 2) continue; const y = pc.y; if (y - pc.h > VIEW.t + 2 || y + pc.h < VIEW.b - 3) continue; list.push(pc); }
  for (const pc of list) drawSides(boxCorners(pc.body, pc.w, pc.h), BDEP, pc.m.side);
  for (const pc of list) pieceFront(pc);
  for (const B of BUILDINGS) if (B.sign && !B.signGone) { if (B.x1 < VIEW.l || B.x0 > VIEW.r) continue; const sl = B.pieces.find(p => p.kind === 'slab' && !p.dead && !p.loose) || null; if (!sl) { B.signGone = true; continue; } drawSign(B); }
}
function drawSign(B) {
  const x = B.type === 'gas' ? B.x0 + 7 : B.cx, y = B.type === 'gas' ? 5.75 : B.floors * B.fh + 1.0;
  if (B.type === 'gas') { const c = PIECES.has(B.pieces[2]) && !B.pieces[2].loose; if (!c) return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(1, -1);
  const on = ENV.night || ENV.dusk; ctx.font = '600 1px Cond'; const tw = ctx.measureText(B.sign.text).width;
  ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-tw / 2 - 0.3, -0.6, tw + 0.6, 1.1);
  ctx.fillStyle = on ? 'hsl(' + B.sign.hue + ',100%,72%)' : 'hsl(' + B.sign.hue + ',70%,60%)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(B.sign.text, 0, 0);
  ctx.restore();
  if (on && FRAME % 4 === 0) light(x, y, 6, 0.4, 'sign', 0.12);
}

/* ---------- loose pieces ---------- */
function drawLoose() {
  for (const pc of PIECES) { if (!pc.loose) continue; const p = pc.body.getPosition(); if (p.x < VIEW.l - 4 || p.x > VIEW.r + 4 || p.y > VIEW.t + 4 || p.y < VIEW.b - 4) continue; drawSides(boxCorners(pc.body, pc.w, pc.h), Math.min(BDEP, Math.max(pc.w, pc.h) * 0.6), pc.m.side); pieceFront(pc); }
}

/* ---------- people ---------- */
const DRAW_ORDER = ['uarmB', 'larmB', 'thighB', 'shinB', 'belly', 'chest', 'head', 'thighF', 'shinF', 'uarmF', 'larmF'];
function drawPerson(p) {
  const s = p.s, xr = TOOLS.xray;
  const skin = p.zombie ? '#b8c6a6' : '#f4f3ee', back = p.zombie ? '#9aa98a' : '#d5d3cc', shade = 'rgba(70,68,60,.22)';
  for (const k of DRAW_ORDER) {
    const b = p.parts[k]; if (!b) continue; const d = PDEF[k]; const pos = b.getPosition();
    ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(b.getAngle());
    const isBack = k.endsWith('B');
    ctx.globalAlpha = xr ? 0.3 : 1;
    if (d.c) {
      const r = d.r * s; ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(-r * 0.25 * p.face, -r * 0.1, r, -0.3, Math.PI * 0.75); ctx.arc(0, 0, r, Math.PI * 0.75, -0.3, true); ctx.fill();
      if (p.zombie && !xr) { ctx.fillStyle = '#ff2a2a'; ctx.beginPath(); ctx.arc(r * 0.45 * p.face, r * 0.15, r * 0.13, 0, TAU); ctx.arc(r * 0.15 * p.face, r * 0.18, r * 0.11, 0, TAU); ctx.fill(); }
    } else {
      const w = d.w * s, h = d.h * s, rad = Math.min(w, h) * 0.5;
      ctx.fillStyle = isBack ? back : skin; rr(-w / 2, -h / 2, w, h, rad); ctx.fill();
      ctx.fillStyle = shade; rr(w * 0.12, -h / 2, w * 0.38, h, rad * 0.8); ctx.fill();
      if (k === 'chest' && p.burst.chest) { ctx.fillStyle = '#7a0b12'; rr(-w * 0.38, -h * 0.38, w * 0.76, h * 0.7, w * 0.2); ctx.fill(); ctx.strokeStyle = '#efe9dc'; ctx.lineWidth = 0.025 * s; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.35, h * 0.25 - i * h * 0.16); ctx.quadraticCurveTo(0, h * 0.3 - i * h * 0.16, w * 0.35, h * 0.25 - i * h * 0.16); ctx.stroke(); } }
    }
    ctx.globalAlpha = 1;
    if (xr) drawBones(k, d, s, p);
    else {
      const dm = p.decalMap[k]; if (dm && dm.decals.length) drawDecals(dm.decals, false);
      if (p.char > 0.02) { ctx.fillStyle = 'rgba(34,26,20,' + Math.min(0.88, p.char) + ')'; if (d.c) { ctx.beginPath(); ctx.arc(0, 0, d.r * s, 0, TAU); ctx.fill(); } else { rr(-d.w * s / 2, -d.h * s / 2, d.w * s, d.h * s, Math.min(d.w, d.h) * s * 0.5); ctx.fill(); } }
      if (p.frozen) { ctx.fillStyle = 'rgba(150,210,255,.5)'; if (d.c) { ctx.beginPath(); ctx.arc(0, 0, d.r * s * 1.1, 0, TAU); ctx.fill(); } else { rr(-d.w * s * 0.6, -d.h * s * 0.55, d.w * s * 1.2, d.h * s * 1.1, 0.04); ctx.fill(); } }
    }
    ctx.restore();
  }
  if (p.stumps) for (const st of p.stumps) { const b = p.parts[st.part]; if (!b) continue; const q = b.getWorldPoint(st.lp); ctx.fillStyle = '#8c0d16'; ctx.beginPath(); ctx.arc(q.x, q.y, 0.065 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#efe9dc'; ctx.beginPath(); ctx.arc(q.x, q.y, 0.025 * s, 0, TAU); ctx.fill(); }
  if (p.burst.head && p.parts.chest) { const q = p.parts.chest.getWorldPoint(V(0, 0.21 * s)); ctx.fillStyle = '#8c0d16'; ctx.beginPath(); ctx.arc(q.x, q.y, 0.075 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#efe9dc'; ctx.beginPath(); ctx.arc(q.x, q.y, 0.03 * s, 0, TAU); ctx.fill(); }
}
function drawBones(k, d, s, p) {
  ctx.fillStyle = '#f1ede2'; ctx.strokeStyle = '#f1ede2';
  if (d.c) {
    ctx.lineWidth = 0.02 * s; ctx.beginPath(); ctx.arc(0, 0, d.r * s * 0.85, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#e59aa3'; ctx.beginPath(); ctx.ellipse(0, d.r * s * 0.15, d.r * s * 0.65, d.r * s * 0.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b86a74'; ctx.lineWidth = 0.012 * s; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(i * 0.025 * s, -0.02 * s); ctx.quadraticCurveTo(i * 0.03 * s + 0.02 * s, 0.05 * s, i * 0.025 * s, 0.1 * s); } ctx.stroke();
    return;
  }
  const h = d.h * s;
  if (k === 'chest') {
    if (!p.burst.chest) { ctx.fillStyle = '#d9727a'; ctx.beginPath(); ctx.ellipse(-0.06 * s, 0.03 * s, 0.07 * s, 0.11 * s, 0, 0, TAU); ctx.ellipse(0.07 * s, 0.03 * s, 0.07 * s, 0.11 * s, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#a3141f'; ctx.beginPath(); ctx.arc(0.02 * s * p.face, -0.02 * s, 0.045 * s * (1 + Math.sin(TIME.t * 9) * 0.12 * (p.dead ? 0 : 1)), 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#f1ede2'; ctx.lineWidth = 0.018 * s; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-0.14 * s, h * 0.32 - i * h * 0.13); ctx.quadraticCurveTo(0, h * 0.38 - i * h * 0.13, 0.14 * s, h * 0.32 - i * h * 0.13); ctx.stroke(); }
    ctx.lineWidth = 0.03 * s; ctx.beginPath(); ctx.moveTo(-0.1 * s * p.face, h / 2); ctx.lineTo(-0.1 * s * p.face, -h / 2); ctx.stroke(); return;
  }
  if (k === 'belly') { ctx.fillStyle = '#d98a86'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-0.07 * s + (i % 3) * 0.06 * s, 0.05 * s - Math.floor(i / 3) * 0.07 * s, 0.035 * s, 0, TAU); ctx.fill(); } ctx.strokeStyle = '#f1ede2'; ctx.lineWidth = 0.03 * s; ctx.beginPath(); ctx.moveTo(-0.13 * s, -0.08 * s); ctx.quadraticCurveTo(0, -0.15 * s, 0.13 * s, -0.08 * s); ctx.stroke(); return; }
  const bw = Math.max(0.022, d.w * 0.28) * s; ctx.fillRect(-bw / 2, -h * 0.42, bw, h * 0.84); ctx.beginPath(); ctx.arc(0, h * 0.42, bw * 0.9, 0, TAU); ctx.arc(0, -h * 0.42, bw * 0.9, 0, TAU); ctx.fill();
  if (p.broken[CHILD_JOINT[k]]) { ctx.fillStyle = '#c21b28'; ctx.beginPath(); ctx.arc(0, h * 0.42, bw * 1.4, 0, TAU); ctx.fill(); }
}

/* ---------- organs ---------- */
function drawOrgan(o) {
  const b = o.body, p = b.getPosition(); if (p.x < VIEW.l - 2 || p.x > VIEW.r + 2) return;
  const d = ODEF[o.kind];
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(b.getAngle());
  if (o.kind === 'ring') { const img = IMG.r_ring; if (img) { const f = Math.floor(TIME.t * 10 + o.t) % 4; ctx.scale(1, -1); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, f * 16, 0, 16, 16, -0.25, -0.25, 0.5, 0.5); } ctx.restore(); return; }
  const w = o.w, h = o.h;
  ctx.fillStyle = d.c;
  if (o.kind === 'gut' || o.kind === 'heart') { ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, TAU); ctx.fill(); if (o.kind === 'heart') { ctx.fillStyle = d.d; ctx.fillRect(-w * 0.12, w * 0.3, w * 0.25, w * 0.35); } if (o.prev && !o.prev.dead) { const q = o.prev.body.getPosition(); ctx.restore(); ctx.strokeStyle = d.c; ctx.lineWidth = w * 0.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.lineCap = 'butt'; return; } }
  else if (o.kind === 'bone') { ctx.fillStyle = d.c; ctx.fillRect(-w / 2 + h / 2, -h * 0.3, w - h, h * 0.6); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * (w / 2 - h / 2), h * 0.25, h * 0.5, 0, TAU); ctx.arc(sx * (w / 2 - h / 2), -h * 0.25, h * 0.5, 0, TAU); ctx.fill(); } }
  else { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = d.d; ctx.lineWidth = Math.min(w, h) * 0.08; ctx.beginPath(); if (o.kind === 'brain') { for (let i = -2; i <= 2; i++) { ctx.moveTo(i * w * 0.15, -h * 0.35); ctx.bezierCurveTo(i * w * 0.15 + w * 0.08, -h * 0.1, i * w * 0.15 - w * 0.08, h * 0.1, i * w * 0.15, h * 0.35); } } else { ctx.moveTo(-w * 0.3, 0); ctx.quadraticCurveTo(0, h * 0.3, w * 0.3, 0); } ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(-w * 0.15, h * 0.15, w * 0.15, h * 0.1, 0, 0, TAU); ctx.fill(); }
  if (o.decals) drawDecals(o.decals, false);
  ctx.restore();
}

/* ---------- props, cars, heroes ---------- */
function drawProp(o) {
  if (o.dead) return; const b = o.body, p = b.getPosition(); if (p.x < VIEW.l - 30 || p.x > VIEW.r + 30) return;
  const k = o.kind;
  if (k === 'crane') return drawCrane(o);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(b.getAngle());
  const w = o.w, h = o.h;
  if (k === 'barrel') { ctx.fillStyle = '#b3221c'; rr(-w / 2, -h / 2, w, h, 0.08); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(w * 0.15, -h / 2, w * 0.35, h); ctx.fillStyle = '#7d1712'; ctx.fillRect(-w / 2, h * 0.18, w, 0.07); ctx.fillRect(-w / 2, -h * 0.25, w, 0.07); ctx.fillStyle = '#f2b705'; ctx.beginPath(); ctx.moveTo(0, 0.18); ctx.lineTo(0.16, -0.1); ctx.lineTo(-0.16, -0.1); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = '0.14px Cond'; }
  else if (k === 'pump') { ctx.fillStyle = '#c9c4b5'; rr(-w / 2, -h / 2, w, h, 0.08); ctx.fill(); ctx.fillStyle = '#c1121f'; ctx.fillRect(-w / 2, h * 0.25, w, h * 0.25); ctx.fillStyle = '#1b2a1b'; ctx.fillRect(-w * 0.35, -h * 0.05, w * 0.7, h * 0.22); ctx.fillStyle = '#7dff8a'; ctx.fillRect(-w * 0.28, 0.02, w * 0.4, 0.08); ctx.strokeStyle = '#222'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(w / 2, h * 0.1); ctx.quadraticCurveTo(w * 0.9, -h * 0.3, w * 0.55, -h * 0.45); ctx.stroke(); }
  else if (k === 'grenade') { const r = o.r; ctx.fillStyle = '#3f5a2a'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.2, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 0.015; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r * 1.2); ctx.lineTo(0, r * 1.2); ctx.stroke(); ctx.fillStyle = '#9a9a92'; ctx.fillRect(-0.03, r * 1.1, 0.06, 0.06); ctx.fillStyle = o.fuse < 1 && Math.floor(o.fuse * 8) % 2 ? '#ff3030' : '#555'; ctx.beginPath(); ctx.arc(0, r * 0.4, 0.025, 0, TAU); ctx.fill(); }
  else if (k === 'dynamite') { ctx.fillStyle = '#c0281f'; rr(-w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-w * 0.15, -h / 2, w * 0.3, h); ctx.strokeStyle = '#d8c59a'; ctx.lineWidth = 0.015; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.quadraticCurveTo(w / 2 + 0.06, 0.06, w / 2 + 0.1 * Math.max(0, o.fuse / 4), 0.04); ctx.stroke(); }
  else if (k === 'c4') { ctx.fillStyle = '#7d7a66'; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = '#5f5d4f'; ctx.fillRect(-w / 2, -h * 0.1, w, h * 0.2); ctx.fillStyle = '#222'; ctx.fillRect(-w * 0.15, h * 0.05, w * 0.3, h * 0.35); ctx.fillStyle = Math.floor(o.t * 2) % 2 ? '#ff2020' : '#5a0000'; ctx.beginPath(); ctx.arc(w * 0.05, h * 0.22, 0.025, 0, TAU); ctx.fill(); ctx.strokeStyle = '#c02020'; ctx.lineWidth = 0.015; ctx.beginPath(); ctx.moveTo(-w * 0.15, h * 0.2); ctx.quadraticCurveTo(-w * 0.4, h * 0.5, -w * 0.45, 0); ctx.stroke(); }
  else if (k === 'rocket') { ctx.fillStyle = '#5b6650'; rr(-w / 2, -h / 2, w * 0.85, h, h / 2); ctx.fill(); ctx.fillStyle = '#a82a22'; ctx.beginPath(); ctx.moveTo(w * 0.35, -h / 2); ctx.lineTo(w / 2 + 0.12, 0); ctx.lineTo(w * 0.35, h / 2); ctx.fill(); ctx.fillStyle = '#3c4436'; ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(-w / 2 - 0.15, -h); ctx.lineTo(-w / 2 + 0.25, -h / 2); ctx.moveTo(-w / 2, h / 2); ctx.lineTo(-w / 2 - 0.15, h); ctx.lineTo(-w / 2 + 0.25, h / 2); ctx.fill(); }
  else if (k === 'nuke') { ctx.fillStyle = '#4b5541'; ctx.beginPath(); ctx.ellipse(0, -0.1, w / 2, h * 0.38, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a4232'; ctx.fillRect(-w * 0.35, h * 0.2, w * 0.7, h * 0.22); ctx.fillRect(-w * 0.6, h * 0.36, w * 1.2, 0.12); ctx.fillStyle = '#f2c405'; ctx.beginPath(); ctx.arc(0, -0.1, 0.32, 0, TAU); ctx.fill(); ctx.fillStyle = '#111'; for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, -0.1); ctx.arc(0, -0.1, 0.28, a - 0.5, a + 0.5); ctx.fill(); } ctx.fillStyle = '#f2c405'; ctx.beginPath(); ctx.arc(0, -0.1, 0.06, 0, TAU); ctx.fill(); }
  else if (k === 'meteor') { const r = o.r; const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r); g.addColorStop(0, '#ffb347'); g.addColorStop(0.5, '#a3401a'); g.addColorStop(1, '#3b2a22'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); }
  else if (k === 'banana') { ctx.fillStyle = '#f5d33b'; ctx.beginPath(); ctx.arc(0, 0.25, 0.3, Math.PI * 1.25, Math.PI * 1.75); ctx.arc(0, 0.32, 0.3, Math.PI * 1.75, Math.PI * 1.25, true); ctx.fill(); ctx.fillStyle = '#5a4317'; ctx.fillRect(0.18, 0.02, 0.05, 0.04); }
  else if (k === 'tramp') { ctx.fillStyle = '#2f73c0'; ctx.fillRect(-w / 2, -h / 2, w, h * 0.4); ctx.fillStyle = '#111'; ctx.fillRect(-w / 2 + 0.1, h * 0.1, w - 0.2, h * 0.4); ctx.strokeStyle = '#999'; ctx.lineWidth = 0.05; for (let i = 0; i < 6; i++) { const x = -w / 2 + 0.2 + i * (w - 0.4) / 5; ctx.beginPath(); ctx.moveTo(x, -h / 2); ctx.lineTo(x, -0.45); ctx.stroke(); } }
  else if (k === 'fan') { ctx.save(); ctx.scale(o.face, 1); ctx.fillStyle = '#5c6168'; ctx.fillRect(-0.15, -h / 2, 0.3, h * 0.6); ctx.fillStyle = '#3a3e44'; ctx.beginPath(); ctx.arc(0.1, h * 0.2, 0.75, 0, TAU); ctx.fill(); ctx.fillStyle = '#9aa1a8'; for (let i = 0; i < 4; i++) { const a = (o.spin || 0) + i * TAU / 4; ctx.beginPath(); ctx.ellipse(0.25, h * 0.2 + Math.sin(a) * 0.35, 0.08, 0.32, 0, 0, TAU); ctx.fill(); } ctx.strokeStyle = '#2a2d31'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(0.1, h * 0.2, 0.75, 0, TAU); ctx.stroke(); ctx.restore(); }
  else if (k === 'magnet') { ctx.lineWidth = 0.42; ctx.strokeStyle = '#c1121f'; ctx.beginPath(); ctx.arc(0, 0.1, 0.55, Math.PI, 0, true); ctx.moveTo(-0.55, 0.1); ctx.lineTo(-0.55, 0.6); ctx.moveTo(0.55, 0.1); ctx.lineTo(0.55, 0.6); ctx.stroke(); ctx.fillStyle = '#d8dde2'; ctx.fillRect(-0.76, 0.5, 0.42, 0.3); ctx.fillRect(0.34, 0.5, 0.42, 0.3); ctx.fillStyle = '#555'; ctx.fillRect(-0.15, -h / 2, 0.3, 0.9); ctx.strokeStyle = 'rgba(160,200,255,' + (0.25 + Math.sin(TIME.t * 6) * 0.15) + ')'; ctx.lineWidth = 0.05; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0.8, i * 0.9 + (TIME.t * 2 % 0.9), 0.2, Math.PI - 0.2); ctx.stroke(); } }
  else if (k === 'boulder') { ctx.beginPath(); o.poly.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fillStyle = '#6b655d'; ctx.fill(); ctx.fillStyle = PAT.aerial_rocks_02 || '#555'; ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(o.r * 0.25, -o.r * 0.25, o.r * 0.8, 0, TAU); ctx.fill(); }
  if (o.decals) drawDecals(o.decals, false);
  ctx.restore();
}
function drawCrane(o) {
  const p = o.body.getPosition(), f = o.face, H_ = 24;
  ctx.strokeStyle = '#e0a10b'; ctx.lineWidth = 0.14;
  ctx.fillStyle = '#e0a10b'; ctx.fillRect(p.x - 0.55, 0, 0.12, H_); ctx.fillRect(p.x + 0.43, 0, 0.12, H_);
  ctx.beginPath(); for (let y = 0; y < H_; y += 1.1) { ctx.moveTo(p.x - 0.5, y); ctx.lineTo(p.x + 0.5, y + 1.1); } ctx.stroke();
  const jx0 = p.x - f * 2, jx1 = o.tip.x + f * 0.5; ctx.fillRect(Math.min(jx0, jx1), H_ - 0.25, Math.abs(jx1 - jx0), 0.12); ctx.fillRect(Math.min(jx0, jx1), H_ + 0.55, Math.abs(jx1 - jx0), 0.12);
  ctx.beginPath(); for (let x = 0; x < Math.abs(jx1 - jx0); x += 1.1) { const xx = jx0 + f * x; ctx.moveTo(xx, H_ - 0.2); ctx.lineTo(xx + f * 1.1, H_ + 0.6); } ctx.stroke();
  ctx.fillStyle = '#555'; ctx.fillRect(p.x - f * 3.5 - 0.8, H_ - 1.4, 1.6, 1.4);
  ctx.fillStyle = '#c99208'; ctx.fillRect(p.x - 1.1, H_ - 2.2, 2.2, 1.8); ctx.fillStyle = 'rgba(150,200,230,.6)'; ctx.fillRect(p.x - 0.8, H_ - 1.6, 1.6, 0.9);
  if (o.ball) { const b = o.ball.getPosition(); ctx.strokeStyle = '#222'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(o.tip.x, o.tip.y); ctx.lineTo(b.x, b.y); ctx.stroke(); const g = ctx.createRadialGradient(b.x - 0.5, b.y + 0.5, 0.2, b.x, b.y, 1.6); g.addColorStop(0, '#6d6f73'); g.addColorStop(1, '#1d1e20'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, 1.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#333'; ctx.fillRect(b.x - 0.2, b.y + 1.45, 0.4, 0.35); }
}
function drawCar(c) {
  const b = c.body, p = b.getPosition(); if (p.x < VIEW.l - 8 || p.x > VIEW.r + 8) return;
  const D = c.D, L = D.L, Hh = D.H, d = c.dir, burnt = c.wreck ? 0.6 : 0;
  drawSides(boxCorners(b, L, Hh), 1.2, '#1c1c1c');
  for (const w of c.wheels) { const q = w.getPosition(); ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.arc(q.x, q.y, D.wr, 0, TAU); ctx.fill(); ctx.fillStyle = '#9a9da2'; ctx.beginPath(); ctx.arc(q.x, q.y, D.wr * 0.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#555'; ctx.lineWidth = 0.05; const a = w.getAngle(); ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + Math.cos(a + i * 2.09) * D.wr * 0.5, q.y + Math.sin(a + i * 2.09) * D.wr * 0.5); } ctx.stroke(); }
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(b.getAngle()); ctx.scale(d, 1);
  const col = c.col;
  if (c.kind === 'car') {
    ctx.fillStyle = col; rr(-L / 2, -Hh / 2, L, Hh, 0.25); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-1.15, Hh / 2 - 0.05); ctx.lineTo(-0.55, Hh / 2 + 0.62); ctx.lineTo(0.85, Hh / 2 + 0.62); ctx.lineTo(1.5, Hh / 2 - 0.05); ctx.fill();
    ctx.fillStyle = ENV.night ? '#1a2633' : '#7fa9c4'; ctx.beginPath(); ctx.moveTo(-0.95, Hh / 2); ctx.lineTo(-0.48, Hh / 2 + 0.52); ctx.lineTo(0.12, Hh / 2 + 0.52); ctx.lineTo(0.12, Hh / 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.25, Hh / 2); ctx.lineTo(0.25, Hh / 2 + 0.52); ctx.lineTo(0.78, Hh / 2 + 0.52); ctx.lineTo(1.25, Hh / 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-L / 2, -Hh / 2, L, Hh * 0.35); ctx.fillStyle = '#ffe9a8'; ctx.fillRect(L / 2 - 0.12, 0.05, 0.12, 0.18); ctx.fillStyle = '#c1121f'; ctx.fillRect(-L / 2, 0.05, 0.1, 0.18);
  } else if (c.kind === 'bus') {
    ctx.fillStyle = col; rr(-L / 2, -Hh / 2, L, Hh, 0.35); ctx.fill(); ctx.fillStyle = ENV.night ? '#22303d' : '#89b2cc'; for (let i = 0; i < 7; i++) ctx.fillRect(-L / 2 + 0.6 + i * 1.45, 0.05, 1.15, 0.85); ctx.fillRect(L / 2 - 0.55, -0.2, 0.45, 1.1);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-L / 2, -Hh / 2, L, 0.5); ctx.fillStyle = '#fff3c4'; ctx.fillRect(L / 2 - 0.1, -0.7, 0.1, 0.25);
  } else {
    ctx.fillStyle = col; rr(-L / 2, -Hh / 2, L * 0.7, Hh + 0.3, 0.15); ctx.fill(); ctx.fillStyle = '#8c2b2b'; rr(L * 0.22, -Hh / 2, L * 0.28, Hh * 0.85, 0.3); ctx.fill(); ctx.fillStyle = ENV.night ? '#22303d' : '#89b2cc'; ctx.fillRect(L * 0.33, 0.05, L * 0.14, 0.5);
    ctx.fillStyle = '#c1121f'; ctx.font = '600 0.9px Cond'; ctx.save(); ctx.scale(d, -1); ctx.textAlign = 'center'; ctx.fillText('FLAMMABLE', d * -L * 0.15, -0.1); ctx.restore();
  }
  if (burnt) { ctx.fillStyle = 'rgba(20,16,14,' + burnt + ')'; ctx.fillRect(-L / 2, -Hh / 2, L, Hh + 0.7); }
  if (c.decals) drawDecals(c.decals, false);
  ctx.restore();
  if ((ENV.night || ENV.dusk) && !c.wreck) { const hp = b.getWorldPoint(V(d * L / 2, 0.1)); if (FRAME % 2 === 0) LIGHTS.push({ x: hp.x + d * 5, y: hp.y, r: 7, i: 0.8, c: 'head', life: 0.05, max: 0.05 }); ctx.fillStyle = 'rgba(255,240,190,.13)'; ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(hp.x + d * 12, hp.y + 1.5); ctx.lineTo(hp.x + d * 12, hp.y - 2.5); ctx.fill(); }
}
function drawHero(h) {
  if (h.kind === 'monster') return drawMonster(h);
  const p = h.body.getPosition(); if (p.x < VIEW.l - 3 || p.x > VIEW.r + 3) return;
  const fr = h.frame(); if (!fr) return; if (h.inv > 0 && Math.floor(TIME.t * 20) % 2) return;
  const flip = h.dir < 0;
  ctx.save(); ctx.translate(p.x, p.y - h.r * h.s); ctx.scale(flip ? -1 : 1, -1); ctx.imageSmoothingEnabled = false;
  if (fr.m) { const r = MARIO[fr.m]; const big = !fr.m.startsWith('s'); const hh = big ? 32 : 16; const px = h.D.px * h.s; ctx.drawImage(IMG.mario, r[0], r[1], 16, hh, -8 * px, -hh * px, 16 * px, hh * px); }
  else { const img = IMG[fr.s]; const sz = SPR[fr.s]; if (img && sz) { const n = Math.max(1, Math.round(img.width / sz[0])); const f = (fr.f || 0) % n; const px = h.D.px * h.s; if (h.kind === 'shadow' && h.state === 'cc') ctx.globalAlpha = 0.9; ctx.drawImage(img, f * sz[0], 0, sz[0], sz[1], -sz[0] / 2 * px, -sz[1] * px, sz[0] * px, sz[1] * px); } }
  ctx.restore();
  if (h.kind === 'shadow' && h.state === 'cc' && FRAME % 2 === 0) light(p.x, p.y, 10, 1, 'cc', 0.1);
}
function drawMonster(m) {
  const p = m.body.getPosition(); if (p.x < VIEW.l - 20 || p.x > VIEW.r + 20) return;
  const d = m.dir, skin = '#2f3a2c', belly = '#59654a', dark = '#1c241b';
  // legs
  for (const i of [1, 0]) {
    const f = m.footPos(i); const hipX = p.x + (i ? -1.6 : 1.6) * d, hipY = p.y + 0.2;
    const kx = (hipX + f.x) / 2 + d * 1.6, ky = (hipY + f.y) / 2 + 0.5;
    ctx.strokeStyle = i ? dark : skin; ctx.lineCap = 'round'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kx, ky); ctx.lineTo(f.x, f.y + 0.9); ctx.stroke();
    ctx.fillStyle = i ? dark : skin; ctx.beginPath(); ctx.ellipse(f.x + d * 0.5, f.y + 0.5, 1.8, 0.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#cfc8b0'; for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.moveTo(f.x + d * (1.5 + c * 0.3), f.y + 0.2 + c * 0.25); ctx.lineTo(f.x + d * (2.3 + c * 0.3), f.y + 0.1 + c * 0.25); ctx.lineTo(f.x + d * (1.5 + c * 0.3), f.y + 0.5 + c * 0.25); ctx.fill(); }
  }
  ctx.lineCap = 'butt';
  // tail
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(p.x - d * 2.5, p.y + 3); ctx.quadraticCurveTo(p.x - d * 9, p.y + 1 + Math.sin(TIME.t * 2) * 1, p.x - d * 12, p.y - 1.5 + Math.sin(TIME.t * 2 + 1) * 1.5); ctx.quadraticCurveTo(p.x - d * 8, p.y + 3.5, p.x - d * 2.5, p.y + 6); ctx.fill();
  // body
  const g = ctx.createLinearGradient(p.x - d * 4, 0, p.x + d * 4, 0); g.addColorStop(0, dark); g.addColorStop(0.6, skin); g.addColorStop(1, '#3c4a37'); ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(p.x - d * 3.6, p.y + 0.5); ctx.bezierCurveTo(p.x - d * 4.8, p.y + 8, p.x - d * 1, p.y + 12.5, p.x + d * 1.8, p.y + 11); ctx.bezierCurveTo(p.x + d * 4, p.y + 9, p.x + d * 3.8, p.y + 3, p.x + d * 2.6, p.y + 0.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(p.x + d * 1.8, p.y + 4.5, 1.6, 3.6, d * 0.15, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.12; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(p.x + d * 0.6, p.y + 1.5 + i * 1.1); ctx.lineTo(p.x + d * 3, p.y + 1.7 + i * 1.1); ctx.stroke(); }
  // spikes down the back
  ctx.fillStyle = '#8fa07e'; for (let i = 0; i < 7; i++) { const t = i / 6; const bx = p.x - d * (3.9 - t * 3.2), by = p.y + 2 + t * 9.6; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - d * (1.2 + Math.sin(i) * 0.3), by + 0.8); ctx.lineTo(bx + d * 0.2, by + 1.3); ctx.fill(); }
  // head
  const hx = p.x + d * 3.2, hy = p.y + 10.6, jaw = m.mouth > 0 ? Math.min(1, m.mouth) * 0.9 : 0.12;
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(hx, hy + 0.4, 2.4, 1.5, d * 0.1, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(hx + d * 0.2, hy - 0.4); ctx.rotate(-d * jaw * 0.6); ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(d * 1.2, -0.3, 2.0, 0.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e4dcc2'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(d * (0.4 + i * 0.5), 0.1); ctx.lineTo(d * (0.6 + i * 0.5), 0.45); ctx.lineTo(d * (0.8 + i * 0.5), 0.1); ctx.fill(); } ctx.restore();
  ctx.fillStyle = '#5c0d0d'; if (jaw > 0.2) { ctx.beginPath(); ctx.ellipse(hx + d * 1.4, hy - 0.4, 1.3, jaw * 0.8, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#e4dcc2'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(hx + d * (0.6 + i * 0.5), hy - 0.3); ctx.lineTo(hx + d * (0.8 + i * 0.5), hy - 0.75); ctx.lineTo(hx + d * (1.0 + i * 0.5), hy - 0.3); ctx.fill(); }
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.ellipse(hx + d * 1.1, hy + 0.9, 0.35, 0.2, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(hx + d * 1.1 - 0.05, hy + 0.72, 0.1, 0.36);
  if (FRAME % 3 === 0) light(hx + d * 1.1, hy + 0.9, 3, 0.6, 'eye', 0.1);
  // arm
  const reach = m.eating ? m.eatK : 0; ctx.strokeStyle = skin; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x + d * 2, p.y + 7.5); ctx.lineTo(p.x + d * (3.4 + 1.2 * (1 - reach)), p.y + 5 + reach * 2.5); ctx.lineTo(p.x + d * (2.6 + 0.6 * (1 - reach)), p.y + 3.6 + reach * 3.8); ctx.stroke(); ctx.lineCap = 'butt';
  if (m.hurtT > 0) { m.hurtT -= 1 / 60; }
  if (m.decals) drawDecals(m.decals, false);
}

/* ---------- particles ---------- */
function drawParticles() {
  for (const p of P) {
    if (p.x < VIEW.l - 3 || p.x > VIEW.r + 3 || p.y < VIEW.b - 3 || p.y > VIEW.t + 3) continue;
    const t = p.life / p.max;
    switch (p.type) {
      case 'smoke': { const c = ENV.night ? 40 : 70; ctx.fillStyle = 'rgba(' + c + ',' + c + ',' + (c + 4) + ',' + (0.42 * t * Math.min(1, (1 - t) * 6)) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); break; }
      case 'dust': ctx.globalAlpha = 0.5 * t; ctx.fillStyle = p.col || '#888'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; break;
      case 'chip': ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.7); ctx.restore(); break;
      case 'glass': ctx.fillStyle = 'rgba(200,230,245,' + (0.4 + 0.5 * Math.abs(Math.sin(p.rot))) + ')'; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.beginPath(); ctx.moveTo(-p.s, -p.s * 0.5); ctx.lineTo(p.s, 0); ctx.lineTo(-p.s * 0.3, p.s * 0.6); ctx.fill(); ctx.restore(); break;
      case 'blood': ctx.fillStyle = '#8a0a12'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); break;
      case 'water': ctx.fillStyle = 'rgba(210,235,245,' + 0.7 * t + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); break;
      case 'lava': ctx.fillStyle = '#ff9b1a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); break;
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const p of P) {
    if (p.x < VIEW.l - 3 || p.x > VIEW.r + 3 || p.y < VIEW.b - 3 || p.y > VIEW.t + 3) continue;
    const t = p.life / p.max;
    if (p.type === 'fire') { const r = 255, g = Math.floor(90 + 150 * t), b = Math.floor(30 * t * t); ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (0.55 * t) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.02, p.s), 0, TAU); ctx.fill(); }
    else if (p.type === 'spark') { ctx.strokeStyle = p.col === 'hole' ? 'rgba(190,140,255,' + t + ')' : 'rgba(255,220,140,' + t + ')'; ctx.lineWidth = p.s; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); }
    else if (p.type === 'ring') { ctx.strokeStyle = p.col === 'cc' ? 'rgba(255,120,200,' + t * 0.7 + ')' : 'rgba(255,240,220,' + t * 0.6 + ')'; ctx.lineWidth = 0.3 + p.s * 0.08 * t; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.stroke(); }
    else if (p.type === 'lava') { ctx.fillStyle = 'rgba(255,150,40,.4)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 2, 0, TAU); ctx.fill(); }
  }
  ctx.globalCompositeOperation = 'source-over';
}

/* ---------- big weather / chaos visuals ---------- */
function drawChaosFx() {
  // tsunami water
  if (CHAOS.waves.length) {
    const l = VIEW.l - 5, r = VIEW.r + 5, step = Math.max(0.5, 6 / CAM.z);
    ctx.beginPath(); ctx.moveTo(l, -2); for (let x = l; x <= r; x += step) ctx.lineTo(x, waterLevel(x) + Math.sin(x * 0.4 + TIME.t * 3) * 0.25 * (waterLevel(x) > 0.5 ? 1 : 0) - 1.2); ctx.lineTo(r, -2); ctx.closePath();
    const g = ctx.createLinearGradient(0, 20, 0, -2); g.addColorStop(0, 'rgba(70,120,140,.78)'); g.addColorStop(1, 'rgba(25,55,70,.88)'); ctx.fillStyle = g; ctx.fill();
    for (const w of CHAOS.waves) { const h = waterLevel(w.front - w.dir * 0.5); ctx.fillStyle = 'rgba(235,245,250,.85)'; ctx.beginPath(); ctx.ellipse(w.front, h - 1, 2.2, 1.1, 0, 0, TAU); ctx.fill(); }
  }
  for (const T of CHAOS.tornados) {
    const k = Math.min(1, T.t / 2) * Math.min(1, (T.life - T.t) / 2);
    ctx.globalAlpha = 0.45 * k; const g = ctx.createLinearGradient(T.x - 12, 0, T.x + 12, 0); g.addColorStop(0, 'rgba(90,85,80,0)'); g.addColorStop(0.5, 'rgba(90,85,80,1)'); g.addColorStop(1, 'rgba(90,85,80,0)'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(T.x - 2.5, 0); for (let y = 0; y <= 60; y += 3) ctx.lineTo(T.x - (2.5 + y * 0.32) + Math.sin(T.ph + y * 0.15) * 1.5, y); for (let y = 60; y >= 0; y -= 3) ctx.lineTo(T.x + (2.5 + y * 0.32) + Math.sin(T.ph + y * 0.15) * 1.5, y); ctx.fill(); ctx.globalAlpha = 1;
  }
  for (const H_ of CHAOS.holes) {
    const k = Math.min(1, H_.t / 1.5), r = 1.6 + k * 1.4;
    ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(H_.x, H_.y, r, H_.x, H_.y, r * 4); g.addColorStop(0, 'rgba(170,110,255,.7)'); g.addColorStop(0.4, 'rgba(255,140,60,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(H_.x, H_.y, r * 4, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(H_.x, H_.y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,140,.7)'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.ellipse(H_.x, H_.y, r * 2.4, r * 0.5, TIME.t * 0.5, 0, TAU); ctx.stroke();
  }
  for (const L of ENV.lightning) { ctx.strokeStyle = 'rgba(235,240,255,' + Math.min(1, L.life * 5) + ')'; ctx.lineWidth = 0.35; ctx.beginPath(); L.pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.strokeStyle = 'rgba(160,180,255,.35)'; ctx.lineWidth = 1.2; ctx.stroke(); }
}
function drawRain() {
  if (ENV.rainAmt < 0.05) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.strokeStyle = 'rgba(190,205,225,' + 0.35 * ENV.rainAmt + ')'; ctx.lineWidth = 1; ctx.beginPath();
  const n = Math.floor(160 * ENV.rainAmt * QUAL.mul), t = TIME.t * 900, sl = ENV.wind * 6 + 4;
  for (let i = 0; i < n; i++) { const x = (i * 97.13 + t * 0.15 * ((i % 3) + 1)) % (W + 60) - 30, y = (i * 61.7 + t * (1 + (i % 4) * 0.2)) % (H + 40) - 20; ctx.moveTo(x, y); ctx.lineTo(x - sl, y + 18); }
  ctx.stroke();
}
function drawNight() {
  const dark = ENV.night ? 0.8 : ENV.dusk ? 0.32 : 0;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (dark > 0) {
    const lc = lightCx, lw = lightCv.width, lh = lightCv.height, sc = lw / W;
    lc.globalCompositeOperation = 'source-over'; lc.clearRect(0, 0, lw, lh); lc.fillStyle = 'rgba(4,7,18,' + dark + ')'; lc.fillRect(0, 0, lw, lh);
    lc.globalCompositeOperation = 'destination-out';
    const addL = (x, y, r, i) => { const [sx, sy] = w2s(x, y); const R = r * CAM.z * sc; if (sx * sc + R < 0 || sx * sc - R > lw || sy * sc + R < 0 || sy * sc - R > lh) return; const g = lc.createRadialGradient(sx * sc, sy * sc, 0, sx * sc, sy * sc, R); g.addColorStop(0, 'rgba(0,0,0,' + Math.min(1, i) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); lc.fillStyle = g; lc.fillRect(sx * sc - R, sy * sc - R, R * 2, R * 2); };
    for (const L of LIGHTS) addL(L.x, L.y, L.r, L.i * Math.min(1, L.life / L.max * 1.5));
    for (const B of BUILDINGS) { if (B.x1 < VIEW.l || B.x0 > VIEW.r) continue; for (const bay of B.bays) if (!bay.broken && bay.lit) addL((bay.x0 + bay.x1) / 2, bay.y0 + 1.6, 2.6, 0.75); }
    if (ENV.flashT > 0) { lc.fillStyle = 'rgba(0,0,0,' + ENV.flashT + ')'; lc.fillRect(0, 0, lw, lh); }
    ctx.drawImage(lightCv, 0, 0, W, H);
  }
  // warm glow (bloom)
  ctx.globalCompositeOperation = 'lighter';
  for (const L of LIGHTS) {
    if (L.c === 'head' || L.c === 'sign') continue; const [sx, sy] = w2s(L.x, L.y); const R = L.r * CAM.z * 0.7; if (sx + R < 0 || sx - R > W || sy + R < 0 || sy - R > H) continue;
    const a = 0.22 * L.i * Math.min(1, L.life / L.max * 1.5) * (dark > 0 ? 1.2 : 0.6);
    const col = L.c === 'blue' ? '150,180,255' : L.c === 'cc' ? '255,100,200' : L.c === 'red' ? '255,40,40' : L.c === 'eye' ? '255,210,60' : '255,150,60';
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R); g.addColorStop(0, 'rgba(' + col + ',' + a + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = g; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  if (ENV.flashT > 0.02) { ctx.fillStyle = 'rgba(255,250,235,' + Math.min(0.85, ENV.flashT * (ENV.nukeFlash > 0 ? 1 : 0.35)) + ')'; ctx.fillRect(0, 0, W, H); }
  if (TIME.chaos > 0) { ctx.fillStyle = 'rgba(120,40,140,.22)'; ctx.fillRect(0, 0, W, H); }
  // soft vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

/* ---------- frame ---------- */
function render() {
  CAM.sx = (Math.random() - 0.5) * CAM.shake * 0.9; CAM.sy = (Math.random() - 0.5) * CAM.shake * 0.9;
  VIEW.l = CAM.x - W / 2 / CAM.z - 2; VIEW.r = CAM.x + W / 2 / CAM.z + 2; VIEW.b = CAM.y - H / 2 / CAM.z - 2; VIEW.t = CAM.y + H / 2 / CAM.z + 2;
  drawSky();
  worldXf();
  drawGround();
  drawBuildingsBack();
  // who is inside a building (behind the walls)?
  const inside = [], outside = [];
  for (const p of PEOPLE) { if (p.inHole) continue; const c = p.pos(); if (c.x < VIEW.l - 3 || c.x > VIEW.r + 3 || c.y > VIEW.t + 3 || c.y < VIEW.b - 3) continue; let inn = false; if (c.y > 0.3) for (const B of BUILDINGS) { if (c.x < B.x0 || c.x > B.x1) continue; for (const bay of B.bays) if (!bay.broken && c.x > bay.x0 - 0.1 && c.x < bay.x1 + 0.1 && c.y > bay.y0 && c.y < bay.y1 && bay.f > 0) { inn = true; break; } if (inn) break; } (inn ? inside : outside).push(p); }
  for (const p of inside) drawPerson(p);
  drawBuildingsFront();
  drawLoose();
  for (const o of PROPS) drawProp(o);
  for (const c of CARS) drawCar(c);
  for (const o of ORGANS) drawOrgan(o);
  for (const p of outside) drawPerson(p);
  for (const h of HEROES) drawHero(h);
  drawParticles();
  drawChaosFx();
  drawGroundFront();
  if (GRAB.joint && GRAB.body) { const t = GRAB.target; const q = GRAB.body.getWorldPoint(GRAB.local); ctx.strokeStyle = 'rgba(242,183,5,.8)'; ctx.lineWidth = 2 / CAM.z; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(t.x, t.y); ctx.stroke(); ctx.fillStyle = '#f2b705'; ctx.beginPath(); ctx.arc(t.x, t.y, 5 / CAM.z, 0, TAU); ctx.fill(); }
  drawRain();
  drawNight();
}
