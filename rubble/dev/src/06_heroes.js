/* RUBBLE characters: Sonic, Shadow, Tails, Knuckles, Mario + our own giant monster */
const HEROES = new Set();
const SPR = { // name: [frameW, frameH]
  s1_stand: [40, 47], s1_run: [40, 47], s1_roll: [40, 47], s1_hurt: [40, 47], s1_wait: [40, 47], s1_walk: [40, 47],
  p_k_stand: [26, 40], p_k_run: [40, 35], p_k_glide: [48, 31], p_k_hurt: [44, 39], p_k_ball: [32, 34],
  p_t_stand: [42, 31], p_t_fly: [50, 35], p_t_carry: [50, 35], p_t_hurt: [32, 31], p_t_run: [44, 32],
  p_s_stand: [48, 35], p_s_run: [54, 35], p_s_cc: [98, 54], p_s_spear: [92, 48], p_s_hurt: [32, 30], p_s_charge: [30, 35],
  r_ring: [16, 16],
};
const MARIO = { idle: [112, 88], run1: [128, 88], run2: [144, 88], run3: [160, 88], skid: [176, 88], jump: [192, 88], sidle: [0, 88], srun1: [16, 88], srun2: [32, 88], srun3: [48, 88], sjump: [80, 88] };
const HDEF = {
  sonic: { r: 0.42, px: 0.03, organs: ['brain', 'heart'], rings: 10, name: 'SONIC' },
  shadow: { r: 0.42, px: 0.034, organs: ['brain', 'heart'], rings: 10, name: 'SHADOW' },
  tails: { r: 0.4, px: 0.032, organs: ['brain', 'heart'], rings: 10, name: 'TAILS' },
  knuckles: { r: 0.44, px: 0.034, organs: ['brain', 'heart'], rings: 10, name: 'KNUCKLES' },
  mario: { r: 0.42, px: 0.052, organs: ['brain', 'heart', 'lung', 'gut', 'bone'], rings: 0, name: 'MARIO' },
};
class Hero {
  constructor(kind, x, y) {
    const D = HDEF[kind]; this.kind = kind; this.D = D; this.s = 1; this.r = D.r; this.dir = x > CAM.x ? -1 : 1; this.t = 0; this.state = 'run'; this.stateT = rnd(2, 4);
    this.rings = D.rings; this.big = kind === 'mario'; this.inv = 0; this.anim = 0; this.decals = null; this.flam = 0.2; this.cool = rnd(4, 8);
    this.makeBody(x, y);
    HEROES.add(this); UNDO.push(this);
  }
  makeBody(x, y) {
    if (this.body) safeDestroy(this.body);
    this.body = world.createBody({ type: 'dynamic', position: V(x, y), fixedRotation: true });
    this.body.createFixture(pl.Circle(this.r * this.s), { density: 2.2, friction: 0.2, restitution: 0.05, filterCategoryBits: CAT.HERO });
    this.body.setUserData({ t: 'hero', o: this });
  }
  get x() { return this.body.getPosition().x; } get y() { return this.body.getPosition().y; }
  onGround() { const p = this.body.getPosition(); let hit = false; const me = this.body; world.rayCast(V(p.x, p.y), V(p.x, p.y - this.r * this.s - 0.25), (f, pt, n, fr) => { if (f.getBody() === me || f.isSensor()) return -1; const u = udata(f.getBody()); if (u.t === 'part' || u.t === 'organ') return -1; hit = true; return fr; }); return hit; }
  ahead(dist) { const p = this.body.getPosition(); let hit = null; const me = this.body; world.rayCast(V(p.x, p.y), V(p.x + this.dir * dist, p.y), (f, pt, n, fr) => { if (f.getBody() === me) return -1; const u = udata(f.getBody()); if (u.t === 'piece' && !u.o.loose) { hit = u.o; return fr; } return -1; }); return hit; }
  onHit(b, u, ob, ou, I) {
    if (this.dead) return;
    const dv = I / bodyMass(b);
    if (ou.t === 'piece' && !ou.o.loose && (this.state === 'spin' || this.state === 'boost' || this.state === 'punch')) { ou.o.damage(400, this.x, this.y); return; }
    if (ou.t === 'part') { this.launch(ou.o); return; }
    if (dv > 20 && ou.t !== 'ground') this.hurt();
  }
  launch(p) {
    if (p.lastLaunch && TIME.t - p.lastLaunch < 0.4) return; p.lastLaunch = TIME.t;
    const v = this.body.getLinearVelocity(); const sp = Math.min(40, Math.hypot(v.x, v.y));
    if (sp < 3) return;
    for (const b of Object.values(p.parts)) { const m = bodyMass(b); b.applyLinearImpulse(V(Math.sign(v.x || this.dir) * m * sp * 0.7, m * (5 + sp * 0.25)), b.getWorldCenter(), true); }
    p.goLimp(rnd(2.5, 4), true); p.scream(1, true); p.hurt(sp * 0.9);
    if (sp > 25 && Math.random() < 0.35) p.cutJoint(pick(['shF', 'shB', 'hipF', 'hipB']), V(v.x * 0.5, 6));
    if (impactSnd < 6) { impactSnd++; sfx('hit', 0.6, rnd(0.9, 1.1), p.pos().x, p.pos().y, 3); }
  }
  blast(x, y, Pw, R) {
    const d = Math.hypot(this.x - x, this.y - y); const f = clamp(1 - d / (R * 1.6), 0, 1); if (f <= 0) return;
    const m = bodyMass(this.body); const dv = Pw * 20 * f; this.body.applyLinearImpulse(V(Math.sign(this.x - x) * dv * m, dv * 0.6 * m), this.body.getPosition(), true);
    if (this.kind === 'shadow' && this.state === 'cc') return;
    if (f > 0.25) { if (Pw >= 30 && f > 0.6) { this.rings = 0; this.big = false; } this.hurt(); }
  }
  burnHit(dt) { this.burnT = (this.burnT || 0) + dt; if (this.burnT > 2) { this.burnT = 0; this.hurt(); } }
  hurt() {
    if (this.dead || this.inv > 0) return;
    this.inv = 1.6; this.state = 'hurt'; this.stateT = 0.9;
    const p = this.body.getPosition();
    if (this.rings > 0) {
      const n = Math.min(this.rings, 16); this.rings = 0; sfx('s_ring', 0.9, 1, p.x, p.y);
      for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i - n / 2) * 0.32; const o = new Organ('ring', p.x, p.y + 0.4, V(Math.cos(a) * rnd(5, 9), Math.sin(a) * rnd(5, 9) + 4)); o.ring = true; o.body.getFixtureList().setRestitution(0.6); }
      this.body.applyLinearImpulse(V(-this.dir * bodyMass(this.body) * 6, bodyMass(this.body) * 6), p, true);
      return;
    }
    if (this.kind === 'mario' && this.big) { this.big = false; sfx('m_pipe', 0.8, 1, p.x, p.y); return; }
    this.die();
  }
  die() {
    if (this.dead) return; this.dead = true; const p = this.body.getPosition(), v = this.body.getLinearVelocity();
    bleed(p.x, p.y + 0.3, v.x * 0.3, 3, 60, 6, 1.3);
    spawnOrgans(p.x, p.y + 0.3, this.D.organs, V(v.x * 0.3, 4), 1);
    sfx('wet', 1, 0.9, p.x, p.y); sfx(this.kind === 'mario' ? 'm_die' : 's_hurt', 0.8, 1, p.x, p.y);
    KILLS.n++;
    this.remove();
  }
  flee(x, y, r) { if (this.dead) return; if (Math.abs(this.x - x) < r && (this.kind === 'sonic' || this.kind === 'shadow')) { this.dir = Math.sign(this.x - x) || 1; this.state = 'boost'; this.stateT = 4; sfx('s_boost', 0.7, 1, this.x, this.y, 2); } }
  collectRings() {
    if (!this.D.rings || this.dead) return; const p = this.body.getPosition();
    for (const o of ORGANS) if (o.ring && o.t > 0.8) { const q = o.body.getPosition(); if (Math.abs(q.x - p.x) < 0.9 && Math.abs(q.y - p.y) < 1.1) { o.remove(); this.rings++; sfx('s_ring', 0.5, 1, p.x, p.y, 3); } }
  }
  update(dt) {
    if (this.dead) return; this.t += dt; this.anim += dt; this.inv -= dt; this.cool -= dt; this.stateT -= dt;
    const b = this.body, v = b.getLinearVelocity(), held = GRAB.body === b;
    if (this.y < -20) { this.remove(); return; }
    if (held) { this.state = 'held'; return; }
    if (this.state === 'held') { this.state = 'air'; this.stateT = 0.6; }
    if (this.x < WORLD_L + 4) this.dir = 1; if (this.x > WORLD_R - 4) this.dir = -1;
    this.collectRings();
    this['think_' + this.kind](dt, v);
  }
  setVX(vx, k = 0.25) { const v = this.body.getLinearVelocity(); this.body.setLinearVelocity(V(lerp(v.x, vx, k), v.y)); }
  think_sonic(dt, v) {
    const g = this.onGround();
    if (this.state === 'hurt') { if (this.stateT <= 0 && g) this.state = 'run'; return; }
    if (this.state === 'wait') { this.setVX(0, 0.3); if (this.stateT <= 0) this.state = 'run'; return; }
    if (this.state === 'air') { if (g && this.stateT <= 0) this.state = 'run'; return; }
    if (this.state === 'run') {
      this.setVX(this.dir * 21 * this.s, 0.06);
      const wall = this.ahead(2.2 * this.s);
      if (wall) { this.state = 'spin'; this.stateT = 1.6; sfx('s_rev', 0.7, 1, this.x, this.y, 2); }
      if (this.cool <= 0) { this.cool = rnd(6, 11); this.state = 'boost'; this.stateT = 1.4; this.sonicBoom(); }
      if (Math.random() < dt * 0.06) this.dir *= -1;
    } else if (this.state === 'spin') { this.setVX(this.dir * 30 * this.s, 0.3); if (this.stateT <= 0) this.state = 'run'; }
    else if (this.state === 'boost') { this.setVX(this.dir * 40 * this.s, 0.2); if (Math.random() < 0.6) part('spark', this.x - this.dir * 0.6, this.y + rnd(-0.3, 0.4), -this.dir * rnd(4, 10), rnd(-1, 1), 0.25, 0.05, null, { g: 0 }); if (this.stateT <= 0) this.state = 'run'; }
  }
  sonicBoom() {
    const p = this.body.getPosition(); sfx('s_boost', 0.9, 1, p.x, p.y);
    part('ring', p.x, p.y, 0, 0, 0.4, 0.5, null, { g: 0, grow: 40 }); light(p.x, p.y, 14, 1, 'blue', 0.3); shake(0.4);
    for (const B of BUILDINGS) for (const bay of B.bays) if (!bay.glassGone && !bay.broken) { const bx = (bay.x0 + bay.x1) / 2, by = (bay.y0 + bay.y1) / 2; if (Math.hypot(bx - p.x, by - p.y) < 14) { bay.glassGone = true; glassBurst(bx, by, (bay.x1 - bay.x0) * 0.7, (bay.y1 - bay.y0) * 0.5, V(Math.sign(bx - p.x) * 5, 2)); } }
    sfx('glass', 0.7, 1, p.x, p.y);
    for (const q of PEOPLE) { const c = q.pos(); if (!q.dead && Math.abs(c.x - p.x) < 5 && Math.abs(c.y - p.y) < 3) { for (const bb of Object.values(q.parts)) bb.applyLinearImpulse(V(Math.sign(c.x - p.x) * bodyMass(bb) * 12, bodyMass(bb) * 6), bb.getWorldCenter(), true); q.goLimp(3, true); q.scream(1, true); } }
  }
  think_shadow(dt, v) {
    const g = this.onGround();
    if (this.state === 'hurt') { if (this.stateT <= 0 && g) this.state = 'run'; return; }
    if (this.state === 'air') { if (g && this.stateT <= 0) this.state = 'run'; return; }
    if (this.state === 'cc') { // chaos control: time stops, he teleports, then chaos blast
      if (this.stateT <= 0) {
        TIME.chaos = 0; this.state = 'run'; this.inv = 1;
        const p = this.body.getPosition(); explode(p.x, p.y + 0.4, 7, { nofire: true }); part('ring', p.x, p.y, 0, 0, 0.6, 1, null, { g: 0, grow: 60, col: 'cc' });
      }
      return;
    }
    if (this.state === 'run' || this.state === 'boost') {
      this.setVX(this.dir * (this.state === 'boost' ? 36 : 17) * this.s, 0.06);
      if (this.state === 'boost' && this.stateT <= 0) this.state = 'run';
      if (this.ahead(1.6)) this.dir *= -1;
      if (this.cool <= 0) this.chaosControl();
      if (Math.random() < dt * 0.08) this.dir *= -1;
    }
  }
  chaosControl() {
    this.cool = rnd(11, 16); this.state = 'cc'; this.stateT = 3.2; TIME.chaos = 3.2;
    sfx('s_cc', 1, 1); later(0.15, () => sfx('s_ccfx', 0.9, 1));
    // teleport into the busiest spot nearby
    let best = null, bc = 0; for (const q of PEOPLE) { if (q.dead) continue; const c = q.pos(); let n = 0; for (const o of PEOPLE) { const d = o.pos(); if (Math.abs(d.x - c.x) < 6) n++; } if (n > bc && Math.abs(c.x - this.x) < 60) { bc = n; best = c; } }
    if (best) { this.ccFrom = V(this.x, this.y); this.body.setPosition(V(best.x, Math.max(best.y, this.r + 0.05))); this.body.setLinearVelocity(V(0, 0)); }
  }
  think_tails(dt, v) {
    const b = this.body; b.setGravityScale(this.state === 'hurt' || this.state === 'air' ? 1 : 0);
    if (this.state === 'hurt' || this.state === 'air') { if (this.stateT <= 0) this.state = 'fly'; return; }
    if (this.state === 'run') this.state = 'fly';
    if (Math.random() < 0.02) sfx('s_tfly', 0.25, 1, this.x, this.y, 1);
    const p = b.getPosition();
    if (this.carry) {
      const q = this.carry; if (q.removed || !q.parts.chest) { this.drop(); return; }
      this.flyTo(p.x + this.dir * 2, this.carryH, 7);
      if (p.y > this.carryH - 1.5 || this.stateT <= 0) this.drop();
      return;
    }
    if (!this.target || this.target.dead || this.target.removed || this.target.state === 'carried') {
      let best = null, bd = 80; for (const q of PEOPLE) if (!q.dead && q.state !== 'carried' && q.s < 2) { const c = q.pos(); const d = Math.abs(c.x - p.x) + Math.abs(c.y - p.y); if (d < bd) { bd = d; best = q; } } this.target = best;
    }
    if (!this.target) { this.flyTo(p.x + this.dir * 5, 8, 5); if (Math.random() < dt * 0.2) this.dir *= -1; return; }
    const c = this.target.pos(); this.dir = Math.sign(c.x - p.x) || this.dir;
    this.flyTo(c.x, c.y + 1.4, 9);
    if (Math.hypot(c.x - p.x, c.y + 1.2 - p.y) < 1.2 && this.cool <= 0) {
      const q = this.target; const ch = q.parts.chest; if (!ch) { this.target = null; return; }
      this.carry = q; q.state = 'carried'; q.ctl = 0; q.scream(1, true);
      this.cj = world.createJoint(pl.DistanceJoint({ length: 1.0, frequencyHz: 0 }, b, ch, b.getPosition(), ch.getWorldPoint(V(0, 0.15))));
      this.carryH = rnd(26, 48); this.stateT = 8;
    }
  }
  flyTo(x, y, sp) { const p = this.body.getPosition(); const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1; const v = this.body.getLinearVelocity(); this.body.setLinearVelocity(V(lerp(v.x, dx / d * sp * Math.min(1, d / 2), 0.08), lerp(v.y, dy / d * sp * Math.min(1, d / 2), 0.08))); }
  drop() { if (this.cj) { try { world.destroyJoint(this.cj); } catch (e) { } this.cj = null; } if (this.carry && !this.carry.removed) { this.carry.goLimp(4, true); this.carry.scream(1, true); } this.carry = null; this.target = null; this.cool = rnd(1.5, 3); }
  think_knuckles(dt, v) {
    const g = this.onGround();
    if (this.state === 'hurt') { if (this.stateT <= 0 && g) this.state = 'run'; return; }
    if (!g && v.y < -3 && this.state !== 'held') { this.state = 'glide'; this.body.setLinearVelocity(V(this.dir * 9, Math.max(v.y, -2.5))); return; }
    if (this.state === 'glide' || this.state === 'air') { if (g) this.state = 'run'; return; }
    if (this.state === 'punch') {
      this.setVX(0, 0.4);
      if (this.stateT <= 0) {
        const w = this.ahead(1.6);
        if (w) { w.damage(110, this.x, this.y); sfx('s_punch', 0.8, rnd(0.9, 1.1), this.x, this.y, 3); dustBurst(this.x + this.dir * 0.9, this.y, 0.4, 0.6, w.m, 0.5); shake(0.25); this.stateT = 0.42; }
        else this.state = 'run';
      }
      return;
    }
    // walk to the closest building
    if (!this.goal || this.goal.dead || this.goal.loose) { let best = null, bd = 120; for (const pc of PIECES) if (!pc.loose && !pc.dead && pc.build && pc.grounded) { const d = Math.abs(pc.x - this.x); if (d < bd) { bd = d; best = pc; } } this.goal = best; }
    if (this.goal) this.dir = Math.sign(this.goal.x - this.x) || this.dir;
    this.setVX(this.dir * 8 * this.s, 0.1);
    if (this.ahead(1.5)) { this.state = 'punch'; this.stateT = 0.1; }
  }
  think_mario(dt, v) {
    const g = this.onGround();
    if (this.state === 'hurt') { if (this.stateT <= 0 && g) this.state = 'run'; return; }
    if (this.state === 'pound') {
      if (this.stateT > 0.5) { this.body.setLinearVelocity(V(0, 2)); return; }
      this.body.setLinearVelocity(V(0, -30));
      if (g) { this.state = 'run'; const p = this.body.getPosition(); sfx('m_thwomp', 1, 1, p.x, p.y); explode(p.x, p.y - 0.3, 1.1, { nofire: true, silent: true }); for (let i = 0; i < 16; i++) part('dust', p.x + rnd(-2, 2), 0.2, rnd(-6, 6), rnd(0, 3), rnd(0.8, 1.6), rnd(0.4, 0.9), '#888', { g: 0.1, drag: 1.2, grow: 0.8 }); }
      return;
    }
    if (g) {
      this.setVX(this.dir * 6.5 * this.s, 0.12); this.jumping = false;
      if (this.ahead(1.4)) { this.body.setLinearVelocity(V(this.dir * 6, 13)); sfx('m_jump-large', 0.6, 1, this.x, this.y, 2); }
      // hop on heads
      for (const q of PEOPLE) { if (q.dead || !q.parts.head) continue; const c = q.parts.head.getPosition(); const dx = c.x - this.x; if (Math.sign(dx) === this.dir && Math.abs(dx) < 3.2 && Math.abs(dx) > 1 && Math.abs(c.y - this.y) < 2) { this.body.setLinearVelocity(V(dx * 2.2, 14)); sfx('m_jump', 0.6, 1, this.x, this.y, 2); this.jumping = true; break; } }
      if (this.cool <= 0) { this.cool = rnd(7, 11); this.state = 'pound'; this.stateT = 0.9; this.body.setLinearVelocity(V(0, 16)); sfx('m_jump-large', 0.6, 1, this.x, this.y, 2); }
      if (Math.random() < dt * 0.07) this.dir *= -1;
    } else if (v.y < -1) {
      // stomp whatever is under the boots
      const p = this.body.getPosition();
      for (const q of PEOPLE) { if (q.dead) continue; const hb = q.parts.head; if (!hb) continue; const c = hb.getPosition(); if (Math.abs(c.x - p.x) < 0.6 && p.y - c.y > 0 && p.y - c.y < 0.9) { this.stomp = true; q.burstHead(V(0, -4)); this.stomp = false; this.body.setLinearVelocity(V(v.x, 11)); sfx('m_stomp', 1, 1, p.x, p.y); break; } }
    }
  }
  remove() { if (this.removed) return; this.removed = true; this.dead = true; if (this.cj) { try { world.destroyJoint(this.cj); } catch (e) { } } if (this.carry) this.carry.goLimp(3, true); HEROES.delete(this); safeDestroy(this.body); if (this.fire) this.fire.dead = true; }
  resize(ns) { const p = this.body.getPosition(); this.s = ns; this.makeBody(p.x, p.y + this.r * ns); return true; }
  frame() {
    const k = this.kind, st = this.state, v = this.body.getLinearVelocity(), sp = Math.abs(v.x), a = this.anim;
    if (k === 'mario') { const big = this.big; const pre = big ? '' : 's'; if (st === 'hurt' || st === 'held') return { m: big ? 'jump' : 'sjump' }; if (!this.onGround()) return { m: big ? 'jump' : 'sjump' }; if (sp < 0.5) return { m: big ? 'idle' : 'sidle' }; return { m: pre + ['run1', 'run2', 'run3'][Math.floor(a * 12) % 3] }; }
    const P = { sonic: 's1_', shadow: 'p_s_', tails: 'p_t_', knuckles: 'p_k_' }[k];
    if (st === 'hurt' || st === 'held') return { s: P + 'hurt' };
    if (k === 'sonic') { if (st === 'spin' || st === 'air') return { s: 's1_roll', f: Math.floor(a * 24) }; if (st === 'wait') return { s: 's1_wait', f: Math.floor(a * 6) }; if (sp < 1) return { s: 's1_stand' }; return { s: sp > 12 ? 's1_run' : 's1_walk', f: Math.floor(a * (sp > 12 ? 20 : 12)) }; }
    if (k === 'shadow') { if (st === 'cc') return { s: 'p_s_cc', f: Math.min(10, Math.floor((3.2 - this.stateT) * 12) % 11) }; if (sp < 1) return { s: 'p_s_stand', f: Math.floor(a * 6) }; return { s: 'p_s_run', f: Math.floor(a * 16) }; }
    if (k === 'tails') { if (this.carry) return { s: 'p_t_carry' }; if (st === 'fly') return { s: 'p_t_fly' }; if (sp < 1) return { s: 'p_t_stand' }; return { s: 'p_t_run', f: Math.floor(a * 14) }; }
    if (k === 'knuckles') { if (st === 'glide') return { s: 'p_k_glide' }; if (st === 'punch') return { s: 'p_k_ball', f: Math.floor(a * 18) }; if (sp < 1) return { s: 'p_k_stand' }; return { s: 'p_k_run', f: Math.floor(a * 14) }; }
  }
}
function spawnHero(kind, x, y) { if (HEROES.size > 30) return null; const h = new Hero(kind, x, Math.max(y, groundYAt(x, y + 2) + 0.6)); sfx(kind === 'mario' ? 'm_power-up-appears' : 's_spring', 0.6, 1, x, y); return h; }

/* ---------- the giant monster (ours) ---------- */
class Monster {
  constructor(x) {
    this.kind = 'monster'; this.x0 = x; this.dir = x > CAM.x ? -1 : 1; this.hp = 2600; this.t = 0; this.step = 0; this.s = 1; this.decals = null; this.flam = 0.1;
    this.H = 19; this.body = world.createBody({ type: 'kinematic', position: V(x, 10.5) });
    this.body.createFixture(pl.Box(3.4, 5.2, V(0, 2.5), 0), { filterCategoryBits: CAT.WORLD });
    this.body.setUserData({ t: 'hero', o: this });
    this.legPh = 0; this.roarT = 2; this.eatT = rnd(5, 8); this.mouth = 0; this.eating = null;
    HEROES.add(this); UNDO.push(this);
    sfx('rumble', 1, 0.7, x, 10); later(0.6, () => this.roar());
  }
  get x() { return this.body.getPosition().x; } get y() { return this.body.getPosition().y; }
  roar() { sfx('scream', 1, 0.33, this.x, 16); sfx('rumble', 0.8, 0.6, this.x, 10); shake(0.7); this.mouth = 1.2; panicAll(this.x, 10, 70); }
  onHit() { }
  blast(x, y, Pw) { this.hp -= Pw * 45; this.hurtT = 0.2; if (this.hp <= 0) this.die(); else if (Math.random() < 0.4) this.roar(); }
  burnHit(dt) { this.hp -= dt * 6; if (this.hp <= 0) this.die(); }
  hurt() { }
  flee() { }
  die() {
    if (this.dead) return; this.dead = true; const p = this.body.getPosition();
    sfx('scream', 1, 0.28, p.x, 14); sfx('wet', 1, 0.5, p.x, 10); shake(1.6);
    bleed(p.x, p.y + 4, 0, 6, 160, 14, 4);
    spawnOrgans(p.x, p.y + 4, ['brain', 'heart', 'lung', 'lung', 'liver', 'bone', 'bone', 'bone', 'bone'], V(0, 8), 6);
    spawnOrgans(p.x, p.y + 2, ['gut', 'gut'], V(0, 6), 3);
    for (let i = 0; i < 5; i++) { const m = new Piece(p.x + rnd(-3, 3), p.y + rnd(0, 6), rnd(1, 2.2), rnd(0.6, 1.4), 'rock', { loose: true, hp: 80, vel: V(rnd(-10, 10), rnd(4, 12)) }); m.flesh = true; }
    KILLS.n++; this.remove();
  }
  remove() { if (this.removed) return; this.removed = true; this.dead = true; HEROES.delete(this); safeDestroy(this.body); if (this.eating && this.eating.removed !== true && this.eating.goLimp) this.eating.goLimp(3, true); }
  footPos(i) { const ph = this.legPh + i * Math.PI; const x = this.x + Math.sin(ph) * 2.6 * this.dir + (i ? -1.2 : 1.2); const lift = Math.max(0, Math.cos(ph)) * 2.2; return { x, y: lift }; }
  update(dt) {
    if (this.dead) return; this.t += dt; this.mouth = Math.max(0, this.mouth - dt);
    if (this.x < WORLD_L + 12) this.dir = 1; if (this.x > WORLD_R - 12) this.dir = -1;
    const sp = this.eating ? 0 : 2.6;
    this.body.setLinearVelocity(V(this.dir * sp, 0));
    const before = Math.floor(this.legPh / Math.PI); this.legPh += dt * sp * 0.55; const after = Math.floor(this.legPh / Math.PI);
    if (after !== before) { const f = this.footPos(after % 2); this.stomp(f.x); }
    // body smashes through buildings
    const p = this.body.getPosition();
    if (FRAME % 3 === 0) bodiesIn(p.x + this.dir * 3.6, p.y + 2.5, 5.4, (b) => { const u = udata(b); if (u.t === 'piece' && !u.o.loose && Math.abs(u.o.x - (p.x + this.dir * 3.2)) < 1.6 + u.o.w / 2 && u.o.y > 1.5 && u.o.y < p.y + 8) { u.o.damage(140, p.x, p.y); if (impactSnd < 3) { impactSnd++; sfx('rock', 0.8, 0.8, u.o.x, u.o.y, 3); } } });
    // eat
    this.eatT -= dt;
    if (this.eating) {
      const e = this.eating; this.eatK = Math.min(1, (this.eatK || 0) + dt * 0.7);
      const mx = p.x + this.dir * 2.6, my = p.y + 7.2;
      if (e.parts && e.parts.chest) { const c = e.parts.chest; const cp = c.getPosition(); c.setLinearVelocity(V((mx - cp.x) * 4, (my - cp.y) * 4)); if (this.eatK >= 1) { const q = c.getPosition(); bleed(q.x, q.y, 0, 0, 50, 5, 1.4); sfx('wet', 1, 0.6, q.x, q.y); sfx('bone', 0.8, 0.7, q.x, q.y); this.mouth = 1; e.remove(); this.eating = null; this.eatT = rnd(6, 10); } }
      else this.eating = null;
    } else if (this.eatT <= 0) {
      let best = null, bd = 9; for (const q of PEOPLE) { if (q.removed || !q.parts.chest) continue; const c = q.pos(); const d = Math.abs(c.x - (p.x + this.dir * 4)); if (d < bd && c.y < 14) { bd = d; best = q; } }
      if (best) { this.eating = best; this.eatK = 0; best.goLimp(9, true); best.state = 'carried'; best.scream(1, true); this.roar(); } else this.eatT = 2;
    }
    this.roarT -= dt; if (this.roarT <= 0) { this.roarT = rnd(9, 16); this.roar(); }
  }
  stomp(x) {
    sfx('rock', 1, 0.45, x, 0); sfx('exp_small', 0.6, 0.5, x, 0); shake(0.55); addGroundDecal(x, 2, 'scorch');
    for (let i = 0; i < 12 * QUAL.mul; i++) part('dust', x + rnd(-2, 2), 0.3, rnd(-5, 5), rnd(0, 2), rnd(0.8, 1.8), rnd(0.6, 1.2), '#7a7064', { g: 0.05, drag: 1, grow: 1 });
    bodiesIn(x, 1.2, 2.8, (b) => {
      const u = udata(b);
      if (u.t === 'part') { const q = u.o; if (!q.dead || Math.random() < 0.5) { q.burstChest(V(0, -2)); if (Math.random() < 0.6) q.burstHead(V(0, -1)); } }
      else if (u.t === 'piece') u.o.damage(260, x, 0);
      else if (u.t === 'car') { u.o.hp = 0; u.o.onHit(b, u, b, {}, 0); }
      else if (u.t === 'hero' && u.o !== this && u.o.hurt) u.o.hurt();
    });
    for (const q of PEOPLE) { const c = q.pos(); if (!q.dead && Math.abs(c.x - x) < 14 && c.y < 3) { q.goLimp(rnd(1, 2)); } }
  }
}
function spawnMonster(x) { for (const h of HEROES) if (h.kind === 'monster') { sfx('hit', 0.4, 0.6); return null; } return new Monster(x); }
