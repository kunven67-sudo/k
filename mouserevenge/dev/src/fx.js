// MOUSE REVENGE: effects (particles, slash trails, lightning, splats, shockwaves, dizzy stars, ice)
import { THREE, scene, rand, clamp } from './core.js';

export const FX = { grav: 1 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- particles
const PART = []; const partGeo = new THREE.OctahedronGeometry(1, 0), dropGeo = new THREE.SphereGeometry(1, 6, 4), boxGeo = new THREE.BoxGeometry(1, 1, 1);
const partMats = {};
function pm(c) { return partMats[c] || (partMats[c] = new THREE.MeshBasicMaterial({ color: c })); }
// shape: 0 = sparkle, 1 = drop, 2 = chunk (bug bits), 3 = leg (thin stick)
export function burst(pos, color, n, spd, sz, life = 0.6, up = 1, grav = 1, shape = 0) {
  for (let i = 0; i < n; i++) {
    let p = PART.find(q => !q.on);
    if (!p) { if (PART.length > 220) return; p = { m: new THREE.Mesh(partGeo, pm(color)), v: V() }; scene.add(p.m); PART.push(p); }
    p.on = true; p.m.visible = true; p.m.material = pm(color); p.t = 0; p.life = life * rand(0.7, 1.2); p.s = sz * rand(0.6, 1.3); p.g = grav;
    p.m.geometry = shape === 1 ? dropGeo : shape >= 2 ? boxGeo : partGeo; p.shape = shape;
    p.m.position.copy(pos); const a = rand(0, Math.PI * 2);
    p.v.set(Math.cos(a) * spd * rand(0.3, 1), spd * up * rand(0.5, 1.2), Math.sin(a) * spd * rand(0.3, 1));
  }
}
function updParts(dt) {
  for (const p of PART) {
    if (!p.on) continue; p.t += dt;
    if (p.t >= p.life) { p.on = false; p.m.visible = false; continue; }
    p.v.y -= 22 * p.g * dt * FX.grav; p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < 0.02) { p.m.position.y = 0.02; p.v.multiplyScalar(0.5); p.v.y = Math.abs(p.v.y) * 0.3; }
    const k = p.shape >= 2 ? Math.min(1, (p.life - p.t) / 0.25) : 1 - p.t / p.life;
    if (p.shape === 3) p.m.scale.set(p.s * 0.25 * k, p.s * 2.2 * k, p.s * 0.25 * k);
    else if (p.shape === 1) p.m.scale.set(p.s * k, p.s * k * 1.25, p.s * k);
    else p.m.scale.setScalar(p.s * k);
    if (p.m.position.y > 0.03) { p.m.rotation.x += dt * 6; p.m.rotation.y += dt * 5; }
  }
}

// ---------------------------------------------------------------- slash trails (sword swings, spin punches)
const ARCS = [];
export function slashArc(pos, face, r, color, a0, sweep, y, life = 0.22, width = 0.35) {
  const g = new THREE.RingGeometry(r * (1 - width), r, 28, 1, 0, sweep);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, y, pos.z);
  m.rotation.z = face + a0; scene.add(m); ARCS.push({ m, t: 0, life });
}
// ---------------------------------------------------------------- lightning bolts
const BOLTS = []; const boltMat = {};
export function bolt(a, b, color = 0xfff27a) {
  const pts = [], n = 8;
  for (let i = 0; i <= n; i++) {
    const k = i / n, j = i === 0 || i === n ? 0 : 1;
    pts.push(new THREE.Vector3(a.x + (b.x - a.x) * k + rand(-0.4, 0.4) * j, a.y + (b.y - a.y) * k + rand(-0.4, 0.4) * j, a.z + (b.z - a.z) * k + rand(-0.4, 0.4) * j));
  }
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const m = new THREE.Line(g, boltMat[color] || (boltMat[color] = new THREE.LineBasicMaterial({ color, transparent: true })));
  scene.add(m); BOLTS.push({ m, t: 0 });
}
// ---------------------------------------------------------------- floor splats (guts / goo) and scorch marks
let splatTex = null; const SPL = [];
function splatTexture() {
  if (splatTex) return splatTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = 34 + Math.sin(i * 2.3) * 9 + Math.cos(i * 5.1) * 6; const px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.fill();
  for (let i = 0; i < 14; i++) { const a = rand(0, 7), r = rand(40, 60); x.beginPath(); x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, rand(2, 7), 0, 7); x.fill(); }
  splatTex = new THREE.CanvasTexture(c); return splatTex;
}
export function splat(x, z, r, color, life = 18) {
  let s = SPL.find(q => !q.on);
  if (!s) {
    if (SPL.length >= 24) s = SPL.reduce((a, b) => a.t > b.t ? a : b);
    else { s = { m: new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: splatTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })) }; s.m.rotation.x = -Math.PI / 2; scene.add(s.m); SPL.push(s); }
  }
  s.on = true; s.t = 0; s.life = life; s.m.visible = true; s.m.material.color.set(color); s.m.material.opacity = 0.9;
  s.m.position.set(x, 0.04 + SPL.indexOf(s) * 0.002, z); s.m.scale.set(r * 2, r * 2, 1); s.m.rotation.z = rand(0, 6.3);
}
// ---------------------------------------------------------------- shockwave rings
const RINGS = [];
export function ring(pos, r, color = 0xffffff, life = 0.45) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.12, pos.z); scene.add(m); RINGS.push({ m, t: 0, life, r });
}
// ---------------------------------------------------------------- dizzy stars + ice blocks (attached to bugs)
const starShape = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.45 : 1; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return s; })();
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.3, bevelEnabled: false }); starGeo.center();
const starMat = new THREE.MeshBasicMaterial({ color: 0xffe23b });
export function makeStars() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(starGeo, starMat); m.scale.setScalar(0.09); g.add(m); }
  g.spin = t => g.children.forEach((m, i) => { const a = t * 4 + i * 2.1; m.position.set(Math.cos(a) * 0.35, Math.sin(t * 6 + i) * 0.04, Math.sin(a) * 0.35); m.rotation.y = t * 5; });
  return g;
}
const iceMat = new THREE.MeshToonMaterial({ color: 0xaeeaff, transparent: true, opacity: 0.55, depthWrite: false });
export function makeIce() { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), iceMat); m.scale.set(0.8, 0.6, 0.9); m.position.y = 0.4; return m; }

export function updFX(dt) {
  updParts(dt);
  for (let i = ARCS.length - 1; i >= 0; i--) { const a = ARCS[i]; a.t += dt; a.m.material.opacity = 0.85 * (1 - a.t / a.life); if (a.t >= a.life) { scene.remove(a.m); a.m.geometry.dispose(); a.m.material.dispose(); ARCS.splice(i, 1); } }
  for (let i = BOLTS.length - 1; i >= 0; i--) { const b = BOLTS[i]; b.t += dt; b.m.visible = Math.floor(b.t * 40) % 2 === 0; if (b.t > 0.18) { scene.remove(b.m); b.m.geometry.dispose(); BOLTS.splice(i, 1); } }
  for (const s of SPL) { if (!s.on) continue; s.t += dt; if (s.t > s.life) { s.on = false; s.m.visible = false; } else if (s.t > s.life - 2) s.m.material.opacity = 0.9 * (s.life - s.t) / 2; }
  for (let i = RINGS.length - 1; i >= 0; i--) { const r = RINGS[i]; r.t += dt; const k = r.t / r.life; r.m.scale.setScalar(r.r * (0.2 + 0.8 * Math.sqrt(k))); r.m.material.opacity = 0.9 * (1 - k); if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); RINGS.splice(i, 1); } }
}
export function clearSplats() { for (const s of SPL) { s.on = false; s.m.visible = false; } }
export { clamp };
