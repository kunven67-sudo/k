// Limp body physics: points at the joints held together by sticks (position-based), then the bones are turned to match.
import * as THREE from 'three';

const JOINTS = [
  ['hips', 'Hips', 0.09], ['chest', 'Spine2', 0.12], ['neck', 'Neck', 0.06], ['head', '#head', 0.1],
  ['lsh', 'LeftArm', 0.05], ['lel', 'LeftForeArm', 0.045], ['lha', 'LeftHand', 0.045], ['rsh', 'RightArm', 0.05], ['rel', 'RightForeArm', 0.045], ['rha', 'RightHand', 0.045],
  ['lhip', 'LeftUpLeg', 0.07], ['lkn', 'LeftLeg', 0.055], ['lft', 'LeftFoot', 0.045], ['lto', 'LeftToeBase', 0.035],
  ['rhip', 'RightUpLeg', 0.07], ['rkn', 'RightLeg', 0.055], ['rft', 'RightFoot', 0.045], ['rto', 'RightToeBase', 0.035],
];
// [a, b, minRatio, maxRatio]
const STICKS = [
  ['hips', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['chest', 'head', 0.82, 1.03], ['chest', 'lsh'], ['chest', 'rsh'], ['lsh', 'rsh'], ['hips', 'lsh'], ['hips', 'rsh'],
  ['hips', 'lhip'], ['hips', 'rhip'], ['lhip', 'rhip'], ['chest', 'lhip'], ['chest', 'rhip'], ['lsh', 'lhip'], ['rsh', 'rhip'],
  ['lsh', 'lel'], ['lel', 'lha'], ['rsh', 'rel'], ['rel', 'rha'], ['lsh', 'lha', 0.3, 1.01], ['rsh', 'rha', 0.3, 1.01], ['neck', 'lsh', 0.85, 1.2], ['neck', 'rsh', 0.85, 1.2],
  ['lhip', 'lkn'], ['lkn', 'lft'], ['lft', 'lto'], ['rhip', 'rkn'], ['rkn', 'rft'], ['rft', 'rto'], ['lhip', 'lft', 0.45, 1.01], ['rhip', 'rft', 0.45, 1.01],
  ['lkn', 'lto', 0.85, 1.08], ['rkn', 'rto', 0.85, 1.08], ['lkn', 'rkn', 0.3, 9], ['lft', 'rft', 0.25, 9],
];
const LIMBS = [['LeftArm', 'lsh', 'lel'], ['LeftForeArm', 'lel', 'lha'], ['LeftHand', 'lel', 'lha'], ['RightArm', 'rsh', 'rel'], ['RightForeArm', 'rel', 'rha'], ['RightHand', 'rel', 'rha'],
  ['LeftUpLeg', 'lhip', 'lkn'], ['LeftLeg', 'lkn', 'lft'], ['LeftFoot', 'lft', 'lto'], ['RightUpLeg', 'rhip', 'rkn'], ['RightLeg', 'rkn', 'rft'], ['RightFoot', 'rft', 'rto']];
const ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
function frame(x, y, out) { const X = _a.copy(x).normalize(); const Y = _b.copy(y).addScaledVector(X, -y.dot(X)).normalize(); const Z = _c.crossVectors(X, Y); _m.makeBasis(X, Y, Z); return out.setFromRotationMatrix(_m); }

export class Ragdoll {
  constructor(body, world) {
    this.body = body; this.world = world; this.B = body.B; this.p = {}; this.o = {}; this.r = {}; this.pins = {};
    body.model.updateMatrixWorld(true);
    for (const [n, bone, r] of JOINTS) {
      const pos = bone === '#head' ? body.headCenter(new THREE.Vector3()) : (this.B[bone] ? this.B[bone].getWorldPosition(new THREE.Vector3()) : null);
      if (!pos) continue; this.p[n] = pos; this.o[n] = pos.clone(); this.r[n] = r * body.sc;
    }
    this.sticks = STICKS.filter(([a, b]) => this.p[a] && this.p[b]).map(([a, b, lo = 1, hi = 1]) => { const L = this.p[a].distanceTo(this.p[b]); return [a, b, L * lo, L * hi]; });
    // reference frames at the start
    this.Q0 = {}; for (const k of ORDER) if (this.B[k]) this.Q0[k] = this.B[k].getWorldQuaternion(new THREE.Quaternion());
    this.F0 = { hips: this.fHips(new THREE.Quaternion()), chest: this.fChest(new THREE.Quaternion()), head: this.fHead(new THREE.Quaternion()) };
    this.D0 = {}; for (const [bone, a, b] of LIMBS) if (this.p[a] && this.p[b]) this.D0[bone] = this.p[b].clone().sub(this.p[a]).normalize();
    this.still = 0; this.asleep = false; this.W = {}; for (const k of ORDER) this.W[k] = new THREE.Quaternion();
    this.hpQ = this.B.Hips.parent.getWorldQuaternion(new THREE.Quaternion());
  }
  fHips(q) { return frame(_c.copy(this.p.rhip).sub(this.p.lhip), new THREE.Vector3().copy(this.p.chest).sub(this.p.hips), q); }
  fChest(q) { return frame(_c.copy(this.p.rsh).sub(this.p.lsh), new THREE.Vector3().copy(this.p.neck).sub(this.p.chest), q); }
  fHead(q) { return frame(_c.copy(this.p.rsh).sub(this.p.lsh), new THREE.Vector3().copy(this.p.head).sub(this.p.neck), q); }
  // give everything a speed (m/s), dt is the step it was measured over
  push(v, dt = 1 / 60, only) { for (const n in this.p) if (!only || only.includes(n)) this.o[n].addScaledVector(v, -dt); this.asleep = false; this.still = 0; }
  // push near a point (spreads to the closest joints)
  hit(point, v, dt = 1 / 60) {
    let list = Object.keys(this.p).map(n => [n, this.p[n].distanceToSquared(point)]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    list.forEach(([n], i) => this.o[n].addScaledVector(v, -dt * (i === 0 ? 1 : 0.5)));
    this.asleep = false; this.still = 0;
  }
  pin(n, pos) { if (pos) this.pins[n] = pos.clone(); else delete this.pins[n]; this.asleep = false; }
  step(dt) {
    if (this.asleep) return;
    const sub = 2, h = Math.min(dt, 1 / 30) / sub, g = -9.8;
    let move = 0;
    for (let s = 0; s < sub; s++) {
      for (const n in this.p) {
        const p = this.p[n], o = this.o[n];
        const vx = (p.x - o.x) * 0.995, vy = (p.y - o.y) * 0.995, vz = (p.z - o.z) * 0.995;
        o.copy(p); p.x += vx; p.y += vy + g * h * h; p.z += vz;
      }
      for (let it = 0; it < 6; it++) {
        for (const [a, b, lo, hi] of this.sticks) {
          const pa = this.p[a], pb = this.p[b]; _a.subVectors(pb, pa); const d = _a.length(); if (d < 1e-6) continue;
          const t = d < lo ? lo : d > hi ? hi : d; if (t === d) continue;
          const k = (d - t) / d * 0.5; pa.addScaledVector(_a, k); pb.addScaledVector(_a, -k);
        }
        for (const n in this.pins) { this.p[n].lerp(this.pins[n], 0.6); }
        for (const n in this.p) {
          const p = this.p[n], r = this.r[n], gy = this.world.groundY(p.x, p.z) + r;
          if (p.y < gy) { p.y = gy; const o = this.o[n]; o.x += (p.x - o.x) * 0.35; o.z += (p.z - o.z) * 0.35; }
          _b.copy(p); _b.y -= r; if (this.world.push(_b, r, r * 2)) { p.x = _b.x; p.z = _b.z; }
        }
      }
      for (const n in this.p) move += this.p[n].distanceToSquared(this.o[n]);
    }
    if (move < 1e-7 * 18 && Object.keys(this.pins).length === 0) { this.still += dt; if (this.still > 1.2) this.asleep = true; } else this.still = 0;
  }
  // turn the bones to match the points
  pose() {
    const B = this.B, W = this.W, q = _q;
    const dH = this.fHips(new THREE.Quaternion()).multiply(this.F0.hips.clone().invert());
    const dC = this.fChest(new THREE.Quaternion()).multiply(this.F0.chest.clone().invert());
    const dHd = this.fHead(new THREE.Quaternion()).multiply(this.F0.head.clone().invert());
    const set = (k, d) => { if (B[k]) W[k].copy(d).multiply(this.Q0[k]); };
    set('Hips', dH); set('Spine', dH.clone().slerp(dC, 0.33)); set('Spine1', dH.clone().slerp(dC, 0.66)); set('Spine2', dC);
    set('Neck', dC.clone().slerp(dHd, 0.5)); set('Head', dHd); set('LeftShoulder', dC); set('RightShoulder', dC);
    for (const [bone, a, b] of LIMBS) { if (!B[bone] || !this.D0[bone]) continue; const d = _a.copy(this.p[b]).sub(this.p[a]).normalize();
      const sw = q.setFromUnitVectors(this.D0[bone], d); const parentD = bone.includes('Arm') && !bone.includes('Fore') ? dC : bone.includes('UpLeg') ? dH : null;
      W[bone].copy(sw).multiply(this.Q0[bone]); if (parentD) { /* keep twist from the torso */ } }
    // locals, top-down
    for (const k of ORDER) {
      const b = B[k]; if (!b) continue; const pk = k === 'Hips' ? null : parentKey(b);
      const pw = pk && W[pk] ? W[pk] : (k === 'Hips' ? this.hpQ : b.parent.getWorldQuaternion(new THREE.Quaternion()));
      b.quaternion.copy(pw).invert().multiply(W[k]);
    }
    const hp = B.Hips.parent; hp.updateMatrixWorld(true); B.Hips.position.copy(hp.worldToLocal(this.p.hips.clone()));
  }
  center(out) { return out.copy(this.p.hips); }
}
const nbc = n => n.replace(/^mixamorig\d*[:_]?/, '').replace(/_\d+$/, '');
function parentKey(b) { return nbc(b.parent.name); }
