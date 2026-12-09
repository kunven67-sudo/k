// A person's body: real rigged model + the damage shader (bruises, swelling, cuts, blood, skull cracks, caved-in skull),
// hit zones along the bones, fists, hit reactions, and helpers to sample animations on top of each other.
import * as THREE from 'three';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import { bakeClips, boneMap, nb } from './anim.js';

export const ND = 10, NM = 8; // head dents, body marks
const HEADBONES = ['Head', 'HeadTop_End', 'LeftEye', 'RightEye'];
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

// one per model file: baked clips + per-vertex tags + bind-space reference points
export class BodyType {
  constructor(name, gltf, animData) {
    this.name = name; this.scene = gltf.scene;
    this.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.scene); this.h0 = box.max.y - box.min.y; this.minY = box.min.y;
    this.clips = bakeClips(animData, this.scene);
    const B = boneMap(this.scene); this.B = B;
    this.meshInfo = [];
    this.scene.traverse(o => {
      if (!o.isSkinnedMesh) return;
      o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { if (m.transparent && !/hair|lash|brow/i.test(m.name)) { m.transparent = false; m.depthWrite = true; } m.side = THREE.FrontSide; if (m.map) m.map.anisotropy = 4; }
      const g = o.geometry, n = g.attributes.position.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones;
      const isHead = bones.map(b => HEADBONES.includes(nb(b.name)) ? 1 : 0);
      if (!g.attributes.aHW) {
        const hw = new Float32Array(n);
        for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) s += isHead[si.getComponent(i, k)] * sw.getComponent(i, k); hw[i] = s; }
        g.setAttribute('aHW', new THREE.BufferAttribute(hw, 1));
      }
      let avg = 0; const hw = g.attributes.aHW.array; for (let i = 0; i < n; i++) avg += hw[i]; avg /= n;
      // bind-space reference points (same for every copy of this model)
      const bindOf = (boneName, L) => { const i = bones.findIndex(b => nb(b.name) === boneName); if (i < 0) return null;
        return L.clone().applyMatrix4(_m.copy(o.skeleton.boneInverses[i]).invert()).applyMatrix4(_m.copy(o.bindMatrix).invert()); };
      const h0 = bindOf('Head', new THREE.Vector3()), top = B.HeadTop_End ? bindOf('Head', B.HeadTop_End.position.clone()) : null;
      const ls = bindOf('LeftArm', new THREE.Vector3()), rs = bindOf('RightArm', new THREE.Vector3());
      let info = { headOnly: avg > 0.6, ok: false };
      if (h0 && top && ls && rs) {
        const up = top.clone().sub(h0), len = up.length(); up.normalize();
        const side = rs.clone().sub(ls).normalize(), fwd = new THREE.Vector3().crossVectors(up, side).normalize();
        info = { headOnly: avg > 0.6, ok: true, up, side, fwd, hc: h0.clone().addScaledVector(up, len * 0.46).addScaledVector(fwd, len * 0.06), bindLen: len };
      }
      this.meshInfo.push(info);
    });
    // fist: finger curl axes in each finger bone's own space
    this.curl = {};
    for (const side of ['Left', 'Right']) {
      const down = new THREE.Vector3(0, -1, 0);
      for (const f of [...FINGERS, 'Thumb']) for (let j = 1; j <= 3; j++) {
        const b = B[`${side}Hand${f}${j}`], c = B[`${side}Hand${f}${j + 1}`] || (b && b.children[0]); if (!b || !c) continue;
        const dir = c.getWorldPosition(_v).sub(b.getWorldPosition(_v2)).normalize();
        const axisW = new THREE.Vector3().crossVectors(dir, f === 'Thumb' ? new THREE.Vector3(0, -0.6, side === 'Left' ? -0.8 : 0.8).normalize() : down).normalize();
        const wq = b.getWorldQuaternion(new THREE.Quaternion()).invert();
        this.curl[b.name] = { axis: axisW.applyQuaternion(wq).normalize(), amt: f === 'Thumb' ? (j === 1 ? 0.35 : 0.7) : (j === 1 ? 1.45 : j === 2 ? 1.6 : 1.2), rest: b.quaternion.clone() };
      }
    }
  }
}

const GLSL_NOISE = `
float jfH(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
float jfN(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(jfH(i),jfH(i+vec3(1,0,0)),f.x),mix(jfH(i+vec3(0,1,0)),jfH(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(jfH(i+vec3(0,0,1)),jfH(i+vec3(1,0,1)),f.x),mix(jfH(i+vec3(0,1,1)),jfH(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

function goreMaterial(src, U) {
  const m = src.clone();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aHW; uniform vec4 uD[${ND}]; uniform vec4 uDi[${ND}]; uniform vec3 uHC; uniform float uUnit; uniform float uSq; uniform vec3 uSide; uniform vec3 uUp;
varying vec3 vBP; varying float vHW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vBP = position; vHW = aHW;
if (aHW > 0.001) {
  vec3 toC = uHC - position; float lc = length(toC); vec3 inw = toC / max(lc, 1e-6); float push = 0.0;
  for (int i = 0; i < ${ND}; i++) { vec4 d = uD[i]; vec4 di = uDi[i]; if (di.w <= 0.0) continue;
    float r = di.w * uUnit; vec3 dv = position - d.xyz; float e = dot(dv, dv) / (r * r);
    push += min(d.w * uUnit, lc * 0.72) * exp(-e) - di.x * uUnit * exp(-e / 3.0); }
  transformed += inw * push * aHW;
  if (uSq > 0.0) { float sx = dot(position - uHC, uSide); transformed -= uSide * sx * uSq * aHW; transformed += uUp * abs(sx) * uSq * 0.35 * aHW; }
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec4 uD[${ND}]; uniform vec4 uDi[${ND}]; uniform vec4 uM[${NM}]; uniform vec4 uMi[${NM}]; uniform float uUnit; uniform float uHide; uniform float uBlood; uniform vec3 uUp; uniform vec3 uSide; uniform float uSq;
varying vec3 vBP; varying float vHW; float jfWet = 0.0; float jfDent = 0.0;
${GLSL_NOISE}`)
      .replace('void main() {', 'void main() {\n  if (uHide > 0.5 && vHW > 0.35) discard;')
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 P = vBP / uUnit; float bru = 0.0, cut = 0.0, gore = 0.0, crk = 0.0, bl = 0.0;
  for (int i = 0; i < ${ND}; i++) { vec4 di = uDi[i]; if (di.w <= 0.0) continue;
    vec3 dv = (vBP - uD[i].xyz) / uUnit; float d2 = dot(dv, dv), r2 = di.w * di.w, dp = uD[i].w; float f = exp(-d2 / (r2 * 1.6));
    bru += f * di.y; cut += f * di.z; jfDent += f * smoothstep(0.004, 0.02, dp);
    gore += exp(-d2 / (r2 * 0.5)) * smoothstep(0.02, 0.045, dp); crk += exp(-d2 / (r2 * 3.0)) * smoothstep(0.006, 0.022, dp); }
  bru *= vHW; cut *= vHW; gore *= vHW; crk *= vHW; jfDent *= vHW;
  for (int j = 0; j < ${NM}; j++) { vec4 mk = uM[j]; if (mk.w <= 0.0) continue; vec3 dv = (vBP - mk.xyz) / uUnit; float f = exp(-dot(dv, dv) / (mk.w * mk.w));
    bru += f * uMi[j].x * (1.0 - vHW); bl += f * uMi[j].y; }
  float n1 = jfN(P * 55.0), n2 = jfN(P * 140.0), n3 = jfN(P * 17.0);
  vec3 c = diffuseColor.rgb; float b = clamp(bru, 0.0, 1.3);
  c *= mix(vec3(1.0), mix(vec3(0.86, 0.5, 0.5), vec3(0.4, 0.2, 0.36), smoothstep(0.35, 1.1, b)), clamp(b * (0.75 + 0.35 * n3), 0.0, 1.0));
  c = mix(c, c * vec3(1.15, 0.8, 0.8), clamp(b, 0.0, 1.0) * 0.3 * vHW);
  float cm = clamp(cut, 0.0, 1.0) * smoothstep(0.5, 0.6, n1); c = mix(c, vec3(0.34, 0.015, 0.01), cm); jfWet = max(jfWet, cm);
  float streak = jfN(vec3(dot(P, uSide) * 60.0, dot(P, uUp) * 3.0, 1.7));
  float ba = clamp(uBlood * 0.62 * vHW + bl, 0.0, 0.8);
  float bm = smoothstep(1.0 - ba * 0.95, 1.06 - ba * 0.95, mix(n3, streak, 0.6)); c = mix(c, mix(vec3(0.4, 0.03, 0.02), vec3(0.15, 0.0, 0.0), n2) * (0.8 + 0.4 * n1), bm * 0.88); jfWet = max(jfWet, bm * 0.8);
  float cl = 1.0 - smoothstep(0.0, 0.04, abs(n1 - 0.5)); c = mix(c, vec3(0.1, 0.0, 0.0), clamp(crk, 0.0, 1.0) * cl * 0.95);
  float g = clamp(gore, 0.0, 1.0);
  vec3 brain = mix(vec3(0.6, 0.36, 0.37), vec3(0.84, 0.6, 0.58), jfN(P * 90.0)); brain *= 0.7 + 0.3 * smoothstep(0.05, 0.25, abs(jfN(P * 40.0) - 0.5));
  vec3 inner = mix(vec3(0.3, 0.01, 0.01), brain, smoothstep(0.45, 0.62, n3)); inner = mix(inner, vec3(0.88, 0.82, 0.7), smoothstep(0.72, 0.78, n2));
  c = mix(c, inner, g); jfWet = max(jfWet, g * 0.9);
  c = mix(c, c * vec3(0.85, 0.35, 0.35), uSq * vHW * 0.8);
  diffuseColor.rgb = c; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal = normalize(mix(normal, fn, clamp(jfDent * 0.8, 0.0, 0.9))); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, jfWet);');
  };
  m.customProgramCacheKey = () => 'jfgore';
  return m;
}

// capsules for hits: [name, bone, end bone, radius (m at 1.8 m tall)]
const PARTS = [
  ['head', 'Head', null, 0.105], ['neck', 'Neck', 'Head', 0.06], ['chest', 'Spine2', 'Neck', 0.16], ['belly', 'Spine', 'Spine2', 0.15], ['pelvis', 'Hips', 'Spine', 0.15],
  ['lUpperArm', 'LeftArm', 'LeftForeArm', 0.055], ['lForeArm', 'LeftForeArm', 'LeftHand', 0.045], ['lHand', 'LeftHand', 'LeftHandMiddle1', 0.05],
  ['rUpperArm', 'RightArm', 'RightForeArm', 0.055], ['rForeArm', 'RightForeArm', 'RightHand', 0.045], ['rHand', 'RightHand', 'RightHandMiddle1', 0.05],
  ['lThigh', 'LeftUpLeg', 'LeftLeg', 0.085], ['lShin', 'LeftLeg', 'LeftFoot', 0.06], ['lFoot', 'LeftFoot', 'LeftToeBase', 0.05],
  ['rThigh', 'RightUpLeg', 'RightLeg', 0.085], ['rShin', 'RightLeg', 'RightFoot', 0.06], ['rFoot', 'RightFoot', 'RightToeBase', 0.05],
];

export class Body {
  constructor(type, height = 1.8) {
    this.type = type; this.height = height;
    this.root = new THREE.Group();
    this.model = SU.clone(type.scene); const k = height / type.h0;
    this.model.scale.multiplyScalar(k); this.model.position.y = -type.minY * k; this.root.add(this.model);
    this.B = boneMap(this.model); this.meshes = []; this.U = [];
    const V0 = () => new THREE.Vector4(0, 0, 0, 0); const dents = Array.from({ length: ND }, V0), dinfo = Array.from({ length: ND }, V0);
    this.dentList = []; this.markList = []; this.blood = { value: 0 }; this.hide = { value: 0 }; this.sq = { value: 0 };
    let mi = 0;
    this.model.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const info = type.meshInfo[mi++];
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const U = { uD: { value: dents.map(v => v.clone()) }, uDi: { value: dinfo }, uM: { value: Array.from({ length: NM }, V0) }, uMi: { value: Array.from({ length: NM }, V0) },
        uHC: { value: info.ok ? info.hc.clone() : new THREE.Vector3(0, 1e5, 0) }, uUnit: { value: 1 }, uHide: this.hide, uBlood: this.blood, uSq: this.sq,
        uUp: { value: info.ok ? info.up.clone() : new THREE.Vector3(0, 1, 0) }, uSide: { value: info.ok ? info.side.clone() : new THREE.Vector3(1, 0, 0) } };
      o.material = Array.isArray(o.material) ? o.material.map(x => goreMaterial(x, U)) : goreMaterial(o.material, U);
      this.meshes.push({ mesh: o, U, info });
    });
    // units: bind distance per real metre, measured on this copy
    this.model.updateMatrixWorld(true);
    const head = this.B.Head, top = this.B.HeadTop_End;
    const wlen = top ? top.getWorldPosition(_v).distanceTo(head.getWorldPosition(_v2)) : 0.2;
    this.headLen = wlen;
    for (const m of this.meshes) if (m.info.ok) m.U.uUnit.value = m.info.bindLen / wlen;
    const u0 = (this.meshes.find(m => m.info.ok) || { U: { uUnit: { value: 1 } } }).U.uUnit.value; for (const m of this.meshes) if (!m.info.ok) m.U.uUnit.value = u0;
    // head centre in the head bone's own space
    const hw = head.getWorldPosition(new THREE.Vector3()), up = top ? top.getWorldPosition(new THREE.Vector3()).sub(hw).normalize() : new THREE.Vector3(0, 1, 0);
    this.headC = head.worldToLocal(hw.clone().addScaledVector(up, wlen * 0.46).add(new THREE.Vector3(0, 0, wlen * 0.06)));
    this.sc = height / 1.8;
    this.parts = PARTS.filter(p => this.B[p[1]]).map(([name, a, b, r]) => ({ name, a: this.B[a], b: b ? this.B[b] : null, r: r * this.sc, p0: new THREE.Vector3(), p1: new THREE.Vector3() }));
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {}; this.cur = null;
    this.springs = { Spine: [new THREE.Vector3(), new THREE.Vector3()], Spine2: [new THREE.Vector3(), new THREE.Vector3()], Head: [new THREE.Vector3(), new THREE.Vector3()] };
    this.fist = 0.3; this.interp = {};
    this.snap = null; this.snapT = 0;
  }
  setFirstPerson(on) { this.hide.value = on ? 1 : 0; for (const m of this.meshes) if (m.info.headOnly) m.mesh.visible = !on; }
  act(name) { let a = this.actions[name]; if (!a) { const c = this.type.clips[name]; if (!c) return null; a = this.actions[name] = this.mixer.clipAction(c); } return a; }
  play(name, { fade = 0.25, loop = true, speed = 1, from = 0 } = {}) {
    const a = this.act(name); if (!a) return null;
    if (this.cur === a && loop) { a.timeScale = speed; return a; }
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.timeScale = speed; a.time = from;
    if (this.cur && this.cur !== a) { a.play(); this.cur.crossFadeTo(a, fade, false); } else { a.fadeIn(fade).play(); }
    this.cur = a; this.curName = name; return a;
  }
  // after the mixer: sample another clip on some bones (punch on top of walking etc.)
  overlay(name, t, w, bones) {
    const clip = this.type.clips[name]; if (!clip || w <= 0) return;
    let ip = this.interp[name]; if (!ip) ip = this.interp[name] = clip.tracks.filter(tr => tr.name.endsWith('.quaternion')).map(tr => ({ bone: tr.name.slice(0, -11), ip: tr.createInterpolant() }));
    for (const { bone, ip: it } of ip) {
      const key = nb(bone); if (bones && !bones.has(key)) continue; const b = this.B[key]; if (!b) continue;
      const r = it.evaluate(t); _q.fromArray(r); b.quaternion.slerp(_q, w);
    }
  }
  // turn the upper body so a fist (offset F from the Spine bone, measured on a 1.8 m body) goes to world point T
  aimSpine(F, T, w) {
    if (!F || w <= 0) return; const sp = this.B.Spine; this.root.updateMatrixWorld(true);
    const S = sp.getWorldPosition(_v), f = _v2.copy(F).multiplyScalar(this.sc).applyQuaternion(this.root.quaternion);
    const D = T.clone().sub(S); const yaw = Math.atan2(Math.sin(Math.atan2(D.x, D.z) - Math.atan2(f.x, f.z)), Math.cos(Math.atan2(D.x, D.z) - Math.atan2(f.x, f.z)));
    const pitch = Math.atan2(D.y, Math.hypot(D.x, D.z)) - Math.atan2(f.y, Math.hypot(f.x, f.z));
    const up = new THREE.Vector3(0, 1, 0), dh = new THREE.Vector3(D.x, 0, D.z).normalize(), ax = new THREE.Vector3().crossVectors(dh, up).normalize();
    const R = new THREE.Quaternion().setFromAxisAngle(ax, Math.max(-0.9, Math.min(0.9, pitch)) * w).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.max(-1.2, Math.min(1.2, yaw)) * w));
    const wq = sp.getWorldQuaternion(_q2); sp.quaternion.multiply(wq.clone().invert().multiply(R).multiply(wq)); sp.updateMatrixWorld(true);
    return D.length() - f.length();
  }
  // hit reaction: bend spine/head with springs. dir = world push direction, amt in radians-ish
  kick(boneName, dir, amt) {
    const s = this.springs[boneName]; if (!s) return;
    const ax = _v.crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(); s[1].addScaledVector(ax, amt * 18);
    s[1].y += (Math.random() - 0.5) * amt * 8;
  }
  applySprings(dt) {
    let any = false;
    for (const k in this.springs) {
      const [x, v] = this.springs[k]; v.addScaledVector(x, -160 * dt); v.multiplyScalar(Math.exp(-11 * dt)); x.addScaledVector(v, dt);
      if (x.lengthSq() < 1e-6 && v.lengthSq() < 1e-5) continue; any = true;
    }
    if (!any) return;
    this.root.updateMatrixWorld(true);
    for (const k of ['Spine', 'Spine2', 'Head']) {
      const x = this.springs[k][0], b = this.B[k]; const a = x.length(); if (a < 1e-4 || !b) continue;
      const wq = b.getWorldQuaternion(_q2); const d = _q.setFromAxisAngle(_v.copy(x).divideScalar(a), Math.min(a, 1.2));
      const loc = wq.clone().invert().multiply(d).multiply(wq); b.quaternion.multiply(loc); b.updateMatrixWorld(true);
    }
  }
  applyFists(dt, target) {
    this.fist += (target - this.fist) * Math.min(1, dt * 12);
    for (const [name, c] of Object.entries(this.type.curl)) {
      const b = this.B[nb(name)] || this.model.getObjectByName(name); if (!b) continue;
      b.quaternion.copy(c.rest).multiply(_q.setFromAxisAngle(c.axis, c.amt * this.fist));
    }
  }
  // blend from a frozen pose (after lying limp) into whatever the mixer plays now
  snapshot() { this.snap = {}; for (const k in this.B) this.snap[k] = this.B[k].quaternion.clone(); this.snapP = this.B.Hips.position.clone(); this.snapT = 0; }
  applySnap(dt, dur = 0.8) {
    if (!this.snap) return; this.snapT += dt; const t = Math.min(1, this.snapT / dur), w = 1 - t * t * (3 - 2 * t);
    for (const k in this.snap) this.B[k].quaternion.slerp(this.snap[k], w);
    this.B.Hips.position.lerp(this.snapP, w); if (t >= 1) this.snap = null;
  }
  updateParts() {
    this.root.updateMatrixWorld(true);
    for (const p of this.parts) {
      if (p.name === 'head') { p.p0.copy(this.headC).applyMatrix4(p.a.matrixWorld); p.p1.copy(p.p0); }
      else { p.a.getWorldPosition(p.p0); if (p.b) p.b.getWorldPosition(p.p1); else p.p1.copy(p.p0); }
    }
  }
  headCenter(out) { return out.copy(this.headC).applyMatrix4(this.B.Head.matrixWorld); }
  // closest part to a ray (o, d) within maxT; returns {part, t, point}
  rayPart(o, d, maxT, slack = 0) {
    let best = null;
    for (const p of this.parts) {
      const r = p.r + slack; const c = closestRaySeg(o, d, p.p0, p.p1);
      if (c.t < 0 || c.t > maxT) continue; if (c.dist > r) continue;
      const score = c.t + c.dist * 4 - (p.name === 'head' ? 0.15 : 0);
      if (!best || score < best.score) best = { part: p, t: c.t, score, segPt: c.segPt.clone(), rayPt: c.rayPt.clone() };
    }
    if (best) { // surface point toward the attacker
      const toO = o.clone().sub(best.segPt); toO.addScaledVector(d, -toO.dot(d) * 0.3); if (toO.lengthSq() < 1e-8) toO.copy(d).negate();
      best.point = best.segPt.clone().addScaledVector(toO.normalize(), best.part.r * 0.92);
    }
    return best;
  }
  partByName(n) { return this.parts.find(p => p.name === n); }
  // ---- damage marks ----
  dent(worldP, depth, swell, bruise, cut, radius) {
    const L = this.B.Head.worldToLocal(worldP.clone());
    let d = this.dentList.find(x => x.L.distanceTo(L) < 0.045 * this.headLenLocal());
    if (!d) { if (this.dentList.length >= ND) { this.dentList.sort((a, b) => b.depth + b.bruise - a.depth - a.bruise); this.dentList.pop(); } d = { L, depth: 0, swell: 0, bruise: 0, cut: 0, r: radius }; this.dentList.push(d); }
    else d.L.lerp(L, 0.3);
    d.depth = Math.min(0.08, d.depth + depth); d.swell = Math.min(0.012, d.swell + swell); d.bruise = Math.min(1.3, d.bruise + bruise); d.cut = Math.min(1, d.cut + cut); d.r = Math.min(0.055, Math.max(d.r, radius) + depth * 0.25);
    if (d.depth > 0.015) d.swell *= 0.7;
    this.syncDents(); return d;
  }
  headLenLocal() { return this.B.HeadTop_End ? this.B.HeadTop_End.position.length() / this.headLen : 1; }
  syncDents() {
    for (const { mesh, U, info } of this.meshes) {
      if (!info.ok) continue; const sk = mesh.skeleton, i = sk.bones.indexOf(this.B.Head); if (i < 0) continue;
      const M = _m.copy(sk.boneInverses[i]).invert().premultiply(new THREE.Matrix4().copy(mesh.bindMatrix).invert());
      for (let k = 0; k < ND; k++) {
        const d = this.dentList[k];
        if (!d) { U.uDi.value[k].set(0, 0, 0, 0); continue; }
        _v.copy(d.L).applyMatrix4(M); U.uD.value[k].set(_v.x, _v.y, _v.z, d.depth);
        U.uDi.value[k].set(d.swell, d.bruise, d.cut, d.r);
      }
    }
  }
  mark(worldP, bone, radius, bruise, blood) {
    const L = bone.worldToLocal(worldP.clone());
    let m = this.markList.find(x => x.bone === bone && x.L.distanceTo(L) * 1 < radius * this.headLenLocal() * 0.8);
    if (!m) { if (this.markList.length >= NM) this.markList.shift(); m = { bone, L, r: radius, bruise: 0, blood: 0 }; this.markList.push(m); }
    m.bruise = Math.min(1.2, m.bruise + bruise); m.blood = Math.min(1, m.blood + blood); m.r = Math.min(radius * 2, m.r + radius * 0.1);
    for (const { mesh, U } of this.meshes) {
      const sk = mesh.skeleton;
      for (let k = 0; k < NM; k++) {
        const x = this.markList[k]; if (!x) { U.uM.value[k].set(0, 0, 0, 0); continue; }
        const i = sk.bones.indexOf(x.bone); if (i < 0) { U.uM.value[k].set(0, 0, 0, 0); continue; }
        _v.copy(x.L).applyMatrix4(_m.copy(sk.boneInverses[i]).invert()).applyMatrix4(new THREE.Matrix4().copy(mesh.bindMatrix).invert());
        U.uM.value[k].set(_v.x, _v.y, _v.z, x.r); U.uMi.value[k].set(x.bruise, x.blood, 0, 0);
      }
    }
  }
  // world size (m) -> bind units are handled in the shader with uUnit; marks store radius already in bind units
  dispose() { this.mixer.stopAllAction(); for (const m of this.meshes) { const mats = Array.isArray(m.mesh.material) ? m.mesh.material : [m.mesh.material]; mats.forEach(x => x.dispose()); } }
}

function closestRaySeg(o, d, a, b) {
  const u = _v.copy(b).sub(a), w = _v2.copy(a).sub(o);
  const A = d.dot(d), Bv = d.dot(u), C = u.dot(u), D = d.dot(w), E = u.dot(w);
  const den = A * C - Bv * Bv; let s, t;
  if (C < 1e-8) { s = 0; t = D / A; } else if (den < 1e-8) { s = 0; t = D / A; } else { t = (D * C - Bv * E) / den; s = (Bv * t - E) / C; s = Math.max(0, Math.min(1, s)); t = (Bv * s + D) / A; }
  const rayPt = o.clone().addScaledVector(d, t), segPt = a.clone().addScaledVector(u, s);
  return { t, s, dist: rayPt.distanceTo(segPt), rayPt, segPt };
}
