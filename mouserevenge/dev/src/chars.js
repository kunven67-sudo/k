// MOUSE REVENGE: characters (goofy buff mouse, parents, bugs, Spider Queen, the cat)
import { THREE, Parts, G, VC_TOON, outlineMat, addOutline, lerp, clamp } from './core.js';

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _Y = new THREE.Vector3(0, 1, 0);
function cylBetween(P, a, b, r, color, rb) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A), len = d.length();
  _q.setFromUnitVectors(_Y, d.normalize()); _e.setFromQuaternion(_q);
  const mid = A.add(B).multiplyScalar(0.5);
  P.add(new THREE.CylinderGeometry(rb || r, r, 1, 7), color, [mid.x, mid.y, mid.z], [1, len, 1], [_e.x, _e.y, _e.z]);
  P.add(G.sph(8, 6), color, [b[0], b[1], b[2]], [rb || r, rb || r, rb || r]);
}
function piv(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function blobShadow(r) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 1; return m;
}
export { blobShadow };

// =====================================================================================
// THE MOUSE (tiny body, arms that get stupid huge)
// =====================================================================================
export class MouseModel {
  constructor(o = {}) {
    const fur = o.fur ?? 0x8f7c72, furL = o.furL ?? 0xa89386, cream = 0xf3e0cb, pink = 0xf3a1a8, dark = 0x22161a;
    this.mat = VC_TOON();
    this.ol = outlineMat(0.022);
    const M = (P) => { const m = P.build(this.mat, this.ol); m.castShadow = true; return m; };
    this.root = new THREE.Group();
    this.body = piv(this.root, 0, 0.32, 0);
    // torso + belly
    this.torso = M(new Parts()
      .add(G.sph(), fur, [0, 0.2, 0], [0.34, 0.4, 0.3])
      .add(G.sph(), cream, [0, 0.16, 0.1], [0.25, 0.3, 0.23]));
    this.body.add(this.torso);
    // pecs (grow with CHEST)
    this.pecs = M(new Parts()
      .add(G.sph(), furL, [0.12, 0.36, 0.17], [0.15, 0.11, 0.1])
      .add(G.sph(), furL, [-0.12, 0.36, 0.17], [0.15, 0.11, 0.1])
      .add(G.sph(), cream, [0, 0.13, 0.27], [0.11, 0.05, 0.04]) // abs (goofy)
      .add(G.sph(), cream, [0, 0.04, 0.26], [0.1, 0.045, 0.04]));
    this.body.add(this.pecs);
    // head
    this.head = piv(this.body, 0, 0.56, 0.03);
    const H = new Parts()
      .add(G.sph(), fur, [0, 0.13, 0], [0.33, 0.3, 0.3])
      .add(G.sph(), furL, [0, 0.04, 0.22], [0.17, 0.14, 0.2])
      .add(G.sph(), pink, [0, 0.08, 0.42], [0.065, 0.055, 0.055])
      .add(G.sph(), 0xffffff, [0.12, 0.19, 0.2], [0.105, 0.125, 0.08])
      .add(G.sph(), 0xffffff, [-0.12, 0.19, 0.2], [0.105, 0.125, 0.08])
      .add(G.sph(), dark, [0.115, 0.18, 0.27], [0.055, 0.07, 0.03])
      .add(G.sph(), dark, [-0.115, 0.18, 0.27], [0.055, 0.07, 0.03])
      .add(G.sph(), 0xffffff, [0.095, 0.21, 0.295], [0.02, 0.02, 0.01])
      .add(G.sph(), 0xffffff, [-0.135, 0.21, 0.295], [0.02, 0.02, 0.01])
      // ears
      .add(G.cyl(1, 1, 16), fur, [0.25, 0.37, -0.03], [0.2, 0.035, 0.2], [1.35, 0, -0.45])
      .add(G.cyl(1, 1, 16), fur, [-0.25, 0.37, -0.03], [0.2, 0.035, 0.2], [1.35, 0, 0.45])
      .add(G.cyl(1, 1, 16), pink, [0.25, 0.37, -0.01], [0.145, 0.03, 0.145], [1.35, 0, -0.45])
      .add(G.cyl(1, 1, 16), pink, [-0.25, 0.37, -0.01], [0.145, 0.03, 0.145], [1.35, 0, 0.45]);
    if (o.angry !== false) { // determined brows
      H.add(G.box(), dark, [0.12, 0.33, 0.22], [0.13, 0.035, 0.04], [0.2, 0, -0.35]);
      H.add(G.box(), dark, [-0.12, 0.33, 0.22], [0.13, 0.035, 0.04], [0.2, 0, 0.35]);
    } else {
      H.add(G.box(), dark, [0.12, 0.34, 0.21], [0.11, 0.03, 0.04], [0.2, 0, 0.25]);
      H.add(G.box(), dark, [-0.12, 0.34, 0.21], [0.11, 0.03, 0.04], [0.2, 0, -0.25]);
    }
    if (o.stache) H.add(G.sph(), 0x3a2a24, [0, 0.0, 0.38], [0.15, 0.04, 0.05]);
    if (o.bow) {
      H.add(G.cone(8), 0xff4f9a, [0.3, 0.47, 0.02], [0.08, 0.14, 0.05], [0, 0, -1.57]);
      H.add(G.cone(8), 0xff4f9a, [0.14, 0.47, 0.02], [0.08, 0.14, 0.05], [0, 0, 1.57]);
      H.add(G.sph(), 0xff79b5, [0.22, 0.47, 0.03], [0.04, 0.04, 0.04]);
    }
    this.headMesh = M(H); this.head.add(this.headMesh);
    // mouth + buck teeth (grow with JAWS)
    this.mouth = M(new Parts().add(G.sph(), 0x5a1a22, [0, 0, 0], [0.09, 0.05, 0.05]));
    this.mouth.position.set(0, -0.03, 0.33); this.head.add(this.mouth);
    this.teeth = M(new Parts().add(G.box(), 0xffffff, [0.028, -0.04, 0], [0.05, 0.08, 0.025]).add(G.box(), 0xffffff, [-0.028, -0.04, 0], [0.05, 0.08, 0.025]));
    this.teeth.position.set(0, -0.0, 0.37); this.head.add(this.teeth);
    // whiskers
    const wv = [];
    for (const s of [1, -1]) for (const a of [-0.15, 0.05, 0.25]) wv.push(s * 0.12, 0.05, 0.4, s * 0.42, 0.05 + a * 0.5, 0.38 - Math.abs(a) * 0.2);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3));
    this.head.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x2a1c1c })));
    // headband (shows after the first gym visit)
    this.band = M(new Parts().add(G.tor(0.13), 0xe8282f, [0, 0, 0], [0.32, 0.32, 0.32], [Math.PI / 2, 0, 0])
      .add(G.sph(), 0xe8282f, [-0.05, -0.02, -0.34], [0.06, 0.06, 0.04]).add(G.box(), 0xe8282f, [-0.06, -0.12, -0.36], [0.05, 0.16, 0.02], [0.2, 0, 0.3]));
    this.band.position.set(0, 0.24, -0.01); this.band.rotation.x = -0.25; this.head.add(this.band); this.band.visible = !!o.band;
    // arms
    this.arms = [];
    for (const s of [1, -1]) {
      const sh = piv(this.body, s * 0.3, 0.42, 0.02);
      const up = M(new Parts().add(G.sph(), fur, [0, 0, 0], [0.1, 0.1, 0.1]).add(G.sph(), furL, [0, -0.15, 0.015], [0.105, 0.14, 0.105]));
      sh.add(up);
      const el = piv(sh, 0, -0.27, 0);
      const fo = M(new Parts().add(G.sph(), fur, [0, -0.1, 0], [0.085, 0.13, 0.085]).add(G.sph(), pink, [0, -0.25, 0.01], [0.105, 0.1, 0.105])
        .add(G.sph(), pink, [s * -0.06, -0.21, 0.07], [0.04, 0.04, 0.04]));
      el.add(fo);
      this.arms.push({ s, sh, up, el, fo });
    }
    // legs
    this.legs = [];
    for (const s of [1, -1]) {
      const hp = piv(this.body, s * 0.14, 0.02, 0);
      const lg = M(new Parts().add(G.sph(), fur, [0, -0.1, 0], [0.11, 0.14, 0.11]).add(G.sph(), pink, [0, -0.3, 0.08], [0.085, 0.045, 0.16]));
      hp.add(lg); this.legs.push({ s, hp, lg });
    }
    // tail (rebuilt as it wiggles)
    this.tailMat = this.mat; this.tailPts = [];
    for (let i = 0; i < 7; i++) this.tailPts.push(new THREE.Vector3());
    this.tail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshToonMaterial({ color: pink, gradientMap: this.mat.gradientMap }));
    this.tail.castShadow = true; this.tailOl = new THREE.Mesh(this.tail.geometry, this.ol); this.tail.add(this.tailOl);
    this.body.add(this.tail); this._tailT = 0;
    this.shadow = blobShadow(0.45); this.root.add(this.shadow);
    this.k = { arms: 1, chest: 1, legs: 1, jaws: 1 }; this.flexPulse = 0;
    this.setUpgrades(o.up || { arms: 0, chest: 0, legs: 0, jaws: 0 });
    this.updateTail(0, 0);
  }
  setUpgrades(u) {
    this.k.arms = 1 + 0.23 * u.arms; this.k.chest = 1 + 0.16 * u.chest; this.k.legs = 1 + 0.1 * u.legs; this.k.jaws = 1 + 0.18 * u.jaws;
    this.band.visible = this.band.visible || (u.arms + u.chest + u.legs + u.jaws) > 0;
    this.applyScales(0);
  }
  applyScales(pulse) {
    const a = this.k.arms * (1 + pulse * 0.18), c = this.k.chest;
    for (const A of this.arms) {
      A.sh.position.x = A.s * (0.27 + 0.05 * a);
      A.up.scale.set(a, 1 + (a - 1) * 0.25, a);
      A.el.position.y = -0.27 * (1 + (a - 1) * 0.25);
      A.fo.scale.set(0.75 + a * 0.25 + (a - 1) * 0.2, 1 + (a - 1) * 0.18, 0.75 + a * 0.25 + (a - 1) * 0.2);
    }
    this.pecs.scale.set(c, 1 + (c - 1) * 0.6, 1 + (c - 1) * 0.9); this.pecs.position.set(0, -(c - 1) * 0.16, (c - 1) * 0.015);
    this.torso.scale.set(1 + (c - 1) * 0.35, 1 + (c - 1) * 0.12, 1 + (c - 1) * 0.3);
    this.headY = 0.56 + (c - 1) * 0.1 + (a - 1) * 0.03;
    for (const L of this.legs) L.lg.scale.set(this.k.legs, 1, this.k.legs);
    this.teeth.scale.set(this.k.jaws, this.k.jaws * 1.1, this.k.jaws);
  }
  updateTail(t, sp) {
    const P = this.tailPts;
    for (let i = 0; i < P.length; i++) {
      const f = i / (P.length - 1);
      P[i].set(Math.sin(t * (4 + sp * 6) - f * 3) * 0.18 * f, 0.08 + f * 0.35 - f * f * 0.25 + Math.sin(t * 3 - f * 2) * 0.05 * f, -0.25 - f * 0.75);
    }
    const curve = new THREE.CatmullRomCurve3(P);
    const g = new THREE.TubeGeometry(curve, 14, 0.032, 5, false);
    this.tail.geometry.dispose(); this.tail.geometry = g; this.tailOl.geometry = g;
  }
  // st: {t, move, punch:{t,side,kind}, flex, chomp, hurt, ko, roll, air}
  update(dt, st) {
    const t = st.t, m = st.move || 0;
    this._tailT += dt; if (((this._tailT * 30) | 0) % 2 === 0) this.updateTail(t, m);
    this.phase = (this.phase || 0) + dt * (5 + m * 13);
    const ph = this.phase;
    const B = this.body;
    let by = 0.32 + Math.sin(t * 2.6) * 0.008 + Math.abs(Math.sin(ph)) * 0.07 * m;
    B.rotation.set(0.18 * m, 0, 0);
    this.head.rotation.set(-0.1 * m, 0, 0); this.head.position.y = this.headY || 0.56;
    const spread = 0.18 + (this.k.arms - 1) * 0.18; // big arms can't hang straight (goofy lat walk)
    for (const A of this.arms) {
      A.sh.rotation.set(-Math.sin(ph) * 0.9 * m * A.s, 0, A.s * spread);
      A.el.rotation.set(-0.35 - 0.5 * m, 0, 0);
    }
    for (const L of this.legs) { L.hp.rotation.set(Math.sin(ph) * 0.95 * m * L.s, 0, 0); }
    this.mouth.scale.set(1, 1, 1); this.head.position.z = 0.03;
    // punch
    if (st.punch) {
      const p = st.punch, T = p.t;
      if (p.kind === 'slam') {
        const k = T < 0.18 ? T / 0.18 : 1, d = T < 0.18 ? 0 : clamp((T - 0.18) / 0.08, 0, 1);
        for (const A of this.arms) { A.sh.rotation.set(lerp(-3.0 * k, -1.1, d), 0, A.s * lerp(0.35, 0.15, d)); A.el.rotation.set(lerp(-0.6, 0, d), 0, 0); }
        B.rotation.x = lerp(-0.25 * k, 0.45, d); by += lerp(0.12 * k, 0, d);
      } else {
        const A = this.arms[p.side === 1 ? 0 : 1], O = this.arms[p.side === 1 ? 1 : 0];
        let r, e;
        if (T < 0.06) { r = lerp(0, 0.45, T / 0.06); e = -1.6; }
        else if (T < 0.12) { const k = (T - 0.06) / 0.06; r = lerp(0.45, -1.6, k); e = lerp(-1.6, 0, k); }
        else { const k = clamp((T - 0.12) / 0.16, 0, 1); r = lerp(-1.6, -0.3, k); e = lerp(0, -0.6, k); }
        A.sh.rotation.set(r, 0, A.s * 0.15); A.el.rotation.set(e, 0, 0);
        O.sh.rotation.set(-0.6, 0, O.s * 0.35); O.el.rotation.set(-1.9, 0, 0);
        B.rotation.y = (T < 0.12 ? -p.side * 0.35 : -p.side * 0.35 * (1 - (T - 0.12) / 0.16));
      }
    }
    // flex (double biceps)
    if (st.flex != null) {
      const f = st.flex, k = clamp(f / 0.25, 0, 1);
      const pulse = f > 0.25 ? Math.max(0, Math.sin((f - 0.25) * 9)) : 0;
      for (const A of this.arms) {
        A.sh.rotation.set(-0.1 * k, 0, A.s * lerp(spread, 1.5, k));
        A.el.rotation.set(0, 0, A.s * lerp(0, 1.75, k));
      }
      B.rotation.set(-0.08 * k, Math.sin(f * 4) * 0.12 * k, 0);
      this.head.rotation.set(-0.15 * k, -Math.sin(f * 4) * 0.2 * k, 0);
      this.applyScales(pulse);
      this._wasFlex = true;
    } else if (this._wasFlex) { this._wasFlex = false; this.applyScales(0); }
    // chomp
    if (st.chomp > 0) {
      const c = Math.sin(clamp(st.chomp / 0.22, 0, 1) * Math.PI);
      this.head.rotation.x += 0.4 * c; this.head.position.z = 0.03 + 0.08 * c;
      this.mouth.scale.set(1.3 + c * 0.6 * this.k.jaws, 1 + c * 3.5, 1.2);
    }
    // roll / dash
    if (st.roll > 0) { B.rotation.x = (1 - st.roll / 0.32) * Math.PI * 2; by += 0.08; }
    // air
    if (st.air) { for (const L of this.legs) L.hp.rotation.x = -0.6 * L.s; }
    // KO (lying on back)
    if (st.ko) { B.rotation.set(-1.45, 0, 0.15); by = 0.25; for (const A of this.arms) A.sh.rotation.set(-2.5, 0, A.s * 0.9); }
    B.position.y = by;
    // hit flash
    const h = st.hurt > 0 ? st.hurt : 0;
    this.mat.emissive.setRGB(h * 2.5, h * 0.4, h * 0.4);
  }
}

// =====================================================================================
// BUGS (all goofy googly eyes)
// =====================================================================================
function googly(P, x, y, z, r) {
  P.add(G.sph(10, 8), 0xffffff, [x, y, z], [r, r, r * 0.8]);
  P.add(G.sph(8, 6), 0x111111, [x + r * 0.15, y - r * 0.2, z + r * 0.55], [r * 0.5, r * 0.5, r * 0.4]);
}
class Bug {
  constructor(kind) {
    this.kind = kind; this.mat = VC_TOON(); this.ol = outlineMat(0.02);
    this.root = new THREE.Group(); this.body = piv(this.root, 0, 0, 0); this.legs = []; this.extra = {};
  }
  leg(x, y, z, s, reach, up, down, color, r) {
    const p = piv(this.body, x, y, z);
    const P = new Parts();
    cylBetween(P, [0, 0, 0], [s * reach * 0.5, up, 0], r, color);
    cylBetween(P, [s * reach * 0.5, up, 0], [s * reach, -down, 0], r * 0.8, color, r * 0.55);
    const m = P.build(this.mat); p.add(m); this.legs.push({ p, s, i: this.legs.length }); return p;
  }
  finish(P, shadowR) { this.bodyMesh = P.build(this.mat, this.ol); this.body.add(this.bodyMesh); this.root.add(this.shadow = blobShadow(shadowR)); }
  update(dt, st) {
    this.ph = (this.ph || 0) + dt * (4 + st.move * 18);
    for (const L of this.legs) {
      const off = (L.i % 2) ? Math.PI : 0;
      L.p.rotation.set(0, Math.sin(this.ph + off + (L.s > 0 ? 0 : Math.PI)) * 0.4 * (0.25 + st.move), Math.max(0, Math.sin(this.ph + off)) * 0.25 * st.move * L.s);
    }
    this.body.position.y = Math.abs(Math.sin(this.ph * 2)) * 0.03 * st.move + (st.atk || 0) * 0.12;
    this.body.rotation.x = -(st.atk || 0) * 0.35;
    if (st.ko) { this.body.rotation.z = Math.PI; this.body.position.y = 0.35; for (const L of this.legs) L.p.rotation.z = Math.sin(st.t * 20 + L.i) * 0.4; }
    else this.body.rotation.z = 0;
    const h = st.hurt > 0 ? st.hurt : 0, w = st.warn || 0;
    this.mat.emissive.setRGB(h * 2.4 + w * 0.9, h * 0.5, h * 0.5);
  }
}
export function makeAnt() {
  const b = new Bug('ant'), c = 0x7a2414, d = 0x4a120a, P = new Parts();
  P.add(G.sph(), c, [0, 0.32, 0.38], [0.2, 0.18, 0.2]).add(G.sph(), d, [0, 0.3, 0.12], [0.11, 0.1, 0.15]).add(G.sph(), c, [0, 0.36, -0.25], [0.24, 0.22, 0.3]);
  googly(P, 0.09, 0.4, 0.52, 0.075); googly(P, -0.09, 0.4, 0.52, 0.075);
  cylBetween(P, [0.06, 0.45, 0.5], [0.18, 0.68, 0.7], 0.015, d); cylBetween(P, [-0.06, 0.45, 0.5], [-0.18, 0.68, 0.7], 0.015, d);
  P.add(G.box(), 0xdddddd, [0.04, 0.24, 0.55], [0.04, 0.07, 0.03], [0, 0, 0.3]).add(G.box(), 0xdddddd, [-0.04, 0.24, 0.55], [0.04, 0.07, 0.03], [0, 0, -0.3]);
  b.finish(P, 0.5);
  for (const s of [1, -1]) for (const z of [0.2, 0.1, 0.0]) b.leg(s * 0.06, 0.3, z, s, 0.42, 0.12, 0.3, d, 0.022);
  return b;
}
export function makeRoach() {
  const b = new Bug('roach'), c = 0x6b3a1c, d = 0x3e2010, w = 0x8a4f26, P = new Parts();
  P.add(G.sph(), c, [0, 0.22, 0], [0.26, 0.12, 0.45]).add(G.sph(), w, [0.1, 0.28, -0.08], [0.16, 0.06, 0.42], [0, -0.08, 0]).add(G.sph(), w, [-0.1, 0.28, -0.08], [0.16, 0.06, 0.42], [0, 0.08, 0])
    .add(G.sph(), d, [0, 0.24, 0.42], [0.16, 0.1, 0.12]);
  googly(P, 0.08, 0.3, 0.5, 0.07); googly(P, -0.08, 0.3, 0.5, 0.07);
  cylBetween(P, [0.05, 0.28, 0.52], [0.35, 0.4, 1.25], 0.012, d); cylBetween(P, [-0.05, 0.28, 0.52], [-0.35, 0.4, 1.25], 0.012, d);
  b.finish(P, 0.6);
  for (const s of [1, -1]) for (const z of [0.22, 0.02, -0.2]) b.leg(s * 0.12, 0.2, z, s, 0.5, 0.1, 0.2, d, 0.022);
  return b;
}
export function makeSpider(queen) {
  const b = new Bug(queen ? 'queen' : 'spider');
  const c = queen ? 0x3a1f4a : 0x2b2230, d = queen ? 0x24122e : 0x1b1520, P = new Parts();
  P.add(G.sph(), c, [0, 0.55, -0.45], [0.48, 0.42, 0.55]).add(G.sph(), d, [0, 0.45, 0.12], [0.26, 0.22, 0.28]);
  if (queen) {
    P.add(G.cone(4), 0xe3203a, [0, 0.98, -0.5], [0.12, 0.16, 0.1], [0, 0, 0]).add(G.cone(4), 0xe3203a, [0, 0.82, -0.5], [0.12, 0.16, 0.1], [Math.PI, 0, 0]);
    P.add(G.cyl(1, 1, 12), 0xffc824, [0, 0.72, 0.15], [0.18, 0.1, 0.18]);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; P.add(G.cone(6), 0xffd84a, [Math.sin(a) * 0.15, 0.84, 0.15 + Math.cos(a) * 0.15], [0.05, 0.14, 0.05]); }
    P.add(G.sph(), 0xff2a4a, [0, 0.79, 0.15], [0.04, 0.04, 0.04]);
  } else {
    P.add(G.sph(), 0xc23aff, [0, 0.8, -0.45], [0.18, 0.08, 0.22]); // purple stripe so it reads as "spider" from far
  }
  googly(P, 0.1, 0.55, 0.34, 0.09); googly(P, -0.1, 0.55, 0.34, 0.09);
  for (const s of [1, -1]) { P.add(G.sph(6, 4), 0xff3030, [s * 0.05, 0.64, 0.33], [0.025, 0.025, 0.025]); P.add(G.sph(6, 4), 0xff3030, [s * 0.17, 0.62, 0.28], [0.025, 0.025, 0.025]); }
  if (queen) for (const s of [1, -1]) P.add(G.box(), 0x111111, [s * 0.1, 0.66, 0.4], [0.08, 0.015, 0.01], [0, 0, s * -0.4]);
  P.add(G.cone(6), 0xeeeeee, [0.05, 0.3, 0.37], [0.03, 0.1, 0.03], [Math.PI, 0, 0]).add(G.cone(6), 0xeeeeee, [-0.05, 0.3, 0.37], [0.03, 0.1, 0.03], [Math.PI, 0, 0]);
  b.finish(P, 0.9);
  for (const s of [1, -1]) for (const z of [0.25, 0.12, -0.02, -0.15]) b.leg(s * 0.12, 0.48, z, s, 0.95, 0.42, 0.5, d, 0.03);
  for (const L of b.legs) L.p.rotation.y = 0;
  b.legBase = b.legs.map((L, i) => (i % 4 - 1.5) * 0.35 * -L.s);
  const up = b.update.bind(b);
  b.update = (dt, st) => { up(dt, st); b.legs.forEach((L, i) => L.p.rotation.y += b.legBase[i]); };
  return b;
}
export function makeBeetle() {
  const b = new Bug('beetle'), c = 0x1f7a4a, d = 0x10301f, P = new Parts();
  P.add(G.sph(), c, [0.13, 0.42, -0.1], [0.24, 0.26, 0.52], [0, 0, -0.08]).add(G.sph(), c, [-0.13, 0.42, -0.1], [0.24, 0.26, 0.52], [0, 0, 0.08])
    .add(G.sph(), 0x45c07a, [0.13, 0.55, -0.05], [0.12, 0.08, 0.3]).add(G.sph(), 0x45c07a, [-0.13, 0.55, -0.05], [0.12, 0.08, 0.3])
    .add(G.sph(), d, [0, 0.38, 0.42], [0.22, 0.17, 0.18]);
  cylBetween(P, [0, 0.42, 0.55], [0, 0.78, 0.85], 0.06, d, 0.025);
  googly(P, 0.11, 0.45, 0.55, 0.075); googly(P, -0.11, 0.45, 0.55, 0.075);
  b.finish(P, 0.75);
  for (const s of [1, -1]) for (const z of [0.3, 0.05, -0.25]) b.leg(s * 0.18, 0.35, z, s, 0.55, 0.12, 0.3, d, 0.035);
  return b;
}

// =====================================================================================
// THE CAT (only in the opening, waits at the very end)
// =====================================================================================
export class CatModel {
  constructor() {
    const org = 0xf7a23a, orgD = 0xd7762a, wht = 0xfff3e2, pink = 0xff9fb0, dark = 0x1a0f0f;
    this.mat = VC_TOON(); this.ol = outlineMat(0.06);
    const M = P => { const m = P.build(this.mat, this.ol); m.castShadow = true; return m; };
    this.root = new THREE.Group();
    this.body = piv(this.root, 0, 3.2, 0);
    const BP = new Parts().add(G.sph(), org, [0, 0, -0.6], [1.7, 1.6, 2.6]).add(G.sph(), wht, [0, -0.45, 0.4], [1.2, 1.1, 1.5]);
    for (let i = 0; i < 4; i++) BP.add(G.sph(), orgD, [0, 1.25 - i * 0.05, 0.6 - i * 0.8], [1.1, 0.25, 0.3]);
    this.bodyMesh = M(BP); this.body.add(this.bodyMesh);
    this.head = piv(this.body, 0, 1.2, 1.9);
    const HP = new Parts().add(G.sph(), org, [0, 0.4, 0], [1.6, 1.4, 1.35])
      .add(G.sph(), wht, [0.55, 0.0, 0.95], [0.6, 0.45, 0.45]).add(G.sph(), wht, [-0.55, 0.0, 0.95], [0.6, 0.45, 0.45])
      .add(G.sph(), pink, [0, 0.25, 1.32], [0.2, 0.14, 0.1])
      .add(G.sph(), 0xfff0a0, [0.55, 0.75, 1.05], [0.42, 0.38, 0.2]).add(G.sph(), 0xfff0a0, [-0.55, 0.75, 1.05], [0.42, 0.38, 0.2])
      .add(G.sph(), dark, [0.55, 0.75, 1.2], [0.08, 0.32, 0.08]).add(G.sph(), dark, [-0.55, 0.75, 1.2], [0.08, 0.32, 0.08])
      .add(G.box(), dark, [0.55, 1.18, 1.1], [0.55, 0.1, 0.1], [0, 0, -0.45]).add(G.box(), dark, [-0.55, 1.18, 1.1], [0.55, 0.1, 0.1], [0, 0, 0.45])
      .add(G.cone(4), org, [0.95, 1.6, 0.1], [0.5, 0.9, 0.35], [0, 0, -0.35]).add(G.cone(4), org, [-0.95, 1.6, 0.1], [0.5, 0.9, 0.35], [0, 0, 0.35])
      .add(G.cone(4), pink, [0.92, 1.5, 0.22], [0.3, 0.6, 0.2], [0, 0, -0.35]).add(G.cone(4), pink, [-0.92, 1.5, 0.22], [0.3, 0.6, 0.2], [0, 0, 0.35]);
    for (let i = -3; i <= 3; i++) HP.add(G.cone(4), 0xffffff, [i * 0.17, -0.08 - Math.abs(i) * -0.02, 1.2 - Math.abs(i) * 0.06], [0.08, 0.16, 0.06], [Math.PI, 0, 0]);
    this.headMesh = M(HP); this.head.add(this.headMesh);
    this.jaw = piv(this.head, 0, -0.15, 0.3);
    this.jawMesh = M(new Parts().add(G.sph(), wht, [0, -0.2, 0.55], [0.85, 0.35, 0.75]).add(G.sph(), 0x7a1020, [0, -0.05, 0.6], [0.65, 0.15, 0.55]));
    this.jaw.add(this.jawMesh);
    const wv = [];
    for (const s of [1, -1]) for (const a of [-0.2, 0.05, 0.3]) wv.push(s * 0.7, 0.1, 1.2, s * 2.3, 0.1 + a, 1.0);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3));
    this.head.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x222222 })));
    this.legs = [];
    for (const [x, z] of [[0.9, 1.3], [-0.9, 1.3], [0.9, -1.9], [-0.9, -1.9]]) {
      const p = piv(this.body, x, -0.5, z);
      p.add(M(new Parts().add(G.cap(1.2), org, [0, -1.0, 0], [0.42, 1, 0.42]).add(G.sph(), wht, [0, -2.2, 0.25], [0.55, 0.38, 0.7])));
      this.legs.push(p);
    }
    this.tail = []; let par = this.body;
    let pos = [0, 0.6, -3.0];
    for (let i = 0; i < 7; i++) {
      const p = piv(par, pos[0], pos[1], pos[2]);
      p.add(M(new Parts().add(G.sph(), i === 6 ? wht : org, [0, 0.35, 0], [0.32 - i * 0.02, 0.45, 0.32 - i * 0.02])));
      this.tail.push(p); par = p; pos = [0, 0.6, 0];
    }
    this.root.add(this.shadow = blobShadow(3.4));
    this.ph = 0;
  }
  update(dt, st) {
    this.ph += dt * (2 + st.move * 9);
    const ph = this.ph;
    this.legs.forEach((p, i) => p.rotation.x = Math.sin(ph + (i < 2 ? 0 : Math.PI) + (i % 2) * 0.6) * 0.7 * st.move);
    this.body.position.y = 3.2 + Math.abs(Math.sin(ph)) * 0.4 * st.move - (st.crouch || 0) * 1.0;
    this.body.rotation.x = (st.crouch || 0) * 0.15 - (st.leap || 0) * 0.4;
    this.tail.forEach((p, i) => { p.rotation.x = -0.35 + Math.sin(st.t * 2 + i * 0.6) * 0.15; p.rotation.z = Math.sin(st.t * 1.5 + i * 0.5) * 0.25; });
    this.jaw.rotation.x = (st.jaw || 0) * 0.9;
    this.head.rotation.x = st.headX || 0; this.head.rotation.y = st.headY || 0;
  }
}
