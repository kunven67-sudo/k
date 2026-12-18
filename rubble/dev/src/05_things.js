/* RUBBLE things you spawn: explosives, props, vehicles, crane, boulders */
const PROPS = new Set();
const LATER = [];
function later(t, fn) { LATER.push({ t, fn }); }
function updLater(dt) { for (let i = LATER.length - 1; i >= 0; i--) { const L = LATER[i]; L.t -= dt; if (L.t <= 0) { LATER.splice(i, 1); try { L.fn(); } catch (e) { console.error(e); } } } }

class Prop {
  constructor(kind, x, y, o = {}) {
    this.kind = kind; this.t = 0; this.hp = o.hp || 60; this.flam = o.flam || 0; this.decals = null; this.face = o.face || 1;
    const def = { type: o.static ? 'static' : 'dynamic', position: V(x, y), angle: o.angle || 0, bullet: !!o.bullet, angularDamping: o.ad || 0.1, linearDamping: o.ld || 0 };
    this.body = world.createBody(def);
    const fd = { density: o.dens || 1, friction: o.fric ?? 0.6, restitution: o.rest || 0.1, filterCategoryBits: CAT.WORLD };
    if (o.circle) { this.r = o.circle; this.body.createFixture(pl.Circle(o.circle), fd); }
    else if (o.poly) { this.poly = o.poly; this.body.createFixture(pl.Polygon(o.poly.map(p => V(p[0], p[1]))), fd); }
    else { this.w = o.w; this.h = o.h; this.body.createFixture(pl.Box(o.w / 2, o.h / 2), fd); }
    if (o.vel) this.body.setLinearVelocity(o.vel);
    this.body.setUserData({ t: 'prop', o: this });
    PROPS.add(this); UNDO.push(this);
  }
  get x() { return this.body.getPosition().x; } get y() { return this.body.getPosition().y; }
  remove() { if (this.dead) return; this.dead = true; PROPS.delete(this); if (this.joint) { try { world.destroyJoint(this.joint); } catch (e) { } } if (this.ball) safeDestroy(this.ball); safeDestroy(this.body); if (this.fire) this.fire.dead = true; }
  boom(Pw, delay = 0) {
    if (this.dead || this.booming) return; this.booming = true;
    const go = () => { if (this.dead) return; const p = this.body.getPosition(); this.remove(); explode(p.x, p.y, Pw); };
    if (delay) later(delay, go); else go();
  }
  onHit(b, u, ob, ou, I) {
    const dv = I / bodyMass(b);
    const k = this.kind;
    if (k === 'barrel' || k === 'pump') { if (dv > 11 || I > 60) this.boom(k === 'pump' ? 3 : 2.2, 0.05); }
    else if (k === 'rocket' || k === 'meteor' || k === 'nuke') { if (this.t > 0.05 && ou.t !== 'part' || I > 3) this.boom(this.pow); }
    else if (k === 'tramp' && ou.t) { if (I > 3 && impactSnd < 6) { impactSnd++; sfx('s_spring', 0.6, rnd(0.95, 1.1), this.x, this.y, 3); } }
    else if (k === 'grenade' || k === 'dynamite' || k === 'c4') { if (dv > 2.5 && impactSnd < 6) { impactSnd++; sfx('m_kick', 0.25, rnd(1.4, 1.8), this.x, this.y, 2); } }
  }
  blast(x, y, Pw, R) {
    const d = Math.hypot(this.x - x, this.y - y);
    if ((this.kind === 'barrel' || this.kind === 'pump') && d < R * 1.3) this.boom(this.kind === 'pump' ? 3 : 2.2, rnd(0.06, 0.22));
    else if ((this.kind === 'grenade' || this.kind === 'dynamite' || this.kind === 'c4') && d < R * 1.1) this.boom(this.pow, rnd(0.05, 0.2));
  }
  burnHit(dt) { if (this.kind === 'barrel' || this.kind === 'pump') { this.cook = (this.cook || 0) + dt; if (this.cook > 3.5) this.boom(this.kind === 'pump' ? 3 : 2.2); } }
  update(dt) {
    this.t += dt; const k = this.kind;
    if (k === 'grenade' || k === 'dynamite') {
      this.fuse -= dt;
      if (k === 'dynamite') { const p = this.body.getWorldPoint(V(0.13, 0.04)); if (Math.random() < 0.8) part('spark', p.x, p.y, rnd(-2, 2), rnd(0, 3), rnd(0.15, 0.35), 0.03, null, { g: 0.4 }); if (FRAME % 3 === 0) light(p.x, p.y, 2.5, 0.6, 'fire', 0.08); }
      if (k === 'grenade') { const blink = this.fuse < 1 ? 8 : 3; if (Math.floor(this.fuse * blink) !== this.lastBlink) { this.lastBlink = Math.floor(this.fuse * blink); sfx('m_kick', 0.18, 2.4, this.x, this.y, 2); } }
      if (this.fuse <= 0) this.boom(this.pow);
    } else if (k === 'rocket') {
      const b = this.body, v = b.getLinearVelocity(), p = b.getPosition();
      const a = Math.atan2(v.y, v.x); b.setAngle(a);
      const tail = V(p.x - Math.cos(a) * 0.7, p.y - Math.sin(a) * 0.7);
      part('fire', tail.x, tail.y, -v.x * 0.15 + rnd(-1, 1), -v.y * 0.15 + rnd(-1, 1), rnd(0.12, 0.25), rnd(0.25, 0.45), null, { g: 0, drag: 2, grow: -0.8 });
      part('smoke', tail.x, tail.y, rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(1.5, 2.6), rnd(0.25, 0.45), null, { g: 0, drag: 0.4, grow: 0.8 });
      if (FRAME % 3 === 0) light(tail.x, tail.y, 7, 0.8, 'fire', 0.1);
      b.applyForceToCenter(V(Math.cos(a) * bodyMass(b) * 30, Math.sin(a) * bodyMass(b) * 30 + bodyMass(b) * 13), true);
      if (this.t > 6 || p.y < 0.4) this.boom(this.pow);
    } else if (k === 'meteor') {
      const b = this.body, v = b.getLinearVelocity(), p = b.getPosition();
      for (let i = 0; i < 2; i++) part('fire', p.x + rnd(-0.5, 0.5), p.y + rnd(-0.5, 0.5), -v.x * 0.1 + rnd(-1, 1), -v.y * 0.1 + rnd(-1, 1), rnd(0.25, 0.5), rnd(0.6, 1.2), null, { g: 0, drag: 1.5, grow: -0.6 });
      part('smoke', p.x, p.y, -v.x * 0.05, -v.y * 0.05, rnd(2, 3.5), rnd(0.7, 1.2), null, { g: 0, drag: 0.3, grow: 1.2 });
      if (FRAME % 2 === 0) light(p.x, p.y, 12, 1, 'fire', 0.1);
      if (p.y < 0.8) this.boom(this.pow);
    } else if (k === 'nuke') {
      const b = this.body; b.setAngle(Math.atan2(b.getLinearVelocity().y, b.getLinearVelocity().x) + Math.PI / 2 * 0);
      if (this.y < 1.4) this.boom(this.pow);
    } else if (k === 'c4') {
      if (this.stuckTo && (this.stuckTo.dead) && this.joint) { this.joint = null; }
      if (Math.floor(this.t * 2) % 2 === 0 && FRAME % 6 === 0) light(this.x, this.y, 1.2, 0.8, 'red', 0.1);
    } else if (k === 'banana') {
      for (const p of PEOPLE) {
        if (p.dead || p.state === 'limp' || p.state === 'fall' || p.ctl < 0.9) continue;
        for (const sk of ['shinF', 'shinB']) { const sb = p.parts[sk]; if (!sb) continue; const q = sb.getPosition(); if (Math.abs(q.x - this.x) < 0.45 * p.s && Math.abs(q.y - 0.2 * p.s - this.y) < 0.5 * p.s) { this.slip(p); break; } }
      }
    } else if (k === 'fan') this.fanUpd(dt);
    else if (k === 'magnet') this.magUpd(dt);
    else if (k === 'crane') this.craneUpd(dt);
    if (!this.body.isStatic() && this.y < -30) this.remove();
  }
  slip(p) {
    const f = p.face; for (const sk of ['shinF', 'shinB', 'thighF', 'thighB']) { const b = p.parts[sk]; if (b) b.applyLinearImpulse(V(f * bodyMass(b) * 9, bodyMass(b) * 7), b.getWorldCenter(), true); }
    const c = p.parts.chest; if (c) c.applyLinearImpulse(V(-f * bodyMass(c) * 4, 0), c.getWorldCenter(), true);
    p.goLimp(rnd(2, 3), true); p.scream(1, true); sfx('s_peel', 0.8, 1, this.x, this.y);
    this.body.applyLinearImpulse(V(-f * bodyMass(this.body) * 6, bodyMass(this.body) * 3), this.body.getWorldCenter(), true);
  }
  fanUpd(dt) {
    this.spin = (this.spin || 0) + dt * 30;
    const fx = this.x, fy = this.y + 0.9, dir = this.face, L = 26;
    bodiesIn(fx + dir * L / 2, fy + 1, L / 2 + 1, (b, f) => {
      if (b.isStatic()) return; const c = b.getWorldCenter(); const dx = (c.x - fx) * dir; if (dx < 0 || dx > L || Math.abs(c.y - fy) > 1.5 + dx * 0.25) return;
      const k = (1 - dx / L); const m = bodyMass(b); b.applyForceToCenter(V(dir * m * 95 * k, m * 10 * k), true);
      const u = udata(b); if (u.t === 'part' && k > 0.35 && u.o.ctl > 0.5 && Math.random() < dt * 2) { u.o.goLimp(rnd(1.5, 3), true); u.o.scream(0.8); }
    });
    if (Math.random() < 0.6) part('dust', fx + dir * rnd(1, 3), fy + rnd(-0.6, 0.8), dir * rnd(10, 18), rnd(-0.5, 1), rnd(0.6, 1.2), rnd(0.15, 0.3), 'rgba(220,220,220,.35)', { g: 0, drag: 0.6, grow: 0.5 });
  }
  magUpd(dt) {
    const mx = this.x, my = this.y + 0.6;
    bodiesIn(mx, my, 34, (b) => {
      if (b.isStatic()) return; const c = b.getWorldCenter(); const dx = mx - c.x, dy = my - c.y, d = Math.hypot(dx, dy); if (d > 34 || d < 0.3) return;
      const u = udata(b); let k = 1; if (u.t === 'piece' && u.o.mat === 'metal') k = 3; if (u.t === 'car') k = 3.5; if (u.t === 'prop' && (u.o.kind === 'barrel' || u.o.kind === 'grenade' || u.o.kind === 'c4')) k = 2.5;
      const m = bodyMass(b); const F = m * 340 * k / (d + 2.5);
      b.applyForceToCenter(V(dx / d * F, dy / d * F + m * 6 * k / (d + 1)), true);
      if (u.t === 'part' && u.o.ctl > 0.5 && d < 18 && Math.random() < dt * 3) u.o.goLimp(rnd(2, 4), true);
    });
  }
  craneUpd(dt) {
    // swings the wrecking ball on its own (you can still grab it)
    const b = this.ball; if (!b) return; const p = b.getPosition(), v = b.getLinearVelocity();
    const tip = this.tip; const dx = p.x - tip.x;
    if (!GRAB.joint || GRAB.body !== b) { if (Math.abs(dx) < 1.5 && Math.sign(v.x) === this.face) b.applyForceToCenter(V(this.face * bodyMass(b) * 26, 0), true); if (Math.abs(v.x) < 0.5 && Math.abs(dx) < 0.5) b.applyLinearImpulse(V(this.face * bodyMass(b) * 3, 0), p, true); }
  }
}
const UNDO = [];

/* ---------- spawners ---------- */
function spawnProp(kind, x, y, o = {}) {
  switch (kind) {
    case 'barrel': { const p = new Prop('barrel', x, y + 0.6, { w: 0.75, h: 1.1, dens: 1.2, flam: 1 }); return p; }
    case 'pump': { const p = new Prop('pump', x, 0.9, { w: 0.9, h: 1.8, static: true }); return p; }
    case 'grenade': { const p = new Prop('grenade', x, y, { circle: 0.11, dens: 3, rest: 0.25, vel: o.vel }); p.fuse = 3; p.pow = 1.3; return p; }
    case 'dynamite': { const p = new Prop('dynamite', x, y, { w: 0.34, h: 0.1, dens: 2, angle: rnd(-0.3, 0.3), vel: o.vel }); p.fuse = 4; p.pow = 2.2; sfx('fire', 0.3, 1.6, x, y, 2); return p; }
    case 'c4': {
      const p = new Prop('c4', x, y, { w: 0.34, h: 0.2, dens: 2 }); p.pow = 3.6;
      const tb = bodyAt(x, y, 0.15);
      if (tb && udata(tb).t !== 'prop') { p.joint = world.createJoint(pl.WeldJoint({}, tb, p.body, V(x, y))); p.stuckTo = udata(tb).o; }
      sfx('m_kick', 0.4, 0.8, x, y); C4S.add(p); updDetonate(); return p;
    }
    case 'rocket': {
      const sx = CAM.x + (x > CAM.x ? -1 : 1) * (W / CAM.z) * 0.6, sy = CAM.y + (H / CAM.z) * 0.65;
      const ang = Math.atan2(y - sy, x - sx);
      const p = new Prop('rocket', sx, sy, { w: 1.2, h: 0.22, dens: 1, angle: ang, bullet: true, vel: V(Math.cos(ang) * 46, Math.sin(ang) * 46) }); p.pow = 3;
      p.body.setGravityScale(0.15); sfx('s_boost', 0.7, 0.8, sx, sy); return p;
    }
    case 'nuke': {
      const p = new Prop('nuke', x, CAM.y + (H / CAM.z) * 0.6 + 30, { w: 1.1, h: 3.2, dens: 4, vel: V(0, -25), ad: 2 }); p.pow = 80; p.body.setFixedRotation(true);
      sfx('wind_loop', 0.5, 1.6); return p;
    }
    case 'meteor': { const s = o.s || rnd(1, 1.8); const p = new Prop('meteor', x, y, { circle: s, dens: 3, vel: o.vel, bullet: true }); p.pow = 3 + s; p.s = s; return p; }
    case 'banana': return new Prop('banana', x, y, { w: 0.34, h: 0.1, dens: 0.5, fric: 0.05 });
    case 'tramp': { const p = new Prop('tramp', x, 0.45, { w: 3.4, h: 0.35, static: true, rest: 1.12, fric: 0.8 }); return p; }
    case 'fan': { const p = new Prop('fan', x, 1.1, { w: 1.4, h: 2.2, static: true }); p.face = x > CAM.x ? -1 : 1; return p; }
    case 'magnet': { const gy = groundYAt(x, y); const p = new Prop('magnet', x, Math.max(y, gy + 1.2), { w: 1.8, h: 1.6, static: true }); return p; }
    case 'boulder': { const r = rnd(1.8, 2.6); const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const rr = r * rnd(0.82, 1.08); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); } const p = new Prop('boulder', x, Math.max(y + 30, CAM.y + H / CAM.z * 0.6 + 6), { poly: pts, dens: 3.2, fric: 0.9, vel: V(rnd(-2, 2), -12) }); p.r = r; return p; }
    case 'crane': return makeCrane(x);
    case 'beam': { const p = new Piece(x, y + 0.3, 6.5, 0.38, 'metal', { loose: true, angle: o.angle || 0 }); UNDO.push(p); return p; }
    case 'crate': { const p = new Piece(x, y + 0.6, 1.1, 1.1, 'wood', { loose: true, hp: 40 }); UNDO.push(p); return p; }
    case 'glasspane': { const p = new Piece(x, y + 1.15, 0.12, 2.2, 'glass', { loose: true, hp: 6 }); UNDO.push(p); return p; }
    case 'wall': { const p = new Piece(x, y + 1.5, 0.6, 3.0, 'brick', { loose: true }); UNDO.push(p); return p; }
  }
}
function makeCrane(x) {
  const face = x > CAM.x ? -1 : 1; const H_ = 24, J = 16;
  const p = new Prop('crane', x, H_ / 2, { w: 1.1, h: H_, static: true }); p.face = face;
  p.body.createFixture(pl.Box(J / 2, 0.45, V(face * (J / 2 - 2), H_ / 2 + 0.2), 0), { density: 1, filterCategoryBits: CAT.WORLD });
  p.tip = V(x + face * (J - 2.5), H_ + 0.2);
  const ball = world.createBody({ type: 'dynamic', position: V(p.tip.x, p.tip.y - 14), angularDamping: 0.3 });
  ball.createFixture(pl.Circle(1.6), { density: 9, friction: 0.5, restitution: 0.05, filterCategoryBits: CAT.WORLD });
  ball.setUserData({ t: 'prop', o: { kind: 'ball', onHit: (b, u, ob, ou, I) => { if (I > 120 && impactSnd < 4) { impactSnd++; sfx('metal', Math.min(1, I / 900), 0.6, b.getPosition().x, b.getPosition().y, 3); shake(Math.min(0.6, I / 3000)); } } } });
  p.ball = ball; p.joint = world.createJoint(pl.DistanceJoint({ length: 14, frequencyHz: 0, dampingRatio: 0 }, p.body, ball, p.tip, ball.getPosition()));
  ball.applyLinearImpulse(V(-face * bodyMass(ball) * 8, 0), ball.getPosition(), true);
  sfx('metal', 0.6, 0.7, x, 10);
  return p;
}
const C4S = new Set();
function updDetonate() { for (const c of C4S) if (c.dead) C4S.delete(c); $('detonate').classList.toggle('hide', C4S.size === 0); $('detonate').textContent = 'DETONATE' + (C4S.size > 1 ? ' x' + C4S.size : ''); }
function detonateAll() { let i = 0; for (const c of C4S) { c.boom(c.pow, 0.02 + i * 0.09); i++; } C4S.clear(); updDetonate(); sfx('m_kick', 0.6, 0.6); }

/* ---------- vehicles ---------- */
const CARS = new Set();
const CDEF = {
  car: { L: 4.3, H: 1.0, cab: [[-0.9, 0.5], [-0.4, 1.15], [0.95, 1.15], [1.45, 0.5]], wr: 0.36, wx: 1.35, dens: 1.3, speed: 11, hp: 140, cols: ['#b3202a', '#1f4e9b', '#e0e0e0', '#222', '#d8a21c', '#2e7d4f', '#7a7f87'] },
  bus: { L: 11, H: 2.6, cab: null, wr: 0.55, wx: 3.9, dens: 0.9, speed: 8, hp: 320, cols: ['#e2a50f', '#c4361f', '#2a5aa8'] },
  truck: { L: 7.6, H: 2.4, cab: null, wr: 0.55, wx: 2.6, dens: 1.2, speed: 9, hp: 220, cols: ['#d7d7d2', '#8b2f2f'] },
};
class Car {
  constructor(kind, x, dir) {
    const D = CDEF[kind]; this.kind = kind; this.D = D; this.dir = dir; this.hp = D.hp; this.col = pick(D.cols); this.t = 0; this.decals = null; this.flam = 0.6;
    const y = D.wr * 2 + D.H / 2 + 0.1;
    this.body = world.createBody({ type: 'dynamic', position: V(x, y), angularDamping: 0.3 });
    this.body.createFixture(pl.Box(D.L / 2, D.H / 2), { density: D.dens, friction: 0.5, filterCategoryBits: CAT.WORLD });
    if (D.cab) this.body.createFixture(pl.Polygon(D.cab.map(p => V(p[0] * dir, p[1] - 0.2))), { density: 0.3, friction: 0.5 });
    this.body.setUserData({ t: 'car', o: this });
    this.wheels = []; this.js = [];
    for (const sx of [-1, 1]) {
      const w = world.createBody({ type: 'dynamic', position: V(x + sx * D.wx, D.wr + 0.05) });
      w.createFixture(pl.Circle(D.wr), { density: 1.2, friction: 1.4, filterCategoryBits: CAT.WORLD });
      w.setUserData({ t: 'car', o: this, wheel: true });
      const j = world.createJoint(pl.WheelJoint({ motorSpeed: 0, maxMotorTorque: 60 * D.wr * D.L, enableMotor: true, frequencyHz: 4.5, dampingRatio: 0.7 }, this.body, w, w.getPosition(), V(0, 1)));
      this.wheels.push(w); this.js.push(j);
    }
    CARS.add(this); UNDO.push(this);
  }
  get x() { return this.body.getPosition().x; } get y() { return this.body.getPosition().y; }
  onHit(b, u, ob, ou, I) {
    const dv = I / bodyMass(this.body);
    if (dv > 3.5) { this.hp -= (dv - 3.5) * 14; if (impactSnd < 5) { impactSnd++; sfx('metal', Math.min(1, dv / 12), rnd(0.8, 1.05), this.x, this.y, 3); } if (dv > 6) glassBurst(this.x, this.y + 0.3, 1.5, 0.6, this.body.getLinearVelocity()); }
    if (this.kind === 'truck' && dv > 9) this.boom();
    if (this.hp <= 0 && !this.wreck) { this.wreck = true; this.burnT = rnd(3, 7); new Fire(this.body, this.x, this.y + 0.3, 30, 1.2); }
  }
  blast(x, y, Pw, R) { const d = Math.hypot(this.x - x, this.y - y); const f = clamp(1 - d / (R * 1.5), 0, 1); this.hp -= Pw * 140 * f; if (this.hp <= 0 && !this.wreck) { this.wreck = true; this.burnT = rnd(0.4, 2.5); } }
  burnHit(dt) { this.hp -= dt * 8; if (!this.wreck && this.hp <= 0) { this.wreck = true; this.burnT = rnd(2, 5); } }
  boom() { if (this.dead) return; const p = this.body.getPosition(); this.remove(); explode(p.x, p.y + 0.5, this.kind === 'truck' ? 4.5 : this.kind === 'bus' ? 3.5 : 2.6); const n = this.kind === 'car' ? 4 : 7; for (let i = 0; i < n; i++) new Piece(p.x + rnd(-1.5, 1.5), p.y + rnd(0, 1), rnd(0.4, 1.4), rnd(0.15, 0.5), 'metal', { loose: true, hp: 60, vel: V(rnd(-9, 9), rnd(5, 14)), av: rnd(-8, 8) }); }
  update(dt) {
    this.t += dt;
    if (this.wreck) { for (const j of this.js) j.setMotorSpeed(0); this.burnT -= dt; if (Math.random() < 0.3) part('smoke', this.x, this.y + 0.6, rnd(-0.3, 0.3), rnd(1, 2), rnd(2, 4), rnd(0.4, 0.8), null, { g: 0, drag: 0.3, grow: 0.8 }); if (this.burnT <= 0) this.boom(); return; }
    const up = Math.cos(this.body.getAngle()) > 0.5;
    if (!this.stopped && up && !(GRAB.body && udata(GRAB.body).o === this)) {
      const v = this.body.getLinearVelocity().x; const sp = this.D.speed * (this.driveMul || 1);
      for (const j of this.js) { j.setMotorSpeed(-this.dir * sp / this.D.wr); j.enableMotor(true); }
      if (!this.brake && Math.abs(v) < 0.6 && this.t > 1.5) { this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 2.5) { this.stuckT = 0; this.dir *= -1; } } else this.stuckT = 0;
      if (this.x < WORLD_L + 8) this.dir = 1; if (this.x > WORLD_R - 8) this.dir = -1;
      // brake when someone or something is in front (a thrown or wrecked car still smashes)
      if ((FRAME + this.t * 7 | 0) % 4 === 0) {
        const fx = this.x + this.dir * (this.D.L / 2 + 0.3), me = this; let hit = false;
        for (const hy of [0.6, 1.4]) world.rayCast(V(fx, hy), V(fx + this.dir * (3 + Math.abs(v) * 0.45), hy), (f) => { const u = udata(f.getBody()); if (f.isSensor() || u.o === me || u.t === 'ground' || (u.t === 'piece' && f.getBody().isStatic() && false)) return -1; if (u.t === 'part' || u.t === 'prop' || u.t === 'car' || u.t === 'hero' || u.t === 'piece') { hit = true; return 0; } return -1; });
        this.brake = hit;
      }
      if (this.brake) { for (const j of this.js) j.setMotorSpeed(0); this.waitT = (this.waitT || 0) + dt; if (this.waitT > 6) { this.waitT = 0; this.dir *= -1; this.brake = false; } }
      else this.waitT = 0;
    } else for (const j of this.js) j.setMotorSpeed(0);
    if (this.y < -30) this.remove();
  }
  remove() { if (this.dead) return; this.dead = true; CARS.delete(this); for (const w of this.wheels) safeDestroy(w); safeDestroy(this.body); if (this.fire) this.fire.dead = true; }
}
function spawnCar(kind, x, dir) { if (CARS.size > 24) return null; return new Car(kind, x, dir || (x > CAM.x ? -1 : 1)); }
