// Blood: flying drops, mist, splats on the ground (they stay), pools that grow under bodies, teeth and bone bits.
import * as THREE from 'three';

function splatTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 4 different splats in a 2x2 sheet
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * 128 + 64, oy = ((k / 2) | 0) * 128 + 64;
    const blob = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(95,4,4,${a})`); gr.addColorStop(0.7, `rgba(80,2,2,${a * 0.9})`); gr.addColorStop(1, 'rgba(60,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    blob(ox, oy, rnd(26, 34), 1);
    for (let i = 0; i < 18; i++) { const a = rnd(0, 6.28), d = rnd(10, 50); blob(ox + Math.cos(a) * d, oy + Math.sin(a) * d, rnd(3, 12) * (1 - d / 70), 1); }
    for (let i = 0; i < 5; i++) { const a = rnd(0, 6.28); g.strokeStyle = 'rgba(85,3,3,0.9)'; g.lineWidth = rnd(2, 4); g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(a) * rnd(35, 58), oy + Math.sin(a) * rnd(35, 58)); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class FX {
  constructor(scene, world) {
    this.scene = scene; this.world = world;
    // drops
    this.N = 500; this.drops = [];
    const dg = new THREE.SphereGeometry(1, 5, 4);
    this.dropMesh = new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ color: 0x5a0303, roughness: 0.2 }), this.N);
    this.dropMesh.frustumCulled = false; this.dropMesh.count = 0; scene.add(this.dropMesh);
    // splats on the ground
    this.S = 400; this.splats = []; this.sHead = 0;
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    const uv = new Float32Array(this.S * 2); sg.setAttribute('aCell', new THREE.InstancedBufferAttribute(uv, 2));
    const sm = new THREE.MeshStandardMaterial({ map: splatTexture(), transparent: true, depthWrite: false, roughness: 0.15, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    sm.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vMapUv * 0.5 + aCell;');
    };
    this.splatMesh = new THREE.InstancedMesh(sg, sm, this.S); this.splatMesh.count = 0; this.splatMesh.frustumCulled = false; this.splatMesh.renderOrder = 1;
    this.cell = uv; scene.add(this.splatMesh);
    // teeth / bone bits
    this.bits = [];
    this.toothGeo = new THREE.CapsuleGeometry(0.004, 0.008, 2, 5); this.toothMat = new THREE.MeshStandardMaterial({ color: 0xeee6cf, roughness: 0.35 });
    this.chipGeo = new THREE.IcosahedronGeometry(0.008, 0); this.chipMat = new THREE.MeshStandardMaterial({ color: 0xd9ccb0, roughness: 0.6 });
    this.meatMat = new THREE.MeshStandardMaterial({ color: 0x7a1010, roughness: 0.25 });
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.mul = 1; // gore amount setting
  }
  // spray blood from p in direction dir
  spray(p, dir, n = 12, speed = 3, spread = 0.6, size = 1) {
    n = Math.round(n * this.mul);
    for (let i = 0; i < n; i++) {
      if (this.drops.length >= this.N) this.drops.shift();
      const v = dir.clone().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      v.x += (Math.random() - 0.5) * spread * speed; v.y += (Math.random() - 0.2) * spread * speed; v.z += (Math.random() - 0.5) * spread * speed;
      this.drops.push({ p: p.clone(), v, r: (0.006 + Math.random() * 0.012) * size, life: 3 });
    }
  }
  drip(p, n = 1) { for (let i = 0; i < n; i++) { if (this.drops.length >= this.N) this.drops.shift(); this.drops.push({ p: p.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 0.2, -0.2, (Math.random() - 0.5) * 0.2), r: 0.005 + Math.random() * 0.005, life: 3 }); } }
  splat(x, y, z, size, grow = 0) {
    const i = this.sHead; this.sHead = (this.sHead + 1) % this.S;
    this.splats[i] = { x, y: y + 0.006 + (i % 7) * 0.0006, z, s: size, rot: Math.random() * 6.28, grow, max: size * 4 };
    this.cell[i * 2] = (Math.random() * 2 | 0) * 0.5; this.cell[i * 2 + 1] = (Math.random() * 2 | 0) * 0.5;
    this.splatMesh.geometry.attributes.aCell.needsUpdate = true;
    this.setSplat(i); this.splatMesh.count = Math.max(this.splatMesh.count, i + 1);
    return i;
  }
  setSplat(i) {
    const s = this.splats[i]; this.q.setFromAxisAngle(this.v.set(0, 1, 0), s.rot);
    this.m4.compose(this.v.set(s.x, s.y, s.z), this.q, this.s.set(s.s, 1, s.s)); this.splatMesh.setMatrixAt(i, this.m4); this.splatMesh.instanceMatrix.needsUpdate = true;
  }
  pool(p, rate = 0.05) { const i = this.splat(p.x, this.world.groundY(p.x, p.z), p.z, 0.15, rate); return i; }
  tooth(p, v) { this.bit(this.toothGeo, this.toothMat, p, v, 0.004); }
  chip(p, v, meat) { this.bit(this.chipGeo, meat ? this.meatMat : this.chipMat, p, v, 0.008); }
  bit(geo, mat, p, v, r) {
    const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.castShadow = false; this.scene.add(m);
    this.bits.push({ m, v: v.clone(), w: new THREE.Vector3(Math.random() * 20, Math.random() * 20, Math.random() * 20), r, rest: false, t: 0 });
    if (this.bits.length > 80) { const o = this.bits.shift(); this.scene.remove(o.m); }
  }
  clear() {
    this.drops.length = 0; this.splats.length = 0; this.splatMesh.count = 0; this.sHead = 0;
    for (const b of this.bits) this.scene.remove(b.m); this.bits.length = 0;
  }
  update(dt) {
    const g = 9.8; let k = 0;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.v.y -= g * dt; d.v.multiplyScalar(1 - 0.3 * dt); d.p.addScaledVector(d.v, dt); d.life -= dt;
      const gy = this.world.groundY(d.p.x, d.p.z);
      if (d.p.y <= gy || d.life < 0) {
        if (d.p.y <= gy + 0.05 && Math.random() < 0.6) this.splat(d.p.x, gy, d.p.z, d.r * (6 + Math.random() * 8));
        this.drops.splice(i, 1); continue;
      }
      if (this.world.hitWall(d.p)) { this.drops.splice(i, 1); continue; }
    }
    const cp = this.cam && this.cam.position;
    for (const d of this.drops) { if (cp && d.p.distanceToSquared(cp) < 0.2) continue; this.m4.compose(d.p, this.q.identity(), this.s.set(d.r, d.r * (1 + Math.min(2, d.v.length() * 0.3)), d.r)); this.dropMesh.setMatrixAt(k++, this.m4); }
    this.dropMesh.count = k; this.dropMesh.instanceMatrix.needsUpdate = true;
    // pools grow
    for (let i = 0; i < this.splats.length; i++) { const s = this.splats[i]; if (s && s.grow > 0 && s.s < s.max) { s.s += s.grow * dt; this.setSplat(i); } }
    for (const b of this.bits) {
      if (b.rest) continue; b.t += dt;
      b.v.y -= g * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt;
      const gy = this.world.groundY(b.m.position.x, b.m.position.z) + b.r;
      if (b.m.position.y < gy) { b.m.position.y = gy; b.v.y *= -0.3; b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.5); if (b.v.lengthSq() < 0.02) b.rest = true; }
    }
  }
}
