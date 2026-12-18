// MOUSE REVENGE: characters (goofy buff mouse, parents, bugs, Spider Queen, the cat)
import { THREE, Parts, G, VC_TOON, outlineMat, addOutline, lerp, clamp, ease, backOut } from './core.js';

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
    this.buildExtras();
    this.k = { arms: 1, chest: 1, legs: 1, jaws: 1 }; this.flexPulse = 0;
    this.setUpgrades(o.up || { arms: 0, chest: 0, legs: 0, jaws: 0 });
    this.updateTail(0, 0);
  }
  setUpgrades(u) {
    this.k.arms = 1 + 0.23 * u.arms; this.k.chest = 1 + 0.16 * u.chest; this.k.legs = 1 + 0.1 * u.legs; this.k.jaws = 1 + 0.18 * u.jaws;
    this.band.visible = this.band.visible || (u.arms + u.chest + u.legs + u.jaws) > 0;
    for (const A of this.arms) { A.v1.visible = u.arms >= 3; A.v2.visible = u.arms >= 6; }
    this.six.visible = u.chest >= 4;
    this.applyScales(0);
  }
  // veins, scars, six pack, rage eyes, gear, the sword
  buildExtras() {
    const vein = 0x8a4a78, scar = 0xe49aa0, M = P => { const m = P.build(this.mat, this.ol); return m; };
    const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 10, r, 4, false);
    for (const A of this.arms) {
      const s = A.s;
      // veins on the bicep (show at ARMS 3), more on the forearm + bicep at ARMS 6
      const P1 = new Parts().add(tube([[0.02 * s, -0.04, 0.1], [0.05 * s, -0.11, 0.115], [0.02 * s, -0.17, 0.118], [0.045 * s, -0.24, 0.1]], 0.009), vein)
        .add(tube([[0.05 * s, -0.11, 0.115], [0.085 * s, -0.15, 0.085], [0.1 * s, -0.2, 0.05]], 0.007), vein);
      A.v1 = P1.build(this.mat); A.up.add(A.v1);
      const P2 = new Parts().add(tube([[-0.03 * s, -0.06, 0.105], [-0.05 * s, -0.13, 0.11], [-0.025 * s, -0.2, 0.112]], 0.008), vein)
        .add(tube([[0.01 * s, -0.02, 0.08], [0.04 * s, -0.08, 0.09], [0.02 * s, -0.15, 0.085], [0.04 * s, -0.2, 0.07]], 0.008), vein);
      A.v2 = P2.build(this.mat); A.fo.add(A.v2);
      A.v1.visible = A.v2.visible = false;
    }
    // six pack (CHEST 4+)
    const SX = new Parts();
    for (let r = 0; r < 3; r++) for (const s of [1, -1]) SX.add(G.sph(), 0xf3e0cb, [s * 0.055, 0.17 - r * 0.075, 0.27 - r * 0.005], [0.052, 0.034, 0.035]);
    this.six = SX.build(this.mat, this.ol); this.pecs.add(this.six); this.six.visible = false;
    // scars
    this.scars = {};
    const QS = new Parts();
    for (let i = 0; i < 3; i++) QS.add(G.box(), 0xd0101e, [0.09 + i * 0.045, 0.19 - i * 0.012, 0.3 - i * 0.012], [0.016, 0.24, 0.02], [0.25, 0.3, 0.42]);
    this.scars.queen = QS.build(this.mat); this.head.add(this.scars.queen);
    const NS = new Parts().add(G.box(), scar, [0, -0.14, 0.108], [0.018, 0.18, 0.02]);
    for (let i = 0; i < 4; i++) NS.add(G.box(), 0x3a2028, [0, -0.07 - i * 0.045, 0.11], [0.07, 0.012, 0.016]);
    this.scars.nest = NS.build(this.mat); this.arms[0].up.add(this.scars.nest);
    for (const k in this.scars) this.scars[k].visible = false;
    // rage eyes
    this.rage = M(new Parts().add(G.sph(), 0xff1020, [0.115, 0.18, 0.275], [0.06, 0.075, 0.03]).add(G.sph(), 0xff1020, [-0.115, 0.18, 0.275], [0.06, 0.075, 0.03]));
    this.rage.material = new THREE.MeshBasicMaterial({ color: 0xff2030 }); this.head.add(this.rage); this.rage.visible = false;
    this.gear = {};
    this.gear.cap = M(capParts()); this.gear.cap.position.set(0.0, 0.44, -0.04); this.gear.cap.rotation.set(-0.15, 0, 0.12); this.head.add(this.gear.cap);
    this.gear.sock = M(sockParts()); this.torso.add(this.gear.sock);
    this.gear.thimble = [];
    for (const A of this.arms) { const m = M(thimbleParts()); m.position.set(0, -0.28, 0.01); A.fo.add(m); this.gear.thimble.push(m); }
    this.setGear({});
    this.swMat = VC_TOON(); const SW = needleParts();
    this.sword = new THREE.Group(); const swm = SW.build(this.swMat, outlineMat(0.012)); swm.castShadow = true; this.sword.add(swm);
    this.sword.visible = false; this.swordAt = null; this.blade = 1;
  }
  setBlade(n) { // 1 = needle, 2 = nail
    n = n === 2 ? 2 : 1; if (this.blade === n) return; this.blade = n;
    while (this.sword.children.length) this.sword.remove(this.sword.children[0]);
    const swm = (n === 2 ? nailParts() : needleParts()).build(this.swMat, outlineMat(0.012)); swm.castShadow = true; this.sword.add(swm);
  }
  setGear(on) { this.gear.cap.visible = on.head === 'cap'; this.gear.sock.visible = on.body === 'sock'; for (const t of this.gear.thimble) t.visible = on.hands === 'thimble'; }
  setScars(list) { for (const k in this.scars) this.scars[k].visible = list.includes(k); }
  // where the sword lives: 'hand' (fighting), 'back' (fists out), null (not found yet)
  setSword(where) {
    if (this.swordAt === where) return; this.swordAt = where;
    this.sword.parent && this.sword.parent.remove(this.sword);
    this.sword.visible = !!where;
    if (where === 'hand') { this.arms[1].fo.add(this.sword); this.sword.position.set(0, -0.27, 0.03); this.sword.rotation.set(0.5, 0, 0.6); this.sword.scale.setScalar(1.1); }
    else if (where === 'back') { this.torso.add(this.sword); this.sword.position.set(0.12, 0.52, -0.36); this.sword.rotation.set(0.25, 0, 2.3); this.sword.scale.setScalar(0.85); }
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
  updateTail(t, sp, whip = 0) {
    const P = this.tailPts;
    for (let i = 0; i < P.length; i++) {
      const f = i / (P.length - 1);
      if (whip > 0) { // whip: tail goes straight out and lashes side to side
        const a = Math.sin(t * 40) * 1.2 * f;
        P[i].set(Math.sin(a) * 1.5 * f, 0.15 + f * 0.1, -0.25 - Math.cos(a) * 1.5 * f);
      } else P[i].set(Math.sin(t * (4 + sp * 6) - f * 3) * 0.18 * f, 0.08 + f * 0.35 - f * f * 0.25 + Math.sin(t * 3 - f * 2) * 0.05 * f, -0.25 - f * 0.75);
    }
    const curve = new THREE.CatmullRomCurve3(P);
    const g = new THREE.TubeGeometry(curve, 14, whip > 0 ? 0.045 : 0.032, 5, false);
    this.tail.geometry.dispose(); this.tail.geometry = g; this.tailOl.geometry = g;
  }
  // st: {t, move, punch:{t,side,kind,dur}, flex, chomp, hurt, ko, roll, air, sword, slash:{t,kind,dur}, pound, hold, throwT,
  //      pick, idle:{kind,t}, lean, flip, whip, rage, spin, dizzy}
  update(dt, st) {
    const t = st.t, m = st.move || 0;
    this._tailT += dt; if (st.whip > 0 || ((this._tailT * 30) | 0) % 2 === 0) this.updateTail(t, m, st.whip || 0);
    this.phase = (this.phase || 0) + dt * (5 + m * 13);
    const ph = this.phase;
    const B = this.body;
    let by = 0.32 + Math.sin(t * 2.6) * 0.008 + Math.abs(Math.sin(ph)) * 0.07 * m;
    B.rotation.set(0.18 * m, 0, st.lean || 0);
    this.head.rotation.set(-0.1 * m, 0, 0); this.head.position.y = this.headY || 0.56;
    const big = this.k.arms - 1;
    const spread = 0.18 + big * 0.18; // big arms can't hang straight (goofy lat walk)
    for (const A of this.arms) {
      // goofy: huge arms swing wide and pump when running
      A.sh.rotation.set(-Math.sin(ph) * 0.9 * m * A.s, Math.sin(ph) * 0.15 * m * big, A.s * (spread + Math.abs(Math.sin(ph)) * 0.12 * m * big));
      A.el.rotation.set(-0.35 - (m > 0.6 ? 1.0 : 0.5) * m, 0, 0);
    }
    for (const L of this.legs) { L.hp.rotation.set(Math.sin(ph) * 0.95 * m * L.s, 0, 0); }
    this.mouth.scale.set(1, 1, 1); this.head.position.z = 0.03;
    const R = this.arms[1], Lh = this.arms[0], sw = this.sword;
    // breathing chest
    this.pecs.scale.y = (1 + (this.k.chest - 1) * 0.6) * (1 + Math.sin(t * 2.6) * 0.02);
    // idle moves when standing still (look around, scratch head, pec bounce, stretch)
    if (st.idle && m < 0.05 && !st.punch && !st.slash && st.flex == null) {
      const k = Math.sin(clamp(st.idle.t / st.idle.dur, 0, 1) * Math.PI), T = st.idle.t;
      if (st.idle.kind === 'look') { this.head.rotation.y = Math.sin(T * 2.2) * 0.75 * k; this.head.rotation.x = -0.1 * k; }
      else if (st.idle.kind === 'scratch') { R.sh.rotation.set(-2.6 * k, 0, R.s * 0.5 * k); R.el.rotation.set(-2.1 * k + Math.sin(T * 22) * 0.25 * k, 0, 0); this.head.rotation.z = -0.25 * k; }
      else if (st.idle.kind === 'pecs') { const b = Math.max(0, Math.sin(T * 10)); this.pecs.scale.x = this.k.chest * (1 + b * 0.12 * k); this.head.rotation.x = -0.2 * k; for (const A of this.arms) A.sh.rotation.z = A.s * lerp(spread, 0.6, k); }
      else if (st.idle.kind === 'stretch') { for (const A of this.arms) { A.sh.rotation.set(-2.9 * k, 0, A.s * 0.3 * k); A.el.rotation.set(-0.2 * k, 0, 0); } B.rotation.x = -0.18 * k; this.head.rotation.x = -0.35 * k; this.mouth.scale.set(1, 1 + 2.5 * k, 1); }
    }
    // sword held (resting over the shoulder)
    if (st.sword) { R.sh.rotation.set(-0.2 - 0.3 * m, 0, R.s * 0.45); R.el.rotation.set(-1.4, 0, 0); sw.rotation.set(0.5 + 0.25 * m + Math.sin(t * 2.6) * 0.04, 0, 0.6 - 0.2 * m); }
    // punch
    if (st.punch) {
      const p = st.punch, T = p.t / (p.dur / (p.kind === 'slam' ? 0.42 : p.kind === 'upper' ? 0.36 : 0.28));
      if (p.kind === 'slam') {
        const k = T < 0.18 ? T / 0.18 : 1, d = T < 0.18 ? 0 : clamp((T - 0.18) / 0.08, 0, 1);
        for (const A of this.arms) { A.sh.rotation.set(lerp(-3.0 * k, -1.1, d), 0, A.s * lerp(0.35, 0.15, d)); A.el.rotation.set(lerp(-0.6, 0, d), 0, 0); }
        B.rotation.x = lerp(-0.25 * k, 0.45, d); by += lerp(0.12 * k, 0, d);
      } else if (p.kind === 'upper') {
        const A = this.arms[p.side === 1 ? 0 : 1];
        const k = clamp(T / 0.12, 0, 1), u = clamp((T - 0.12) / 0.1, 0, 1);
        A.sh.rotation.set(lerp(0.5 * k, -2.9, u), 0, A.s * 0.1); A.el.rotation.set(lerp(-1.4, -0.3, u), 0, 0);
        B.rotation.x = lerp(0.35 * k, -0.25, u); by += lerp(-0.1 * k, 0.25, u) * (T < 0.3 ? 1 : clamp(1 - (T - 0.3) / 0.06, 0, 1));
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
    // sword slashes
    if (st.slash) {
      const p = st.slash, k = clamp(p.t / p.dur, 0, 1);
      sw.rotation.set(Math.PI, 0, 0);
      if (p.kind === 's1' || p.kind === 's2') {
        const dir = p.kind === 's1' ? 1 : -1, w = k < 0.25 ? k / 0.25 : 1, a = k < 0.25 ? 0 : backOut(clamp((k - 0.25) / 0.45, 0, 1));
        R.sh.rotation.set(-1.4, 0, R.s * 0.2); R.el.rotation.set(-0.25, 0, 0);
        B.rotation.y = dir * lerp(1.1 * w, -1.2, a); B.rotation.z = dir * 0.12;
        Lh.sh.rotation.set(-0.5, 0, Lh.s * 0.6); Lh.el.rotation.set(-1.6, 0, 0);
      } else if (p.kind === 'spin') {
        R.sh.rotation.set(-0.15, 0, R.s * 1.45); R.el.rotation.set(0, 0, 0);
        Lh.sh.rotation.set(-0.15, 0, Lh.s * 1.3);
        B.rotation.y = -ease(k) * Math.PI * (st.whirl ? 4 : 2); by += Math.sin(k * Math.PI) * 0.12;
      } else if (p.kind === 'stab') {
        const w = clamp(k / 0.35, 0, 1), th = clamp((k - 0.35) / 0.15, 0, 1);
        R.sh.rotation.set(lerp(0.5 * w, -1.55, th), 0, R.s * 0.05); R.el.rotation.set(lerp(-1.7 * w, 0, th), 0, 0);
        B.rotation.x = lerp(-0.15 * w, 0.35, th); B.rotation.y = lerp(0.5 * w, 0, th);
        Lh.sh.rotation.set(0.6 * th, 0, Lh.s * 0.5);
      }
    }
    // ground pound (curled up, fists over the head)
    if (st.pound) { for (const A of this.arms) { A.sh.rotation.set(-2.9, 0, A.s * 0.2); A.el.rotation.set(-0.3, 0, 0); } B.rotation.x = 0.5; for (const L of this.legs) L.hp.rotation.x = -1.2; }
    // holding a bug over the head
    if (st.hold) { for (const A of this.arms) { A.sh.rotation.set(-2.85, 0, A.s * 0.38); A.el.rotation.set(-0.45, 0, 0); } this.head.rotation.x = 0.1; }
    if (st.throwT > 0) { const k = 1 - st.throwT / 0.3; for (const A of this.arms) { A.sh.rotation.set(lerp(-2.9, -0.7, ease(clamp(k * 1.6, 0, 1))), 0, A.s * 0.25); A.el.rotation.set(0, 0, 0); } B.rotation.x = 0.35 * Math.sin(k * Math.PI); }
    // picking something up / kneeling
    if (st.pick > 0) { const k = st.pick; by -= 0.14 * k; B.rotation.x = 0.55 * k; for (const A of this.arms) { A.sh.rotation.set(-1.0 * k, 0, A.s * 0.25); A.el.rotation.set(-0.4 * k, 0, 0); } for (const L of this.legs) L.hp.rotation.x = -0.7 * k; }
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
      for (const A of this.arms) { A.v1.scale.setScalar(1 + pulse * 0.25); }
      this._wasFlex = true;
    } else if (this._wasFlex) { this._wasFlex = false; this.applyScales(0); }
    // chomp (cheeks puff too)
    if (st.chomp > 0) {
      const c = Math.sin(clamp(st.chomp / 0.22, 0, 1) * Math.PI);
      this.head.rotation.x += 0.4 * c; this.head.position.z = 0.03 + 0.08 * c;
      this.mouth.scale.set(1.3 + c * 0.6 * this.k.jaws, 1 + c * 3.5, 1.2);
      this.headMesh.scale.set(1 + c * 0.06, 1 - c * 0.03, 1);
    } else this.headMesh.scale.set(1, 1, 1);
    // spin punch: tornado
    if (st.spin > 0) { for (const A of this.arms) { A.sh.rotation.set(-0.2, 0, A.s * 1.45); A.el.rotation.set(0, 0, 0); } B.rotation.y = st.t * 40; by += 0.05; }
    // roll / dash
    if (st.roll > 0) { B.rotation.x = (1 - st.roll / 0.32) * Math.PI * 2; by += 0.08; }
    // double jump flip
    if (st.flip > 0) B.rotation.x = -(1 - st.flip) * Math.PI * 2;
    // air
    if (st.air && !st.pound) { for (const L of this.legs) L.hp.rotation.x = -0.6 * L.s; }
    // hurt recoil
    if (st.hurt > 0) { this.head.rotation.x -= st.hurt * 1.2; B.rotation.x -= st.hurt * 0.8; }
    // KO (lying on back)
    if (st.ko) { B.rotation.set(-1.45, 0, 0.15); by = 0.25; for (const A of this.arms) A.sh.rotation.set(-2.5, 0, A.s * 0.9); }
    B.position.y = by;
    this.rage.visible = !!st.rage;
    // hit flash
    const h = st.hurt > 0 ? st.hurt : 0;
    this.mat.emissive.setRGB(h * 2.5, h * 0.4, h * 0.4);
  }
}


// ---------- gear + sword pieces (shared by the mouse and the pickups lying around the house)
export function capParts() {
  const capG = new THREE.CylinderGeometry(1, 1, 1, 30, 1, false), pa = capG.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i), r = Math.hypot(x, z); if (r > 0.9) { const a = Math.atan2(z, x), k = 1 + 0.1 * Math.cos(a * 12); pa.setX(i, x * k); pa.setZ(i, z * k); } }
  capG.computeVertexNormals();
  return new Parts().add(capG, 0xe8b828, [0, 0, 0], [0.24, 0.12, 0.24]).add(G.cyl(1, 1, 24), 0xfff2c0, [0, 0.062, 0], [0.16, 0.012, 0.16]).add(G.cyl(1, 1, 20), 0x2f6fd8, [0, 0.068, 0], [0.1, 0.012, 0.1]).add(G.cyl(1, 1, 16), 0xfff2c0, [0, 0.074, 0], [0.045, 0.012, 0.045]);
}
export function sockParts() {
  const SK = new Parts(), sc = [0xf4f1ea, 0xd8343c, 0xf4f1ea, 0x2f6fd8, 0xf4f1ea, 0xd8343c];
  for (let i = 0; i < 6; i++) SK.add(G.cyl(1, 1, 20), sc[i], [0, 0.02 + i * 0.058, 0], [0.375 - Math.abs(i - 2.5) * 0.012, 0.058, 0.33 - Math.abs(i - 2.5) * 0.01]);
  SK.add(G.sph(), 0xf4f1ea, [0, 0.14, -0.32], [0.12, 0.13, 0.08]).add(G.sph(), 0xd8343c, [0, 0.03, -0.35], [0.09, 0.08, 0.08]);
  return SK;
}
export function thimbleParts() {
  const T = new Parts().add(new THREE.CylinderGeometry(0.11, 0.13, 0.17, 18), 0xc9ced8, [0, 0, 0]).add(G.sph(10, 6), 0xc9ced8, [0, -0.085, 0], [0.11, 0.04, 0.11]);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; T.add(G.sph(5, 4), 0x8a909c, [Math.cos(a) * 0.115, -0.03 + (i % 2) * 0.05, Math.sin(a) * 0.115], [0.014, 0.014, 0.014]); }
  return T;
}
const tubeG = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 10, r, 5, false);
export function needleParts() {
  // a giant sewing needle turned into a sword: chunky shiny blade, gold button crossguard,
  // red thread grip, the needle's eye is the pommel with a thread tassel hanging out
  const SW = new Parts(), steel = 0xd8e0ea, dark = 0x7f8a9c, shine = 0xffffff;
  SW.add(new THREE.CylinderGeometry(0.034, 0.046, 1.05, 8), steel, [0, 0.66, 0]);              // blade (8 sided = facets catch light)
  SW.add(new THREE.ConeGeometry(0.034, 0.34, 8), steel, [0, 1.355, 0]);                       // long sharp tip
  SW.add(G.box(), shine, [0.024, 0.68, 0.03], [0.012, 0.98, 0.008], [0, 0, -0.008]);          // shine stripe
  SW.add(G.box(), shine, [0.012, 1.3, 0.024], [0.008, 0.2, 0.006], [0, 0, -0.06]);
  SW.add(G.box(), dark, [-0.03, 0.66, -0.026], [0.01, 1.0, 0.008]);                           // dark edge
  SW.add(G.box(), dark, [0, 0.62, 0.042], [0.006, 0.7, 0.006]);                               // fuller groove
  // crossguard: a big gold button, flat and wide, 4 holes
  SW.add(G.cyl(1, 1, 20), 0xe8b52a, [0, 0.12, 0], [0.2, 0.05, 0.085]);
  SW.add(G.cyl(1, 1, 20), 0xffd75a, [0, 0.148, 0], [0.17, 0.012, 0.07]);
  SW.add(G.tor(0.18), 0xb8861a, [0, 0.12, 0], [0.2, 0.085, 0.05], [Math.PI / 2, 0, 0]);
  for (const x of [-0.05, 0.05]) for (const z of [-0.022, 0.022]) SW.add(G.cyl(1, 1, 8), 0x6b4a0e, [x, 0.12, z], [0.014, 0.056, 0.014]);
  for (const x of [-0.19, 0.19]) SW.add(G.sph(10, 8), 0xffd75a, [x, 0.12, 0], [0.04, 0.05, 0.04]);
  // grip: red thread wrapped around
  SW.add(G.cyl(1, 1, 10), 0x8a1018, [0, -0.04, 0], [0.04, 0.15, 0.04]);
  for (let i = 0; i < 6; i++) SW.add(G.tor(0.32), i % 2 ? 0xd8222e : 0xb5151f, [0, 0.07 - i * 0.042, 0], [0.047, 0.047, 0.05], [Math.PI / 2 + (i % 2 ? 0.25 : -0.25), 0, 0]);
  // pommel: the needle's eye (a steel loop) with thread pulled through, hanging tassel
  SW.add(G.sph(10, 8), steel, [0, -0.2, 0], [0.05, 0.05, 0.05]);
  SW.add(new THREE.TorusGeometry(1, 0.3, 8, 16), steel, [0, -0.32, 0], [0.06, 0.1, 0.06]);
  SW.add(tubeG([[0, -0.32, 0.02], [0.05, -0.38, 0.03], [0.07, -0.48, 0.02], [0.06, -0.58, 0.0]], 0.014), 0xd8222e);
  SW.add(tubeG([[0, -0.32, -0.02], [-0.04, -0.4, -0.02], [-0.05, -0.5, -0.03], [-0.02, -0.56, -0.03]], 0.012), 0xb5151f);
  return SW;
}
export function nailParts() {
  // a big steel nail turned into a sword: ring-shank blade with a sharp 4-sided tip, a steel washer
  // for the crossguard, black tape grip and the flat nail head as the pommel. Rusty spots.
  const SW = new Parts(), steel = 0xb8c0c8, dark = 0x6a727e, rust = 0x9a4a1e, shine = 0xffffff;
  SW.add(new THREE.CylinderGeometry(0.05, 0.05, 1.12, 10), steel, [0, 0.72, 0]);                // shaft (blade)
  SW.add(new THREE.ConeGeometry(0.05, 0.3, 4), steel, [0, 1.43, 0], [1, 1, 1], [0, Math.PI / 4, 0]); // 4-sided point
  for (let i = 0; i < 7; i++) SW.add(G.tor(0.22), dark, [0, 0.24 + i * 0.05, 0], [0.056, 0.056, 0.03], [Math.PI / 2, 0, 0]); // ring shank grip rings
  SW.add(G.box(), shine, [0.034, 0.8, 0.03], [0.012, 0.9, 0.008]);                              // shine stripe
  for (const [y, a] of [[0.95, 0.4], [1.12, 2.1], [0.66, 3.6], [1.26, 5]]) SW.add(G.sph(8, 6), rust, [Math.cos(a) * 0.045, y, Math.sin(a) * 0.045], [0.03, 0.05, 0.03]); // rust spots
  SW.add(new THREE.TorusGeometry(1, 0.32, 8, 20), 0xa8b0b8, [0, 0.14, 0], [0.16, 0.16, 0.1], [Math.PI / 2, 0, 0]); // washer crossguard
  SW.add(G.cyl(1, 1, 20), 0x8a929c, [0, 0.14, 0], [0.13, 0.022, 0.13]);
  SW.add(G.cyl(1, 1, 10), 0x1a1a1e, [0, -0.04, 0], [0.058, 0.17, 0.058]);                         // tape grip
  for (let i = 0; i < 5; i++) SW.add(G.tor(0.3), 0x2a2a30, [0, 0.08 - i * 0.05, 0], [0.062, 0.062, 0.05], [Math.PI / 2 + (i % 2 ? 0.3 : -0.3), 0, 0]);
  SW.add(G.cyl(1, 1, 20), steel, [0, -0.25, 0], [0.13, 0.04, 0.13]);                             // nail head pommel
  SW.add(G.cyl(1, 1, 20), dark, [0, -0.275, 0], [0.11, 0.012, 0.11]);
  return SW;
}
export function itemMesh(kind) { // a pickup (or the sword stuck in the web)
  const P = kind === 'cap' ? capParts() : kind === 'sock' ? sockParts() : kind === 'thimble' ? thimbleParts() : kind === 'nail' ? nailParts() : needleParts();
  const m = P.build(VC_TOON(), outlineMat(0.012)); m.castShadow = true; return m;
}

// =====================================================================================
// BUGS (detailed cartoon: googly eyes that jiggle, shiny shells, angry brows)
// =====================================================================================
function googly(b, P, x, y, z, r, white = 0xffffff) {
  P.add(G.sph(12, 10), white, [x, y, z], [r, r, r * 0.8]);
  b.pp.add(G.sph(8, 6), 0x111111, [x + r * 0.15, y - r * 0.2, z + r * 0.62], [r * 0.5, r * 0.5, r * 0.35]);
  b.pp.add(G.sph(6, 4), 0xffffff, [x + r * 0.3, y - r * 0.02, z + r * 0.86], [r * 0.13, r * 0.13, r * 0.06]);
  b.eyeR = Math.max(b.eyeR || 0, r);
}
function shine(P, x, y, z, sx, sy, sz, rot) { P.add(G.sph(8, 6), 0xfff6ee, [x, y, z], [sx, sy, sz], rot || [0, 0, 0]); }
function brows(P, x, y, z, w, ang, col = 0x111111) { for (const s of [1, -1]) P.add(G.box(), col, [s * x, y, z], [w, w * 0.3, w * 0.32], [0.25, 0, -s * ang]); }
// see-through wings with veins
let wingTex = null;
function wingMat() {
  if (!wingTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = 'rgba(210,235,255,0.45)'; x.beginPath(); x.ellipse(64, 64, 62, 62, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(40,40,60,0.85)'; x.lineWidth = 4; x.stroke();
    x.lineWidth = 2; x.strokeStyle = 'rgba(60,60,90,0.6)';
    for (const [a, b] of [[0.2, 0.5], [-0.2, 0.3], [0.5, 0.8], [-0.5, -0.1]]) { x.beginPath(); x.moveTo(64, 120); x.quadraticCurveTo(64 + a * 60, 64, 64 + b * 60, 8); x.stroke(); }
    x.beginPath(); x.moveTo(20, 60); x.quadraticCurveTo(64, 40, 108, 62); x.stroke();
    wingTex = new THREE.CanvasTexture(c); wingTex.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshBasicMaterial({ map: wingTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
}
const _wingGeo = new THREE.CircleGeometry(1, 18);
export class Bug {
  constructor(kind) {
    this.kind = kind; this.mat = VC_TOON(); this.ol = outlineMat(0.02); this.pp = new Parts(); this.thin = new Parts();
    this.root = new THREE.Group(); this.body = piv(this.root, 0, 0, 0); this.legs = []; this.wings = []; this.extra = {};
    this.seed = Math.random() * 10; this.jx = this.jy = this.jvx = this.jvy = 0; this.ph = Math.random() * 6;
  }
  leg(x, y, z, s, reach, up, down, color, r) {
    const p = piv(this.body, x, y, z);
    const P = new Parts();
    cylBetween(P, [0, 0, 0], [s * reach * 0.5, up, 0], r, color);
    cylBetween(P, [s * reach * 0.5, up, 0], [s * reach, -down, 0], r * 0.8, color, r * 0.55);
    // little leg spikes (detail)
    P.add(G.cone(5), color, [s * reach * 0.72, up * 0.4, 0], [r * 0.6, r * 2.6, r * 0.6], [0, 0, s * 0.9]);
    const m = P.build(this.mat); p.add(m); this.legs.push({ p, s, i: this.legs.length }); return p;
  }
  wing(x, y, z, s, len, wid, back = 0.5) {
    const p = piv(this.body, x, y, z);
    const m = new THREE.Mesh(_wingGeo, wingMat()); m.rotation.x = -Math.PI / 2; m.scale.set(wid, len, 1);
    m.position.set(s * wid * 0.85, 0, -len * 0.75); m.rotation.z = -s * back; m.renderOrder = 2;
    p.add(m); this.wings.push({ p, s }); return p;
  }
  finish(P, shadowR) {
    this.bodyMesh = P.build(this.mat, this.ol); this.body.add(this.bodyMesh);
    if (this.pp.list.length) { this.pupils = this.pp.build(this.mat); this.body.add(this.pupils); }
    if (this.thin.list.length) this.body.add(this.thinMesh = this.thin.build(this.mat));
    this.root.add(this.shadow = blobShadow(shadowR));
  }
  update(dt, st) {
    const fr = st.frozen, h = st.hurt > 0 ? st.hurt : 0, mv = fr ? 0 : st.move;
    if (!fr) this.ph += dt * (4 + mv * 18);
    if (!this.fly) for (const L of this.legs) {
      const off = (L.i % 2) ? Math.PI : 0;
      L.p.rotation.set(0, Math.sin(this.ph + off + (L.s > 0 ? 0 : Math.PI)) * 0.4 * (0.25 + mv), Math.max(0, Math.sin(this.ph + off)) * 0.25 * mv * L.s);
    } else for (const L of this.legs) L.p.rotation.set(0.5 + Math.sin(st.t * 3 + L.i) * 0.15, 0, -L.s * 0.3);
    for (const Wg of this.wings) Wg.p.rotation.z = fr || st.ko ? Wg.s * 0.1 : Wg.s * (Math.sin(st.t * 70 + Wg.s) * 0.55 + 0.15);
    this.body.position.y = (this.fly ? 0 : Math.abs(Math.sin(this.ph * 2)) * 0.03 * mv) + (st.atk || 0) * 0.12;
    if (this.hop && !st.ko) { const hp = Math.abs(Math.sin(this.ph * 0.35)); this.body.position.y += hp * 0.55 * mv; for (const k of ['jump1', 'jump-1']) this.extra[k].rotation.x = -0.5 + hp * 0.9 * mv; }
    if (this.moth && !st.ko && !fr) { this.body.position.x = Math.sin(st.t * 4.3 + this.seed) * 0.35; this.body.position.y += Math.sin(st.t * 6.1 + this.seed) * 0.25; this.body.rotation.z = Math.sin(st.t * 4.3 + this.seed) * 0.35; }
    this.body.rotation.set(-(st.atk || 0) * 0.35 + (this.fly ? mv * 0.25 : 0), 0, 0);
    if (st.dazed && !st.ko) { this.body.rotation.y = Math.sin(st.t * 5) * 0.35; this.body.rotation.z = Math.sin(st.t * 3.3) * 0.18; }
    if (st.ko) { this.body.rotation.set(0, 0, Math.PI); this.body.position.y = this.koY || 0.35; for (const L of this.legs) L.p.rotation.z = Math.sin(st.t * 20 + L.i) * 0.4 * (st.twitch ?? 1); }
    // squash when hit
    this.body.scale.set(1 + 0.18 * h, 1 - 0.22 * h, 1 + 0.18 * h);
    if (st.flat) this.body.scale.set(1.35, Math.max(0.12, 1 - st.flat), 1.35);
    // googly pupils jiggle (springy)
    if (this.pupils) {
      const kick = (mv * 25 + h * 220 + (st.atk || 0) * 40) * dt;
      this.jvx += (-this.jx * 260 - this.jvx * 7) * dt + (Math.random() - 0.5) * kick; this.jvy += (-this.jy * 260 - this.jvy * 7) * dt + (Math.random() - 0.5) * kick;
      this.jx += this.jvx * dt; this.jy += this.jvy * dt;
      const L = (this.eyeR || 0.07) * 0.28; this.jx = clamp(this.jx, -L, L); this.jy = clamp(this.jy, -L, L);
      this.pupils.position.set(this.jx, this.jy, 0);
    }
    const w = st.warn || 0, tn = st.tint || [0, 0, 0];
    this.mat.emissive.setRGB(h * 2.4 + w * 0.9 + tn[0], h * 0.5 + tn[1], h * 0.5 + tn[2]);
  }
}
export function makeAnt() {
  const b = new Bug('ant'), c = 0xa8341a, d = 0x4a120a, P = new Parts();
  P.add(G.sph(), c, [0, 0.32, 0.38], [0.2, 0.18, 0.2]).add(G.sph(), d, [0, 0.3, 0.12], [0.11, 0.1, 0.15]).add(G.sph(), d, [0, 0.31, -0.04], [0.06, 0.06, 0.06])
    .add(G.sph(), c, [0, 0.36, -0.28], [0.24, 0.22, 0.3]);
  for (const z of [-0.17, -0.31]) P.add(G.tor(0.12), d, [0, 0.36, z], [0.225, 0.205, 0.2]);
  shine(P, 0.08, 0.52, -0.24, 0.07, 0.03, 0.1, [0, 0, -0.3]); shine(P, 0.07, 0.45, 0.43, 0.05, 0.025, 0.05);
  googly(b, P, 0.09, 0.4, 0.52, 0.075); googly(b, P, -0.09, 0.4, 0.52, 0.075);
  brows(b.thin, 0.085, 0.49, 0.56, 0.08, 0.45);
  for (const s of [1, -1]) { cylBetween(b.thin, [s * 0.06, 0.45, 0.5], [s * 0.12, 0.62, 0.56], 0.015, d); cylBetween(b.thin, [s * 0.12, 0.62, 0.56], [s * 0.22, 0.7, 0.8], 0.012, d); b.thin.add(G.sph(), d, [s * 0.22, 0.7, 0.8], [0.032, 0.032, 0.032]); }
  P.add(G.cone(6), 0x5a1a0a, [0.05, 0.25, 0.56], [0.03, 0.09, 0.03], [1.2, 0, 0.4]).add(G.cone(6), 0x5a1a0a, [-0.05, 0.25, 0.56], [0.03, 0.09, 0.03], [1.2, 0, -0.4]);
  b.finish(P, 0.5);
  for (const s of [1, -1]) for (const z of [0.2, 0.1, 0.0]) b.leg(s * 0.06, 0.3, z, s, 0.42, 0.12, 0.3, d, 0.022);
  return b;
}
export function makeRoach() {
  const b = new Bug('roach'), c = 0x6b3a1c, d = 0x3e2010, w = 0x8a4f26, P = new Parts();
  P.add(G.sph(), c, [0, 0.22, 0], [0.26, 0.12, 0.45]).add(G.sph(), w, [0.1, 0.28, -0.08], [0.16, 0.06, 0.42], [0, -0.08, 0]).add(G.sph(), w, [-0.1, 0.28, -0.08], [0.16, 0.06, 0.42], [0, 0.08, 0])
    .add(G.box(), d, [0, 0.335, -0.06], [0.015, 0.012, 0.7])
    .add(G.sph(), 0xb07a48, [0, 0.27, 0.32], [0.22, 0.07, 0.14]).add(G.sph(), d, [0, 0.31, 0.32], [0.1, 0.03, 0.07])
    .add(G.sph(), d, [0, 0.24, 0.44], [0.16, 0.1, 0.12]);
  shine(P, 0.12, 0.34, -0.1, 0.05, 0.02, 0.22, [0, -0.1, 0]); shine(P, -0.08, 0.34, 0.0, 0.04, 0.018, 0.14, [0, 0.1, 0]);
  googly(b, P, 0.08, 0.3, 0.5, 0.07); googly(b, P, -0.08, 0.3, 0.5, 0.07);
  brows(b.thin, 0.08, 0.385, 0.54, 0.075, 0.5);
  cylBetween(b.thin, [0.05, 0.28, 0.52], [0.35, 0.4, 1.25], 0.01, d, 0.006); cylBetween(b.thin, [-0.05, 0.28, 0.52], [-0.35, 0.4, 1.25], 0.01, d, 0.006);
  cylBetween(b.thin, [0.06, 0.2, -0.42], [0.14, 0.26, -0.62], 0.012, d); cylBetween(b.thin, [-0.06, 0.2, -0.42], [-0.14, 0.26, -0.62], 0.012, d);
  b.finish(P, 0.6);
  for (const s of [1, -1]) for (const z of [0.22, 0.02, -0.2]) b.leg(s * 0.12, 0.2, z, s, 0.5, 0.1, 0.2, d, 0.022);
  return b;
}
export function makeSpider(queen) {
  const b = new Bug(queen ? 'queen' : 'spider');
  const c = queen ? 0x3a1f4a : 0x2b2230, d = queen ? 0x24122e : 0x1b1520, P = new Parts();
  P.add(G.sph(), c, [0, 0.55, -0.45], [0.48, 0.42, 0.55]).add(G.sph(), d, [0, 0.45, 0.12], [0.26, 0.22, 0.28]);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = 0.42; P.add(G.cone(4), d, [Math.cos(a) * r * 0.95, 0.55 + Math.sin(a) * 0.3, -0.45 - Math.abs(Math.sin(a * 1.3)) * 0.25], [0.025, 0.1, 0.025], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 1.1]); }
  shine(P, 0.15, 0.85, -0.35, 0.12, 0.05, 0.16, [0.3, 0, -0.4]); shine(P, 0.07, 0.6, 0.2, 0.06, 0.03, 0.06);
  if (queen) {
    P.add(G.cone(4), 0xe3203a, [0, 0.98, -0.5], [0.12, 0.16, 0.1], [0, 0, 0]).add(G.cone(4), 0xe3203a, [0, 0.82, -0.5], [0.12, 0.16, 0.1], [Math.PI, 0, 0]);
    P.add(G.cyl(1, 1, 12), 0xffc824, [0, 0.72, 0.15], [0.18, 0.1, 0.18]);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; P.add(G.cone(6), 0xffd84a, [Math.sin(a) * 0.15, 0.84, 0.15 + Math.cos(a) * 0.15], [0.05, 0.14, 0.05]); }
    P.add(G.sph(), 0xff2a4a, [0, 0.79, 0.15], [0.04, 0.04, 0.04]);
  } else {
    P.add(G.sph(), 0xc23aff, [0, 0.8, -0.45], [0.18, 0.08, 0.22]);
    for (const s of [1, -1]) P.add(G.sph(), 0x8a2ad0, [s * 0.22, 0.7, -0.55], [0.07, 0.05, 0.09]);
  }
  googly(b, P, 0.1, 0.55, 0.34, 0.09); googly(b, P, -0.1, 0.55, 0.34, 0.09);
  brows(b.thin, 0.1, 0.66, 0.38, 0.1, 0.5);
  for (const s of [1, -1]) { P.add(G.sph(6, 4), 0xff3030, [s * 0.05, 0.64, 0.33], [0.025, 0.025, 0.025]); P.add(G.sph(6, 4), 0xff3030, [s * 0.17, 0.62, 0.28], [0.025, 0.025, 0.025]); }
  if (queen) for (const s of [1, -1]) P.add(G.box(), 0x111111, [s * 0.1, 0.66, 0.42], [0.08, 0.015, 0.01], [0, 0, s * -0.4]);
  P.add(G.cone(6), 0xeeeeee, [0.05, 0.3, 0.37], [0.03, 0.1, 0.03], [Math.PI, 0, 0]).add(G.cone(6), 0xeeeeee, [-0.05, 0.3, 0.37], [0.03, 0.1, 0.03], [Math.PI, 0, 0]);
  b.finish(P, 0.9);
  for (const s of [1, -1]) for (const z of [0.25, 0.12, -0.02, -0.15]) b.leg(s * 0.12, 0.48, z, s, 0.95, 0.42, 0.5, d, 0.03);
  for (const L of b.legs) L.p.rotation.y = 0;
  b.legBase = b.legs.map((L, i) => (i % 4 - 1.5) * 0.35 * -L.s);
  const up = b.update.bind(b);
  b.update = (dt, st) => {
    up(dt, st); b.legs.forEach((L, i) => L.p.rotation.y += b.legBase[i]);
    // KO: legs curl up (classic dead spider). Rearing: front legs up.
    if (st.ko) b.legs.forEach(L => { L.p.rotation.z = L.s * 1.1; });
    else if (st.rear) b.legs.forEach((L, i) => { if (i % 4 === 0) L.p.rotation.z = -L.s * 1.2 * st.rear; });
    if (st.crouch) b.body.position.y -= 0.2 * st.crouch;
  };
  return b;
}
export function makeBeetle() {
  const b = new Bug('beetle'), c = 0x2a9a5a, d = 0x10301f, P = new Parts();
  P.add(G.sph(), c, [0.13, 0.42, -0.1], [0.24, 0.26, 0.52], [0, 0, -0.08]).add(G.sph(), c, [-0.13, 0.42, -0.1], [0.24, 0.26, 0.52], [0, 0, 0.08])
    .add(G.box(), d, [0, 0.66, -0.12], [0.02, 0.03, 0.9])
    .add(G.sph(), 0x45c07a, [0.13, 0.55, -0.05], [0.12, 0.08, 0.3]).add(G.sph(), 0x45c07a, [-0.13, 0.55, -0.05], [0.12, 0.08, 0.3])
    .add(G.sph(), d, [0, 0.38, 0.42], [0.22, 0.17, 0.18]);
  for (const [x, z] of [[0.22, -0.3], [-0.2, -0.36], [0.24, 0.1], [-0.25, 0.05], [0.12, -0.5], [-0.1, -0.52]]) P.add(G.sph(6, 4), 0x16583a, [x, 0.5 + (Math.abs(z) < 0.2 ? 0.04 : 0), z], [0.06, 0.05, 0.07]);
  shine(P, 0.16, 0.66, -0.05, 0.06, 0.03, 0.2); shine(P, -0.1, 0.66, -0.2, 0.04, 0.02, 0.12);
  cylBetween(P, [0, 0.42, 0.55], [0, 0.78, 0.85], 0.06, d, 0.025);
  P.add(G.cone(6), d, [0, 0.7, 0.68], [0.04, 0.1, 0.04], [0.3, 0, 0]);
  googly(b, P, 0.11, 0.45, 0.55, 0.075); googly(b, P, -0.11, 0.45, 0.55, 0.075);
  brows(b.thin, 0.1, 0.54, 0.6, 0.08, 0.5);
  b.finish(P, 0.75);
  for (const s of [1, -1]) for (const z of [0.3, 0.05, -0.25]) b.leg(s * 0.18, 0.35, z, s, 0.55, 0.12, 0.3, d, 0.035);
  return b;
}
// WASP (flies, dives with its stinger). guard = the big nest guard
export function makeWasp(guard) {
  const b = new Bug(guard ? 'wguard' : 'wasp'); b.fly = true;
  const y = guard ? 0xff9a1a : 0xffc61a, k = 0x1a1410, P = new Parts();
  P.add(G.sph(), y, [0, 0.02, 0.42], [0.16, 0.15, 0.14]).add(G.sph(), 0xffe27a, [0, -0.05, 0.5], [0.1, 0.08, 0.07])
    .add(G.sph(), k, [0, 0.02, 0.18], [0.15, 0.14, 0.17]).add(G.sph(), y, [0.07, 0.1, 0.2], [0.05, 0.03, 0.06]).add(G.sph(), y, [-0.07, 0.1, 0.2], [0.05, 0.03, 0.06])
    .add(G.sph(), k, [0, -0.01, 0.0], [0.05, 0.05, 0.06]);
  const rings = [[-0.12, 0.17, y], [-0.23, 0.19, k], [-0.34, 0.18, y], [-0.44, 0.15, k], [-0.52, 0.11, y], [-0.59, 0.07, k]];
  for (const [z, r, col] of rings) P.add(G.sph(), col, [0, -0.04 + z * 0.25, z], [r, r * 0.92, 0.075]);
  P.add(G.cone(8), 0x22181a, [0, -0.2, -0.7], [guard ? 0.045 : 0.028, guard ? 0.28 : 0.17, guard ? 0.045 : 0.028], [-Math.PI / 2 - 0.35, 0, 0]);
  shine(P, 0.06, 0.12, -0.25, 0.05, 0.03, 0.08); shine(P, 0.06, 0.13, 0.45, 0.04, 0.025, 0.04);
  googly(b, P, 0.075, 0.07, 0.52, 0.07); googly(b, P, -0.075, 0.07, 0.52, 0.07);
  brows(b.thin, 0.075, 0.15, 0.56, 0.075, 0.55);
  for (const s of [1, -1]) { cylBetween(b.thin, [s * 0.05, 0.12, 0.5], [s * 0.1, 0.28, 0.55], 0.012, k); cylBetween(b.thin, [s * 0.1, 0.28, 0.55], [s * 0.2, 0.3, 0.72], 0.01, k); }
  P.add(G.cone(5), 0xd07010, [0.04, -0.1, 0.55], [0.025, 0.07, 0.025], [1.4, 0, 0.5]).add(G.cone(5), 0xd07010, [-0.04, -0.1, 0.55], [0.025, 0.07, 0.025], [1.4, 0, -0.5]);
  if (guard) for (const s of [1, -1]) P.add(G.cone(5), k, [s * 0.1, 0.15, 0.15], [0.03, 0.12, 0.03], [0, 0, -s * 0.5]);
  b.finish(P, 0.5);
  for (const s of [1, -1]) for (const z of [0.25, 0.17, 0.09]) b.leg(s * 0.06, -0.05, z, s, 0.28, 0.0, 0.22, z > 0.2 ? y : k, 0.016);
  for (const s of [1, -1]) { b.wing(s * 0.06, 0.13, 0.22, s, 0.36, 0.13, 0.45); b.wing(s * 0.06, 0.11, 0.14, s, 0.24, 0.09, 0.7); }
  return b;
}
export function makeMosquito() {
  const b = new Bug('mosquito'); b.fly = true;
  const c = 0x4a4038, l = 0xe8e2d8, P = new Parts();
  P.add(G.sph(), c, [0, 0, 0.32], [0.1, 0.1, 0.1]).add(G.sph(), c, [0, 0.02, 0.12], [0.11, 0.1, 0.13]);
  for (let i = 0; i < 5; i++) P.add(G.sph(), i % 2 ? l : c, [0, -0.02 - i * 0.025, -0.08 - i * 0.1], [0.08 - i * 0.008, 0.07 - i * 0.007, 0.06]);
  cylBetween(b.thin, [0, -0.03, 0.4], [0, -0.16, 0.78], 0.012, 0x221a18, 0.005);
  googly(b, P, 0.055, 0.05, 0.38, 0.06); googly(b, P, -0.055, 0.05, 0.38, 0.06);
  brows(b.thin, 0.055, 0.12, 0.42, 0.06, 0.4);
  for (const s of [1, -1]) cylBetween(b.thin, [s * 0.04, 0.08, 0.4], [s * 0.14, 0.2, 0.55], 0.008, c);
  b.finish(P, 0.4);
  for (const s of [1, -1]) for (const z of [0.18, 0.12, 0.06]) b.leg(s * 0.05, -0.04, z, s, 0.55, 0.05, 0.45, c, 0.009);
  for (const s of [1, -1]) b.wing(s * 0.04, 0.1, 0.16, s, 0.36, 0.08, 0.35);
  return b;
}
export function makeFly() {
  const b = new Bug('fly'); b.fly = true;
  const c = 0x1c2230, g = 0x2f6a4a, P = new Parts();
  P.add(G.sph(), c, [0, 0, 0.2], [0.16, 0.15, 0.17]).add(G.sph(), g, [0, -0.02, -0.12], [0.17, 0.14, 0.2]).add(G.sph(), c, [0, 0, 0.38], [0.13, 0.12, 0.1]);
  shine(P, 0.07, 0.11, -0.12, 0.06, 0.03, 0.1); shine(P, 0.05, 0.13, 0.22, 0.05, 0.025, 0.06);
  for (let i = 0; i < 10; i++) b.thin.add(G.cone(4), 0x0a0a10, [Math.cos(i) * 0.12, 0.13, 0.2 + Math.sin(i) * 0.1], [0.008, 0.05, 0.008], [Math.sin(i) * 0.4, 0, Math.cos(i) * 0.4]);
  googly(b, P, 0.085, 0.06, 0.42, 0.075, 0xff5a4a); googly(b, P, -0.085, 0.06, 0.42, 0.075, 0xff5a4a);
  b.finish(P, 0.35);
  for (const s of [1, -1]) for (const z of [0.25, 0.18, 0.11]) b.leg(s * 0.06, -0.08, z, s, 0.22, 0.0, 0.16, c, 0.014);
  for (const s of [1, -1]) b.wing(s * 0.07, 0.13, 0.2, s, 0.3, 0.13, 0.55);
  return b;
}
// MOTH (fuzzy, big dusty wings with eye spots, wobbly flight). Its dust slows you down
let mothTex = null;
function mothWingMat() {
  if (!mothTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const wing = () => { x.beginPath(); x.moveTo(64, 120); x.quadraticCurveTo(2, 78, 12, 12); x.quadraticCurveTo(66, -4, 122, 26); x.quadraticCurveTo(116, 94, 64, 120); x.closePath(); };
    const g = x.createLinearGradient(64, 120, 64, 0); g.addColorStop(0, '#5a4630'); g.addColorStop(0.5, '#8c7552'); g.addColorStop(1, '#6a5438');
    wing(); x.fillStyle = g; x.fill(); x.save(); wing(); x.clip();
    for (let i = 0; i < 220; i++) { x.fillStyle = `rgba(${50 + Math.random() * 70 | 0},${38 + Math.random() * 50 | 0},24,0.4)`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 3); }
    x.strokeStyle = 'rgba(40,28,16,0.55)'; x.lineWidth = 2;
    for (const [a, b] of [[20, 20], [60, 6], [104, 24], [116, 70]]) { x.beginPath(); x.moveTo(64, 118); x.quadraticCurveTo((64 + a) / 2 + 4, (118 + b) / 2, a, b); x.stroke(); }
    x.fillStyle = 'rgba(30,20,12,0.55)'; x.fillRect(0, 30, 128, 5); // dark band
    x.fillStyle = '#2a1a10'; x.beginPath(); x.arc(70, 56, 12, 0, 7); x.fill(); // eye spot
    x.fillStyle = '#d8bc78'; x.beginPath(); x.arc(70, 56, 8, 0, 7); x.fill();
    x.fillStyle = '#1a0e08'; x.beginPath(); x.arc(70, 56, 4.5, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(68, 54, 1.6, 0, 7); x.fill();
    x.restore(); wing(); x.strokeStyle = '#2e2014'; x.lineWidth = 3; x.stroke();
    mothTex = new THREE.CanvasTexture(c); mothTex.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshLambertMaterial({ map: mothTex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide });
}
export function makeMoth() {
  const b = new Bug('moth'); b.fly = true; b.moth = true;
  const c = 0x9a8460, d = 0x5e4a30, P = new Parts();
  P.add(G.sph(), c, [0, 0, 0.18], [0.15, 0.14, 0.16]).add(G.sph(), d, [0, -0.01, -0.1], [0.12, 0.11, 0.26]).add(G.sph(), c, [0, 0.02, 0.34], [0.12, 0.11, 0.1]);
  for (let i = 0; i < 4; i++) P.add(G.tor(0.12), 0x7a6648, [0, -0.01, -0.02 - i * 0.07], [0.1 - i * 0.012, 0.1 - i * 0.012, 0.12]);
  for (let i = 0; i < 14; i++) b.thin.add(G.cone(4), 0xc8b088, [Math.cos(i * 0.9) * 0.13, 0.08 + Math.sin(i * 1.7) * 0.05, 0.2 + Math.sin(i) * 0.06], [0.012, 0.05, 0.012], [Math.sin(i) * 0.6, 0, Math.cos(i) * 0.6]);
  googly(b, P, 0.075, 0.06, 0.4, 0.07, 0x2a1a10); googly(b, P, -0.075, 0.06, 0.4, 0.07, 0x2a1a10);
  brows(b.thin, 0.075, 0.14, 0.44, 0.07, 0.5);
  for (const s of [1, -1]) { // feathery antennae
    const a = [s * 0.05, 0.1, 0.42], m = [s * 0.12, 0.26, 0.5], t = [s * 0.22, 0.34, 0.46];
    cylBetween(b.thin, a, m, 0.01, d); cylBetween(b.thin, m, t, 0.008, d);
    for (let i = 0; i < 6; i++) { const k = i / 6, px = lerp(a[0], t[0], k), py = lerp(a[1], t[1], k) + 0.02, pz = lerp(a[2], t[2], k); b.thin.add(G.box(), d, [px, py, pz], [0.008, 0.05, 0.006], [0, 0, s * 0.8]); }
  }
  b.finish(P, 0.4);
  for (const s of [1, -1]) for (const z of [0.24, 0.18, 0.12]) b.leg(s * 0.06, -0.06, z, s, 0.2, 0.0, 0.14, d, 0.012);
  for (const s of [1, -1]) { const w = b.wing(s * 0.08, 0.08, 0.24, s, 0.42, 0.34, 0.25); w.children[0].material = mothWingMat(); }
  return b;
}
// CRICKET (long jumping back legs, long feelers, it hops at you)
export function makeCricket() {
  const b = new Bug('cricket'); b.hop = true;
  const c = 0x5a3a1e, d = 0x2e1c0e, l = 0x7a5430, P = new Parts();
  P.add(G.sph(), c, [0, 0.3, 0.3], [0.15, 0.16, 0.15]).add(G.sph(), d, [0, 0.3, 0.13], [0.15, 0.13, 0.12]).add(G.sph(), c, [0, 0.3, -0.18], [0.16, 0.14, 0.3]);
  P.add(G.sph(), l, [0.07, 0.38, -0.18], [0.09, 0.05, 0.32], [0, -0.06, 0]).add(G.sph(), l, [-0.07, 0.38, -0.18], [0.09, 0.05, 0.32], [0, 0.06, 0]);
  for (const s of [1, -1]) P.add(G.cone(5), d, [s * 0.05, 0.3, -0.5], [0.015, 0.16, 0.015], [-1.75, 0, 0]);
  shine(P, 0.06, 0.43, -0.2, 0.05, 0.02, 0.12); shine(P, 0.06, 0.42, 0.33, 0.04, 0.02, 0.04);
  googly(b, P, 0.08, 0.38, 0.4, 0.065, 0xffe8b0); googly(b, P, -0.08, 0.38, 0.4, 0.065, 0xffe8b0);
  brows(b.thin, 0.075, 0.46, 0.45, 0.07, 0.4);
  for (const s of [1, -1]) { cylBetween(b.thin, [s * 0.04, 0.4, 0.42], [s * 0.2, 0.62, 0.7], 0.009, d); cylBetween(b.thin, [s * 0.2, 0.62, 0.7], [s * 0.42, 0.5, 1.05], 0.007, d, 0.004); }
  P.add(G.cone(6), d, [0.04, 0.22, 0.43], [0.025, 0.07, 0.025], [1.2, 0, 0.4]).add(G.cone(6), d, [-0.04, 0.22, 0.43], [0.025, 0.07, 0.025], [1.2, 0, -0.4]);
  b.finish(P, 0.45);
  for (const s of [1, -1]) for (const z of [0.3, 0.18]) b.leg(s * 0.07, 0.26, z, s, 0.32, 0.08, 0.24, d, 0.018);
  for (const s of [1, -1]) { // big jumping legs (fat thigh going up and back, thin shin down)
    const p = new THREE.Group(); p.position.set(s * 0.1, 0.3, -0.1); b.body.add(p);
    const Q = new Parts(); cylBetween(Q, [0, 0, 0], [s * 0.12, 0.26, -0.32], 0.05, l, 0.025); cylBetween(Q, [s * 0.12, 0.26, -0.32], [s * 0.16, -0.28, -0.4], 0.02, d, 0.012);
    for (let i = 0; i < 4; i++) Q.add(G.cone(4), d, [s * (0.13 + i * 0.008), 0.1 - i * 0.1, -0.34 - i * 0.015], [0.008, 0.04, 0.008], [0.6, 0, s * 0.9]);
    p.add(Q.build(b.mat)); b.extra['jump' + s] = p;
  }
  return b;
}
// SCORPION (claws snap, tail curls and stabs)
export function makeScorpion() {
  const b = new Bug('scorpion'), c = 0xc0601e, d = 0x4a200c, t = 0xd08a4a, P = new Parts();
  P.add(G.sph(), c, [0, 0.25, 0.25], [0.3, 0.14, 0.3]).add(G.sph(), d, [0, 0.33, 0.27], [0.24, 0.06, 0.22]);
  for (let i = 0; i < 4; i++) { const z = -0.05 - i * 0.15, r = 0.27 - i * 0.025; P.add(G.sph(), c, [0, 0.25, z], [r, 0.13, 0.11]).add(G.sph(), d, [0, 0.32, z], [r * 0.85, 0.05, 0.08]).add(G.sph(), t, [0, 0.16, z], [r * 0.8, 0.06, 0.09]); }
  shine(P, 0.1, 0.38, 0.28, 0.08, 0.025, 0.08); shine(P, -0.08, 0.36, -0.2, 0.06, 0.02, 0.1);
  for (const s of [1, -1]) { cylBetween(P, [s * 0.07, 0.35, 0.4], [s * 0.09, 0.44, 0.42], 0.02, d); }
  googly(b, P, 0.09, 0.47, 0.43, 0.065); googly(b, P, -0.09, 0.47, 0.43, 0.065);
  brows(b.thin, 0.09, 0.545, 0.46, 0.07, 0.5);
  b.finish(P, 0.8);
  // claws
  b.claws = [];
  for (const s of [1, -1]) {
    const sh = piv(b.body, s * 0.22, 0.27, 0.42);
    const A = new Parts(); cylBetween(A, [0, 0, 0], [s * 0.16, 0.04, 0.2], 0.045, c); cylBetween(A, [s * 0.16, 0.04, 0.2], [s * 0.2, 0.02, 0.42], 0.04, c);
    A.add(G.sph(), c, [s * 0.21, 0.02, 0.52], [0.11, 0.08, 0.14]).add(G.cone(6), d, [s * 0.25, 0.02, 0.7], [0.035, 0.17, 0.035], [Math.PI / 2, 0, s * 0.2]);
    shine(A, s * 0.24, 0.08, 0.5, 0.04, 0.02, 0.05);
    sh.add(A.build(b.mat, b.ol));
    const fp = piv(sh, s * 0.15, 0.02, 0.6);
    fp.add(new Parts().add(G.cone(6), d, [0, 0, 0.08], [0.03, 0.17, 0.03], [Math.PI / 2, 0, 0]).build(b.mat, b.ol));
    b.claws.push({ sh, fp, s });
  }
  // tail
  b.tail = []; let par = b.body, pos = [0, 0.3, -0.6];
  for (let i = 0; i < 5; i++) {
    const p = piv(par, ...pos); const r = 0.1 - i * 0.008;
    const TP = new Parts().add(G.sph(), c, [0, 0.07, 0], [r, r, 0.1]).add(G.sph(), d, [0, 0.12, 0], [r * 0.7, r * 0.4, 0.07]);
    if (i === 4) TP.add(G.sph(), 0xe8a020, [0, 0.16, 0.04], [0.09, 0.08, 0.1]).add(G.cone(6), 0x221010, [0, 0.2, 0.15], [0.025, 0.16, 0.025], [1.9, 0, 0]);
    p.add(TP.build(b.mat, b.ol)); b.tail.push(p); par = p; pos = [0, 0.14, 0];
  }
  for (const s of [1, -1]) for (const z of [0.2, 0.06, -0.08, -0.22]) b.leg(s * 0.18, 0.22, z, s, 0.45, 0.14, 0.22, d, 0.022);
  const up = b.update.bind(b);
  b.update = (dt, st) => {
    up(dt, st);
    const a = st.atk || 0, stab = st.stab || 0, pinch = st.pinch || 0;
    b.tail.forEach((p, i) => { p.rotation.x = -0.55 - (i === 0 ? 0.35 : 0) + Math.sin(st.t * 2 + i) * 0.05 - stab * (i < 2 ? -0.35 : 0.25) + a * 0.12; });
    b.claws.forEach((C, i) => { C.sh.rotation.y = C.s * (-0.15 + Math.sin(st.t * 3 + i) * 0.05) - pinch * C.s * 0.3; C.fp.rotation.y = -C.s * (0.2 + Math.abs(Math.sin(st.t * (pinch ? 25 : 4) + i)) * 0.35); });
  };
  return b;
}
// CENTIPEDE (body segments follow the head's trail; knot = finisher)
export function makeCentipede() {
  const b = new Bug('centipede'), c = 0xcc5e1e, d = 0x6a2a0c, P = new Parts();
  P.add(G.sph(), c, [0, 0.22, 0.05], [0.26, 0.17, 0.27]).add(G.sph(), d, [0, 0.33, 0.02], [0.2, 0.05, 0.2]);
  shine(P, 0.08, 0.37, 0.05, 0.06, 0.025, 0.07);
  for (const s of [1, -1]) P.add(G.cone(6), 0x2a120a, [s * 0.11, 0.14, 0.3], [0.035, 0.2, 0.035], [Math.PI / 2, 0, s * 0.6]);
  googly(b, P, 0.1, 0.33, 0.22, 0.08); googly(b, P, -0.1, 0.33, 0.22, 0.08);
  brows(b.thin, 0.1, 0.43, 0.26, 0.085, 0.5);
  for (const s of [1, -1]) { cylBetween(b.thin, [s * 0.07, 0.35, 0.28], [s * 0.25, 0.55, 0.6], 0.014, d); cylBetween(b.thin, [s * 0.25, 0.55, 0.6], [s * 0.42, 0.5, 0.9], 0.011, d); }
  b.finish(P, 0.5);
  for (const s of [1, -1]) b.leg(s * 0.14, 0.18, 0.0, s, 0.5, 0.12, 0.2, d, 0.022);
  const SP = new Parts().add(G.sph(), c, [0, 0.2, 0], [0.24, 0.14, 0.21]).add(G.sph(), d, [0, 0.29, 0], [0.2, 0.05, 0.17]).add(G.sph(), 0xe08a4a, [0, 0.12, 0], [0.18, 0.05, 0.15]);
  shine(SP, 0.07, 0.33, 0.02, 0.05, 0.02, 0.05);
  const segMesh = SP.build(b.mat, b.ol);
  const LP = new Parts(); for (const s of [1, -1]) { cylBetween(LP, [s * 0.15, 0.17, 0], [s * 0.36, 0.28, 0.02], 0.022, d); cylBetween(LP, [s * 0.36, 0.28, 0.02], [s * 0.5, 0.0, 0.04], 0.018, d, 0.012); }
  const legMesh = LP.build(b.mat);
  b.segs = []; b.N = 10; b.gap = 0.34; b.trail = []; b.segWorld = [];
  for (let i = 0; i < b.N; i++) {
    const g = new THREE.Group(), m = segMesh.clone(), l = legMesh.clone(); g.add(m); g.add(l); b.root.add(g);
    const sc = 1 - Math.max(0, i - b.N + 4) * 0.12; g.scale.setScalar(sc);
    if (i === b.N - 1) { const tp = new Parts(); for (const s of [1, -1]) cylBetween(tp, [s * 0.05, 0.2, -0.1], [s * 0.2, 0.25, -0.55], 0.02, d, 0.01); g.add(tp.build(b.mat)); }
    b.segs.push({ g, l }); b.segWorld.push(new THREE.Vector3());
  }
  const up = b.update.bind(b), _v = new THREE.Vector3(), inv = new THREE.Matrix4();
  b.update = (dt, st) => {
    up(dt, st);
    const pos = st.pos, sc = st.sc || 1;
    if (!pos) return;
    const T = b.trail;
    if (!T.length || Math.hypot(T[0].x - pos.x, T[0].z - pos.z) > 0.05 * sc) { T.unshift({ x: pos.x, z: pos.z }); if (T.length > 400) T.pop(); }
    while (T.length < 2) T.push({ x: pos.x - Math.sin(st.face || 0) * 4 * sc, z: pos.z - Math.cos(st.face || 0) * 4 * sc });
    b.root.updateMatrixWorld(); inv.copy(b.root.matrixWorld).invert();
    let ti = 0, acc = 0, prev = { x: pos.x, z: pos.z };
    for (let i = 0; i < b.N; i++) {
      const want = (i + 1) * b.gap * sc;
      let px = prev.x, pz = prev.z;
      while (ti < T.length) { const q = T[ti], dd = Math.hypot(q.x - px, q.z - pz); if (acc + dd >= want) { const k = (want - acc) / Math.max(1e-6, dd); px += (q.x - px) * k; pz += (q.z - pz) * k; acc = want; break; } acc += dd; px = q.x; pz = q.z; ti++; }
      if (ti >= T.length) { const last = T[T.length - 1]; const f = st.face || 0; px = last.x - Math.sin(f) * (want - acc); pz = last.z - Math.cos(f) * (want - acc); }
      prev = { x: px, z: pz };
      b.segWorld[i].set(px, 0, pz);
      const S = b.segs[i];
      _v.set(px, 0, pz).applyMatrix4(inv);
      if (st.knot > 0) { // tied in a knot
        const a = i / b.N * Math.PI * 2;
        const kx = (Math.sin(a) + 2 * Math.sin(2 * a)) * 0.32, kz = (Math.cos(a) - 2 * Math.cos(2 * a)) * 0.32 - 1.0, ky = 0.3 - Math.sin(3 * a) * 0.18;
        _v.set(lerp(_v.x, kx, st.knot), lerp(0, ky + 0.3, st.knot), lerp(_v.z, kz, st.knot));
      }
      S.g.position.copy(_v);
      const nx = (i === 0 ? 0 : b.segs[i - 1].g.position.x) - _v.x, nz = (i === 0 ? 0 : b.segs[i - 1].g.position.z) - _v.z;
      S.g.rotation.set(0, Math.atan2(nx, nz), st.ko ? Math.PI : 0);
      if (st.ko) S.g.position.y = 0.4;
      S.l.rotation.y = st.frozen ? 0 : Math.sin(b.ph * 1.3 - i * 0.9) * 0.45;
      if (st.ko) S.l.rotation.z = Math.sin(st.t * 18 + i) * 0.3 * (st.twitch ?? 1);
      S.g.scale.y = (1 - Math.max(0, i - b.N + 4) * 0.12) * (st.flat ? Math.max(0.15, 1 - st.flat) : 1);
    }
  };
  return b;
}
// THE WASP NEST (hangs under the kitchen table)
export function makeNest() {
  const mat = VC_TOON(), ol = outlineMat(0.03);
  const root = new THREE.Group(), body = piv(root, 0, 0, 0);
  const P = new Parts(), cols = [0xd2c4a6, 0xbcab8a, 0xc8b898, 0xa99878];
  for (let i = 0; i <= 14; i++) {
    const y = i / 14, r = Math.sin(Math.PI * (0.06 + y * 0.9)) * 0.5 * (1 + 0.04 * Math.sin(i * 2.7));
    P.add(G.sph(18, 8), cols[i % 4], [Math.sin(i * 1.7) * 0.02, 0.05 + y * 0.9, Math.cos(i * 1.3) * 0.02], [r * 1.04, 0.075, r]);
  }
  for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 0.2 + (i % 5) * 0.14, r = Math.sin(Math.PI * (0.06 + y * 0.9)) * 0.5; P.add(G.sph(8, 6), 0x8f7e60, [Math.cos(a) * r, y, Math.sin(a) * r], [0.07, 0.04, 0.07]); }
  P.add(G.sph(), 0x2a1c10, [0, 0.06, 0], [0.13, 0.04, 0.13]).add(G.cyl(1, 1, 12), 0x8f7e60, [0, 1.15, 0], [0.06, 0.5, 0.06]);
  const m = P.build(mat, ol); m.castShadow = true; body.add(m);
  return { root, body, mat, update(dt, st) { body.rotation.z = Math.sin(st.t * 30) * 0.08 * st.hurt + Math.sin(st.t * 1.3) * 0.02; body.rotation.x = Math.cos(st.t * 26) * 0.06 * st.hurt; mat.emissive.setRGB(st.hurt * 1.4 + (st.warn || 0) * 0.5, st.hurt * 0.3, 0); } };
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
