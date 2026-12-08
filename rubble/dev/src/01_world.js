/* RUBBLE world: physics, materials, breakable pieces, support (what holds what up) */
let world = null, groundBody = null;
const GRAV = -13;
let WORLD_L = -180, WORLD_R = 180;
const CAT = { WORLD: 1, PART: 2, SMALL: 4, HERO: 8, WATERSENSE: 16 };
const MAT = {
  concrete: { hp: 95, dens: 2.4, fric: 0.75, brittle: 9, snd: 'rock', tex: 'concrete_wall_003', col: '#9a978f', side: '#6c6a64', flam: 0 },
  brick: { hp: 70, dens: 2.0, fric: 0.8, brittle: 8, snd: 'rock', tex: 'red_brick_03', col: '#9b5444', side: '#6a3a30', flam: 0 },
  plaster: { hp: 60, dens: 1.6, fric: 0.7, brittle: 7, snd: 'rock', tex: 'beige_wall_001', col: '#cfc4ad', side: '#9a917f', flam: 0 },
  wood: { hp: 45, dens: 0.7, fric: 0.6, brittle: 11, snd: 'wood', tex: 'weathered_brown_planks', col: '#7a5a3c', side: '#4e3824', flam: 1 },
  metal: { hp: 260, dens: 4.5, fric: 0.5, brittle: 40, snd: 'metal', tex: 'rusty_metal_02', col: '#6f7378', side: '#46494d', flam: 0 },
  glass: { hp: 8, dens: 2.2, fric: 0.3, brittle: 3, snd: 'glass', tex: null, col: 'rgba(150,200,230,.55)', side: 'rgba(90,130,160,.6)', flam: 0 },
  rock: { hp: 400, dens: 3.0, fric: 0.9, brittle: 60, snd: 'rock', tex: 'aerial_rocks_02', col: '#6b655d', side: '#47423c', flam: 0 },
};
const PIECES = new Set();        // every breakable block (static or loose)
const BUILDINGS = new Set();
const POST = [];                 // contact hits queued during the physics step
let impactSnd = 0;               // limits impact sounds per frame

function newWorld() {
  if (world) { PIECES.clear(); BUILDINGS.clear(); }
  world = pl.World({ gravity: V(0, GRAV) });
  groundBody = world.createBody();
  groundBody.createFixture(pl.Edge(V(WORLD_L - 40, 0), V(WORLD_R + 40, 0)), { friction: 0.85, filterCategoryBits: CAT.WORLD });
  groundBody.createFixture(pl.Box(1, 400, V(WORLD_L - 1, 380), 0), { friction: 0.5 });
  groundBody.createFixture(pl.Box(1, 400, V(WORLD_R + 1, 380), 0), { friction: 0.5 });
  groundBody.setUserData({ t: 'ground' });
  world.on('post-solve', (c, imp) => {
    const n = imp.normalImpulses; const I = (n[0] || 0) + (n[1] || 0);
    if (I < 1.2) return;
    POST.push(c.getFixtureA(), c.getFixtureB(), I, c);
  });
}

function bodyMass(b) { return Math.max(0.01, b.getMass()); }
function udata(b) { return b.getUserData() || {}; }

/* ---------- Piece ---------- */
class Piece {
  constructor(x, y, w, h, mat, o = {}) {
    this.w = w; this.h = h; this.m = MAT[mat]; this.mat = mat;
    this.hpMax = this.hp = o.hp || this.m.hp * (0.55 + 0.45 * Math.min(3, w * h));
    this.build = o.build || null; this.kind = o.kind || 'block';
    this.links = []; this.grounded = y - h / 2 < 0.06; this.loose = !!o.loose;
    this.born = TIME.t; this.burn = 0; this.decals = null; this.seed = Math.random() * 1000; this.cracks = null;
    this.body = world.createBody({ type: this.loose ? 'dynamic' : 'static', position: V(x, y), angle: o.angle || 0, bullet: false });
    this.body.createFixture(pl.Box(w / 2, h / 2), { density: this.m.dens, friction: this.m.fric, restitution: 0.04, filterCategoryBits: (w * h < 0.12 ? CAT.SMALL : CAT.WORLD), filterMaskBits: (w * h < 0.12 ? (CAT.WORLD | CAT.PART | CAT.HERO) : 0xffff) });
    this.body.setUserData({ t: 'piece', o: this });
    if (this.loose) { if (o.vel) this.body.setLinearVelocity(o.vel); if (o.av) this.body.setAngularVelocity(o.av); }
    PIECES.add(this);
    if (this.loose) DEBRIS.push(this);
  }
  get x() { return this.body.getPosition().x; } get y() { return this.body.getPosition().y; }
  loosen(push) {
    if (this.loose || this.dead) return;
    this.loose = true; this.body.setType('dynamic'); this.body.setAwake(true); this.born = TIME.t;
    if (push) this.body.applyLinearImpulse(V(push.x * bodyMass(this.body), push.y * bodyMass(this.body)), this.body.getWorldCenter(), true);
    if (this.build) this.build.dirty = true;
    DEBRIS.push(this);
  }
  damage(a, srcX, srcY) {
    if (this.dead || a <= 0) return;
    this.hp -= a;
    if (!this.cracks && this.hp < this.hpMax * 0.75 && this.mat !== 'glass') this.cracks = makeCracks(this);
    if (this.hp <= 0) { this.shatter(srcX, srcY); return; }
    if (!this.loose && a > this.hpMax * 0.42) {
      const dx = this.x - (srcX ?? this.x), dy = this.y - (srcY ?? this.y), d = Math.hypot(dx, dy) || 1;
      this.loosen({ x: dx / d * a * 0.04, y: dy / d * a * 0.04 });
    }
  }
  shatter(srcX, srcY) {
    if (this.dead) return;
    const b = this.body, p = b.getPosition(), ang = b.getAngle(), v = b.getLinearVelocity(), av = b.getAngularVelocity();
    const w = this.w, h = this.h, area = w * h;
    matBreakSound(this.mat, p.x, p.y, Math.min(1, area / 2 + 0.3));
    dustBurst(p.x, p.y, w, h, this.m, area);
    if (this.mat === 'glass') { glassBurst(p.x, p.y, w, h, v); this.remove(); return; }
    if (area > 0.3 && Math.min(w, h) > 0.2 && PIECES.size < MAXP.pieces) {
      const along = w >= h; const len = along ? w : h; const n = len > 2.2 ? 3 : 2;
      const cuts = [0]; for (let i = 1; i < n; i++) cuts.push(i / n + rnd(-0.12, 0.12)); cuts.push(1);
      const c = Math.cos(ang), s = Math.sin(ang);
      for (let i = 0; i < n; i++) {
        const a0 = cuts[i] * len - len / 2, a1 = cuts[i + 1] * len - len / 2, mid = (a0 + a1) / 2, sz = a1 - a0;
        const lx = along ? mid : 0, ly = along ? 0 : mid;
        const wx = p.x + lx * c - ly * s, wy = p.y + lx * s + ly * c;
        const cw = along ? sz * 0.98 : w * rnd(0.8, 0.98), ch = along ? h * rnd(0.8, 0.98) : sz * 0.98;
        const ex = (wx - (srcX ?? p.x)), ey = (wy - (srcY ?? p.y)), ed = Math.hypot(ex, ey) || 1;
        const kick = srcX == null ? 1 : 3;
        const np = new Piece(wx, wy, cw, ch, this.mat, { loose: true, angle: ang + rnd(-0.15, 0.15), hp: this.hpMax * 0.45, vel: V(v.x + ex / ed * kick + rnd(-1, 1), v.y + ey / ed * kick + rnd(0, 1.5)), av: av + rnd(-2, 2) });
        np.decals = this.decals ? this.decals.filter((d, k) => k % n === i) : null;
        np.burn = this.burn;
      }
    }
    this.remove();
  }
  remove() {
    if (this.dead) return; this.dead = true;
    if (this.build) { this.build.dirty = true; for (const l of this.links) { const i = l.p.links.findIndex(q => q.p === this); if (i >= 0) l.p.links.splice(i, 1); } }
    this.links.length = 0; PIECES.delete(this); safeDestroy(this.body);
    if (this.fire) this.fire.dead = true;
  }
}
const DEBRIS = []; // loose pieces in order (for clean-up)
const MAXP = { pieces: 1400, debrisLoose: 420, people: 60, parts: 380, particles: 2200, decals: 1600 };
function safeDestroy(b) { if (!b || b.m_destroyed) return; if (world.isLocked()) { KILLQ.push(b); return; } try { world.destroyBody(b); } catch (e) { } }
const KILLQ = [];

/* crack lines drawn on hurt blocks (local coords, in -0.5..0.5) */
function makeCracks(p) {
  const out = []; const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    let x = rnd(-0.4, 0.4), y = rnd(-0.4, 0.4); const pts = [x, y]; let a = rnd(0, TAU);
    for (let k = 0; k < 4; k++) { a += rnd(-0.9, 0.9); x += Math.cos(a) * 0.18; y += Math.sin(a) * 0.18; pts.push(clamp(x, -0.5, 0.5), clamp(y, -0.5, 0.5)); }
    out.push(pts);
  }
  return out;
}

/* ---------- support: anything not connected to the ground falls ---------- */
function linkPieces(list) {
  const tol = 0.06;
  for (let i = 0; i < list.length; i++) {
    const a = list[i], ax = a.x, ay = a.y;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j], bx = b.x, by = b.y;
      const ox = (a.w + b.w) / 2 - Math.abs(ax - bx), oy = (a.h + b.h) / 2 - Math.abs(ay - by);
      if (ox < -tol || oy < -tol) continue;
      if (ox > 0.05 && Math.abs(oy) <= tol) { a.links.push({ p: b, v: true }); b.links.push({ p: a, v: true }); }
      else if (oy > 0.05 && Math.abs(ox) <= tol) { a.links.push({ p: b, v: false }); b.links.push({ p: a, v: false }); }
    }
  }
}
function settleBuilding(B) {
  B.dirty = false;
  const best = new Map(), q = [];
  for (const p of B.pieces) if (!p.dead && !p.loose && p.grounded) { best.set(p, 0); q.push(p); }
  while (q.length) {
    const p = q.shift(), h = best.get(p);
    for (const l of p.links) {
      const o = l.p; if (o.dead || o.loose) continue;
      const nh = l.v ? 0 : h + 1; if (nh > (o.span || 2)) continue;
      const cur = best.get(o); if (cur === undefined || nh < cur) { best.set(o, nh); q.push(o); }
    }
  }
  let fell = 0;
  for (const p of B.pieces) if (!p.dead && !p.loose && !best.has(p)) { p.loosen(); fell++; }
  if (fell > 6) { sfx('rumble', Math.min(1, fell / 40), 1, B.cx, 5); shake(Math.min(1.2, fell / 60)); }
  B.pieces = B.pieces.filter(p => !p.dead && !p.loose);
  for (const bay of B.bays) if (!bay.broken && !bayHeld(bay)) breakBay(bay);
}

/* ---------- contacts: turn hits into damage ---------- */
function processHits() {
  impactSnd = 0;
  const seen = new Set();
  for (let i = 0; i < POST.length; i += 4) {
    const fa = POST[i], fb = POST[i + 1], I = POST[i + 2];
    if (seen.has(POST[i + 3])) continue; seen.add(POST[i + 3]);
    const ba = fa.getBody(), bb = fb.getBody(); const ua = udata(ba), ub = udata(bb);
    hitOne(ba, ua, bb, ub, I); hitOne(bb, ub, ba, ua, I);
  }
  POST.length = 0;
}
function hitOne(b, u, ob, ou, I) {
  if (!u.t) return;
  const om = ob.isStatic() ? 99999 : bodyMass(ob);
  if (u.t === 'piece') {
    const p = u.o; if (p.dead) return;
    if (!p.loose) { // static block hit by something moving
      if (ob.isStatic()) return;
      const thr = 7 * (p.m.brittle / 9);
      if (I > thr) {
        const pos = ob.getPosition();
        p.damage((I - thr) * 1.25 * (ou.t === 'hero' ? 2.2 : 1), pos.x, pos.y);
        if (impactSnd < 3 && I > 20) { impactSnd++; matHitSound(p.mat, p.x, p.y, Math.min(1, I / 120)); }
      }
    } else {
      const dv = I / bodyMass(b);
      if (dv > p.m.brittle) {
        p.damage((dv - p.m.brittle) * p.hpMax * 0.09);
        if (impactSnd < 4 && dv > p.m.brittle + 3) { impactSnd++; matHitSound(p.mat, p.x, p.y, Math.min(1, dv / 30)); }
      }
    }
  } else if (u.o && u.o.onHit) u.o.onHit(b, u, ob, ou, I, om);
}

function matBreakSound(mat, x, y, v) {
  if (mat === 'glass') sfx('glass', 0.7 * v, rnd(0.9, 1.1), x, y, 4);
  else if (mat === 'wood') sfx('wood', 0.8 * v, rnd(0.85, 1.1), x, y, 4);
  else if (mat === 'metal') sfx('metal', 0.8 * v, rnd(0.9, 1.1), x, y, 3);
  else sfx('rock', 0.9 * v, rnd(0.8, 1.05), x, y, 5);
}
function matHitSound(mat, x, y, v) {
  if (mat === 'glass') sfx('glass', 0.4 * v, rnd(1, 1.3), x, y, 3);
  else if (mat === 'metal') sfx('metal', 0.6 * v, rnd(0.9, 1.2), x, y, 3);
  else if (mat === 'wood') sfx('wood', 0.5 * v, rnd(1, 1.3), x, y, 3);
  else sfx(Math.random() < 0.5 ? 'rfall' : 'hit', 0.6 * v, rnd(0.8, 1.1), x, y, 4);
}

/* ---------- queries ---------- */
function bodiesIn(x, y, r, fn) {
  const seen = new Set();
  const list = [];
  world.queryAABB(pl.AABB(V(x - r, y - r), V(x + r, y + r)), f => { const b = f.getBody(); if (!seen.has(b)) { seen.add(b); list.push(b, f); } return true; });
  for (let i = 0; i < list.length; i += 2) { const b = list[i]; if (b.m_destroyed) continue; fn(b, list[i + 1]); }
}
function bodyAt(x, y, pad = 0.25) {
  let best = null, bestPri = -1; const pt = V(x, y);
  world.queryAABB(pl.AABB(V(x - pad, y - pad), V(x + pad, y + pad)), f => {
    const b = f.getBody(); const u = udata(b); if (!u.t || u.t === 'ground' || f.isSensor()) return true;
    let inside = f.testPoint(pt);
    if (!inside && pad > 0) { const c = b.getPosition(); inside = Math.hypot(c.x - x, c.y - y) < pad + 0.35; }
    if (!inside) return true;
    const pri = { part: 9, hero: 9, organ: 8, prop: 7, piece: b.isStatic() ? 2 : 6 }[u.t] || 1;
    if (pri > bestPri) { bestPri = pri; best = b; }
    return true;
  });
  return best;
}
function groundYAt(x, fromY = 400, ignore = null) {
  let hitY = 0;
  world.rayCast(V(x, fromY), V(x, -1), (f, p, n, frac) => {
    const u = udata(f.getBody()); if (f.isSensor() || u.t === 'part' || u.t === 'organ' || (ignore && ignore(f))) return -1;
    hitY = p.y; return frac;
  });
  return hitY;
}

/* clean up loose debris so the phone never chokes */
function trimDebris() {
  for (let i = DEBRIS.length - 1; i >= 0; i--) { if (DEBRIS[i].dead) DEBRIS.splice(i, 1); }
  let over = DEBRIS.length - MAXP.debrisLoose * QUAL.mul;
  for (let i = 0; i < DEBRIS.length && over > 0; i++) {
    const p = DEBRIS[i]; if (p.w * p.h < 1.2 || over > 60) { dustBurst(p.x, p.y, p.w, p.h, p.m, 0.2); p.remove(); over--; }
  }
  for (const p of DEBRIS) {
    if (p.dead) continue;
    if (p.y < -40) p.remove();
    else if (p.w * p.h < 0.1 && TIME.t - p.born > 25) p.remove();
  }
}
