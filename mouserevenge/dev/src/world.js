// MOUSE REVENGE: the house (1 unit = 5 cm, so a starting mouse is about 6 cm tall)
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THREE, scene, models, tex, toon, Parts, G, VC_TOON, outlineMat, rand, pick } from './core.js';

export const W = {
  fade: [], boxes: [], circles: [], camBoxes: [], foods: [], zones: [], door: null, hole: new THREE.Vector3(-37, 0, 0),
  sun: null, group: new THREE.Group(), webs: [], queenHome: new THREE.Vector3(90, 0, -66),
};
const H = 50; // wall height (2.5 m)

export function addBox(x0, x1, z0, z1, cam = true, y1 = H) { const b = { x0, x1, z0, z1 }; W.boxes.push(b); if (cam) W.camBoxes.push({ ...b, y1 }); return b; }
export function addCircle(x, z, r) { W.circles.push({ x, z, r }); }

export function wall(x0, x1, z0, z1, mat, h = H) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.receiveShadow = true; m.castShadow = false;
  W.group.add(m); addBox(x0, x1, z0, z1); return m;
}
export function baseboard(x0, x1, z0, z1) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 2.6, z1 - z0), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.5 }));
  m.position.set((x0 + x1) / 2, 1.3, (z0 + z1) / 2); m.receiveShadow = true; W.group.add(m);
}
export function floor(x0, x1, z0, z1, t, rep, rough = 0.6) {
  const nm = t + '_nor';
  const mat = new THREE.MeshStandardMaterial({ map: tex(t + '_diff', 1), normalMap: tex(nm, 1, false), roughness: rough, metalness: 0 });
  const w = x1 - x0, d = z1 - z0;
  for (const k of ['map', 'normalMap']) if (mat[k]) mat[k].repeat.set(w / rep, d / rep);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true;
  W.group.add(m); return m;
}
export function place(name, x, z, ry = 0, s = 20) {
  const src = models[name]; if (!src) return null;
  const o = src.clone(); o.scale.setScalar(s); o.position.set(x, 0, z); o.rotation.y = ry;
  o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.userData.op = 1; } });
  W.group.add(o); o.updateMatrixWorld(true); W.fade.push(o);
  return o;
}
export function footprint(o, pad = 0) {
  const b = new THREE.Box3().setFromObject(o);
  return { x0: b.min.x - pad, x1: b.max.x + pad, z0: b.min.z - pad, z1: b.max.z + pad, y1: b.max.y };
}
export function legsOf(o, inset, r) { // furniture you can run under: only the legs block you
  const f = footprint(o);
  for (const [x, z] of [[f.x0 + inset, f.z0 + inset], [f.x1 - inset, f.z0 + inset], [f.x0 + inset, f.z1 - inset], [f.x1 - inset, f.z1 - inset]]) addCircle(x, z, r);
}
function webTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * 128, 128 + Math.sin(a) * 128); x.stroke(); }
  for (let r = 14; r < 128; r += 13) { x.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, rr = r + Math.sin(i * 3) * 2; const px = 128 + Math.cos(a) * rr, py = 128 + Math.sin(a) * rr; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function windowGlow(x, y, z, w, h, ry) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
  g.add(glass);
  const fr = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  for (const [px, py, sw, sh] of [[0, h / 2, w + 2, 1.6], [0, -h / 2, w + 3, 2], [-w / 2, 0, 1.6, h], [w / 2, 0, 1.6, h], [0, 0, 1, h], [0, 0, w, 1]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 1), fr); b.position.set(px, py, 0.4); g.add(b);
  }
  g.position.set(x, y, z); g.rotation.y = ry; W.group.add(g); return g;
}

// ---------- food ----------
export const FOOD = {
  crumb: { need: 0, value: 0.03, bites: 1, respawn: 22, name: 'Crumb' },
  pea: { need: 0.7, value: 0.07, bites: 1, respawn: 30, name: 'Pea' },
  cheese: { need: 0.9, value: 0.16, bites: 2, respawn: 40, name: 'Cheese' },
  kiwi: { need: 1.4, value: 0.6, bites: 3, respawn: 55, glb: 'food_kiwi_01', name: 'Kiwi' },
  lemon: { need: 1.7, value: 0.95, bites: 3, respawn: 65, glb: 'lemon', name: 'Lemon' },
  apple: { need: 2.0, value: 1.3, bites: 4, respawn: 75, glb: 'food_apple_01', name: 'Apple' },
  croissant: { need: 2.3, value: 2.2, bites: 5, respawn: 90, glb: 'croissant', name: 'Croissant' },
  buns: { need: 2.6, value: 3.0, bites: 6, respawn: 100, glb: 'hamburger_buns', name: 'Burger buns' },
  cake: { need: 3.0, value: 9, bites: 9, respawn: 120, glb: 'carrot_cake', name: 'Carrot cake' },
  honey: { need: 2.0, value: 1.8, bites: 3, respawn: 999, name: 'Honeycomb' },
  avocado: { need: 3.4, value: 3.2, bites: 4, respawn: 80, glb: 'food_avocado_01', name: 'Avocado', sc: 1.6 },
  potato: { need: 3.6, value: 3.8, bites: 4, respawn: 85, glb: 'sweet_potato', name: 'Sweet potato', sc: 1.6 },
  onion: { need: 3.8, value: 4.4, bites: 5, respawn: 90, glb: 'yellow_onion', name: 'Onion', sc: 1.7 },
  bananas: { need: 4.2, value: 9, bites: 7, respawn: 110, glb: 'bananas', name: 'Bananas' },
  bigcake: { need: 4.5, value: 26, bites: 12, respawn: 240, glb: 'strawberry_chocolate_cake', name: 'Strawberry cake', sc: 1.6 },
  trapcheese: { need: 0, value: 1.2, bites: 1, respawn: 9999, name: 'Trap cheese' },
};
const crumbMat = new THREE.MeshStandardMaterial({ color: 0xd9a35c, roughness: 0.9 });
const crumbGeo = new THREE.DodecahedronGeometry(1, 0), crumbVars = [];
let cheeseMesh = null, peaMesh = null, honeyMesh = null;
function makeFoodMesh(kind) {
  const F = FOOD[kind];
  if (F.glb) { const m = models[F.glb]; if (m) { const o = m.clone(); o.scale.setScalar(20 * (F.sc || 1)); return o; } }
  if (kind === 'crumb') {
    if (!crumbVars.length) for (let v = 0; v < 6; v++) {
      const parts = [];
      for (let i = 0; i < 3; i++) { const g = crumbGeo.clone(); g.scale(rand(0.12, 0.2), rand(0.08, 0.14), rand(0.12, 0.2)); g.rotateX(rand(0, 3)); g.rotateY(rand(0, 3)); g.translate(rand(-0.15, 0.15), 0.08, rand(-0.15, 0.15)); parts.push(g); }
      crumbVars.push(mergeGeometries(parts));
    }
    const g = new THREE.Group(); g.add(new THREE.Mesh(pick(crumbVars), crumbMat)); return g;
  }
  if (kind === 'trapcheese') { const g = makeFoodMesh('cheese'); g.scale.setScalar(1.6); return g; }
  if (kind === 'cheese') {
    if (!cheeseMesh) {
      const P = new Parts().add(new THREE.CylinderGeometry(0.55, 0.55, 0.45, 3), 0xffcf3a, [0, 0.22, 0], [1, 1, 1], [0, 0.5, 0]);
      for (let i = 0; i < 5; i++) P.add(G.sph(8, 6), 0xd99a12, [rand(-0.2, 0.2), rand(0.1, 0.4), rand(-0.2, 0.2)], [0.08, 0.08, 0.08]);
      cheeseMesh = P.build(VC_TOON(), outlineMat(0.02));
    }
    const g = new THREE.Group(); const c = cheeseMesh.clone(); g.add(c); return g;
  }
  if (kind === 'honey') {
    if (!honeyMesh) {
      const P = new Parts();
      for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI * 2, r = i ? 0.36 : 0; P.add(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 6), 0xf0a818, [Math.cos(a) * r, 0.25, Math.sin(a) * r], [1, 1, 1], [0, Math.PI / 6, 0]); P.add(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 6), 0xffd24a, [Math.cos(a) * r, 0.505, Math.sin(a) * r], [1, 1, 1], [0, Math.PI / 6, 0]); }
      for (let i = 0; i < 4; i++) P.add(G.sph(8, 6), 0xffb820, [Math.cos(i * 1.7) * 0.5, 0.06, Math.sin(i * 1.7) * 0.5], [0.12, 0.04, 0.12]);
      honeyMesh = P.build(VC_TOON(), outlineMat(0.02));
    }
    const g = new THREE.Group(); const c = honeyMesh.clone(); c.scale.setScalar(2.2); g.add(c); return g;
  }
  if (kind === 'pea') {
    if (!peaMesh) { peaMesh = new Parts().add(G.sph(), 0x6cc23a, [0, 0.2, 0], [0.2, 0.2, 0.2]).build(VC_TOON(), outlineMat(0.015)); }
    const g = new THREE.Group(); g.add(peaMesh.clone()); return g;
  }
}
export function spawnFood(kind, x, z, home = true) {
  const F = FOOD[kind];
  const mesh = makeFoodMesh(kind); if (!mesh) return null;
  mesh.position.set(x, 0, z); mesh.rotation.y = rand(0, Math.PI * 2);
  scene.add(mesh);
  const b = new THREE.Box3().setFromObject(mesh), s = b.getSize(new THREE.Vector3());
  const f = { kind, F, mesh, x, z, r: Math.max(0.25, Math.max(s.x, s.z) * 0.45), h: s.y, bites: F.bites, alive: true, timer: 0, home, base: mesh.scale.x };
  W.foods.push(f); return f;
}
export function setFoodBites(f) {
  const k = 0.3 + 0.7 * (f.bites / f.F.bites);
  f.mesh.scale.setScalar(f.base * k);
}

// ---------- build the house ----------
export function buildWorld() {
  scene.add(W.group);
  const plaster = new THREE.MeshStandardMaterial({ map: tex('painted_plaster_wall_diff', 1), roughness: 0.9 });
  plaster.map.repeat.set(3, 2);
  const plaster2 = new THREE.MeshStandardMaterial({ color: 0xe9f1f4, map: tex('grey_plaster_diff', 1), roughness: 0.9 }); plaster2.map.repeat.set(3, 2);
  const bathWall = new THREE.MeshStandardMaterial({ color: 0xcfe4e2, map: tex('dirty_tiles_diff', 1), roughness: 0.5 }); bathWall.map.repeat.set(4, 4);
  // floors
  floor(-40, 40, -40, 40, 'floor_tiles_06', 16, 0.35);
  floor(40, 130, -40, 40, 'laminate_floor_02', 22, 0.5);
  floor(70, 110, -85, -40, 'dirty_tiles', 12, 0.4);
  // kitchen walls (mouse hole on the west wall)
  wall(-42, -40, -42, 42, plaster); wall(-42, 42, 40, 42, plaster); wall(-42, 42, -42, -40, plaster);
  wall(40, 42, -42, -9, plaster); wall(40, 42, 9, 42, plaster);
  const hdr = new THREE.Mesh(new THREE.BoxGeometry(2, 10, 18), plaster); hdr.position.set(41, 45, 0); W.group.add(hdr);
  // living room
  wall(40, 132, 40, 42, plaster2); wall(130, 132, -42, 42, plaster2);
  wall(42, 82, -42, -40, plaster2); wall(98, 132, -42, -40, plaster2);
  const hdr2 = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 2), plaster2); hdr2.position.set(90, 46, -41); W.group.add(hdr2);
  // bathroom
  wall(68, 70, -87, -40, bathWall); wall(110, 112, -87, -40, bathWall); wall(68, 112, -87, -85, bathWall);
  // baseboards
  baseboard(-40, -39.4, -40, 40); baseboard(-40, 40, 39.4, 40); baseboard(-40, 40, -40, -39.4);
  baseboard(39.4, 40, -40, -9); baseboard(39.4, 40, 9, 40); baseboard(42, 130, 39.4, 40); baseboard(129.4, 130, -40, 40);
  baseboard(42, 82, -40, -39.4); baseboard(98, 130, -40, -39.4);
  // mouse hole (home)
  const hole = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x050303 }));
  hole.rotation.y = Math.PI / 2; hole.position.set(-39.3, 0, 0); W.group.add(hole);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.25, 6, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 }));
  rim.rotation.y = Math.PI / 2; rim.position.set(-39.25, 0, 0); W.group.add(rim);
  // windows (light source look)
  windowGlow(0, 30, 39.3, 26, 20, Math.PI); windowGlow(129.3, 30, 0, 30, 22, -Math.PI / 2); windowGlow(90, 32, -84.3, 12, 10, 0);
  // kitchen furniture
  const fr = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.25, metalness: 0.05 });
  const fb = new THREE.Mesh(new THREE.BoxGeometry(14, 37, 13), white); fb.position.set(32, 19.3, -32.5); fb.castShadow = fb.receiveShadow = true; fr.add(fb);
  const gap = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.6, 12.6), new THREE.MeshBasicMaterial({ color: 0x111111 })); gap.position.set(32, 0.8, -32.5); fr.add(gap);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(0.8, 10, 0.8), new THREE.MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.7, roughness: 0.3 })); hd.position.set(26.5, 24, -25.7); fr.add(hd);
  const ln = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.3, 13.1), new THREE.MeshStandardMaterial({ color: 0xcccccc })); ln.position.set(32, 26, -32.5); fr.add(ln);
  W.group.add(fr); addBox(25, 39, -39, -26, true, 38);
  for (const x of [-26, 4]) {
    const cab = place('painted_wooden_cabinet', x, -34.5, 0);
    if (cab) { const f = footprint(cab); cab.position.z += (-39.5 - f.z0); cab.updateMatrixWorld(true); const f2 = footprint(cab); addBox(f2.x0, f2.x1, f2.z0, f2.z1, true, f2.y1); }
  }
  const table = place('WoodenTable_01', -2, 8, Math.PI / 2);
  if (table) { legsOf(table, 2.2, 1.4); W.tableTop = footprint(table).y1; }
  const c1 = place('painted_wooden_chair_01', -2, 28, Math.PI);
  if (c1) legsOf(c1, 1.2, 0.9);
  const c2 = place('painted_wooden_chair_01', -2, -12, 0);
  if (c2) legsOf(c2, 1.2, 0.9);
  // living room
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(46, 32), new THREE.MeshStandardMaterial({ map: tex('dirty_carpet_diff', 2), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(88, 0.05, 4); rug.receiveShadow = true; W.group.add(rug);
  const sofa = place('Sofa_01', 88, 31, Math.PI);
  if (sofa) { const f = footprint(sofa); sofa.position.z += (39.3 - f.z1); sofa.updateMatrixWorld(true); const f2 = footprint(sofa); addBox(f2.x0, f2.x1, f2.z0 + 2, f2.z1, true, f2.y1); }
  const tv = place('painted_wooden_cabinet', 60, -34, 0);
  if (tv) { const f = footprint(tv); tv.position.z += (-39.5 - f.z0); tv.updateMatrixWorld(true); const f2 = footprint(tv); addBox(f2.x0, f2.x1, f2.z0, f2.z1, true, f2.y1); }
  const ch = place('painted_wooden_chair_01', 118, -14, -Math.PI / 2.4);
  if (ch) legsOf(ch, 1.2, 0.9);
  const tb = place('WoodenTable_01', 88, 2, 0, 9);
  if (tb) legsOf(tb, 1, 0.8);
  // bathroom: tub, toilet, webs
  const por = new THREE.MeshStandardMaterial({ color: 0xf7f7f4, roughness: 0.15 });
  const tub = new THREE.Mesh(new THREE.BoxGeometry(19, 11, 14), por); tub.position.set(100, 5.5, -77.5); tub.castShadow = tub.receiveShadow = true; W.group.add(tub); addBox(90.5, 110, -85, -70.5, true, 11);
  const tbase = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.6, 8, 16), por); tbase.position.set(77, 4, -78); W.group.add(tbase);
  const tbowl = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3.4, 4, 18), por); tbowl.position.set(77, 9, -77); W.group.add(tbowl);
  const ttank = new THREE.Mesh(new THREE.BoxGeometry(8, 9, 3.4), por); ttank.position.set(77, 13, -83); W.group.add(ttank); addCircle(77, -78, 4.4);
  const wt = webTexture();
  for (const [x, y, z, s, ry] of [[70.3, 8, -50, 12, Math.PI / 2], [109.7, 12, -55, 16, -Math.PI / 2], [85, 20, -84.7, 22, 0], [70.3, 25, -75, 18, Math.PI / 2], [109.7, 4, -45, 8, -Math.PI / 2]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.8 }));
    w.position.set(x, y, z); w.rotation.y = ry; W.group.add(w); W.webs.push(w);
  }
  const floorWeb = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, opacity: 0.35 }));
  floorWeb.rotation.x = -Math.PI / 2; floorWeb.position.set(90, 0.06, -62); W.group.add(floorWeb);
  // bathroom door (gate: bust it open at SIZE 3)
  const dmat = new THREE.MeshStandardMaterial({ map: tex('oak_wood_planks_diff', 1), roughness: 0.6 }); dmat.map.repeat.set(1, 2);
  const door = new THREE.Group(); const dp = new THREE.Mesh(new THREE.BoxGeometry(16, 40, 1.2), dmat); dp.position.set(8, 21.2, 0); dp.castShadow = true; door.add(dp);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.25 })); knob.position.set(14, 20, 1); door.add(knob);
  door.position.set(82, 0, -41); W.group.add(door);
  W.door = { mesh: door, box: addBox(82, 98, -41.6, -40.4, true, 42), open: false, swing: 0 };
  // zones
  W.zones = [
    { id: 'kitchen', name: 'THE KITCHEN', x0: -40, x1: 40, z0: -40, z1: 40 },
    { id: 'living', name: 'THE LIVING ROOM', x0: 40, x1: 130, z0: -40, z1: 40 },
    { id: 'bath', name: "THE SPIDER QUEEN'S BATHROOM", x0: 68, x1: 112, z0: -87, z1: -40 },
  ];
  // lights
  const hemi = new THREE.HemisphereLight(0xfff3dd, 0x6a5242, 1.15); scene.add(hemi); W.hemi = hemi;
  const sun = new THREE.DirectionalLight(0xffe6c0, 2.2);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target); W.sun = sun;
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.45); fill.position.set(-30, 40, -20); scene.add(fill);
  const bathLight = new THREE.PointLight(0xa070ff, 120, 60, 1.4); bathLight.position.set(90, 25, -62); scene.add(bathLight);
  scene.background = new THREE.Color(0x1a1412);
  scene.fog = new THREE.Fog(0x2a201a, 120, 320);
}

export function placeFoods() {
  // kitchen: crumbs everywhere, cheese + peas, a few kiwis
  for (let i = 0; i < 34; i++) spawnFood('crumb', rand(-36, 36), rand(-24, 36));
  for (const [x, z] of [[-30, 12], [-18, -20], [10, 22], [22, 4], [-6, 2], [30, 30], [-34, -10], [16, -18], [0, 34]]) spawnFood('cheese', x, z);
  for (let i = 0; i < 10; i++) spawnFood('pea', rand(-30, 30), rand(-20, 30));
  for (const [x, z] of [[24, -18], [-28, 30], [8, -2], [33, 16]]) spawnFood('kiwi', x, z);
  // living room
  for (let i = 0; i < 16; i++) spawnFood('crumb', rand(46, 126), rand(-34, 24));
  for (const [x, z] of [[60, 20], [110, 20], [70, -20], [120, -30]]) spawnFood('cheese', x, z);
  for (const [x, z] of [[52, -10], [100, -12], [124, 10]]) spawnFood('kiwi', x, z);
  for (const [x, z] of [[66, 6], [112, -26], [96, 18]]) spawnFood('lemon', x, z);
  for (const [x, z] of [[58, -26], [120, 26], [78, 14]]) spawnFood('apple', x, z);
  for (const [x, z] of [[104, 8], [50, 30]]) spawnFood('croissant', x, z);
  for (const [x, z] of [[72, -30], [124, -6]]) spawnFood('buns', x, z);
}
export function zoneAt(x, z) { for (const Z of W.zones) if (x >= Z.x0 && x <= Z.x1 && z >= Z.z0 && z <= Z.z1) return Z; return x > 200 ? W.zones.find(z => z.id === 'laundry') || W.zones[0] : W.zones[0]; }

// push a circle out of everything solid
export function collide(p, r) {
  for (const b of W.boxes) {
    if (b.off) continue;
    const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
    let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-6) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else { // inside: push out the shortest way
        const l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bb = b.z1 - p.z, m = Math.min(l, rr, t, bb);
        if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
      }
    }
  }
  for (const c of W.circles) {
    const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
    if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); p.x = c.x + dx / d * rr; p.z = c.z + dz / d * rr; }
  }
}
// camera: shorten the boom so walls never block the mouse
const _d = new THREE.Vector3();
export function camClip(from, to, pad = 0.6) {
  _d.subVectors(to, from); let tmin = 1;
  for (const b of W.camBoxes) {
    if (b.off) continue;
    let t0 = 0, t1 = 1, ok = true;
    for (const [o, d, mn, mx] of [[from.x, _d.x, b.x0 - pad, b.x1 + pad], [from.y, _d.y, -1, b.y1 + pad], [from.z, _d.z, b.z0 - pad, b.z1 + pad]]) {
      if (Math.abs(d) < 1e-6) { if (o < mn || o > mx) { ok = false; break; } }
      else { let a = (mn - o) / d, c = (mx - o) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) { ok = false; break; } }
    }
    if (ok && t0 > 0 && t0 < tmin) tmin = t0;
  }
  if (tmin < 1) to.copy(from).addScaledVector(_d, Math.max(0.08, tmin - 0.02));
  return to;
}
