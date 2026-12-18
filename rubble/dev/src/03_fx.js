/* RUBBLE effects: particles, blood, decals, fire, explosions, shockwaves, lights */
const TIME = { t: 0, slow: false, paused: false, scale: 1 };
const QUAL = { mul: 1, dpr: 1, level: 2 };
const ENV = { night: false, dusk: false, weather: 'clear', wind: 0, rainAmt: 0, flashT: 0, nukeFlash: 0, lightning: [] };
const P = [];                 // live particles
const PFREE = [];
const GDECALS = [];           // blood/scorch on the ground {x,r,a,c}
const LIGHTS = [];            // short lights for night {x,y,r,i,c,life,max}
const WAVES = [];             // traveling shockwaves
const FIRES = new Set();

function resetFx() { P.length = 0; GDECALS.length = 0; LIGHTS.length = 0; WAVES.length = 0; FIRES.clear(); }
function part(type, x, y, vx, vy, life, size, col, o) {
  if (P.length >= MAXP.particles * QUAL.mul) { if (type !== 'blood') return null; P.shift(); }
  const p = PFREE.pop() || {};
  p.type = type; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life; p.s = size; p.col = col;
  p.rot = Math.random() * TAU; p.vr = rnd(-8, 8); p.g = 1; p.drag = 0; p.grow = 0; p.bounce = 0; p.a = 1;
  if (o) Object.assign(p, o);
  P.push(p); return p;
}
function shake(a) { if (SET.shake) CAM.shake = Math.min(2.2, Math.max(CAM.shake, a)); }
function light(x, y, r, i, c, life) { if (LIGHTS.length > 60) LIGHTS.shift(); LIGHTS.push({ x, y, r, i, c, life, max: life }); }

function dustBurst(x, y, w, h, m, amt) {
  const n = Math.min(14, 3 + Math.floor(amt * 6)) * QUAL.mul;
  for (let i = 0; i < n; i++) {
    part('dust', x + rnd(-w / 2, w / 2), y + rnd(-h / 2, h / 2), rnd(-1.5, 1.5), rnd(-0.2, 1.6), rnd(1.2, 2.6), rnd(0.4, 1.0) * Math.sqrt(Math.max(0.3, amt)), m.side, { g: 0.03, drag: 1.4, grow: 0.9 });
    if (i % 2 === 0) part('chip', x + rnd(-w / 2, w / 2), y + rnd(-h / 2, h / 2), rnd(-4, 4), rnd(0, 5), rnd(1.5, 3), rnd(0.05, 0.14), m.col, { bounce: 0.3 });
  }
}
function glassBurst(x, y, w, h, v) {
  const n = Math.min(26, 6 + Math.floor(w * h * 2)) * QUAL.mul;
  for (let i = 0; i < n; i++) part('glass', x + rnd(-w / 2, w / 2), y + rnd(-h / 2, h / 2), (v ? v.x : 0) + rnd(-3, 3), (v ? v.y : 0) + rnd(-1, 3), rnd(1.4, 2.6), rnd(0.05, 0.16), null, { bounce: 0.25 });
}

/* ---------- blood ---------- */
function bleed(x, y, vx, vy, n, spread = 3, size = 1) {
  n = Math.ceil(n * QUAL.mul);
  for (let i = 0; i < n; i++) part('blood', x, y, vx + rnd(-spread, spread), vy + rnd(-spread, spread), rnd(1.2, 3), rnd(0.035, 0.09) * size, null, { stick: 1 });
}
function addGroundDecal(x, r, c) {
  for (let i = GDECALS.length - 1; i >= Math.max(0, GDECALS.length - 40); i--) {
    const d = GDECALS[i]; if (d.c === c && Math.abs(d.x - x) < d.r * 0.7) { d.r = Math.min(c === 'scorch' ? 9 : 1.5, d.r + r * 0.25); return; }
  }
  if (GDECALS.length > MAXP.decals * 0.5) GDECALS.shift();
  GDECALS.push({ x, r, c, s: Math.random() });
}
function addBodyDecal(b, x, y, r) {
  const u = udata(b); const o = u.o; if (!o) return false;
  const holder = u.t === 'part' ? (o.decalsFor ? o.decalsFor(u.part) : null) : o;
  if (!holder) return false;
  const lp = b.getLocalPoint(V(x, y));
  const arr = holder.decals || (holder.decals = []);
  if (arr.length > 46) arr.splice(rndi(0, arr.length - 1), 1);
  arr.push({ x: lp.x, y: lp.y, r: r * rnd(1.1, 1.9), drip: b.isStatic() && Math.random() < 0.35 ? 0.01 : 0 });
  return true;
}
function stickBlood(p) {
  if (p.y <= 0.02) { addGroundDecal(p.x, p.s * 3, 'blood'); return true; }
  let hit = false; const pt = V(p.x, p.y);
  world.queryAABB(pl.AABB(V(p.x - 0.02, p.y - 0.02), V(p.x + 0.02, p.y + 0.02)), f => {
    if (f.isSensor()) return true;
    const u = udata(f.getBody()); if (!u.t || u.t === 'ground') return true;
    if (f.testPoint(pt)) { hit = addBodyDecal(f.getBody(), p.x, p.y, p.s); return false; }
    return true;
  });
  return hit;
}

/* ---------- particles update ---------- */
function updateParticles(dt) {
  const wind = ENV.wind;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    p.life -= dt;
    if (p.life <= 0) { P.splice(i, 1); PFREE.push(p); continue; }
    p.vy += GRAV * p.g * dt;
    if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
    if (p.type === 'smoke' || p.type === 'dust' || p.type === 'fire') p.vx += wind * dt * 0.6;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.grow) p.s += p.grow * dt;
    if (p.type === 'blood') {
      if (p.y <= 0.02 || ((i + FRAME) & 1) === 0) { if (stickBlood(p)) { P.splice(i, 1); PFREE.push(p); continue; } }
    } else if (p.bounce && p.y < 0.02 && p.vy < 0) { p.y = 0.02; p.vy *= -p.bounce; p.vx *= 0.6; p.vr *= 0.5; if (Math.abs(p.vy) < 0.4) { p.vy = 0; p.g = 0; p.vx *= 0.9; } }
    else if (p.type === 'ring') { p.s += p.grow * dt; }
  }
  for (let i = LIGHTS.length - 1; i >= 0; i--) { LIGHTS[i].life -= dt; if (LIGHTS[i].life <= 0) LIGHTS.splice(i, 1); }
}

/* ---------- fire ---------- */
class Fire {
  constructor(body, x, y, life = 18, size = 1) {
    this.body = body; this.life = life; this.size = size; this.t = 0; this.spreadT = rnd(1, 2.5);
    if (body) { const lp = body.getLocalPoint(V(x, y)); this.lx = lp.x; this.ly = lp.y; const u = udata(body); if (u.o) { u.o.fire = this; } this.owner = u; }
    else { this.x = x; this.y = y; }
    FIRES.add(this);
  }
  pos() { if (this.body) { if (!this.body.isActive || !world) return null; const p = this.body.getWorldPoint(V(this.lx, this.ly)); return p; } return { x: this.x, y: this.y }; }
  update(dt) {
    this.t += dt; this.life -= dt * (ENV.rainAmt > 0.3 ? 3 : 1);
    const o = this.owner && this.owner.o;
    if (this.dead || this.life <= 0 || (o && (o.dead || o.removed))) { this.dead = true; if (o && o.fire === this) o.fire = null; FIRES.delete(this); return; }
    const p = this.pos(); if (!p) { this.dead = true; FIRES.delete(this); return; }
    const k = Math.min(1, this.t / 1.5) * Math.min(1, this.life / 2) * this.size;
    if (Math.random() < 0.9 * QUAL.mul) part('fire', p.x + rnd(-0.35, 0.35) * k, p.y + rnd(-0.2, 0.3), rnd(-0.4, 0.4), rnd(1.5, 3.2), rnd(0.4, 0.8), rnd(0.25, 0.55) * (0.6 + k), null, { g: 0, drag: 0.6, grow: -0.35 });
    if (Math.random() < 0.25 * QUAL.mul) part('smoke', p.x + rnd(-0.3, 0.3), p.y + 0.6, rnd(-0.3, 0.3), rnd(1.2, 2.2), rnd(2.5, 4.5), rnd(0.4, 0.8) * (0.6 + k), null, { g: 0, drag: 0.25, grow: 0.7 });
    if (FRAME % 4 === 0) light(p.x, p.y + 0.4, 5 + 4 * k, 0.55 * k, 'fire', 0.12);
    // burn what it's on
    if (o) {
      if (this.owner.t === 'piece') { o.burn = Math.min(1, (o.burn || 0) + dt * 0.04); if (o.m.flam) o.damage(dt * 3.2); }
      else if (o.burnHit) o.burnHit(dt, this.owner);
    }
    // spread
    this.spreadT -= dt;
    if (this.spreadT <= 0) {
      this.spreadT = rnd(1.6, 3.2);
      if (FIRES.size < 46) bodiesIn(p.x, p.y, 1.6, b => {
        const u = udata(b); if (!u.o || u.o.fire || u.o.dead) return;
        const flam = u.t === 'piece' ? u.o.m.flam : (u.o.flam || 0);
        if (flam && Math.random() < 0.35 * flam) { const c = b.getWorldCenter(); new Fire(b, c.x, c.y, rnd(10, 22)); }
      });
    }
  }
}
function igniteAt(x, y, life = 16) {
  if (FIRES.size > 60) return;
  const b = bodyAt(x, y, 0.3);
  if (b) { const u = udata(b); if (u.o && u.o.fire) { u.o.fire.life = Math.max(u.o.fire.life, life); return; } new Fire(b, x, y, life); }
  else new Fire(null, x, Math.max(0.1, y), life * 0.6, 0.8);
  sfx('fire', 0.4, 1, x, y, 2);
}

/* ---------- explosions ---------- */
function explode(x, y, Pw, o = {}) {
  const R = 3.2 * Math.sqrt(Pw) + 1;
  const big = Pw >= 6;
  // look + sound
  const flashN = Math.min(70, 12 + Pw * 6) * QUAL.mul;
  for (let i = 0; i < flashN; i++) {
    const a = rnd(0, TAU), s = rnd(2, 9) * Math.sqrt(Pw);
    part('fire', x + Math.cos(a) * rnd(0, R * 0.25), y + Math.sin(a) * rnd(0, R * 0.25), Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6 + 2, rnd(0.35, 0.9), rnd(0.6, 1.5) * Math.sqrt(Pw) * 0.7, null, { g: -0.05, drag: 2.4, grow: 0.6 });
  }
  for (let i = 0; i < flashN * 0.6; i++) part('smoke', x + rnd(-R, R) * 0.4, y + rnd(0, R * 0.3), rnd(-2, 2) * Math.sqrt(Pw), rnd(1, 4), rnd(3, 7), rnd(0.8, 1.6) * Math.sqrt(Pw) * 0.7, null, { g: 0, drag: 0.6, grow: 0.9 });
  for (let i = 0; i < flashN * 0.5; i++) { const a = rnd(0, TAU), s = rnd(10, 28) * Math.min(3, Math.sqrt(Pw)); part('spark', x, y, Math.cos(a) * s, Math.sin(a) * s, rnd(0.3, 0.9), rnd(0.04, 0.08), null, { g: 0.6, drag: 0.8 }); }
  part('ring', x, y, 0, 0, 0.35, R * 0.3, null, { g: 0, grow: R * 5 });
  light(x, y, R * 4.5, 1.6, 'boom', big ? 1.3 : 0.45);
  ENV.flashT = Math.max(ENV.flashT, Math.min(1, 0.15 + Pw * 0.05));
  if (!o.silent) {
    if (Pw >= 30) { sfx('exp_huge', 1, 0.7, x, y); sfx('exp_big', 1, 0.6, x, y); sfx('rumble', 1, 0.8); }
    else if (Pw >= 4) { sfx(pick(['exp_big', 'exp_huge']), 1, rnd(0.85, 1.05), x, y); sfx('exp_med', 0.6, 0.8, x, y); }
    else if (Pw >= 1.5) sfx(pick(['exp_med', 'exp_med2', 'exp_big']), 0.95, rnd(0.9, 1.1), x, y);
    else sfx(pick(['exp_small', 'exp_med2']), 0.85, rnd(0.9, 1.2), x, y);
  }
  const camD = Math.hypot((x - CAM.x) * CAM.z / W, (y - CAM.y) * CAM.z / H);
  shake(Math.min(2.2, Pw * 0.18 + 0.25) / (1 + camD * 0.8));
  buzz(Math.min(400, 40 + Pw * 20));
  addGroundDecal(x, Math.min(9, R * 0.5), 'scorch');
  // push + damage
  const people = new Set();
  bodiesIn(x, y, R * 1.7, (b) => {
    const u = udata(b); if (!u.t || u.t === 'ground') return;
    const c = b.getWorldCenter(); let dx = c.x - x, dy = c.y - y; const d = Math.hypot(dx, dy) || 0.01; dx /= d; dy /= d;
    if (u.t === 'piece' && !u.o.loose) {
      const pc = u.o; const dd = Math.max(0, d - Math.hypot(pc.w, pc.h) * 0.4);
      const f = clamp(1 - dd / R, 0, 1); if (f > 0) { pc.damage(Pw * 95 * Math.pow(f, 1.25), x, y); if (f > 0.5) pc.burn = Math.min(1, (pc.burn || 0) + f * 0.5); }
      return;
    }
    if (u.t === 'part') { people.add(u.o); return; }
    if (u.o && u.o.blast) { u.o.blast(x, y, Pw, R, b); if (u.t === 'hero') return; }
    const f = clamp(1 - d / (R * 1.7), 0, 1); if (f <= 0) return;
    const m = bodyMass(b); const dv = Pw * 24 * f / (1 + m * 0.012);
    b.applyLinearImpulse(V(dx * dv * m, (dy + 0.35) * dv * m), c, true); b.applyAngularImpulse(rnd(-1, 1) * dv * m * 0.2, true);
    if (u.t === 'piece') { if (f > 0.4) u.o.damage(Pw * 50 * f, x, y); if (f > 0.5) u.o.burn = Math.min(1, (u.o.burn || 0) + f * 0.4); }
  });
  for (const pp of people) pp.blast(x, y, Pw, R);
  for (const B of BUILDINGS) for (const bay of B.bays) if (!bay.broken) {
    const bx = (bay.x0 + bay.x1) / 2, by = (bay.y0 + bay.y1) / 2; const d = Math.hypot(bx - x, by - y);
    const glassy = bay.kind === 'glass' || bay.kind === 'lobby' || bay.kind === 'shopfront' || bay.kind === 'window';
    if (d < R * (glassy ? 2.4 : 1.1)) { if (glassy && d > R * 0.9) { bay.glassGone = true; glassBurst(bx, by, (bay.x1 - bay.x0) * 0.8, (bay.y1 - bay.y0) * 0.6, V(clamp((bx - x) * 0.5, -10, 10), 1)); if (d < R * 1.6) sfx('glass', 0.3, rnd(0.9, 1.2), bx, by, 4); } else breakBay(bay, { x, y }); }
  }
  // fire
  if (!o.nofire) {
    const n = Math.min(8, Math.ceil(Pw * 1.5));
    for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI), r = rnd(0, R * 0.8); const fx = x + Math.cos(a) * r, fy = Math.max(0.1, y + Math.sin(a) * r * 0.5); if (Math.random() < 0.55) igniteAt(fx, fy, rnd(6, 16)); }
  }
  if (big) WAVES.push(makeWave(x, y, R, R * (Pw >= 30 ? 6 : 3), Pw));
  panicAll(x, y, R * 9);
  if (Pw >= 4) loopVol('siren', 0.0), (ENV.sirenT = Math.max(ENV.sirenT || 0, 25));
  for (const h of HEROES) if (h.flee) h.flee(x, y, R * (big ? 6 : 2));
}
function makeWave(x, y, r0, r1, Pw) {
  const list = [];
  bodiesIn(x, y, r1, (b) => { const u = udata(b); if (!u.t || u.t === 'ground') return; const c = b.getWorldCenter(); const d = Math.hypot(c.x - x, c.y - y); if (d > r0) list.push({ b, d, u }); });
  list.sort((a, b) => a.d - b.d);
  return { x, y, r: r0, r0, r1, Pw, list, i: 0, speed: Pw >= 30 ? 70 : 45 };
}
function updateWaves(dt) {
  for (let w = WAVES.length - 1; w >= 0; w--) {
    const W_ = WAVES[w]; W_.r += W_.speed * dt;
    while (W_.i < W_.list.length && W_.list[W_.i].d <= W_.r) {
      const { b, d, u } = W_.list[W_.i++];
      if (!b.getUserData() || (u.o && (u.o.dead && u.t !== 'part'))) continue;
      const f = clamp(1 - (d - W_.r0) / (W_.r1 - W_.r0), 0, 1) * 0.7;
      if (u.t === 'piece' && !u.o.loose) { if (!u.o.dead) u.o.damage(W_.Pw * 18 * f * f, W_.x, W_.y); continue; }
      if (u.t === 'part') { if (u.o.wave) u.o.wave(W_.x, W_.y, W_.Pw, f); continue; }
      if (b.isStatic()) continue;
      const c = b.getWorldCenter(); const dx = (c.x - W_.x) / (d || 1), dy = (c.y - W_.y) / (d || 1), m = bodyMass(b);
      const dv = W_.Pw * 6 * f / (1 + m * 0.02);
      b.applyLinearImpulse(V(dx * dv * m, (Math.abs(dy) + 0.4) * dv * m), c, true);
    }
    for (const B of BUILDINGS) for (const bay of B.bays) if (!bay.broken && !bay.glassGone) { const bx = (bay.x0 + bay.x1) / 2; if (Math.abs(bx - W_.x) < W_.r && Math.abs(bx - W_.x) > W_.r - W_.speed * dt * 1.5) { bay.glassGone = true; glassBurst(bx, (bay.y0 + bay.y1) / 2, (bay.x1 - bay.x0) * 0.7, (bay.y1 - bay.y0) * 0.5, V(Math.sign(bx - W_.x) * 6, 1)); } }
    if (W_.r >= W_.r1) WAVES.splice(w, 1);
  }
}
