// Animations: the clips are stored as world-space bone turns (from a stand-still pose, facing +Z),
// so they fit any Mixamo-style skeleton. Here they are baked into normal local tracks for one model.
import * as THREE from 'three';

export const nb = n => n.replace(/^mixamorig\d*[:_]?/, '').replace(/_\d+$/, '');
export const ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
// clips that should stay on the spot (the game moves the person itself)
const IN_PLACE = /Idle|Walk|Run|Crawl|Fight|Punch|Hook|Kick|Kneel_Idle|Dazed|Rubbing|Victory|Jump/;

export function boneMap(root) {
  const m = {};
  root.traverse(o => { if (o.isBone) { const k = nb(o.name); if (!(k in m)) m[k] = o; } });
  return m;
}

export function bakeClips(data, root, only) {
  root.updateMatrixWorld(true);
  const B = boneMap(root);
  const rootInv = root.matrixWorld.clone().invert();
  const rw = o => new THREE.Matrix4().multiplyMatrices(rootInv, o.matrixWorld);
  const RQ = {}, RP = {};
  for (const b of ORDER) { if (!B[b]) continue; const m = rw(B[b]); const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s); RQ[b] = q; RP[b] = p; }
  const hp = B.Hips.parent, hpm = rw(hp), hpInv = hpm.clone().invert();
  const hpQ = new THREE.Quaternion(); hpm.decompose(new THREE.Vector3(), hpQ, new THREE.Vector3());
  const hipH = RP.Hips.y - Math.min(RP.LeftFoot.y, RP.RightFoot.y);
  const parentKey = {}; for (const b of ORDER) if (B[b] && b !== 'Hips') parentKey[b] = nb(B[b].parent.name);
  const clips = {};
  const q = new THREE.Quaternion(), W = {}, tmp = new THREE.Quaternion(), v = new THREE.Vector3();
  for (const [name, c] of Object.entries(data)) {
    if (only && !only.includes(name)) continue;
    const n = c.n, times = new Float32Array(n); for (let i = 0; i < n; i++) times[i] = i / c.fps;
    const vals = {}; for (const b of ORDER) if (B[b] && c.q[b]) vals[b] = new Float32Array(n * 4);
    const pos = new Float32Array(n * 3); const inPlace = IN_PLACE.test(name);
    for (let f = 0; f < n; f++) {
      for (const b of ORDER) {
        if (!vals[b]) continue;
        const a = c.q[b]; q.set(a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3]);
        W[b] = (W[b] || new THREE.Quaternion()).copy(q).multiply(RQ[b]);
        const pw = b === 'Hips' ? hpQ : (W[parentKey[b]] || hpQ);
        tmp.copy(pw).invert().multiply(W[b]).toArray(vals[b], f * 4);
      }
      let dx = c.p[f * 3], dy = c.p[f * 3 + 1], dz = c.p[f * 3 + 2];
      if (inPlace) { dx = 0; dz = 0; }
      v.set(RP.Hips.x + dx * hipH, RP.Hips.y + dy * hipH, RP.Hips.z + dz * hipH).applyMatrix4(hpInv).toArray(pos, f * 3);
    }
    const tracks = [];
    for (const b in vals) tracks.push(new THREE.QuaternionKeyframeTrack(B[b].name + '.quaternion', times, vals[b]));
    tracks.push(new THREE.VectorKeyframeTrack(B.Hips.name + '.position', times, pos));
    clips[name] = new THREE.AnimationClip(name, (n - 1) / c.fps, tracks);
  }
  return clips;
}
