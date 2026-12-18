/* RUBBLE people: white ragdolls that walk, panic, scream, break, bleed and come apart */
const PEOPLE = new Set();
const ORGANS = new Set();
let personId = 1;
// part layout for a 1.0 scale person standing on y=0, facing right
const PDEF = {
  head: { c: 1, r: 0.12, x: 0, y: 1.655 },
  chest: { w: 0.34, h: 0.40, x: 0, y: 1.33 },
  belly: { w: 0.30, h: 0.24, x: 0, y: 1.01 },
  thighB: { w: 0.15, h: 0.44, x: 0, y: 0.67 }, shinB: { w: 0.12, h: 0.45, x: 0, y: 0.225 },
  thighF: { w: 0.15, h: 0.44, x: 0, y: 0.67 }, shinF: { w: 0.12, h: 0.45, x: 0, y: 0.225 },
  uarmB: { w: 0.11, h: 0.30, x: 0, y: 1.36 }, larmB: { w: 0.10, h: 0.30, x: 0, y: 1.06 },
  uarmF: { w: 0.11, h: 0.30, x: 0, y: 1.36 }, larmF: { w: 0.10, h: 0.30, x: 0, y: 1.06 },
};
// joint: [parentPart, childPart, anchorY, lower, upper] (limits for facing right)
const JDEF = {
  neck: ['chest', 'head', 1.53, -0.55, 0.55],
  waist: ['chest', 'belly', 1.13, -0.6, 0.6],
  hipB: ['belly', 'thighB', 0.89, -0.8, 2.0], kneeB: ['thighB', 'shinB', 0.45, -2.5, 0.05],
  hipF: ['belly', 'thighF', 0.89, -0.8, 2.0], kneeF: ['thighF', 'shinF', 0.45, -2.5, 0.05],
  shB: ['chest', 'uarmB', 1.49, -2.0, 3.0], elB: ['uarmB', 'larmB', 1.21, -0.05, 2.5],
  shF: ['chest', 'uarmF', 1.49, -2.0, 3.0], elF: ['uarmF', 'larmF', 1.21, -0.05, 2.5],
};
const CHILD_JOINT = { head: 'neck', belly: 'waist', thighB: 'hipB', shinB: 'kneeB', thighF: 'hipF', shinF: 'kneeF', uarmB: 'shB', larmB: 'elB', uarmF: 'shF', larmF: 'elF' };
const LIMB_BELOW = { thighB: ['shinB'], thighF: ['shinF'], uarmB: ['larmB'], uarmF: ['larmF'], belly: ['thighB', 'shinB', 'thighF', 'shinF'] };

class Person {
  constructor(x, y, s = 1, o = {}) {
    this.id = personId++; this.s = s; this.face = o.face || (Math.random() < 0.5 ? 1 : -1);
    this.hp = o.hp || 100; this.state = 'walk'; this.t = 0; this.stateT = rnd(2, 6); this.speedMul = rnd(0.85, 1.15);
    this.phase = Math.random() * TAU; this.ctl = 1; this.char = o.char || 0; this.zombie = !!o.zombie; this.infect = 0;
    this.broken = {}; this.cut = {}; this.wounds = []; this.decalMap = {}; this.screamT = rnd(0, 2); this.gy = 0; this.gyT = 0;
    this.burst = { head: false, chest: false }; this.fire = null; this.flam = 0.6; this.frozen = false; this.dead = false;
    this.build(x, y);
    PEOPLE.add(this);
  }
  build(x, y) {
    const s = this.s; this.parts = {}; this.joints = {};
    const grp = -this.id;
    for (const [k, d] of Object.entries(PDEF)) {
      const b = world.createBody({ type: 'dynamic', position: V(x + d.x * s, y + d.y * s), linearDamping: 0.05, angularDamping: 0.4 });
      const fx = d.c ? pl.Circle(d.r * s) : pl.Box(d.w * s / 2, d.h * s / 2);
      b.createFixture(fx, { density: 1.15, friction: k.startsWith('shin') ? 0.05 : 0.6, restitution: 0.02, filterGroupIndex: grp, filterCategoryBits: CAT.PART, filterMaskBits: 0xFFFF & ~CAT.PART });
      b.setUserData({ t: 'part', o: this, part: k });
      this.parts[k] = b;
    }
    for (const [k, j] of Object.entries(JDEF)) {
      const a = this.parts[j[0]], c = this.parts[j[1]];
      const lim = this.lim(j[3], j[4]);
      const jt = world.createJoint(pl.RevoluteJoint({ enableLimit: true, lowerAngle: lim[0], upperAngle: lim[1], enableMotor: true, maxMotorTorque: 0, motorSpeed: 0 }, a, c, V(x, y + j[2] * s)));
      this.joints[k] = jt;
    }
    this.M = 0; for (const b of Object.values(this.parts)) this.M += bodyMass(b);
  }
  lim(lo, hi) { return this.face > 0 ? [lo, hi] : [-hi, -lo]; }
  setFace(f) {
    if (f === this.face) return; this.face = f;
    for (const [k, j] of Object.entries(JDEF)) { const jt = this.joints[k]; if (!jt || this.broken[k]) continue; const l = this.lim(j[3], j[4]); jt.setLimits(l[0], l[1]); }
  }
  get alive() { return !this.dead; }
  pos() { const b = this.parts.chest || this.parts.belly || Object.values(this.parts)[0]; return b ? b.getPosition() : V(0, 0); }
  decalsFor(part) { return this.decalMap[part] || (this.decalMap[part] = { decals: [] }); }
  canStand() { return !this.dead && !this.cut.hipB && !this.cut.hipF && !this.cut.kneeB && !this.cut.kneeF && !this.broken.kneeB && !this.broken.kneeF && !this.broken.hipB && !this.broken.hipF && this.parts.belly && !this.cut.waist; }
  scream(v = 1, force) {
    if (this.dead || this.burst.head || (!force && this.screamT > 0)) return;
    this.screamT = rnd(1.4, 3.2); const p = this.pos(); const rate = this.zombie ? 0.55 : (1.18 / Math.sqrt(this.s)) * rnd(0.92, 1.08);
    sfx(this.zombie ? 'pain' : 'scream', 0.75 * v, rate, p.x, p.y, 4);
  }
  goLimp(t = rnd(2.5, 4.5), flail = false) {
    if (this.state === 'dead' || this.frozen) return;
    this.state = flail ? 'fall' : 'limp'; this.stateT = t; this.ctl = 0;
    this.setLegFric(0.8);
  }
  setLegFric(f) { for (const k of ['shinB', 'shinF']) { const b = this.parts[k]; if (b) b.getFixtureList().setFriction(f); } }
  die(cause) {
    if (this.dead) return; this.dead = true; this.state = 'dead'; this.ctl = 0; this.hp = 0;
    this.setLegFric(0.8);
    for (const k in this.joints) { const j = this.joints[k]; if (j) { j.enableMotor(true); j.setMotorSpeed(0); j.setMaxMotorTorque(0.25 * this.s ** 3); } }
    if (!this.burst.head && Math.random() < 0.8) { const p = this.pos(); sfx('death', 0.6, 1.1 / Math.sqrt(this.s), p.x, p.y, 3); }
    KILLS.n++;
  }
  hurt(a) { if (this.dead || a <= 0) return; this.hp -= a; if (this.hp <= 0) this.die(); }
  /* ---------- gore ---------- */
  cutJoint(jn, fling) {
    const j = this.joints[jn]; if (!j || this.cut[jn]) return;
    this.cut[jn] = true; this.joints[jn] = null;
    const a = j.getAnchorA(); world.destroyJoint(j);
    const [pn, cn] = JDEF[jn];
    (this.stumps || (this.stumps = [])).push({ part: pn, lp: this.parts[pn] ? this.parts[pn].getLocalPoint(a) : V(0, 0) });
    if (this.parts[cn]) this.stumps.push({ part: cn, lp: this.parts[cn].getLocalPoint(a) });
    this.wounds.push({ part: pn, lp: this.parts[pn] ? this.parts[pn].getLocalPoint(a) : V(0, 0), t: rnd(3, 6) });
    if (this.parts[cn]) this.wounds.push({ part: cn, lp: this.parts[cn].getLocalPoint(a), t: rnd(2, 4) });
    bleed(a.x, a.y, 0, 2, 26, 4);
    sfx('wet', 0.8, rnd(0.9, 1.1), a.x, a.y, 4);
    if (Math.random() < 0.6) spawnOrgans(a.x, a.y, ['bone'], fling || V(0, 2), this.s);
    if (jn === 'neck' || jn === 'waist') this.die(); else this.hurt(30);
    if (!this.dead) { this.scream(1.2, true); this.goLimp(rnd(3, 5), true); }
  }
  breakBone(jn) {
    const j = this.joints[jn]; if (!j || this.broken[jn] || this.cut[jn]) return;
    this.broken[jn] = true; j.enableLimit(false);
    const a = j.getAnchorA(); sfx('bone', 0.7, rnd(0.9, 1.1), a.x, a.y, 4); bleed(a.x, a.y, 0, 1, 6, 1.5, 0.8);
    this.hurt(12); if (!this.dead) this.scream(1, true);
  }
  burstHead(v) {
    if (this.burst.head) return; const b = this.parts.head; if (!b) return;
    const p = b.getPosition(); const vel = v || b.getLinearVelocity();
    this.burst.head = true;
    if (this.joints.neck) { world.destroyJoint(this.joints.neck); this.joints.neck = null; this.cut.neck = true; }
    this.wounds.push({ part: 'chest', lp: this.parts.chest ? this.parts.chest.getLocalPoint(V(p.x, p.y - 0.12 * this.s)) : V(0, 0), t: 5 });
    safeDestroy(b); delete this.parts.head;
    bleed(p.x, p.y, vel.x * 0.3, vel.y * 0.3 + 2, 50, 6, 1.3);
    spawnOrgans(p.x, p.y, this.organKinds('head'), V(vel.x * 0.4, vel.y * 0.4 + 3), this.s);
    for (let i = 0; i < 6; i++) part('chip', p.x, p.y, rnd(-5, 5), rnd(0, 7), rnd(1, 2.5), rnd(0.03, 0.07) * this.s, '#f1efe8', { bounce: 0.3 });
    sfx('wet', 1, rnd(0.85, 1), p.x, p.y); sfx('bone', 0.6, 1.2, p.x, p.y);
    this.die();
  }
  burstChest(v) {
    if (this.burst.chest || !this.parts.chest) return;
    const b = this.parts.chest, p = b.getPosition(); const vel = v || b.getLinearVelocity();
    this.burst.chest = true;
    bleed(p.x, p.y, vel.x * 0.3, vel.y * 0.3 + 2, 70, 7, 1.4);
    spawnOrgans(p.x, p.y, this.organKinds('chest'), V(vel.x * 0.4, vel.y * 0.4 + 3), this.s);
    sfx('wet', 1, rnd(0.75, 0.9), p.x, p.y); sfx('bone', 0.7, 0.9, p.x, p.y);
    this.die();
  }
  organKinds(where) {
    if (where === 'head') return ['brain', 'bone', 'bone'];
    return ['heart', 'lung', 'lung', 'liver', 'gut', 'bone', 'bone', 'bone'];
  }
  gib(v) { for (const jn of ['shB', 'shF', 'hipB', 'hipF', 'elB', 'kneeF']) if (Math.random() < 0.85) this.cutJoint(jn, v); this.burstChest(v); this.burstHead(v); }
  /* ---------- hits ---------- */
  onHit(b, u, ob, ou, I) {
    if (this.frozen) return;
    const m = bodyMass(b); let dv = I / m; const pn = u.part;
    // jammed against something still (floor, wall, column): the push-out is not a real hit
    if (ob.isStatic() || ou.t === 'ground') { const sp = b.__v || 0; if (dv > sp * 1.3 + 2) dv = sp * 1.3 + 2; }
    if (ou.t === 'part' && ou.o === this) return;
    if (ou.t === 'hero' && !(ou.o && ou.o.stomp)) dv = Math.min(dv, 12);
    if (dv > 5.5 && (this.state === 'walk' || this.state === 'panic' || this.state === 'idle' || this.state === 'zombie' || this.state === 'getup')) {
      if (dv > 8 || ou.t !== 'ground') this.goLimp(rnd(2, 4), dv > 10);
    }
    if (dv < 7) return;
    let dmg = Math.pow(dv - 7, 1.25) * 1.9 * (pn === 'head' ? 1.7 : 1);
    if (ou.t === 'hero' && ou.o && ou.o.stomp) dmg *= 3;
    this.hurt(dmg);
    if (dv > 10 && Math.random() < 0.6) { const p = b.getPosition(); bleed(p.x, p.y, 0, 1.5, Math.min(12, (dv - 8)), 2, 0.8); }
    if (impactSnd < 5 && dv > 9) { impactSnd++; const p = b.getPosition(); sfx(dv > 16 ? 'wet' : 'hit', Math.min(0.7, dv / 40), rnd(0.9, 1.2), p.x, p.y, 3); }
    const jn = CHILD_JOINT[pn];
    if (pn === 'head' && dv > 23) { this.burstHead(); return; }
    if (pn === 'chest' && dv > 36) { this.burstChest(); return; }
    if (jn && pn !== 'head' && pn !== 'belly') {
      if (dv > 27) this.cutJoint(jn, V(0, 2)); else if (dv > 15.5) this.breakBone(jn);
    }
    if (!this.dead && dv > 9) this.scream(Math.min(1, dv / 15));
  }
  blast(x, y, Pw, R) {
    if (this.frozen) { for (const b of Object.values(this.parts)) b.setType('dynamic'); this.frozen = false; }
    const c = this.pos(); const d = Math.hypot(c.x - x, c.y - y);
    const f = clamp(1 - d / (R * 1.7), 0, 1); if (f <= 0) return;
    const dv = Pw * 26 * f / (1 + this.s * this.s * 0.25);
    for (const [k, b] of Object.entries(this.parts)) {
      const p = b.getWorldCenter(); let dx = p.x - x, dy = p.y - y; const dd = Math.hypot(dx, dy) || 0.1; dx /= dd; dy /= dd;
      const m = bodyMass(b); b.applyLinearImpulse(V(dx * dv * m, (dy + 0.4) * dv * m), p, true); b.applyAngularImpulse(rnd(-1, 1) * dv * m * 0.05, true);
    }
    this.char = Math.max(this.char, Math.min(1, f * 1.2 * Math.min(1, Pw)));
    this.hurt(Pw * 70 * f * f / Math.max(0.6, this.s));
    const v = V((c.x - x) / (d || 1) * dv * 0.4, dv * 0.3);
    const gk = f * Math.min(1.5, Pw / (this.s * this.s));
    if (gk > 0.5) {
      for (const jn of ['shB', 'shF', 'hipB', 'hipF', 'elB', 'elF', 'kneeB', 'kneeF']) if (Math.random() < (gk - 0.45) * 0.9) this.cutJoint(jn, v);
      if (Math.random() < (gk - 0.6) * 1.4) this.burstChest(v);
      if (Math.random() < (gk - 0.6) * 1.2) this.burstHead(v);
    }
    if (!this.dead) { this.goLimp(rnd(2.5, 4.5), true); this.scream(1, true); this.panic(x, y, 8); }
  }
  wave(x, y, Pw, f) {
    const dv = Pw * 7 * f / (1 + this.s * this.s * 0.3); const c = this.pos(); const dx = Math.sign(c.x - x) || 1;
    for (const b of Object.values(this.parts)) { const m = bodyMass(b); b.applyLinearImpulse(V(dx * dv * m, dv * 0.5 * m), b.getWorldCenter(), true); }
    if (f > 0.15 && !this.dead) { this.goLimp(rnd(2, 4), true); this.scream(1); }
    this.hurt(Pw * 3 * f);
  }
  burnHit(dt) {
    this.char = Math.min(1, this.char + dt * 0.07); this.hurt(dt * 5);
    if (!this.dead) { if (this.state === 'walk' || this.state === 'idle') this.panic(this.pos().x - this.face, 0, 6); this.scream(1); }
  }
  panic(x, y, t = rnd(6, 10)) {
    if (this.dead || this.zombie) return;
    const p = this.pos(); this.panicDir = Math.sign(p.x - x) || pick([-1, 1]);
    if (this.state === 'walk' || this.state === 'idle' || this.state === 'panic') { this.state = 'panic'; this.stateT = t; this.setFace(this.panicDir); }
    else { this.wantPanic = t; }
    if (Math.random() < 0.6) this.scream(0.8);
  }
  /* ---------- brain + muscles ---------- */
  update(dt) {
    this.t += dt; this.screamT -= dt;
    for (const k in this.parts) { const b = this.parts[k]; const v = b.getLinearVelocity(); b.__v = Math.hypot(v.x, v.y); }
    if (this.frozen || this.inHole) return;
    const ch = this.parts.chest, be = this.parts.belly;
    if (!ch && !be) { this.die(); return; }
    // wounds spurt
    for (let i = this.wounds.length - 1; i >= 0; i--) {
      const w = this.wounds[i]; w.t -= dt; const b = this.parts[w.part]; if (!b || w.t <= 0) { this.wounds.splice(i, 1); continue; }
      if (Math.random() < 0.65 * QUAL.mul) { const p = b.getWorldPoint(w.lp); const v = b.getLinearVelocity(); const a = b.getAngle() + rnd(-0.6, 0.6) + Math.PI / 2; const sp = rnd(1.5, 4.5) * Math.min(1, w.t / 2 + 0.3); part('blood', p.x, p.y, v.x + Math.cos(a) * sp, v.y + Math.sin(a) * sp, rnd(1, 2), rnd(0.03, 0.07), null, { stick: 1 }); }
      if (!this.dead) this.hurt(dt * 3.2);
    }
    if (this.rocket) this.updRocket(dt);
    if (this.infect > 0 && !this.dead) { this.infect -= dt; if (this.infect <= 0) this.turnZombie(); }
    if (this.dead) return;
    if (this.state === 'held' || this.state === 'carried') { this.flail(dt, 0.5); return; }
    // ground under me
    if ((FRAME + this.id) % 2 === 0 && be) {
      const p = be.getPosition(); let gy = -99; const me = this;
      world.rayCast(V(p.x, p.y), V(p.x, p.y - 2.2 * this.s), (f, pt, n, frac) => { const u = udata(f.getBody()); if (f.isSensor() || (u.t === 'part' && u.o === me) || u.t === 'organ') return -1; gy = pt.y; return frac; });
      this.gy = gy;
    }
    const onGround = this.gy > -90;
    if (this.state === 'limp' || this.state === 'fall') {
      if (this.state === 'fall') this.flail(dt, 1);
      this.stateT -= dt;
      const v = be ? be.getLinearVelocity() : V(0, 0);
      if (this.state === 'fall' && onGround && Math.hypot(v.x, v.y) < 2) this.state = 'limp';
      if (this.stateT <= 0 && onGround && Math.hypot(v.x, v.y) < 1.5) {
        if (this.canStand() && this.hp > 22) { this.state = 'getup'; this.stateT = 1.1; this.setLegFric(0.05); }
        else { this.state = 'crawl'; this.stateT = 99; }
      }
      return;
    }
    if (this.state === 'crawl') { this.crawl(dt); return; }
    if (this.state === 'getup') {
      this.stateT -= dt; this.ctl = Math.min(1, 1 - this.stateT / 1.1);
      if (this.stateT <= 0) { this.ctl = 1; if (this.zombie) this.state = 'zombie'; else if (this.wantPanic) { this.state = 'panic'; this.stateT = this.wantPanic; this.wantPanic = 0; } else { this.state = 'walk'; this.stateT = rnd(2, 6); } }
    }
    // behaviour -> wanted speed
    let want = 0; const s = this.s, hurtK = this.hp < 50 ? 0.55 : 1;
    if (this.state === 'walk') {
      this.stateT -= dt; want = 1.3 * s * this.speedMul * hurtK;
      if (this.stateT <= 0) { if (Math.random() < 0.35) { this.state = 'idle'; this.stateT = rnd(1.5, 4); } else { this.stateT = rnd(3, 8); if (Math.random() < 0.4) this.setFace(-this.face); } }
    } else if (this.state === 'idle') { this.stateT -= dt; if (this.stateT <= 0) { this.state = 'walk'; this.stateT = rnd(3, 7); if (Math.random() < 0.5) this.setFace(-this.face); } }
    else if (this.state === 'panic') {
      this.stateT -= dt; want = 4.6 * s * this.speedMul * hurtK; this.setFace(this.panicDir);
      if (this.stateT <= 0) { this.state = 'walk'; this.stateT = rnd(2, 5); }
      if (Math.random() < dt * 0.5) this.scream(0.7);
    } else if (this.state === 'zombie') { want = this.zombieThink(dt); }
    // stuck -> turn around
    const bv = be ? be.getLinearVelocity() : V(0, 0);
    if (want > 0.5 && Math.abs(bv.x) < want * 0.25) { this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 0.9) { this.stuckT = 0; if (this.state === 'panic') this.panicDir *= -1; this.setFace(-this.face); } } else this.stuckT = 0;
    // edge of world
    const px = this.pos().x; if (px < WORLD_L + 3) this.setFace(1), this.panicDir = 1; if (px > WORLD_R - 3) this.setFace(-1), this.panicDir = -1;
    this.muscles(dt, want, onGround);
  }
  muscles(dt, want, onGround) {
    const s = this.s, ch = this.parts.chest, be = this.parts.belly, k = this.ctl;
    if (!be || !ch) { this.goLimp(99); return; }
    const vx = be.getLinearVelocity().x;
    // fell over or lost the floor?
    if (Math.abs(ch.getAngle()) > 1.0 || Math.abs(be.getAngle()) > 1.1) { this.goLimp(rnd(1.5, 3)); return; }
    if (!onGround) { this.airT = (this.airT || 0) + dt; if (this.airT > 0.35) { this.goLimp(rnd(2, 3), true); this.scream(1); return; } } else this.airT = 0;
    // stand up: hold the belly at hip height, keep upright
    if (onGround) {
      const run = Math.abs(want) > 3 * s ? 1 : 0;
      const target = this.gy + (0.99 - 0.04 * run - (this.state === 'zombie' ? 0.03 : 0)) * s;
      const y = be.getPosition().y, vy = be.getLinearVelocity().y;
      const wantVy = clamp((target - y) * 9, -4, 5);
      const imp = (this.M * -GRAV * dt + (wantVy - vy) * this.M * 0.35) * k;
      be.applyLinearImpulse(V(0, imp * 0.55), be.getWorldCenter(), true);
      ch.applyLinearImpulse(V(0, imp * 0.45), ch.getWorldCenter(), true);
      const wx = want * this.face; const dvx = (wx - vx) * k;
      const mx = this.M * 0.22 * (run ? 1 : 0.7);
      be.applyLinearImpulse(V(dvx * mx * 0.6, 0), be.getWorldCenter(), true); ch.applyLinearImpulse(V(dvx * mx * 0.4, 0), ch.getWorldCenter(), true);
      const lean = clamp(-vx * 0.04, -0.25, 0.25) * (this.state === 'panic' ? 1.4 : 1);
      for (const [b, a0] of [[ch, lean], [be, lean * 0.5]]) { const a = b.getAngle() - a0; b.setAngularVelocity(lerp(b.getAngularVelocity(), -a * 15, 0.5 * k)); }
      if (this.parts.head) { const h = this.parts.head; h.setAngularVelocity(lerp(h.getAngularVelocity(), -(h.getAngle()) * 8, 0.2 * k)); }
    }
    // legs + arms
    const sp = Math.abs(vx);
    this.phase += dt * (sp / s) * 4.2;
    const ph = this.phase, f = this.face, mv = clamp(sp / (1.3 * s), 0, 1.8);
    const amp = 0.38 * Math.min(1, mv) + 0.12 * Math.max(0, mv - 1);
    const hipF = Math.sin(ph) * amp, hipB = Math.sin(ph + Math.PI) * amp;
    const kneeF = -(0.08 + Math.max(0, Math.cos(ph)) * 0.95 * Math.min(1.2, mv)), kneeB = -(0.08 + Math.max(0, Math.cos(ph + Math.PI)) * 0.95 * Math.min(1.2, mv));
    const T = 9 * s * s * s * (0.25 + 0.75 * k), TA = 3 * s * s * s * (0.3 + 0.7 * k);
    this.drive('hipF', hipF * f, T); this.drive('hipB', hipB * f, T); this.drive('kneeF', kneeF * f, T); this.drive('kneeB', kneeB * f, T);
    if (this.state === 'panic') { const fl = Math.sin(this.t * 13) * 0.5; this.drive('shF', (2.6 + fl) * f, TA); this.drive('shB', (2.4 - fl) * f, TA); this.drive('elF', 0.7 * f, TA); this.drive('elB', 0.9 * f, TA); }
    else if (this.state === 'zombie') { this.drive('shF', 1.45 * f, TA); this.drive('shB', 1.35 * f, TA); this.drive('elF', 0.15 * f, TA); this.drive('elB', 0.2 * f, TA); }
    else { this.drive('shF', -hipF * 0.9 * f, TA); this.drive('shB', -hipB * 0.9 * f, TA); this.drive('elF', (0.25 + mv * 0.5) * f, TA); this.drive('elB', (0.25 + mv * 0.5) * f, TA); }
    this.drive('neck', 0, TA); this.drive('waist', 0, T * 0.6);
  }
  drive(jn, target, torque) {
    const j = this.joints[jn]; if (!j || this.broken[jn]) return;
    j.enableMotor(true); j.setMaxMotorTorque(torque); j.setMotorSpeed(clamp((target - j.getJointAngle()) * 14, -14, 14));
  }
  flail(dt, amt) {
    const t = this.t * 9 + this.id, f = this.face, TA = 1.6 * this.s ** 3 * amt;
    this.drive('shF', (Math.sin(t) * 1.6 + 1.2) * f, TA); this.drive('shB', (Math.sin(t + 2) * 1.6 + 1.0) * f, TA);
    this.drive('elF', (Math.sin(t * 1.3) * 0.8 + 0.9) * f, TA); this.drive('elB', (Math.sin(t * 1.1 + 1) * 0.8 + 0.9) * f, TA);
    this.drive('hipF', Math.sin(t * 0.9) * 0.8 * f, TA * 1.5); this.drive('hipB', Math.sin(t * 0.9 + 2.5) * 0.8 * f, TA * 1.5);
    this.drive('kneeF', (-0.6 + Math.sin(t) * 0.5) * f, TA); this.drive('kneeB', (-0.6 + Math.cos(t) * 0.5) * f, TA);
    if (Math.random() < dt * 0.8) this.scream(0.8);
  }
  crawl(dt) {
    const ch = this.parts.chest; if (!ch) return;
    this.crawlT = (this.crawlT || 0) - dt; const f = this.face, t = this.t * 4, TA = 2.2 * this.s ** 3;
    this.drive('shF', (2.2 + Math.sin(t) * 0.9) * f, TA); this.drive('shB', (2.2 + Math.sin(t + Math.PI) * 0.9) * f, TA);
    this.drive('elF', (0.3 + Math.max(0, Math.cos(t)) * 1.2) * f, TA); this.drive('elB', (0.3 + Math.max(0, Math.cos(t + Math.PI)) * 1.2) * f, TA);
    if (this.crawlT <= 0) { this.crawlT = rnd(0.6, 1.1); const m = this.M; ch.applyLinearImpulse(V(f * m * 0.9 * this.s, m * 0.5 * this.s), ch.getWorldCenter(), true); if (Math.random() < 0.3) { const p = this.pos(); sfx('pain', 0.45, rnd(0.8, 1), p.x, p.y, 2); } }
    if (Math.random() < dt * 0.15) this.setFace(-this.face);
  }
  /* ---------- zombies ---------- */
  turnZombie() {
    if (this.dead) return; this.zombie = true; this.infect = 0; this.speedMul = rnd(0.75, 1.05);
    if (this.state === 'walk' || this.state === 'idle' || this.state === 'panic') this.state = 'zombie';
    const p = this.pos(); sfx('pain', 0.7, 0.55, p.x, p.y, 3);
  }
  zombieThink(dt) {
    this.zt = (this.zt || 0) - dt;
    if (this.zt <= 0 || !this.target || this.target.dead || this.target.zombie) {
      this.zt = 1; let best = null, bd = 45; const p = this.pos();
      for (const o of PEOPLE) if (o !== this && !o.dead && !o.zombie) { const q = o.pos(); const d = Math.abs(q.x - p.x) + Math.abs(q.y - p.y) * 3; if (d < bd) { bd = d; best = o; } }
      this.target = best;
    }
    if (Math.random() < dt * 0.25) { const p = this.pos(); sfx('pain', 0.35, rnd(0.45, 0.6), p.x, p.y, 3); }
    if (!this.target) return 0.6 * this.s;
    const p = this.pos(), q = this.target.pos(); const dx = q.x - p.x;
    this.setFace(Math.sign(dx) || 1);
    if (Math.abs(dx) < 0.9 * this.s && Math.abs(q.y - p.y) < 1.4) {
      this.biteT = (this.biteT || 0) - dt;
      if (this.biteT <= 0) { this.biteT = 1.2; const tg = this.target; bleed(q.x, q.y + 0.1, 0, 1, 14, 2.5); sfx('wet', 0.6, rnd(1, 1.2), q.x, q.y, 3); tg.hurt(14); tg.scream(1, true); if (!tg.dead && !tg.infect) tg.infect = 3; tg.panic(p.x, p.y, 6); }
      return 0.2;
    }
    return (Math.abs(dx) < 7 ? 2.7 : 1.6) * this.s * this.speedMul;
  }
  /* ---------- rocket strapped on ---------- */
  updRocket(dt) {
    const r = this.rocket, ch = this.parts.chest; r.t -= dt;
    if (!ch || r.t <= 0) { const p = ch ? ch.getPosition() : this.pos(); this.rocket = null; explode(p.x, p.y, 1.4); return; }
    const a = ch.getAngle(), up = V(-Math.sin(a), Math.cos(a));
    const F = this.M * 46;
    ch.applyForceToCenter(V(up.x * F + Math.sin(this.t * 7) * F * 0.15, up.y * F), true);
    const back = ch.getWorldPoint(V(-0.2 * this.face * this.s, -0.05)), v = ch.getLinearVelocity();
    part('fire', back.x, back.y, v.x * 0.5 - up.x * 9, v.y * 0.5 - up.y * 9, rnd(0.15, 0.3), rnd(0.25, 0.4), null, { g: 0, drag: 1, grow: -0.6 });
    if (Math.random() < 0.5) part('smoke', back.x, back.y, v.x * 0.3 - up.x * 3, v.y * 0.3 - up.y * 3, rnd(1.2, 2), rnd(0.3, 0.6), null, { g: 0, drag: 0.6, grow: 1.1 });
    if (FRAME % 3 === 0) light(back.x, back.y, 6, 0.7, 'fire', 0.1);
    if (!this.dead && Math.random() < dt * 1.5) this.scream(1, true);
  }
  setFrozen(on) {
    this.frozen = on;
    for (const b of Object.values(this.parts)) { if (on) { b.setType('static'); } else { b.setType('dynamic'); b.setAwake(true); } }
    if (!on && !this.dead) this.goLimp(2, true);
    sfx(on ? 'glass' : 'hit', 0.5, on ? 1.6 : 1.2);
  }
  resize(ns) {
    const p = this.pos(); const keep = { hp: this.hp, char: this.char, zombie: this.zombie, face: this.face };
    if (this.dead || this.burst.head || this.burst.chest || Object.keys(this.cut).length) { sfx('hit', 0.4, 0.6); return false; }
    this.destroyBodies(); this.s = ns; const gy = groundYAt(p.x, p.y + 1);
    this.build(p.x, Math.max(gy, p.y - 1.33 * (ns)) + 0.05 * ns);
    Object.assign(this, { hp: keep.hp, char: keep.char, zombie: keep.zombie }); this.decalMap = {}; this.broken = {}; this.cut = {};
    this.state = 'getup'; this.stateT = 0.6; this.ctl = 0; return true;
  }
  destroyBodies() { for (const k in this.joints) if (this.joints[k]) { try { world.destroyJoint(this.joints[k]); } catch (e) { } } for (const b of Object.values(this.parts)) safeDestroy(b); this.parts = {}; this.joints = {}; }
  remove() { this.removed = true; this.dead = true; this.destroyBodies(); PEOPLE.delete(this); if (this.fire) this.fire.dead = true; }
}
const KILLS = { n: 0 };
function spawnPerson(x, y, s = 1, o) {
  if (PEOPLE.size >= MAXP.people) { // oldest dead one goes
    for (const p of PEOPLE) if (p.dead) { p.remove(); break; }
    if (PEOPLE.size >= MAXP.people) return null;
  }
  const gy = groundYAt(x, y + 2 * s);
  return new Person(x, Math.max(y, gy) + 0.02, s, o);
}
function panicAll(x, y, r) { for (const p of PEOPLE) { if (p.dead) continue; const q = p.pos(); if (Math.abs(q.x - x) < r && Math.abs(q.y - y) < r) p.panic(x, y); } }

/* ---------- organs ---------- */
const ODEF = {
  brain: { w: 0.2, h: 0.15, c: '#e7a3aa', d: '#b86a74' }, heart: { w: 0.12, h: 0.14, c: '#9b1b25', d: '#5e0b12' },
  lung: { w: 0.14, h: 0.2, c: '#d9727a', d: '#a2444d' }, liver: { w: 0.22, h: 0.11, c: '#6e1a22', d: '#430c12' },
  bone: { w: 0.24, h: 0.045, c: '#efe9dc', d: '#c9c1ae' }, gut: { w: 0.075, h: 0.075, c: '#d98a86', d: '#a85a57' },
  ring: { w: 0.2, h: 0.2, c: '#ffd34d', d: '#c79a12' },
};
class Organ {
  constructor(kind, x, y, v, s = 1) {
    const d = ODEF[kind]; this.kind = kind; this.w = d.w * s; this.h = d.h * s; this.t = 0; this.decals = null; this.flam = 0.3;
    this.body = world.createBody({ type: 'dynamic', position: V(x, y), angle: rnd(0, TAU), angularDamping: 0.6, linearDamping: 0.1 });
    const fx = (kind === 'gut' || kind === 'heart') ? pl.Circle(this.w / 2) : pl.Box(this.w / 2, this.h / 2);
    this.body.createFixture(fx, { density: 1.0, friction: 0.7, restitution: 0.08, filterCategoryBits: CAT.SMALL, filterMaskBits: CAT.WORLD | CAT.PART | CAT.SMALL | CAT.HERO });
    this.body.setLinearVelocity(V(v.x + rnd(-3, 3), v.y + rnd(-1, 4))); this.body.setAngularVelocity(rnd(-12, 12));
    this.body.setUserData({ t: 'organ', o: this });
    ORGANS.add(this);
  }
  onHit(b, u, ob, ou, I) {
    const dv = I / bodyMass(b);
    if (dv > 16 && this.kind !== 'bone' && this.kind !== 'ring') { const p = b.getPosition(); bleed(p.x, p.y, 0, 2, 12, 3); sfx('wet', 0.5, rnd(1.1, 1.4), p.x, p.y, 3); this.remove(); }
    else if (dv > 4 && impactSnd < 6) { impactSnd++; const p = b.getPosition(); if (this.kind !== 'bone') sfx('wet', Math.min(0.35, dv / 40), rnd(1.3, 1.6), p.x, p.y, 2); }
  }
  burnHit(dt) { }
  update(dt) {
    this.t += dt;
    if (this.t < 6 && this.kind !== 'bone' && Math.random() < 0.25 * QUAL.mul) { const v = this.body.getLinearVelocity(); if (Math.abs(v.x) + Math.abs(v.y) > 2) { const p = this.body.getPosition(); part('blood', p.x, p.y, v.x * 0.2, v.y * 0.2, 1.5, rnd(0.025, 0.05), null, { stick: 1 }); } }
    if (this.body.getPosition().y < -30) this.remove();
  }
  remove() { if (this.dead) return; this.dead = true; ORGANS.delete(this); safeDestroy(this.body); if (this.chain) for (const j of this.chain) { } }
}
function spawnOrgans(x, y, kinds, v, s = 1) {
  if (ORGANS.size > 260 * QUAL.mul) { let n = 12; for (const o of ORGANS) { o.remove(); if (--n <= 0) break; } }
  for (const k of kinds) {
    if (k === 'gut') { // a little chain of intestine
      let prev = null; const n = 7;
      for (let i = 0; i < n; i++) {
        const o = new Organ('gut', x + i * 0.06 * s, y + rnd(-0.05, 0.05), v, s);
        if (prev) world.createJoint(pl.DistanceJoint({ frequencyHz: 0, dampingRatio: 0, length: 0.075 * s }, prev.body, o.body, prev.body.getPosition(), o.body.getPosition()));
        o.prev = prev; prev = o;
      }
    } else new Organ(k, x + rnd(-0.1, 0.1) * s, y + rnd(-0.1, 0.1) * s, v, s);
  }
}
