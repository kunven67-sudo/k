// You: real body, first or third person, punches (left jab / right hook), kick, stomp, kneel over people on the ground.
import * as THREE from 'three';
import { Body } from './body.js';
import { Ragdoll } from './ragdoll.js';

const UPPER = new Set(['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']);
const ARMS = new Set(['Spine', 'Spine1', 'Spine2', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion();
const rnd = (a, b) => a + Math.random() * (b - a);

// find the moments a hand (or foot) is furthest out in a clip
export function findImpacts(type, clipName, ends) {
  const body = new Body(type, 1.8); const clip = type.clips[clipName]; if (!clip) return [];
  const a = body.mixer.clipAction(clip); a.play(); const out = [], N = Math.ceil(clip.duration * 30);
  const base = { LeftHand: 'LeftArm', RightHand: 'RightArm', LeftFoot: 'LeftUpLeg', RightFoot: 'RightUpLeg' };
  const mid = { LeftHand: 'LeftForeArm', RightHand: 'RightForeArm', LeftFoot: 'LeftLeg', RightFoot: 'RightLeg' };
  body.mixer.setTime(0); body.root.updateMatrixWorld(true);
  const len = ends.map(e => body.B[base[e]].getWorldPosition(new THREE.Vector3()).distanceTo(body.B[mid[e]].getWorldPosition(new THREE.Vector3())) + body.B[mid[e]].getWorldPosition(new THREE.Vector3()).distanceTo(body.B[e].getWorldPosition(new THREE.Vector3())));
  let prev = [], prev2 = [];
  for (let i = 0; i <= N; i++) {
    const t = Math.min(clip.duration, i / 30); body.mixer.setTime(t); body.root.updateMatrixWorld(true);
    const chest = body.B.Spine2.getWorldPosition(new THREE.Vector3());
    const cur = ends.map((e, k) => { const p = body.B[e].getWorldPosition(new THREE.Vector3()); const s = body.B[base[e]].getWorldPosition(new THREE.Vector3());
      return { ext: p.distanceTo(s) / len[k], fwd: p.z - chest.z }; });
    if (i >= 2) cur.forEach((v, k) => { const pv = prev[k], pv2 = prev2[k];
      if (pv.ext > pv2.ext && pv.ext >= v.ext && pv.ext > 0.86 && pv.fwd > 0.3) out.push({ clip: clipName, hit: (i - 1) / 30, hand: ends[k], reach: pv.fwd }); });
    prev2 = prev; prev = cur;
  }
  // where the fist ends up from the Spine bone when only the upper body plays the punch (legs standing normal)
  for (const imp of out) {
    if (!/Hand/.test(imp.hand)) continue; body.mixer.stopAllAction(); body.mixer.clipAction(type.clips.S_Idle).play(); body.mixer.setTime(0.5);
    body.overlay(clipName, imp.hit, 1, UPPER); body.root.updateMatrixWorld(true);
    imp.F = body.B[imp.hand].getWorldPosition(new THREE.Vector3()).sub(body.B.Spine.getWorldPosition(new THREE.Vector3()));
  }
  body.dispose(); return out;
}

export class Player {
  constructor(game, type) {
    this.game = game; this.type = type; this.body = new Body(type, 1.82); this.root = this.body.root; game.scene.add(this.root);
    this.pos = this.root.position; this.pos.set(0, 0.15, 10); this.yaw = Math.PI; this.pitch = -0.05; this.bodyYaw = Math.PI;
    this.hp = 100; this.dead = false; this.fp = true; this.vel = new THREE.Vector3();
    this.body.setFirstPerson(true);
    this.body.play('S_Idle', { fade: 0 }); this.speed = 0; this.attack = null; this.kneel = 0; this.shake = 0; this.target = null;
    this.camPos = new THREE.Vector3(); this.camTP = new THREE.Vector3(); this.headSm = new THREE.Vector3(); this.hurtFlash = 0; this.regenT = 0;
    this.fistBlood = { Left: 0, Right: 0 };
  }
  setFirstPerson(on) { this.fp = on; this.body.setFirstPerson(on); }
  aim() { // look direction
    const cp = Math.cos(this.pitch); return new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp); }
  // closest person part in front of you
  findTarget(reachExtra = 0) {
    const g = this.game, o = this.eye(new THREE.Vector3()), d = this.aim();
    let best = null;
    for (const p of g.people) {
      if (p.dist2(this.pos) > 9) continue; p.body.updateParts();
      for (const slack of [0.02, 0.14, 0.3]) {
        const h = p.body.rayPart(o, d, (this.fp ? 1.55 : 5) + reachExtra, slack); if (!h) continue;
        // distance from the body (not the camera) must be within arm's reach
        const chest = this.body.B.Spine2.getWorldPosition(_v); const dd = h.point.distanceTo(chest) - (slack > 0.1 ? slack * 0.5 : 0);
        if (dd > 1.05 + reachExtra + (this.kneel > 0.5 ? 0.25 : 0)) continue;
        const sc = dd + slack * 3; if (!best || sc < best.sc) best = { person: p, hit: h, sc };
        break;
      }
    }
    return best;
  }
  eye(out) { return out.copy(this.camPos); }
  // buttons
  punch(hand) {
    if (this.dead || (this.attack && this.attack.t < this.attack.hitAt + 0.05)) return;
    const list = this.game.punches.filter(p => p.hand.startsWith(hand)); if (!list.length) return;
    const p = list[(Math.random() * list.length) | 0];
    this.attack = { kind: 'punch', name: p.clip, t: p.t0, t0: p.t0, t1: p.t1, hitAt: p.hit, hand, done: false, speed: 1.35, F: p.F, tgt: this.target };
    this.game.audio.play('swish', this.pos, 0.5);
  }
  kick() {
    if (this.dead || this.attack) return;
    const k = this.game.kicks[0]; if (!k) return; const stomp = this.kneelTarget();
    this.attack = { kind: stomp ? 'stomp' : 'kick', name: k.clip, t: k.t0, t0: k.t0, t1: k.t1, hitAt: k.hit, hand: k.hand, done: false, speed: 1.25, full: true };
  }
  kneelTarget() { // someone lying right in front of you
    const g = this.game; let best = null;
    for (const p of g.people) { if (!p.ragdoll) continue; const hc = p.body.headCenter(_v); const d = Math.hypot(hc.x - this.pos.x, hc.z - this.pos.z);
      const f = (hc.x - this.pos.x) * Math.sin(this.yaw) + (hc.z - this.pos.z) * Math.cos(this.yaw);
      if (d < 1.5 && f > 0.15 && hc.y < 0.6 && (!best || d < best.d)) best = { p, d }; }
    return best;
  }
  damage(n, from) {
    if (this.dead || this.game.god) return; this.hp -= n; this.hurtFlash = 1; this.game.audio.play('punch', this.pos, 0.9); this.game.audio.play('pain', this.pos, 0.6, 0.9);
    const dir = this.pos.clone().sub(from).setY(0).normalize(); this.body.kick('Head', dir, 0.08); this.shake = 0.5; this.vel.addScaledVector(dir, 1.5);
    if (this.hp <= 0) this.knockedOut(dir);
  }
  knockedOut(dir) {
    this.dead = true; this.hp = 0; this.body.mixer.stopAllAction(); this.body.cur = null; this.setFirstPerson(false); this.wasFP = this.fp;
    this.ragdoll = new Ragdoll(this.body, this.game.world); this.ragdoll.push(dir.clone().multiplyScalar(2).add(new THREE.Vector3(0, 0.5, 0)));
    this.deadT = 4; this.game.ui.toast('You got knocked out');
  }
  respawn() {
    this.dead = false; this.hp = 100; this.ragdoll = null; this.body.snap = null; this.pos.set(0, 0.15, 10); this.root.rotation.set(0, 0, 0);
    this.body.mixer.stopAllAction(); this.body.cur = null; this.body.play('S_Idle', { fade: 0 }); if (this.wasFP !== undefined) { this.setFirstPerson(this.wasFP); this.wasFP = undefined; }
    for (const p of this.game.people) if (p.state === 'fight') { p.state = 'walk'; p.newRoute(); }
  }
  update(dt, input) {
    const g = this.game, b = this.body;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.5); this.shake = Math.max(0, this.shake - dt * 3);
    if (this.dead) { this.ragdoll.step(dt); this.ragdoll.pose(); this.deadT -= dt; if (this.deadT < 0) this.respawn(); this.updateCamera(dt); return; }
    this.regenT -= dt; if (this.regenT < 0 && this.hp < 100) this.hp = Math.min(100, this.hp + dt * 4);
    // look
    this.yaw -= input.lookX; this.pitch = Math.max(-1.35, Math.min(1.2, this.pitch - input.lookY)); input.lookX = input.lookY = 0;
    // move (stick y up = forward)
    const mx = input.moveX, my = input.moveY, m = Math.min(1, Math.hypot(mx, my));
    const run = m > 0.82 || input.run; const want = this.attack && this.attack.full ? 0 : m * (run ? 4.8 : 1.8) * (this.kneel > 0.5 ? 0.35 : 1);
    const f = _v.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), r = _v2.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const dir = new THREE.Vector3().addScaledVector(f, my).addScaledVector(r, mx); if (dir.lengthSq() > 1e-4) dir.normalize();
    this.speed += (want - this.speed) * Math.min(1, dt * 8);
    this.pos.addScaledVector(dir, this.speed * dt).addScaledVector(this.vel, dt); this.vel.multiplyScalar(Math.exp(-dt * 6));
    g.world.push(this.pos, 0.32);
    for (const p of g.people) { if (p.ragdoll || !p.alive) continue; const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, dd = dx * dx + dz * dz; if (dd < 0.36 && dd > 1e-6) { const k = 0.6 - Math.sqrt(dd); this.pos.x += dx / Math.sqrt(dd) * k * 0.5; this.pos.z += dz / Math.sqrt(dd) * k * 0.5; } }
    const gy = g.world.groundY(this.pos.x, this.pos.z); this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 14);
    // body turns: first person = where you look; third person = where you walk (or look when fighting)
    this.target = this.findTarget(); const kt = this.kneelTarget();
    const fightNear = !!this.target || g.people.some(p => p.alive && !p.ragdoll && p.dist2(this.pos) < 4);
    let wantYaw = this.yaw; if (!this.fp && m > 0.1 && !fightNear && !this.attack) wantYaw = Math.atan2(dir.x, dir.z);
    let dy = wantYaw - this.bodyYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.bodyYaw += dy * Math.min(1, dt * (this.fp ? 30 : 10)); this.root.rotation.y = this.bodyYaw;
    // kneel down over someone on the ground
    const wantKneel = kt && this.pitch < -0.35 && m < 0.3 ? 1 : 0; this.kneel += (wantKneel - this.kneel) * Math.min(1, dt * 6);
    // base animation
    let clip = this.speed > 3 ? 'S_Run' : this.speed > 0.25 ? 'S_Walk' : fightNear ? 'Offensive_Idle' : 'S_Idle';
    if (this.kneel > 0.5) clip = 'Rifle_Kneel_Idle';
    if (this.attack && this.attack.full) clip = null;
    if (clip && b.curName !== clip) b.play(clip, { fade: 0.22 });
    if (b.cur && /Walk|Run/.test(b.curName)) b.cur.timeScale = Math.max(0.6, Math.min(1.5, this.speed / (b.curName === 'S_Run' ? 4.6 : 1.6)));
    // attack timeline
    const a = this.attack;
    if (a && a.full && b.curName !== a.name) { b.play(a.name, { fade: 0.08, loop: false, from: a.t0, speed: a.speed }); }
    b.mixer.update(dt);
    if (this.kneel > 0.5 && !(a && a.full)) b.overlay('Offensive_Idle', 0.5, 1, UPPER);
    if (a) {
      a.t += dt * a.speed;
      if (!a.full) {
        const w = Math.max(0, Math.min(1, Math.min((a.t - a.t0) * 9, (a.t1 - a.t) * 6))); b.overlay(a.name, a.t, w, this.fp ? ARMS : UPPER);
        // aim the fist at what you are hitting, and step in so it lands
        if (a.tgt && a.F) {
          const part = a.tgt.hit.part, T = part.name === 'head' ? a.tgt.person.body.headCenter(new THREE.Vector3()) : part.p0.clone().lerp(part.p1, 0.5);
          const toMe = this.pos.clone().sub(T).setY(0).normalize(); T.addScaledVector(toMe, part.r * 0.85);
          const gap = b.aimSpine(a.F, T, w * Math.min(1, (a.t - a.t0) / Math.max(0.05, a.hitAt - a.t0)));
          const flat = Math.hypot(T.x - this.pos.x, T.z - this.pos.z);
          if (gap > 0.02 && a.t < a.hitAt && flat > 0.5) { const left = Math.max(0.03, (a.hitAt - a.t) / a.speed); const step = Math.min(gap, 0.55, flat - 0.5) * Math.min(1, dt / left);
            const d2 = T.clone().sub(this.pos).setY(0).normalize(); this.pos.addScaledVector(d2, step); }
        }
      }
      if (!a.done && a.t >= a.hitAt) { a.done = true; this.connect(a); }
      if (a.t >= a.t1) { this.attack = null; if (a.full) b.play(clip || 'S_Idle', { fade: 0.2 }); }
    }
    // lean down when kneeling and looking down (first person keeps the body under the camera)
    if (this.kneel > 0.01) { const s = b.B.Spine; s.quaternion.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), 0.35 * this.kneel)); }
    b.applySprings(dt); b.applyFists(dt, fightNear || a ? 1 : 0.35);
    b.updateParts();
    this.updateCamera(dt);
  }
  connect(a) {
    const g = this.game, b = this.body;
    let tgt = this.findTarget(a.kind === 'kick' ? 0.25 : 0);
    if (a.kind === 'stomp' || (a.kind === 'punch' && this.kneel > 0.5 && !tgt)) {
      const k = this.kneelTarget(); if (k) { const part = k.p.body.partByName('head'); const hc = k.p.body.headCenter(new THREE.Vector3());
        tgt = { person: k.p, hit: { part, point: hc.clone().add(new THREE.Vector3(0, part.r * 0.9, 0)) } }; }
    }
    if (!tgt) { return; }
    const p = tgt.person, h = tgt.hit, from = this.pos.clone();
    const dir = h.point.clone().sub(this.camPos).normalize(); if (a.kind === 'stomp') dir.set(0, -1, 0);
    const power = a.kind === 'stomp' ? 1.7 : a.kind === 'kick' ? 1.35 : /Hook/.test(a.name) ? 1.15 : 1;
    p.takeHit({ part: h.part, point: h.point, dir, power, kind: a.kind, from });
    // feel: tiny freeze, shake, blood on your knuckles
    g.hitStop = 0.055 + power * 0.02; this.shake = Math.min(1, this.shake + 0.35 * power);
    const hand = a.hand.startsWith('Left') ? 'Left' : 'Right';
    if (a.kind === 'punch' && p.skull < 70 && (h.part.name === 'head' || h.part.name === 'neck')) {
      this.fistBlood[hand] = Math.min(1, this.fistBlood[hand] + 0.15); const hb = b.B[hand + 'Hand']; b.mark(hb.getWorldPosition(_v), hb, 0.06, 0, this.fistBlood[hand]);
      if (this.fp && p.skull < 40 && Math.random() < 0.35) g.ui.splat(0.15 + Math.random() * 0.15);
    }
  }
  updateCamera(dt) {
    const b = this.body, cam = this.game.camera;
    b.root.updateMatrixWorld(true);
    const head = b.headCenter(_v);
    if (this.dead) { const c = this.ragdoll.p.head; this.camPos.lerp(_v2.set(c.x + 2.2, c.y + 1.6, c.z + 2.2), Math.min(1, dt * 3)); cam.position.copy(this.camPos); cam.lookAt(c); return; }
    const d = this.aim();
    if (this.fp) {
      const eyeH = (this.kneel > 0.5 ? 1.05 : 1.66) * b.sc; const base = _v2.set(this.pos.x, this.pos.y + eyeH, this.pos.z).lerp(head, 0.25);
      this.headSm.lerp(base, Math.min(1, dt * 14)); if (this.headSm.lengthSq() < 0.01) this.headSm.copy(base);
      this.camPos.copy(this.headSm).add(new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(0.09 * b.sc)); this.camPos.y += 0.03;
      cam.position.copy(this.camPos);
    } else {
      const piv = this.pos.clone(); piv.y += this.kneel > 0.5 ? 1.0 : 1.55;
      const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
      piv.addScaledVector(right, -0.45);
      const back = d.clone().negate(); const dist = this.game.world.rayDist(piv, back, 2.9) - 0.2;
      this.camTP.copy(piv).addScaledVector(back, Math.max(0.4, dist));
      this.camPos.lerp(this.camTP, Math.min(1, dt * 18)); cam.position.copy(this.camPos);
    }
    cam.lookAt(this.camPos.clone().add(d));
    if (this.shake > 0) { cam.rotation.z += (Math.random() - 0.5) * this.shake * 0.05; cam.rotation.x += (Math.random() - 0.5) * this.shake * 0.04; }
  }
}
