// two-bone reach (arm to a point), blended by w
import * as THREE from 'three';
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
export function reach(upper, lower, end, target, pole, w) {
  if (w <= 0) return;
  upper.updateMatrixWorld(true);
  upper.getWorldPosition(a); lower.getWorldPosition(b); end.getWorldPosition(c);
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
  t.copy(target).sub(a); let d = t.length(); d = Math.min(d, (l1 + l2) * 0.999); t.setLength(d);
  // elbow position: in the plane of (target, pole)
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const dir = t.clone().normalize(); const pl = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const elbow = a.clone().addScaledVector(dir, Math.cos(ang) * l1).addScaledVector(pl, Math.sin(ang) * l1);
  const wantEnd = a.clone().add(t);
  rotateTo(upper, b.clone().sub(a), elbow.clone().sub(a), w);
  upper.updateMatrixWorld(true); lower.getWorldPosition(b); end.getWorldPosition(c);
  rotateTo(lower, c.clone().sub(b), wantEnd.clone().sub(b), w);
  lower.updateMatrixWorld(true);
}
function rotateTo(bone, from, to, w) {
  from.normalize(); to.normalize(); q.setFromUnitVectors(from, to); if (w < 1) q.slerp(q2.identity(), 1 - w);
  const pw = bone.parent.getWorldQuaternion(q2); const wq = pw.clone().multiply(bone.quaternion);
  const nw = q.multiply(wq); bone.quaternion.copy(pw.invert().multiply(nw));
}
