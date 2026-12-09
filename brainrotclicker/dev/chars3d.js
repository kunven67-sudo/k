// BRAINROT CLICKER - the 12 brainrots, built in 3D with three.js.
// makeChar(T, id) -> { root, update(t, dt, fz) }  (fz = frenzy speed boost). Every part keeps moving.
const CHARS = [
  { id: 'tung',  name: 'Tung Tung Tung Sahur',      cost: 0,     base: 0.5,   tap: 1,   bg: ['#3a2670', '#0d0a1f'], fx: 'stars' },
  { id: 'tral',  name: 'Tralalero Tralala',         cost: 50,    base: 3,     tap: 2,   bg: ['#3ec0ff', '#ffe7a8'], fx: 'bubbles' },
  { id: 'bomb',  name: 'Bombardiro Crocodilo',      cost: 500,   base: 20,    tap: 3,   bg: ['#5d9cff', '#dff1ff'], fx: 'clouds' },
  { id: 'ball',  name: 'Ballerina Cappuccina',      cost: 4e3,   base: 120,   tap: 5,   bg: ['#7a2266', '#1a0820'], fx: 'sparkle' },
  { id: 'brr',   name: 'Brr Brr Patapim',           cost: 3e4,   base: 700,   tap: 8,   bg: ['#2f8a3e', '#0b2a13'], fx: 'leaves' },
  { id: 'liri',  name: 'Lirili Larila',             cost: 2.5e5, base: 4e3,   tap: 12,  bg: ['#ffc062', '#ff5f3c'], fx: 'sand' },
  { id: 'chimp', name: 'Chimpanzini Bananini',      cost: 2e6,   base: 2.5e4, tap: 18,  bg: ['#ffe066', '#ff8a1c'], fx: 'leaves' },
  { id: 'capp',  name: 'Cappuccino Assassino',      cost: 1.8e7, base: 1.5e5, tap: 27,  bg: ['#45203a', '#07050b'], fx: 'petals' },
  { id: 'goose', name: 'Bombombini Gusini',         cost: 1.5e8, base: 9e5,   tap: 40,  bg: ['#7cc0ff', '#ffffff'], fx: 'clouds' },
  { id: 'trip',  name: 'Trippi Troppi',             cost: 1.2e9, base: 5.5e6, tap: 60,  bg: ['#1f8fbf', '#03263f'], fx: 'bubbles' },
  { id: 'bone',  name: 'Boneca Ambalabu',           cost: 1e10,  base: 3.5e7, tap: 90,  bg: ['#7cbc5c', '#1b3d0e'], fx: 'leaves' },
  { id: 'vaca',  name: 'La Vaca Saturno Saturnita', cost: 1e11,  base: 2.2e8, tap: 135, bg: ['#2a1060', '#000000'], fx: 'stars' },
];

function makeChar(T, id) {
  const V = (x, y, z = 0) => new T.Vector3(x, y, z);
  const V2 = (x, y) => new T.Vector2(x, y);
  const MC = makeChar._mats || (makeChar._mats = {});
  const mat = (c, r = 0.5, m = 0, extra) => {
    const k = c + '|' + r + '|' + m + (extra ? JSON.stringify(Object.keys(extra)) + (extra.key || '') : '');
    if (!extra && MC[k]) return MC[k];
    const ex = Object.assign({}, extra || {}); delete ex.key;
    const o = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, ex));
    if (!extra) MC[k] = o;
    return o;
  };
  const add = (parent, geo, m, p, r, s) => {
    const o = new T.Mesh(geo, m);
    if (p) o.position.set(p[0], p[1], p[2] || 0);
    if (r) o.rotation.set(r[0], r[1], r[2] || 0);
    if (s) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(s[0], s[1], s[2]);
    parent.add(o); return o;
  };
  const grp = (parent, p, r) => { const g = new T.Group(); if (p) g.position.set(p[0], p[1], p[2] || 0); if (r) g.rotation.set(r[0], r[1], r[2] || 0); parent.add(g); return g; };
  const sph = (r, ws = 32, hs = 24) => new T.SphereGeometry(r, ws, hs);
  const tube = (pts, r, seg = 32, rs = 12) => new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, rs, false);
  const capAt = (parent, a, b, r, m) => { // capsule from point a to point b
    const d = b.clone().sub(a), L = d.length();
    const o = add(parent, new T.CapsuleGeometry(r, Math.max(0.001, L), 8, 16), m);
    o.position.copy(a.clone().add(b).multiplyScalar(0.5));
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o;
  };
  const lathe = (pts, seg = 48) => new T.LatheGeometry(pts.map(p => V2(p[0], p[1])), seg);
  const extr = (pts, depth, bev = 0.02) => {
    const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -depth / 2); return g;
  };
  const tex = (w, h, draw, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
  };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const W = mat('#ffffff', 0.25), BLK = mat('#16101a', 0.4), DARKRED = mat('#5a0f1e', 0.6);
  const blinks = [];
  const eye = (parent, x, y, z, r, ry = 0, look = 0) => {
    const g = grp(parent, [x, y, z], [0, ry, 0]);
    add(g, sph(r), W);
    add(g, sph(r * 0.48, 20, 16), BLK, [look * r * 0.3, 0, r * 0.72]);
    add(g, sph(r * 0.14, 10, 8), mat('#ffffff', 0.1, 0, { emissive: '#ffffff', emissiveIntensity: 0.8 }), [look * r * 0.3 - r * 0.18, r * 0.2, r * 1.08]);
    blinks.push(g); return g;
  };
  const shoe = (parent, x, y, z, col, ry = 0) => {
    const g = grp(parent, [x, y, z], [0, ry, 0]);
    add(g, new T.CapsuleGeometry(0.075, 0.12, 6, 16), mat(col, 0.45), [0, 0.06, 0.04], [Math.PI / 2, 0, 0], [1, 1, 0.9]);
    add(g, new T.BoxGeometry(0.17, 0.035, 0.3), mat('#f4f4f4', 0.6), [0, 0.015, 0.04]);
    add(g, new T.TorusGeometry(0.06, 0.012, 6, 16, Math.PI), mat('#ffffff', 0.4), [0.075, 0.07, 0.04], [0, Math.PI / 2, 0]);
    return g;
  };
  const skin = mat('#f2c39b', 0.55);

  const root = new T.Group();   // squash + placement (done by game)
  const body = grp(root);        // character's own animation
  let update = () => {};

  if (id === 'tung') {
    const bark = tex(256, 512, (g, w, h) => {
      g.fillStyle = '#b8783e'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { const x = rnd() * w; g.strokeStyle = rnd() < .5 ? 'rgba(110,60,20,.45)' : 'rgba(240,190,130,.3)'; g.lineWidth = 2 + rnd() * 5; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * 0.02 + i) * 6, y); g.stroke(); }
      g.fillStyle = 'rgba(80,40,15,.7)'; g.beginPath(); g.ellipse(60, 380, 10, 18, 0, 0, 7); g.fill();
    });
    const rings = tex(256, 256, (g, w) => {
      const gr = g.createRadialGradient(128, 128, 5, 128, 128, 128); gr.addColorStop(0, '#f6d7a2'); gr.addColorStop(1, '#cf9858'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
      g.strokeStyle = 'rgba(150,90,40,.6)'; for (let r = 12; r < 128; r += 11) { g.lineWidth = 2; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
      g.fillStyle = '#8a5426'; g.fillRect(0, 0, 0, 0);
    });
    const woodM = new T.MeshStandardMaterial({ map: bark, roughness: 0.8 }), topM = new T.MeshStandardMaterial({ map: rings, roughness: 0.7 });
    add(body, new T.CylinderGeometry(0.46, 0.49, 1.55, 48), [woodM, topM, topM], [0, 1.15, 0]);
    add(body, new T.TorusGeometry(0.455, 0.035, 10, 48), mat('#9a6331', 0.8), [0, 1.925, 0], [Math.PI / 2, 0, 0]);
    eye(body, -0.17, 1.47, 0.39, 0.14, -0.2, 0.3); eye(body, 0.17, 1.47, 0.39, 0.14, 0.2, -0.3);
    add(body, new T.BoxGeometry(0.26, 0.06, 0.06), BLK, [-0.17, 1.67, 0.45], [0, 0, -0.38]);
    add(body, new T.BoxGeometry(0.26, 0.06, 0.06), BLK, [0.17, 1.67, 0.45], [0, 0, 0.38]);
    const mouth = new T.Shape(); mouth.moveTo(-0.22, 0); mouth.quadraticCurveTo(0, -0.26, 0.22, 0); mouth.quadraticCurveTo(0, -0.08, -0.22, 0);
    add(body, new T.ExtrudeGeometry(mouth, { depth: 0.05, bevelEnabled: false }), DARKRED, [0, 1.22, 0.42]);
    for (let i = -3; i <= 3; i++) add(body, new T.ConeGeometry(0.025, 0.06, 6), W, [i * 0.055, 1.19 - Math.abs(i) * 0.012 * Math.abs(i) * 0.3, 0.47], [Math.PI, 0, 0]);
    const armM = mat('#a86d38', 0.7);
    const la = grp(body, [-0.47, 1.3, 0]);
    add(la, tube([V(0, 0), V(-0.18, -0.25, 0.05), V(-0.16, -0.55, 0.12)], 0.045), armM);
    add(la, sph(0.075), armM, [-0.16, -0.57, 0.12]);
    const ra = grp(body, [0.47, 1.3, 0]);
    add(ra, tube([V(0, 0), V(0.2, -0.22, 0.08), V(0.2, -0.45, 0.2)], 0.045), armM);
    const hand = grp(ra, [0.2, -0.47, 0.2]);
    add(hand, sph(0.08), armM);
    const bat = add(hand, lathe([[0, -0.08], [0.035, -0.08], [0.04, -0.03], [0.03, 0.1], [0.042, 0.45], [0.07, 0.8], [0.08, 0.98], [0.06, 1.05], [0, 1.07]], 32), mat('#e9c88d', 0.45), [0, 0, 0], [0.25, 0, -0.55]);
    const lg = mat('#8d5a2a', 0.8);
    for (const s of [-1, 1]) { capAt(body, V(s * 0.18, 0.42), V(s * 0.2, 0.1), 0.05, lg); add(body, sph(0.12), mat('#5a3a1e', 0.8), [s * 0.21, 0.05, 0.06], null, [1, 0.45, 1.4]); }
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      ra.rotation.z = 0.15 + Math.sin(t * 3.2 * sp) * 0.45; ra.rotation.x = Math.sin(t * 3.2 * sp + 1) * 0.25;
      la.rotation.z = -0.1 + Math.sin(t * 2.1) * 0.15;
      body.position.y = Math.abs(Math.sin(t * 3.2 * sp)) * 0.06; body.rotation.z = Math.sin(t * 1.6) * 0.04; body.rotation.y = Math.sin(t * 0.9) * 0.18;
    };
  }

  else if (id === 'tral') {
    const sk = grp(body, [0, 1.0, 0], [0, -0.5, 0]);
    const g = lathe([[0, -1.12], [0.1, -0.95], [0.22, -0.62], [0.36, -0.2], [0.42, 0.15], [0.4, 0.45], [0.32, 0.72], [0.18, 0.93], [0.04, 1.03], [0, 1.04]], 48);
    g.rotateZ(-Math.PI / 2); g.scale(1, 1, 0.85);
    const pos = g.attributes.position, col = [];
    const top = new T.Color('#2f7fe0'), bot = new T.Color('#f4f8ff'), c = new T.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); c.copy(bot).lerp(top, Math.min(1, Math.max(0, (y + 0.12) / 0.2))); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const sharkM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }), finM = mat('#2f7fe0', 0.3);
    add(sk, g, sharkM);
    add(sk, extr([[-0.2, 0], [0.22, 0], [0.02, 0.48], [-0.08, 0.3]], 0.05), finM, [0, 0.32, 0]);
    const tail = grp(sk, [-1.0, 0, 0]);
    add(tail, extr([[0.05, 0], [-0.35, 0.5], [-0.2, 0.08], [-0.3, -0.35]], 0.05), finM);
    for (const s of [-1, 1]) { const f = add(sk, extr([[0, 0], [0.22, 0], [-0.08, -0.35]], 0.04), finM, [0.25, -0.2, s * 0.3], [s * 0.9, 0, 0]); }
    eye(sk, 0.62, 0.13, 0.25, 0.085, 0.6); eye(sk, 0.62, 0.13, -0.25, 0.085, Math.PI - 0.6);
    for (const s of [-1, 1]) {
      add(sk, tube([V(0.52, -0.1, s * 0.24), V(0.72, -0.15, s * 0.18), V(0.92, -0.08, s * 0.08)], 0.022, 16, 8), DARKRED);
      for (let i = 0; i < 6; i++) add(sk, new T.ConeGeometry(0.018, 0.05, 5), W, [0.56 + i * 0.065, -0.1 - Math.sin(i / 5 * 3) * 0.04, s * (0.24 - i * 0.03)], [Math.PI, 0, 0]);
      for (let i = 0; i < 3; i++) add(sk, new T.BoxGeometry(0.015, 0.16, 0.01), mat('#174a8a', 0.5), [0.3 + i * 0.06, 0.02, s * 0.355], [0, s * 0.3, 0]);
    }
    const hips = [];
    [-0.42, 0.02, 0.45].forEach((x, i) => {
      const h = grp(sk, [x, -0.3, 0]); hips.push(h);
      capAt(h, V(0, 0), V(0, -0.55), 0.07, skin);
      shoe(h, 0.03, -0.72, 0, '#2a76ff', Math.PI / 2);
    });
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      hips.forEach((h, i) => h.rotation.z = Math.sin(t * 7 * sp + i * 2.1) * 0.45);
      tail.rotation.y = Math.sin(t * 5 * sp) * 0.35;
      sk.position.y = 1.0 + Math.abs(Math.sin(t * 7 * sp)) * 0.05;
      sk.rotation.y = -0.5 + Math.sin(t * 0.8) * 0.15; sk.rotation.z = Math.sin(t * 7 * sp) * 0.03;
    };
  }

  else if (id === 'bomb') {
    const pl = grp(body, [0, 1.1, 0], [0.15, -0.55, 0]);
    const croc = mat('#5f9a35', 0.55), crocD = mat('#3d6e22', 0.6), metal = mat('#7d8a6c', 0.45, 0.3);
    const fg = lathe([[0, -1.1], [0.1, -1.0], [0.2, -0.6], [0.3, -0.15], [0.33, 0.25], [0.3, 0.5], [0.24, 0.62]], 40); fg.rotateZ(-Math.PI / 2);
    add(pl, fg, croc);
    for (let i = 0; i < 7; i++) add(pl, new T.ConeGeometry(0.05, 0.1, 5), crocD, [-0.75 + i * 0.2, 0.3 - Math.abs(i - 3) * 0.015, 0]);
    const head = grp(pl, [0.62, 0.02, 0]);
    add(head, new T.CapsuleGeometry(0.16, 0.5, 8, 16), croc, [0.32, 0.05, 0], [0, 0, Math.PI / 2], [1, 1, 1.25]);
    const jaw = grp(head, [0.05, -0.08, 0]);
    add(jaw, new T.CapsuleGeometry(0.12, 0.5, 8, 16), crocD, [0.3, -0.04, 0], [0, 0, Math.PI / 2], [1, 0.8, 1.3]);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      add(head, new T.ConeGeometry(0.025, 0.07, 5), W, [0.1 + i * 0.1, -0.08, s * 0.16], [Math.PI, 0, 0]);
      add(jaw, new T.ConeGeometry(0.022, 0.06, 5), W, [0.12 + i * 0.1, 0.02, s * 0.13]);
    }
    add(head, sph(0.03), BLK, [0.66, 0.12, 0.07]); add(head, sph(0.03), BLK, [0.66, 0.12, -0.07]);
    for (const s of [-1, 1]) { add(head, sph(0.11), croc, [0.02, 0.18, s * 0.12]); eye(head, 0.06, 0.22, s * 0.15, 0.075, s * 0.9); }
    const roundel = (p, r) => { add(p, new T.CylinderGeometry(0.13, 0.13, 0.012, 32), mat('#d62f2f', 0.5), [0, 0.03, 0]); add(p, new T.CylinderGeometry(0.085, 0.085, 0.016, 32), W, [0, 0.032, 0]); add(p, new T.CylinderGeometry(0.045, 0.045, 0.02, 32), mat('#1f9d3f', 0.5), [0, 0.034, 0]); };
    const props = [];
    for (const s of [-1, 1]) {
      const wg = add(pl, extr([[0.25, 0], [-0.15, 0], [-0.3, 1.3], [0.0, 1.3]], 0.04, 0.015), metal, [0, -0.05, 0], [s * Math.PI / 2, 0, 0]);
      if (s === 1) wg.scale.y = 1; else wg.scale.y = 1;
      const rp = grp(pl, [-0.1, -0.02, s * 0.95]); roundel(rp);
      const eng = grp(pl, [0.15, -0.1, s * 0.55]);
      add(eng, new T.CylinderGeometry(0.1, 0.12, 0.4, 24), mat('#56604c', 0.4, 0.4), [0, 0, 0], [0, 0, Math.PI / 2]);
      add(eng, new T.ConeGeometry(0.06, 0.1, 16), mat('#cccccc', 0.3, 0.8), [0.25, 0, 0], [0, 0, -Math.PI / 2]);
      const pr = grp(eng, [0.24, 0, 0]); props.push(pr);
      for (let k = 0; k < 3; k++) add(pr, new T.BoxGeometry(0.02, 0.36, 0.05), mat('#2b2b2b', 0.5), [0, 0, 0], [k * 2.09, 0, 0]).geometry.translate(0, 0.17, 0);
      const bm = grp(pl, [-0.15, -0.3, s * 0.3]);
      add(bm, new T.CapsuleGeometry(0.07, 0.25, 6, 16), mat('#4c535c', 0.4, 0.5), [0, 0, 0], [0, 0, Math.PI / 2]);
      add(bm, new T.BoxGeometry(0.08, 0.14, 0.01), mat('#4c535c', 0.4, 0.5), [-0.2, 0, 0]);
      add(bm, new T.CylinderGeometry(0.072, 0.072, 0.03, 16), mat('#d33', 0.5), [0.05, 0, 0], [0, 0, Math.PI / 2]);
    }
    add(pl, extr([[0.1, 0], [-0.2, 0], [-0.25, 0.45], [-0.1, 0.45]], 0.035), metal, [-0.9, 0.15, 0]);
    for (const s of [-1, 1]) add(pl, extr([[0.1, 0], [-0.15, 0], [-0.2, 0.4], [-0.05, 0.4]], 0.03), metal, [-0.88, 0.05, 0], [s * Math.PI / 2, 0, 0]);
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      props.forEach(p => p.rotation.x += dt * 40 * sp);
      pl.position.y = 1.1 + Math.sin(t * 2) * 0.08; pl.rotation.x = 0.15 + Math.sin(t * 1.3) * 0.12; pl.rotation.z = Math.sin(t * 2) * 0.05;
      pl.rotation.y = -0.55 + Math.sin(t * 0.7) * 0.15; jaw.rotation.z = -Math.abs(Math.sin(t * 3 * sp)) * 0.25;
    };
  }

  else if (id === 'ball') {
    const spin = grp(body);
    const cup = mat('#fbfaf7', 0.18), pink = mat('#ff7cc3', 0.45), tutuA = mat('#ffc4e6', 0.6, 0, { side: T.DoubleSide, key: 'tA' }), tutuB = mat('#ff9fd2', 0.6, 0, { side: T.DoubleSide, key: 'tB' });
    const head = grp(spin, [0, 1.5, 0]); head.scale.setScalar(1.35);
    add(head, lathe([[0, 0], [0.27, 0], [0.31, 0.04], [0.42, 0.55], [0.44, 0.6], [0.41, 0.61], [0.4, 0.56]]), cup);
    const foam = tex(256, 256, (g, w) => {
      const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#e9c193'); gr.addColorStop(.7, '#b07440'); gr.addColorStop(1, '#6b3d1c'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
      g.fillStyle = '#fff5e8'; g.beginPath(); g.moveTo(128, 175); g.bezierCurveTo(60, 120, 80, 70, 128, 105); g.bezierCurveTo(176, 70, 196, 120, 128, 175); g.fill();
    });
    add(head, new T.CircleGeometry(0.405, 48), new T.MeshStandardMaterial({ map: foam, roughness: 0.6 }), [0, 0.555, 0], [-Math.PI / 2, 0, 0]);
    add(head, new T.TorusGeometry(0.14, 0.035, 12, 32, Math.PI * 1.25), cup, [0.42, 0.3, 0], [0, 0, -Math.PI * 0.62]);
    const lid = mat('#2a1a1a', 0.5);
    for (const s of [-1, 1]) {
      add(head, tube([V(s * 0.2, 0.33, 0.36), V(s * 0.13, 0.29, 0.4), V(s * 0.06, 0.33, 0.39)], 0.014, 12, 6), lid);
      add(head, sph(0.06), mat('#ff8fb8', 0.6, 0, { transparent: true, opacity: 0.6, key: 'blush' }), [s * 0.24, 0.22, 0.32], null, [1, 0.6, 0.3]);
    }
    add(head, tube([V(-0.06, 0.18, 0.39), V(0, 0.14, 0.4), V(0.06, 0.18, 0.39)], 0.016, 12, 6), mat('#c4304f', 0.5));
    add(spin, new T.CylinderGeometry(0.07, 0.08, 0.12, 16), skin, [0, 1.48, 0]);
    add(spin, new T.CapsuleGeometry(0.19, 0.2, 8, 16), pink, [0, 1.28, 0], null, [1, 1, 0.8]);
    const ruff = (rt, rb, h, m, ph) => { const g = new T.CylinderGeometry(rt, rb, h, 64, 1, true); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getY(i) < 0) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) + Math.sin(a * 14 + ph) * 0.03); } } g.computeVertexNormals(); return g; };
    const tutu = grp(spin, [0, 1.15, 0]);
    add(tutu, ruff(0.2, 0.75, 0.16, 0, 0), tutuA); add(tutu, ruff(0.19, 0.6, 0.12, 0, 1), tutuB, [0, 0.05, 0]);
    for (const s of [-1, 1]) {
      add(spin, tube([V(s * 0.17, 1.4), V(s * 0.45, 1.5, 0.08), V(s * 0.72, 1.72, 0.1), V(s * 0.9, 2.0, 0.06)], 0.06), skin);
      add(spin, sph(0.085), skin, [s * 0.9, 2.02, 0.06]);
    }
    capAt(spin, V(0.08, 1.12), V(0.08, 0.14), 0.075, skin);
    add(spin, new T.ConeGeometry(0.085, 0.2, 16), pink, [0.08, 0.06, 0], [Math.PI, 0, 0]);
    add(spin, new T.TorusGeometry(0.075, 0.015, 6, 16), pink, [0.08, 0.3, 0], [Math.PI / 2, 0, 0]);
    const knee = grp(spin, [-0.07, 1.12, 0]);
    capAt(knee, V(0, 0), V(-0.36, -0.36, 0.08), 0.075, skin);
    capAt(knee, V(-0.36, -0.36, 0.08), V(0.08, -0.5, 0.08), 0.07, skin);
    add(knee, sph(0.09), pink, [0.1, -0.5, 0.08], null, [1.2, 0.8, 0.8]);
    update = (t, dt, fz) => {
      const cyc = (t * (1 + fz)) % 3.2, k = Math.min(1, cyc / 1.1), e = k < 1 ? k * k * (3 - 2 * k) : 1;
      spin.rotation.y = e * Math.PI * 2 + Math.sin(t * 1.3) * 0.15;
      tutu.scale.set(1 + Math.sin(t * 8) * 0.03, 1 + Math.sin(t * 8 + 1) * 0.08, 1 + Math.sin(t * 8) * 0.03);
      spin.position.y = Math.sin(t * 2.2) * 0.04 + (k < 1 ? Math.sin(k * Math.PI) * 0.12 : 0);
      knee.rotation.z = Math.sin(t * 2.2) * 0.08; head.rotation.z = Math.sin(t * 1.7) * 0.08;
    };
  }

  else if (id === 'brr') {
    const bark = tex(256, 512, (g, w, h) => {
      g.fillStyle = '#7a4f2a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { const x = rnd() * w; g.strokeStyle = rnd() < .6 ? 'rgba(50,28,10,.55)' : 'rgba(170,120,70,.35)'; g.lineWidth = 3 + rnd() * 6; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 24) g.lineTo(x + Math.sin(y * .03 + i * 3) * 8, y); g.stroke(); }
    });
    const barkM = new T.MeshStandardMaterial({ map: bark, roughness: 0.9 });
    add(body, new T.CylinderGeometry(0.36, 0.42, 1.1, 40), barkM, [0, 0.95, 0]);
    const can = grp(body, [0, 1.62, 0]);
    const leafC = ['#4caf3c', '#3d9a33', '#5cc24a', '#2f8a2a'];
    [[0, 0.18, 0, 0.44], [-0.38, 0, 0.02, 0.34], [0.38, 0, 0.02, 0.34], [-0.22, 0.38, -0.05, 0.32], [0.22, 0.38, -0.05, 0.32], [0, 0.02, 0.28, 0.3], [0, 0.12, -0.32, 0.36], [-0.3, 0.2, 0.2, 0.26], [0.3, 0.2, 0.2, 0.26]]
      .forEach((p, i) => add(can, new T.IcosahedronGeometry(p[3], 2), mat(leafC[i % 4], 0.75, 0, { flatShading: true, key: 'lf' + i }), [p[0], p[1], p[2]]));
    eye(body, -0.14, 1.22, 0.33, 0.1, -0.2); eye(body, 0.14, 1.22, 0.33, 0.1, 0.2);
    add(body, new T.CapsuleGeometry(0.07, 0.2, 8, 16), mat('#d89a66', 0.55), [0, 1.08, 0.42], [1.1, 0, 0]);
    add(body, tube([V(-0.15, 0.88, 0.37), V(0, 0.82, 0.41), V(0.15, 0.88, 0.37)], 0.022, 12, 6), DARKRED);
    const arm = mat('#6b4526', 0.85), arms = [];
    for (const s of [-1, 1]) {
      const a = grp(body, [s * 0.38, 1.12, 0]); arms.push(a);
      add(a, tube([V(0, 0), V(s * 0.22, -0.12, 0.05), V(s * 0.38, -0.38, 0.1)], 0.05), arm);
      for (const d of [[0.1, -0.1], [0.02, -0.14], [-0.06, -0.1]]) add(a, tube([V(s * 0.38, -0.38, 0.1), V(s * (0.42 + d[0]), -0.38 + d[1], 0.12)], 0.02, 6, 6), arm);
    }
    const feet = [];
    for (const s of [-1, 1]) {
      capAt(body, V(s * 0.16, 0.42), V(s * 0.2, 0.15), 0.07, arm);
      const f = grp(body, [s * 0.22, 0.08, 0.1]); feet.push(f);
      add(f, sph(0.2), mat('#f0b48a', 0.6), [0, 0, 0.06], null, [1.05, 0.45, 1.6]);
      for (let k = 0; k < 5; k++) add(f, sph(0.045 - k * 0.004), mat('#f0b48a', 0.6), [(-0.12 + k * 0.06) * -s, 0.04, 0.36 - Math.abs(k - 1) * 0.02]);
    }
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      feet.forEach((f, i) => { const v = Math.sin(t * 5 * sp + i * Math.PI); f.position.y = 0.08 + Math.max(0, v) * 0.16; f.rotation.x = -Math.max(0, v) * 0.3; });
      body.rotation.z = Math.sin(t * 5 * sp) * 0.04; can.rotation.z = Math.sin(t * 3) * 0.06; can.rotation.x = Math.sin(t * 2.3) * 0.05;
      arms.forEach((a, i) => a.rotation.z = Math.sin(t * 2.5 + i) * 0.2);
      body.rotation.y = Math.sin(t * 0.8) * 0.2;
    };
  }

  else if (id === 'liri') {
    const cg = new T.CapsuleGeometry(0.4, 0.45, 12, 48); const p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.07 * Math.cos(a * 9); p.setX(i, x * k); p.setZ(i, z * k); }
    cg.computeVertexNormals();
    const cac = mat('#4fa43f', 0.55);
    add(body, cg, cac, [0, 0.75, 0]);
    for (let i = 0; i < 40; i++) { const a = Math.floor(rnd() * 9) / 9 * Math.PI * 2, y = 0.45 + rnd() * 0.6; const r = 0.43; const c = add(body, new T.ConeGeometry(0.012, 0.08, 4), mat('#fff6c8', 0.4), [Math.cos(a) * r, y, Math.sin(a) * r]); c.lookAt(Math.cos(a) * 2, y, Math.sin(a) * 2); c.rotateX(Math.PI / 2); }
    for (const s of [-1, 1]) {
      add(body, new T.CylinderGeometry(0.11, 0.12, 0.3, 24), cac, [s * 0.18, 0.2, 0]);
      add(body, new T.BoxGeometry(0.26, 0.04, 0.36), mat('#8b5a2b', 0.7), [s * 0.19, 0.02, 0.03]);
      add(body, new T.TorusGeometry(0.12, 0.02, 6, 16, Math.PI), mat('#8b5a2b', 0.7), [s * 0.19, 0.04, 0.08], [0, 0, 0]);
    }
    const head = grp(body, [0, 1.45, 0]);
    const grey = mat('#a9a9b8', 0.55), pinkE = mat('#e8a8b4', 0.6);
    add(head, sph(0.42), grey);
    const ears = [];
    for (const s of [-1, 1]) {
      const e = grp(head, [s * 0.36, 0.02, -0.05]); ears.push(e);
      add(e, sph(0.36), grey, [s * 0.18, 0, 0], null, [0.75, 1, 0.22]);
      add(e, sph(0.27), pinkE, [s * 0.18, 0, 0.06], null, [0.75, 1, 0.12]);
      add(head, new T.ConeGeometry(0.035, 0.22, 12), W, [s * 0.15, -0.22, 0.32], [1.9, 0, -s * 0.3]);
    }
    eye(head, -0.15, 0.1, 0.35, 0.08, -0.3); eye(head, 0.15, 0.1, 0.35, 0.08, 0.3);
    add(head, new T.BoxGeometry(0.16, 0.04, 0.04), BLK, [-0.15, 0.22, 0.38], [0, 0, -0.3]);
    add(head, new T.BoxGeometry(0.16, 0.04, 0.04), BLK, [0.15, 0.22, 0.38], [0, 0, 0.3]);
    const trunk = []; const N = 16;
    for (let i = 0; i < N; i++) trunk.push(add(head, sph(0.13 - i * 0.0045, 16, 12), grey));
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), w = Math.sin(t * 3 * sp - u * 3) * 0.25 * u;
        trunk[i].position.set(Math.sin(w * 2) * 0.25 * u + w * 0.3, -0.05 - u * 0.55 + Math.max(0, u - 0.75) * 1.2, 0.36 + u * 0.18);
      }
      ears.forEach((e, i) => e.rotation.y = (i ? -1 : 1) * Math.sin(t * 4 * sp) * 0.35);
      body.position.y = Math.abs(Math.sin(t * 2.5 * sp)) * 0.05; head.rotation.z = Math.sin(t * 1.5) * 0.08; body.rotation.y = Math.sin(t * 0.7) * 0.2;
    };
  }

  else if (id === 'chimp') {
    const ban = mat('#f7d23e', 0.45), banIn = mat('#fff3c4', 0.7), fur = mat('#6b3f22', 0.8), face = mat('#e8c4a0', 0.6);
    add(body, lathe([[0, 0.05], [0.1, 0.08], [0.26, 0.22], [0.36, 0.5], [0.38, 0.78], [0.36, 0.9]]), ban);
    add(body, new T.CylinderGeometry(0.34, 0.3, 0.3, 40, 1, true), mat('#fff3c4', 0.7, 0, { side: T.BackSide, key: 'in' }), [0, 0.76, 0]);
    add(body, new T.CylinderGeometry(0.04, 0.06, 0.12, 12), mat('#5a3a12', 0.8), [0, 0.02, 0]);
    const peels = [];
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3 + Math.PI / 3;
      const pv = grp(body, [Math.sin(a) * 0.36, 0.88, Math.cos(a) * 0.36], [0, a, 0]); peels.push(pv);
      const g = sph(0.2, 24, 16); g.scale(0.85, 1.6, 0.18); g.translate(0, 0.3, 0.02);
      add(pv, g, mat('#ffe25a', 0.45, 0, { side: T.DoubleSide, key: 'peel' }));
      add(pv, sph(0.05), mat('#6b4a1a', 0.8), [0, 0.6, 0.02], null, [1.4, 0.6, 0.6]);
    }
    const hd = grp(body, [0, 1.2, 0]);
    add(hd, sph(0.4), fur);
    add(hd, sph(0.3), face, [0, -0.02, 0.22], null, [1.05, 0.95, 0.6]);
    add(hd, sph(0.18), face, [0, -0.14, 0.32], null, [1.2, 0.8, 0.8]);
    for (const s of [-1, 1]) { add(hd, sph(0.12), fur, [s * 0.4, 0.02, 0]); add(hd, sph(0.07), face, [s * 0.43, 0.02, 0.04]); add(hd, sph(0.022), BLK, [s * 0.04, -0.09, 0.46]); }
    eye(hd, -0.12, 0.08, 0.36, 0.08, -0.2); eye(hd, 0.12, 0.08, 0.36, 0.08, 0.2);
    add(hd, tube([V(-0.13, -0.2, 0.4), V(0, -0.27, 0.44), V(0.13, -0.2, 0.4)], 0.03, 16, 8), DARKRED);
    add(hd, new T.BoxGeometry(0.18, 0.03, 0.02), W, [0, -0.21, 0.43]);
    for (const s of [-1, 1]) { capAt(body, V(s * 0.3, 1.0, 0.05), V(s * 0.36, 0.86, 0.12), 0.06, fur); add(body, sph(0.075), face, [s * 0.37, 0.86, 0.14]); }
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      hd.position.y = 1.2 + Math.sin(t * 2.6 * sp) * 0.07; hd.rotation.z = Math.sin(t * 1.9 * sp) * 0.15; hd.rotation.y = Math.sin(t * 0.9) * 0.3;
      peels.forEach((p, i) => p.rotation.x = 2.1 + Math.sin(t * 3 * sp + i * 2) * 0.2);
      body.rotation.y = Math.sin(t * 0.6) * 0.2;
    };
  }

  else if (id === 'capp') {
    const cup = mat('#fbfaf7', 0.18);
    const c = grp(body, [0, 0.42, 0]);
    add(c, lathe([[0, 0], [0.29, 0], [0.33, 0.04], [0.45, 1.05], [0.47, 1.1], [0.44, 1.11], [0.43, 1.06]]), cup);
    const foam = tex(256, 256, (g, w) => { const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#e9c193'); gr.addColorStop(1, '#6b3d1c'); g.fillStyle = gr; g.fillRect(0, 0, w, w); g.strokeStyle = '#fff5e8'; g.lineWidth = 10; g.beginPath(); for (let a = 0; a < 12; a += .1) g.lineTo(128 + Math.cos(a) * a * 8, 128 + Math.sin(a) * a * 8); g.stroke(); });
    add(c, new T.CircleGeometry(0.43, 48), new T.MeshStandardMaterial({ map: foam, roughness: 0.6 }), [0, 1.06, 0], [-Math.PI / 2, 0, 0]);
    add(c, new T.TorusGeometry(0.15, 0.035, 12, 32, Math.PI * 1.25), cup, [0.43, 0.55, 0], [0, 0, -Math.PI * 0.62]);
    const band = mat('#24232b', 0.85, 0, { side: T.DoubleSide, key: 'band' });
    add(c, new T.CylinderGeometry(0.43, 0.42, 0.2, 48, 1, true), band, [0, 0.78, 0]);
    const tails = [];
    for (let i = 0; i < 2; i++) {
      const g = new T.PlaneGeometry(0.55, 0.09, 12, 1); g.translate(-0.275, 0, 0);
      const m = add(c, g, band, [-0.3, 0.8 - i * 0.07, -0.3], [0, -0.7 - i * 0.2, 0]); tails.push(m);
      m.userData.base = Float32Array.from(g.attributes.position.array);
    }
    for (const s of [-1, 1]) {
      add(c, sph(0.08), W, [s * 0.15, 0.79, 0.4], [0, 0, s * 0.35], [1.2, 0.4, 0.4]);
      add(c, sph(0.025), mat('#ff1a1a', 0.3, 0, { emissive: '#ff0000', emissiveIntensity: 1.2, key: 'red' }), [s * 0.15, 0.785, 0.43]);
    }
    add(c, tube([V(-0.08, 0.5, 0.38), V(0, 0.54, 0.4), V(0.08, 0.5, 0.38)], 0.018, 12, 6), DARKRED);
    const steel = mat('#dfe6ef', 0.15, 1), gold = mat('#c9a03a', 0.3, 0.8), wrap = mat('#3a2a6a', 0.7);
    const swords = [];
    for (const s of [-1, 1]) {
      const sw = grp(body, [s * 0.05, 0.95, 0.55], [0, 0, s * 0.75]); swords.push(sw);
      add(sw, extr([[-0.025, 0], [0.025, 0], [0.025, 1.0], [-0.02, 1.15]], 0.008, 0.006), steel, [0, 0.0, 0]);
      add(sw, new T.CylinderGeometry(0.07, 0.07, 0.02, 20), gold, [0, -0.01, 0]);
      add(sw, new T.CylinderGeometry(0.03, 0.03, 0.28, 12), wrap, [0, -0.16, 0]);
      add(sw, sph(0.06), cup, [0, -0.12, 0.02]);
      sw.children.forEach(ch => ch.position.y -= 0.35);
    }
    for (const s of [-1, 1]) { capAt(body, V(s * 0.16, 0.5), V(s * 0.22, 0.12), 0.05, mat('#1e1e26', 0.6)); add(body, sph(0.09), mat('#1e1e26', 0.6), [s * 0.23, 0.05, 0.05], null, [1, 0.5, 1.5]); }
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      tails.forEach((m, j) => { const a = m.geometry.attributes.position, b = m.userData.base; for (let i = 0; i < a.count; i++) { const x = b[i * 3]; a.setZ(i, b[i * 3 + 2] + Math.sin(t * 8 * sp + x * 9 + j) * 0.05 * -x * 2); } a.needsUpdate = true; });
      swords.forEach((sw, i) => sw.rotation.z = (i ? 1 : -1) * (0.75 + Math.sin(t * 3 * sp) * 0.25));
      body.position.y = -Math.abs(Math.sin(t * 3 * sp)) * 0.05; body.rotation.y = Math.sin(t * 0.8) * 0.25; c.rotation.z = Math.sin(t * 1.5) * 0.04;
    };
  }

  else if (id === 'goose') {
    const gs = grp(body, [0, 0.95, 0], [0, -0.5, 0]);
    const wh = mat('#f6f7fb', 0.45), metal = mat('#8d98a6', 0.35, 0.6);
    add(gs, sph(0.5), wh, [0, 0, 0], null, [1.35, 0.72, 0.8]);
    add(gs, new T.ConeGeometry(0.22, 0.45, 20), wh, [-0.72, 0.12, 0], [0, 0, 1.9], [1, 1, 0.5]);
    add(gs, tube([V(0.45, 0.15), V(0.62, 0.55), V(0.68, 0.95)], 0.12), wh);
    const hd = grp(gs, [0.7, 1.05, 0]);
    add(hd, sph(0.22), wh);
    add(hd, new T.ConeGeometry(0.08, 0.3, 16), mat('#ff9a2a', 0.4), [0.3, -0.04, 0], [0, 0, -Math.PI / 2], [1, 1, 0.8]);
    add(hd, new T.TorusGeometry(0.22, 0.03, 8, 32), mat('#5a3a1a', 0.7), [0, 0.04, 0], [Math.PI / 2, 0, 0.1]);
    for (const s of [-1, 1]) {
      add(hd, new T.CylinderGeometry(0.075, 0.075, 0.06, 20), mat('#5a3a1a', 0.6), [0.06, 0.05, s * 0.2], [Math.PI / 2, 0, 0]);
      add(hd, sph(0.065), mat('#7fd3ff', 0.05, 0.2, { transparent: true, opacity: 0.85, key: 'lens' }), [0.06, 0.05, s * 0.23], null, [1, 1, 0.4]);
      add(hd, sph(0.03), BLK, [0.07, 0.05, s * 0.22]);
    }
    const flames = [];
    const flameM = new T.MeshBasicMaterial({ color: '#ffb03a', transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false });
    const flameI = new T.MeshBasicMaterial({ color: '#fff4b0', transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false });
    for (const s of [-1, 1]) {
      add(gs, extr([[0.3, 0], [-0.15, 0], [-0.45, 0.95], [-0.25, 0.95]], 0.035, 0.015), metal, [0, -0.02, 0], [s * Math.PI / 2, 0, 0]);
      const e = grp(gs, [-0.05, -0.32, s * 0.32]);
      add(e, new T.CylinderGeometry(0.1, 0.12, 0.5, 24), mat('#6f7a86', 0.35, 0.6), [0, 0, 0], [0, 0, Math.PI / 2]);
      add(e, new T.CylinderGeometry(0.07, 0.07, 0.02, 20), BLK, [-0.26, 0, 0], [0, 0, Math.PI / 2]);
      const f = grp(e, [-0.27, 0, 0]); flames.push(f);
      add(f, new T.ConeGeometry(0.08, 0.5, 16), flameM, [-0.25, 0, 0], [0, 0, Math.PI / 2]);
      add(f, new T.ConeGeometry(0.045, 0.3, 16), flameI, [-0.15, 0, 0], [0, 0, Math.PI / 2]);
      const rp = grp(gs, [0.05, 0.05, s * 0.4], [s * Math.PI / 2, 0, 0]);
      add(rp, new T.CylinderGeometry(0.1, 0.1, 0.01, 32), mat('#d62f2f', 0.5)); add(rp, new T.CylinderGeometry(0.065, 0.065, 0.014, 32), W); add(rp, new T.CylinderGeometry(0.03, 0.03, 0.018, 32), mat('#1f9d3f', 0.5));
    }
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      flames.forEach((f, i) => { const k = 0.8 + Math.random() * 0.4 + fz * 0.4; f.scale.set(k, 1, 1); });
      gs.position.y = 0.95 + Math.sin(t * 2.2) * 0.08; gs.rotation.x = Math.sin(t * 1.4) * 0.1; gs.rotation.y = -0.5 + Math.sin(t * 0.7) * 0.15;
      hd.rotation.z = Math.sin(t * 3 * sp) * 0.15; hd.rotation.y = Math.sin(t * 1.3) * 0.2;
    };
  }

  else if (id === 'trip') {
    const sh = mat('#ff8a5c', 0.3), shD = mat('#ff6a4a', 0.35);
    const tr = grp(body, [0, 0, 0], [0, -0.35, 0]);
    const segs = [], legs = [];
    const R = [0.34, 0.32, 0.29, 0.25, 0.2, 0.15];
    const segG = grp(tr);
    R.forEach((r, i) => { const m = add(segG, sph(r), i % 2 ? sh : shD, [0, 0, 0], null, [1, 0.95, 1.05]); segs.push(m); });
    const fan = grp(segG);
    for (let k = -1; k <= 1; k++) add(fan, sph(0.2), shD, [-0.14, 0, k * 0.1], [0, k * 0.5, 0], [1, 0.25, 0.5]);
    for (let i = 0; i < 6; i++) { const l = add(tr, new T.CylinderGeometry(0.018, 0.012, 0.25, 6), mat('#ff9a7a', 0.5), [0.35 - i * 0.12, 0.2, 0.15]); legs.push(l); }
    const hd = grp(tr, [0.5, 1.3, 0.1]); hd.scale.setScalar(1.35);
    const tab = tex(256, 128, (g, w, h) => { g.fillStyle = '#f0a04e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8601c'; g.lineWidth = 9; for (let i = 0; i < 9; i++) { g.beginPath(); const x = 20 + i * 28; g.moveTo(x, 0); g.quadraticCurveTo(x + 10, 25, x, 45); g.stroke(); } g.fillStyle = '#fff1dc'; g.fillRect(0, 90, w, 38); });
    add(hd, sph(0.36), new T.MeshStandardMaterial({ map: tab, roughness: 0.75 }), [0, 0, 0], [0, -Math.PI / 2, 0]);
    add(hd, sph(0.2), mat('#fff1dc', 0.75), [0, -0.13, 0.22], null, [1.2, 0.8, 0.8]);
    for (const s of [-1, 1]) {
      add(hd, new T.ConeGeometry(0.13, 0.25, 4), mat('#f0a04e', 0.7), [s * 0.22, 0.32, 0], [0, Math.PI / 4, s * -0.35]);
      add(hd, new T.ConeGeometry(0.07, 0.15, 4), mat('#ffb3c1', 0.7), [s * 0.215, 0.31, 0.05], [0, Math.PI / 4, s * -0.35]);
      add(hd, sph(0.085), mat('#9cff6a', 0.15), [s * 0.13, 0.06, 0.29]);
      add(hd, sph(0.05), BLK, [s * 0.13, 0.06, 0.355], null, [0.35, 1.3, 0.5]);
      add(hd, sph(0.016), mat('#fff', 0.1, 0, { emissive: '#fff', key: 'hl' }), [s * 0.13 - 0.03, 0.1, 0.37]);
      for (const k of [-1, 1]) add(hd, new T.CylinderGeometry(0.006, 0.006, 0.35, 4), mat('#ffffff', 0.4), [s * 0.28, -0.1 + k * 0.03, 0.26], [0, 0, Math.PI / 2 + s * k * 0.15]);
    }
    add(hd, new T.ConeGeometry(0.035, 0.05, 3), mat('#ff7aa2', 0.4), [0, -0.06, 0.38], [Math.PI / 2 + Math.PI, 0, 0]);
    add(hd, tube([V(-0.07, -0.13, 0.36), V(-0.035, -0.16, 0.38), V(0, -0.12, 0.38), V(0.035, -0.16, 0.38), V(0.07, -0.13, 0.36)], 0.01, 16, 6), BLK);
    const ants = grp(hd, [0, 0.25, 0.1]);
    for (const s of [-1, 1]) add(ants, tube([V(s * 0.05, 0, 0), V(s * 0.25, 0.45, 0.1), V(s * 0.7, 0.65, -0.1)], 0.014, 20, 6), mat('#ff8a5c', 0.4));
    update = (t, dt, fz) => {
      const sp = 1 + fz, curl = 0.9 + Math.sin(t * 2 * sp) * 0.25;
      let x = 0.25, y = 1.0, a = Math.PI * 0.95;
      segs.forEach((m, i) => { m.position.set(x, y, 0); x += Math.cos(a) * R[i] * 1.15; y += Math.sin(a) * R[i] * 1.15; a += curl * 0.5; });
      fan.position.set(x + 0.08, y, 0); fan.rotation.z = a + Math.PI;
      legs.forEach((l, i) => { const m = segs[Math.min(i, 5)]; l.position.set(m.position.x, m.position.y - R[Math.min(i, 5)] * 0.85, 0.12); l.rotation.z = Math.sin(t * 12 * sp + i) * 0.5; });
      ants.rotation.z = Math.sin(t * 3) * 0.12; ants.rotation.x = Math.sin(t * 2.3) * 0.15;
      hd.rotation.z = Math.sin(t * 1.8) * 0.1; tr.position.y = Math.abs(Math.sin(t * 2 * sp)) * 0.04; tr.rotation.y = -0.35 + Math.sin(t * 0.7) * 0.2;
    };
  }

  else if (id === 'bone') {
    const tire = grp(body, [0, 0.82, 0]);
    add(tire, new T.TorusGeometry(0.4, 0.2, 24, 56), mat('#1d1d22', 0.9));
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; add(tire, new T.BoxGeometry(0.07, 0.06, 0.38), mat('#2a2a30', 0.95), [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0], [0, 0, a]); }
    add(tire, new T.CylinderGeometry(0.26, 0.26, 0.24, 32), mat('#b8bcc6', 0.25, 0.85), [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(tire, new T.CylinderGeometry(0.03, 0.03, 0.27, 10), mat('#6b6f7a', 0.3, 0.8), [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0], [Math.PI / 2, 0, 0]); }
    add(tire, new T.CylinderGeometry(0.07, 0.07, 0.28, 16), mat('#555', 0.3, 0.8), [0, 0, 0], [Math.PI / 2, 0, 0]);
    const hd = grp(body, [0, 1.6, 0]);
    const frog = mat('#62b844', 0.35), frogL = mat('#d8f0a8', 0.5);
    add(hd, sph(0.48), frog, [0, 0, 0], null, [1.25, 0.78, 1]);
    add(hd, sph(0.4), frogL, [0, -0.12, 0.12], null, [1.25, 0.55, 0.9]);
    for (const s of [-1, 1]) { add(hd, sph(0.17), frog, [s * 0.26, 0.32, 0.12]); eye(hd, s * 0.26, 0.36, 0.2, 0.12, s * 0.15); add(hd, sph(0.08), mat('#ff8fb8', 0.6, 0, { transparent: true, opacity: 0.6, key: 'bl' }), [s * 0.4, -0.02, 0.36], null, [1, 0.6, 0.3]); add(hd, sph(0.025), BLK, [s * 0.06, 0.1, 0.47]); }
    add(hd, tube([V(-0.4, -0.02, 0.34), V(-0.2, -0.17, 0.46), V(0, -0.2, 0.48), V(0.2, -0.17, 0.46), V(0.4, -0.02, 0.34)], 0.03, 24, 8), DARKRED);
    const hips = [];
    for (const s of [-1, 1]) {
      const h = grp(body, [s * 0.16, 0.42, 0]); hips.push(h);
      capAt(h, V(0, 0), V(0, -0.3), 0.065, skin);
      shoe(h, 0, -0.42, 0.02, '#e02a2a');
    }
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      tire.rotation.z -= dt * 3 * sp;
      hips.forEach((h, i) => { h.rotation.x = Math.sin(t * 8 * sp + i * Math.PI) * 0.5; });
      body.position.y = Math.abs(Math.sin(t * 8 * sp)) * 0.04;
      hd.rotation.z = Math.sin(t * 2) * 0.08; hd.position.y = 1.6 + Math.sin(t * 4 * sp) * 0.03; body.rotation.y = Math.sin(t * 0.7) * 0.25;
    };
  }

  else if (id === 'vaca') {
    const spots = tex(512, 256, (g, w, h) => { g.fillStyle = '#f7f7fa'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e1e22'; for (let i = 0; i < 14; i++) { const x = rnd() * w, y = 30 + rnd() * (h - 60); g.beginPath(); for (let a = 0; a < 6.3; a += .5) { const r = 22 + rnd() * 18; g.lineTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r); } g.fill(); } });
    const fl = grp(body, [0, 1.25, 0]);
    add(fl, sph(0.6, 48, 32), new T.MeshStandardMaterial({ map: spots, roughness: 0.6 }), [0, 0, 0], [0, -1.2, 0]);
    add(fl, sph(0.3), mat('#ffb3c1', 0.45), [0, -0.2, 0.46], null, [1.1, 0.7, 0.6]);
    for (const s of [-1, 1]) {
      add(fl, sph(0.05), mat('#a24660', 0.6), [s * 0.1, -0.2, 0.63], null, [0.8, 1.2, 0.5]);
      eye(fl, s * 0.2, 0.12, 0.5, 0.09, s * 0.3);
      add(fl, new T.ConeGeometry(0.07, 0.3, 16), mat('#f3e3c3', 0.4), [s * 0.32, 0.55, 0], [0, 0, -s * 0.6]);
      add(fl, sph(0.15), mat('#f7f7fa', 0.6), [s * 0.6, 0.25, 0], [0, 0, -s * 0.4], [1.3, 0.5, 0.8]);
      for (const z of [-0.15, 0.2]) { add(fl, new T.CylinderGeometry(0.07, 0.07, 0.35, 16), mat('#f7f7fa', 0.6), [s * 0.22, -0.65, z]); add(fl, new T.CylinderGeometry(0.075, 0.075, 0.08, 16), mat('#2a2a2a', 0.6), [s * 0.22, -0.85, z]); }
    }
    const ring = grp(fl, [0, -0.02, 0], [1.25, 0, 0.18]);
    const rings = grp(ring);
    add(rings, new T.TorusGeometry(0.98, 0.07, 16, 96), mat('#e8b04a', 0.25, 0.7)); add(rings, new T.TorusGeometry(0.82, 0.035, 12, 96), mat('#ffe08a', 0.3, 0.6));
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; add(rings, new T.IcosahedronGeometry(0.035 + (i % 3) * 0.01, 0), mat('#c9a77a', 0.8, 0, { flatShading: true, key: 'rock' }), [Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0]); }
    update = (t, dt, fz) => {
      const sp = 1 + fz;
      rings.rotation.z += dt * 0.8 * sp; ring.rotation.x = 1.25 + Math.sin(t * 1.1) * 0.08;
      fl.position.y = 1.25 + Math.sin(t * 1.8) * 0.1; fl.rotation.y = Math.sin(t * 0.8) * 0.3; fl.rotation.z = Math.sin(t * 1.3) * 0.06;
    };
  }

  // shadows on the floor + every eye blinks on its own timer
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  const off = Math.random() * 4;
  const upd = update;
  return {
    root, body,
    update(t, dt, fz = 0) {
      upd(t, dt, fz);
      const b = ((t + off) % 3.6) < 0.12 ? 0.12 : 1;
      for (const e of blinks) e.scale.y = b;
    }
  };
}
