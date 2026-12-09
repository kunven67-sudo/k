// A person on the street: walks around, gets hurt, reacts, runs, fights back, gets knocked out, dies.
import * as THREE from 'three';
import { Body } from './body.js';
import { Ragdoll } from './ragdoll.js';
import { reach } from './ik.js';
import { ROAD, WALK, LIMIT } from './world.js';

const UPPER = new Set(['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']);
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

// sidewalk paths: corners + far ends, crosswalks between corners
const S = (ROAD + WALK) / 2, F = LIMIT - 3;
export const NAV = [];
for (const sx of [-1, 1]) for (const sz of [-1, 1]) { NAV.push({ x: sx * S, z: sz * S, l: [] }, { x: sx * F, z: sz * S, l: [] }, { x: sx * S, z: sz * F, l: [] }); }
const ci = (sx, sz) => ((sx > 0 ? 1 : 0) * 2 + (sz > 0 ? 1 : 0)) * 3;
for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = ci(sx, sz); NAV[c].l.push(c + 1, c + 2); NAV[c + 1].l.push(c); NAV[c + 2].l.push(c); NAV[c].l.push(ci(-sx, sz), ci(sx, -sz)); }
function path(from, to) {
  const prev = new Map([[from, -1]]), q = [from];
  while (q.length) { const n = q.shift(); if (n === to) break; for (const m of NAV[n].l) if (!prev.has(m)) { prev.set(m, n); q.push(m); } }
  const out = []; for (let n = to; n !== -1 && n !== undefined; n = prev.get(n)) out.unshift(n); return out;
}
function nearestNode(p) { let b = 0, bd = 1e9; NAV.forEach((n, i) => { const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; }

export class Person {
  constructor(game, type, pos, opts = {}) {
    this.game = game; this.body = new Body(type, opts.height || rnd(1.72, 1.9)); this.root = this.body.root;
    this.root.position.copy(pos); this.root.rotation.y = rnd(0, 6.28); game.scene.add(this.root);
    this.hp = 100; this.skull = 100; this.alive = true; this.down = false; this.state = 'walk'; this.t = 0;
    this.brave = Math.random(); this.lane = rnd(-1.6, 1.6); this.speed = 0; this.yaw = this.root.rotation.y; this.yawV = 0;
    this.pain = 0; this.painPart = null; this.bleed = 0; this.dripT = 0; this.ko = 0; this.atkT = rnd(1, 2); this.screamT = rnd(1, 4);
    this.walkSpeed = rnd(1.15, 1.5); this.headHits = 0; this.toothLeft = rnd(3, 7) | 0; this.mood = opts.mood || 'normal';
    this.nav = []; this.newRoute();
    this.body.play('S_Walk', { fade: 0 }); this.body.cur.time = rnd(0, 1);
    this.hurtT = 0; this.lastHitFrom = null; this.overlay = null; this.lodT = 0;
  }
  get pos() { return this.root.position; }
  newRoute() { const a = nearestNode(this.pos), b = (Math.random() * NAV.length) | 0; this.nav = path(a, b); if (this.nav.length > 1 && Math.random() < 0.5) this.nav.shift(); }
  dist2(p) { return (this.pos.x - p.x) ** 2 + (this.pos.z - p.z) ** 2; }

  // ---------- damage ----------
  takeHit(h) {
    const g = this.game, b = this.body, P = h.point, dir = h.dir.clone().setY(0).normalize(), pw = h.power || 1;
    this.lastHitFrom = h.from ? h.from.clone() : null;
    const part = h.part.name, onHead = part === 'head' || part === 'neck';
    g.audio.play('punch', P, 0.9 + pw * 0.2);
    if (onHead) this.hitHead(h, dir, pw); else this.hitBody(h, dir, pw);
    if (this.alive && this.hp <= 0) this.die(h, dir);
    // reactions
    if (this.ragdoll) { this.ragdoll.hit(P, dir.clone().multiplyScalar(3.2 * pw).add(new THREE.Vector3(0, h.kind === 'stomp' ? -2 : 0.6, 0))); return; }
    if (!this.alive) return;
    b.kick(onHead ? 'Head' : part === 'belly' || part === 'pelvis' ? 'Spine' : 'Spine2', dir, (onHead ? 0.11 : 0.07) * pw);
    if (onHead) b.kick('Spine2', dir, 0.03 * pw);
    this.stagger = dir.clone().multiplyScalar(0.9 * pw); this.hurtT = 0.45; this.pain = 1; this.painPart = part;
    if (Math.random() < 0.8) g.audio.play('pain', P, 0.9);
    g.alarm(this.pos, this);
    if (this.state !== 'fight' || this.hp < 45) this.decide(true);
  }
  hitHead(h, dir, pw) {
    const g = this.game, b = this.body, P = h.point; this.headHits++;
    const dmg = rnd(5.5, 7.5) * pw; this.skull = Math.max(-40, this.skull - dmg); this.hp -= dmg * 0.9;
    const s = this.skull, face = this.facing(P) > 0.2;
    let depth = 0, swell = 0, bruise = 0.3, cut = 0.05, r = 0.035;
    if (s > 75) { swell = 0.0022; } else if (s > 55) { swell = 0.003; cut = 0.35; bruise = 0.3; this.bleed = Math.max(this.bleed, 0.3); }
    else if (s > 35) { depth = 0.007; cut = 0.3; this.bleed = Math.max(this.bleed, 0.55); g.audio.play('crunch', P, 0.7); }
    else if (s > 15) { depth = 0.014; cut = 0.4; r = 0.042; this.bleed = 1; g.audio.play('crunch', P, 1); g.audio.play('bone', P, 0.8); }
    else { depth = 0.02; cut = 0.5; r = 0.05; this.bleed = 1; g.audio.play('crunch', P, 1.1); g.audio.play('wet', P, 1); }
    b.dent(P, depth, swell, bruise, cut, r);
    b.blood.value = Math.min(1, b.blood.value + (s < 70 ? 0.09 : 0.03) * pw);
    // blood + bits
    const out = P.clone().sub(b.headCenter(_v)).normalize();
    const sprayDir = out.clone().multiplyScalar(0.6).add(dir.clone().multiplyScalar(0.5)).normalize();
    g.fx.spray(P, sprayDir, s > 55 ? 4 : s > 15 ? 14 : 28, s > 15 ? 2.2 : 3.4, 0.7);
    if (s <= 35 && Math.random() < 0.5) g.fx.chip(P, sprayDir.clone().multiplyScalar(2).add(new THREE.Vector3(0, 1.5, 0)), s < 15);
    if (s <= 15) for (let i = 0; i < 2; i++) g.fx.chip(P, sprayDir.clone().multiplyScalar(rnd(1, 3)).add(new THREE.Vector3(rnd(-1, 1), rnd(1, 2), rnd(-1, 1))), true);
    if (face && s < 80 && this.toothLeft > 0 && Math.random() < 0.45) { this.toothLeft--; g.fx.tooth(P, dir.clone().multiplyScalar(rnd(1.5, 3)).add(new THREE.Vector3(rnd(-1, 1), rnd(1.5, 3), rnd(-1, 1)))); }
    if (s <= 0 && !this.caved) { this.caved = true; g.fx.spray(P, out, 40, 3.5, 1); g.audio.play('wet', P, 1.2); }
    if (this.alive && !this.down) {
      // knocked out?
      const koChance = s < 60 ? 0.12 + (60 - s) / 120 : 0.02;
      if (Math.random() < koChance * pw) this.knockOut(h, dir, pw);
    }
    if (this.alive && s < 20) this.hp = Math.min(this.hp, 0);
  }
  hitBody(h, dir, pw) {
    const g = this.game, b = this.body, part = h.part;
    const dmg = rnd(3, 5) * pw; this.hp -= dmg;
    b.mark(h.point, part.a, 0.06 * this.body.sc, 0.35, part.name === 'chest' || part.name === 'belly' ? 0.05 : 0.02);
    if (part.name === 'belly' && this.alive && !this.down && Math.random() < 0.35) { this.winded = 1.6; g.audio.play('pain', h.point, 1, 0.85); }
    if (Math.random() < 0.15 * pw) g.fx.spray(h.point, dir, 3, 1.2, 0.8);
  }
  facing(P) { const f = _v2.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); const d = P.clone().sub(this.pos).setY(0).normalize(); return f.dot(d); }

  knockOut(h, dir, pw) {
    this.down = true; this.ko = rnd(4, 9); this.state = 'down';
    this.startRagdoll(dir.clone().multiplyScalar(2.2 * pw).add(new THREE.Vector3(0, 0.4, 0)), h ? h.point : null);
    this.game.audio.play('pain', this.pos, 0.6, 0.8);
  }
  startRagdoll(v, at) {
    if (this.ragdoll) return; this.body.mixer.stopAllAction(); this.body.cur = null;
    this.ragdoll = new Ragdoll(this.body, this.game.world);
    if (v) { if (at) { this.ragdoll.push(v.clone().multiplyScalar(0.35)); this.ragdoll.hit(at, v.clone().multiplyScalar(1.2)); } else this.ragdoll.push(v); }
  }
  die(h, dir) {
    if (!this.alive) return; this.alive = false; this.state = 'dead'; this.hp = 0;
    this.game.audio.play('death', this.pos, 1); this.game.onDeath(this);
    if (this.ragdoll) return;
    const front = this.facing(this.lastHitFrom || this.pos.clone().add(dir.clone().negate())) > 0;
    const clip = front ? pick(['Falling_Back_Death', 'Standing_React_Death_Backward', 'Dying_Backwards']) : pick(['Standing_React_Death_Forward', 'Death', 'Dying']);
    // fall in the direction of the hit
    const a = this.body.play(clip, { fade: 0.12, loop: false, speed: rnd(1.05, 1.3) });
    if (!a) { this.startRagdoll(dir.clone().multiplyScalar(2)); return; }
    this.deathT = a.getClip().duration / a.timeScale - 0.15;
  }
  wakeUp() {
    // put the root where the body lies, facing the way the chest points, keep the pose, then blend
    const B = this.body.B, rd = this.ragdoll; this.body.root.updateMatrixWorld(true);
    const hipW = B.Hips.getWorldPosition(new THREE.Vector3()), hipQ = B.Hips.getWorldQuaternion(new THREE.Quaternion());
    const fwd = rd.p.chest.clone().sub(rd.p.hips); fwd.y = 0; const lr = rd.p.rsh.clone().sub(rd.p.lsh); const up = new THREE.Vector3().crossVectors(lr, rd.p.chest.clone().sub(rd.p.hips)).normalize();
    const faceDown = up.y < 0; let yaw = Math.atan2(fwd.x, fwd.z); if (fwd.lengthSq() < 1e-4) yaw = this.yaw;
    this.root.position.set(hipW.x, this.game.world.groundY(hipW.x, hipW.z), hipW.z); this.yaw = yaw; this.root.rotation.y = yaw; this.root.updateMatrixWorld(true);
    const hp = B.Hips.parent; const pq = hp.getWorldQuaternion(new THREE.Quaternion()); B.Hips.quaternion.copy(pq.invert().multiply(hipQ)); B.Hips.position.copy(hp.worldToLocal(hipW));
    this.ragdoll = null; this.down = false; this.body.snapshot();
    this.body.play(this.hp > 30 ? 'Sitting_Dazed' : 'Low_Crawl', { fade: 0 });
    this.state = this.hp > 30 ? 'dazed' : 'crawl'; this.t = this.hp > 30 ? rnd(2, 4) : 0; this.faceDown = faceDown;
  }
  decide(hurt) {
    const g = this.game, pl = g.player;
    if (!this.alive || this.down) return;
    if (this.hp < 35 && this.state !== 'crawl') { this.state = 'flee'; return; }
    if (this.mood === 'fight' || (this.brave > 0.72 && this.hp > 55 && !pl.dead)) this.state = 'fight';
    else this.state = 'flee';
    this.t = rnd(8, 16);
  }
  hear(p) { // someone got hit nearby
    if (!this.alive || this.down || this.state === 'fight' || this.state === 'flee') return;
    if (this.dist2(p) > 26 * 26) return;
    this.state = this.mood === 'fight' || this.brave > 0.88 ? 'fight' : 'flee'; this.t = rnd(8, 16); this.react = rnd(0.1, 0.6);
    if (this.state === 'flee' && Math.random() < 0.5) this.game.audio.play('scream', this.pos, 0.7);
  }

  // ---------- each frame ----------
  update(dt) {
    const g = this.game, b = this.body, pl = g.player;
    const d2 = this.dist2(pl.pos), near = d2 < 14 * 14;
    // far away people update less often
    if (!near && !this.ragdoll) { this.lodT += dt; if (this.lodT < (d2 > 35 * 35 ? 0.1 : 0.05)) { this.move(dt); return; } dt = this.lodT; this.lodT = 0; }
    this.t -= dt; this.hurtT -= dt; this.pain = Math.max(0, this.pain - dt * 0.25);
    if (this.ragdoll) {
      this.ragdoll.step(dt); this.ragdoll.pose();
      if (this.down && this.alive) { this.ko -= dt; if (this.ko <= 0 && this.hp > 12) this.wakeUp(); }
      this.bleedOut(dt, true); b.updateParts(); return;
    }
    if (this.deathT !== undefined && !this.alive) {
      b.mixer.update(dt); this.deathT -= dt; b.updateParts(); this.bleedOut(dt, false);
      if (this.deathT <= 0) { this.deathT = undefined; this.startRagdoll(null); }
      return;
    }
    if (!this.alive) return;
    this.think(dt);
    this.move(dt);
    b.mixer.update(dt);
    if (this.overlay) { const o = this.overlay; o.t += dt * o.speed; const w = Math.min(1, Math.min(o.t - o.t0, o.t1 - o.t) * 8); b.overlay(o.name, o.t, Math.max(0, w), UPPER); if (o.F && this.state === 'fight') b.aimSpine(o.F, g.player.body.headCenter(new THREE.Vector3()), Math.max(0, w) * 0.8); if (o.t >= o.t1) this.overlay = null; }
    b.applySnap(dt, 0.9);
    // hold the hurt spot
    if (this.pain > 0.2 && near && (this.painPart === 'head' || this.painPart === 'neck' || this.painPart === 'belly') && !this.overlay && this.state !== 'fight' && this.state !== 'dazed' && this.state !== 'crawl') {
      b.root.updateMatrixWorld(true); const tgt = this.painPart === 'belly' ? b.B.Spine.getWorldPosition(_v) : b.headCenter(_v);
      const side = this.painPart === 'belly' ? 0 : 0.11 * b.sc; const right = _v2.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const w = Math.min(1, this.pain * 1.5) * 0.9;
      reach(b.B.RightArm, b.B.RightForeArm, b.B.RightHand, tgt.clone().addScaledVector(right, -side).add(new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(this.painPart === 'belly' ? 0.06 : -0.01)), new THREE.Vector3(0, -1, 0).addScaledVector(right, -1), w);
      if (this.painPart !== 'belly' && this.pain > 0.5) reach(b.B.LeftArm, b.B.LeftForeArm, b.B.LeftHand, tgt.clone().addScaledVector(right, side), new THREE.Vector3(0, -1, 0).addScaledVector(right, 1), w * 0.8);
    }
    b.applySprings(dt);
    b.applyFists(dt, this.state === 'fight' ? 1 : 0.3);
    if (near) b.updateParts();
    this.bleedOut(dt, false);
  }
  bleedOut(dt, lying) {
    if (this.bleed <= 0) return;
    const g = this.game; this.dripT -= dt;
    if (this.alive) this.hp -= this.bleed * dt * 0.6;
    if (this.alive && this.hp <= 0) this.die({}, new THREE.Vector3(0, 0, 1));
    if (this.dripT > 0) return; this.dripT = lying ? 0.5 : rnd(0.08, 0.25) / this.bleed;
    const hc = this.body.headCenter(_v); hc.y -= 0.08 * this.body.sc;
    if (lying) { if (!this.poolI && this.ragdoll && this.ragdoll.asleep) { this.poolI = g.fx.pool(hc, this.caved ? 0.09 : 0.04); } }
    else g.fx.drip(hc, 1);
  }
  think(dt) {
    const g = this.game, pl = g.player, b = this.body;
    if (this.frozen) { this.desired = 0; if (this.body.curName !== 'S_Idle') this.body.play('S_Idle'); return; }
    if (this.react > 0) { this.react -= dt; this.desired = 0; return; }
    if (this.winded > 0) { this.winded -= dt; if (b.curName !== 'Injured_Idle') b.play('Injured_Idle', { fade: 0.2 }); this.desired = 0; return; }
    switch (this.state) {
      case 'walk': {
        if (!this.nav.length) { this.newRoute(); if (Math.random() < 0.3) { this.state = 'idle'; this.t = rnd(2, 6); } break; }
        const n = NAV[this.nav[0]]; const tx = n.x + (Math.abs(n.x) > Math.abs(n.z) ? 0 : this.lane), tz = n.z + (Math.abs(n.x) > Math.abs(n.z) ? this.lane : 0);
        this.goTo(tx, tz, this.walkSpeed, 'S_Walk'); if ((this.pos.x - tx) ** 2 + (this.pos.z - tz) ** 2 < 1.2) this.nav.shift();
        break;
      }
      case 'idle': this.desired = 0; if (b.curName !== 'S_Idle') b.play('S_Idle'); if (this.t < 0) this.state = 'walk'; break;
      case 'flee': {
        const away = _v.copy(this.pos).sub(pl.pos).setY(0); if (away.lengthSq() < 1e-3) away.set(1, 0, 0); away.normalize();
        // run along the street, away from the player
        const hurtLeg = this.hp < 40; const sp = hurtLeg ? 2.4 : rnd(4.6, 5.4) * (0.8 + this.brave * 0.2);
        const tgt = this.pos.clone().addScaledVector(away, 6); this.goTo(tgt.x, tgt.z, sp, hurtLeg ? 'Injured_Run' : 'Fast_Run', true);
        this.screamT -= dt; if (this.screamT < 0) { this.screamT = rnd(2.5, 6); g.audio.play(this.hp < 50 ? 'pain' : 'scream', this.pos, 0.6); }
        if (this.dist2(pl.pos) > 40 * 40 || (this.t < 0 && this.dist2(pl.pos) > 18 * 18)) { this.state = 'walk'; this.newRoute(); }
        break;
      }
      case 'fight': {
        if (pl.dead) { this.state = 'walk'; break; }
        const d = Math.sqrt(this.dist2(pl.pos));
        if (d > 1.05) this.goTo(pl.pos.x, pl.pos.z, d > 4 ? 4.2 : 1.6, d > 4 ? 'Unarmed_Run_Forward' : 'S_Walk');
        else { this.desired = 0; this.faceTo(pl.pos, dt); if (b.curName !== 'Offensive_Idle') b.play('Offensive_Idle', { fade: 0.2 }); }
        this.atkT -= dt;
        if (d < 1.3 && this.atkT < 0 && !this.overlay) {
          this.atkT = rnd(0.9, 1.8); const p = pick(g.punches); this.overlay = { name: p.clip, t: p.t0, t0: p.t0, t1: p.t1, speed: 1.15, hitAt: p.hit, hand: p.hand, done: false, F: p.F };
        }
        if (this.overlay && !this.overlay.done && this.overlay.t >= this.overlay.hitAt) {
          this.overlay.done = true; if (d < 1.35 && Math.abs(this.facing(pl.pos)) > 0.6) pl.damage(rnd(6, 10), this.pos);
        }
        if (this.dist2(pl.pos) > 30 * 30) this.state = 'walk';
        break;
      }
      case 'dazed': this.desired = 0; if (this.t < 0) { b.snapshot(); b.play('Stand_To_Sit', { fade: 0, loop: false, speed: -1.1, from: b.type.clips.Stand_To_Sit.duration }); this.state = 'standup'; this.t = b.type.clips.Stand_To_Sit.duration / 1.1; } break;
      case 'standup': this.desired = 0; if (this.t < 0) { this.state = 'flee'; this.t = rnd(8, 14); } break;
      case 'crawl': {
        const away = _v.copy(this.pos).sub(pl.pos).setY(0).normalize(); const tgt = this.pos.clone().addScaledVector(away, 4);
        this.goTo(tgt.x, tgt.z, 0.35, 'Low_Crawl', true); if (this.hp > 40) this.state = 'flee'; break;
      }
    }
  }
  goTo(x, z, speed, clip, avoid) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
    this.targetYaw = Math.atan2(dx, dz); this.desired = d > 0.3 ? speed : 0;
    const c = this.desired > 0 ? clip : (this.state === 'fight' ? 'Offensive_Idle' : 'S_Idle');
    if (this.body.curName !== c) this.body.play(c, { fade: 0.3 });
  }
  faceTo(p, dt) { this.targetYaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  move(dt) {
    if (this.ragdoll || !this.alive || this.state === 'dazed' || this.state === 'standup') return;
    let dy = (this.targetYaw ?? this.yaw) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * (this.state === 'flee' ? 7 : 4)); this.root.rotation.y = this.yaw;
    this.speed += ((this.desired || 0) - this.speed) * Math.min(1, dt * 4);
    const f = _v2.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.pos.addScaledVector(f, this.speed * dt * Math.max(0, Math.cos(dy)));
    if (this.stagger) { this.pos.addScaledVector(this.stagger, dt * 2.5); this.stagger.multiplyScalar(Math.exp(-dt * 6)); if (this.stagger.lengthSq() < 1e-4) this.stagger = null; }
    // keep apart from others
    for (const o of this.game.people) { if (o === this || !o.alive && !o.ragdoll) continue; const ddx = this.pos.x - o.pos.x, ddz = this.pos.z - o.pos.z, dd = ddx * ddx + ddz * ddz; if (dd < 0.36 && dd > 1e-6 && !o.ragdoll) { const k = (0.6 - Math.sqrt(dd)) * 0.5; this.pos.x += ddx / Math.sqrt(dd) * k; this.pos.z += ddz / Math.sqrt(dd) * k; } }
    const pp = this.game.player.pos, px = this.pos.x - pp.x, pz = this.pos.z - pp.z, pd = px * px + pz * pz; if (pd < 0.45 && pd > 1e-6 && !this.game.player.dead) { const k = (0.67 - Math.sqrt(pd)); this.pos.x += px / Math.sqrt(pd) * k; this.pos.z += pz / Math.sqrt(pd) * k; }
    if (this.game.world.push(this.pos, 0.3) && this.state === 'flee') this.targetYaw = this.yaw + (Math.random() < 0.5 ? 1.4 : -1.4);
    const gy = this.game.world.groundY(this.pos.x, this.pos.z); this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 12);
    // animation speed follows walking speed
    if (this.body.cur && /Walk|Run|Crawl/.test(this.body.curName || '')) { const base = /Fast_Run|Unarmed_Run/.test(this.body.curName) ? 4.8 : /Injured_Run/.test(this.body.curName) ? 2.6 : /Crawl/.test(this.body.curName) ? 0.35 : 1.35; this.body.cur.timeScale = Math.max(0.5, Math.min(1.6, this.speed / base)); }
  }
  remove() { this.game.scene.remove(this.root); this.body.dispose(); }
}
