// MOUSE REVENGE: THE NEIGHBOR'S HOUSE (laundry room, bedroom, garage, basement). Same scale: 1 unit = 5 cm.
import { THREE, scene, models, tex, Parts, G, VC_TOON, outlineMat, rand, pick } from './core.js';
import { W, addBox, addCircle, wall, baseboard, floor, place, footprint, legsOf, windowGlow, spawnFood } from './world.js';

export const N = {
  hides: [],       // boxes the neighbor can't see you in (under the bed, in sock piles, in boxes)
  spots: {},       // where the neighbor walks
  doors: {},       // doorway points between rooms
  vent1: new THREE.Vector3(129.2, 0, 24), vent2: new THREE.Vector3(300.6, 0, 0),
  stairsDown: { x0: 341, x1: 357, z: -35 }, stairsUp: { x0: 341, x1: 357, z: -167 },
  garageDoor: null, washer: null, dryer: null, trapsAt: [], props: {},
  oil: null, marbles: null, skate: null, nail: null, bulb: null, group: new THREE.Group(), fromChild: 0,
};

function concreteMat(rep = [3, 2], col = 0xffffff) { const m = new THREE.MeshStandardMaterial({ color: col, map: tex('concrete_block_wall_diff', 1), normalMap: tex('concrete_block_wall_nor', 1, false), roughness: 0.95 }); m.map.repeat.set(...rep); m.normalMap.repeat.set(...rep); return m; }
function hide(x0, x1, z0, z1) { N.hides.push({ x0, x1, z0, z1 }); }
function solid(o, pad = 0, cam = true) { if (!o) return null; const f = footprint(o, pad); addBox(f.x0, f.x1, f.z0, f.z1, cam, f.y1); return f; }
function snapTo(o, axis, v, side) { // push a model so its back touches a wall
  const f = footprint(o); if (axis === 'z') o.position.z += side < 0 ? v - f.z0 : v - f.z1; else o.position.x += side < 0 ? v - f.x0 : v - f.x1; o.updateMatrixWorld(true);
}
// soft clothes / sock pile (lumpy cloth blobs). You can burrow in = hiding spot
function clothPile(x, z, r, cols) {
  const P = new Parts();
  for (let i = 0; i < 9; i++) { const a = rand(0, 6.28), d = rand(0, r * 0.55); P.add(G.sph(14, 10), pick(cols), [Math.cos(a) * d, r * 0.16 + rand(0, r * 0.16), Math.sin(a) * d], [r * rand(0.35, 0.55), r * rand(0.14, 0.24), r * rand(0.3, 0.5)], [rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3)]); }
  for (let i = 0; i < 3; i++) { const a = rand(0, 6.28); P.add(G.cap(), pick(cols), [Math.cos(a) * r * 0.7, r * 0.08, Math.sin(a) * r * 0.7], [r * 0.12, r * 0.25, r * 0.12], [Math.PI / 2, a, 0]); } // sock legs sticking out
  const m = P.build(VC_TOON(), outlineMat(0.05)); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; W.group.add(m);
  hide(x - r * 0.7, x + r * 0.7, z - r * 0.7, z + r * 0.7); return m;
}
function washMachine(x, z, dryer) {
  const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.3 }), grey = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.35, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(13, 17, 12), white); body.position.y = 8.5; body.castShadow = body.receiveShadow = true; g.add(body);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(13.1, 2.6, 12.1), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.4 })); panel.position.y = 15.8; g.add(panel);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.6, 16), grey); knob.rotation.x = Math.PI / 2; knob.position.set(3.8, 15.8, 6.2); g.add(knob);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.4), new THREE.MeshBasicMaterial({ color: i ? 0x3a3a3a : 0x44ff66 })); b.position.set(-4 + i * 1.6, 15.8, 6.1); g.add(b); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.7, 10, 28), grey); ring.position.set(0, 8, 6.1); g.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(3.6, 28), new THREE.MeshStandardMaterial({ color: dryer ? 0x30343c : 0x5a8ab8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85 })); glass.position.set(0, 8, 6.05); g.add(glass);
  const drum = new THREE.Group(); drum.position.set(0, 8, 5.6); g.add(drum);
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), new THREE.MeshStandardMaterial({ color: [0xd8524a, 0x4a78d8, 0xf0f0f0, 0x52b85a, 0xe0c040][i], roughness: 0.9 })); c.position.set(Math.cos(i * 1.3) * 2, Math.sin(i * 1.3) * 2, 0); c.scale.z = 0.4; drum.add(c); }
  for (const sx of [-5.6, 5.6]) for (const sz of [-5, 5]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.6, 8), grey); f.position.set(sx, 0.3, sz); g.add(f); }
  if (dryer) { const lint = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 5), new THREE.MeshStandardMaterial({ color: 0xb8b0b8, roughness: 1 })); lint.position.set(-1, 17.3, -1); g.add(lint); }
  g.position.set(x, 0, z); W.group.add(g); addBox(x - 6.5, x + 6.5, z - 6, z + 6, true, 17);
  return { g, body, drum, base: g.position.clone() };
}
function stairs(x0, x1, zTop, dir, down) { // steps going down (dir = -1 toward -z) or up out of the basement
  const mat = new THREE.MeshStandardMaterial({ map: tex('oak_wood_planks_diff', 1), roughness: 0.7 });
  for (let i = 0; i < 8; i++) {
    const y = down ? -2.2 * (i + 1) : 2.2 * i + 1.1, h = down ? 1 : 2.2;
    const s = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, 3.2), mat); s.position.set((x0 + x1) / 2, down ? y : y, zTop + dir * (1.6 + i * 3.2)); s.receiveShadow = true; W.group.add(s);
  }
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 4, 40), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  dark.position.set((x0 + x1) / 2, down ? -6 : 22, zTop + dir * 26); dark.rotation.y = dir < 0 ? 0 : Math.PI; W.group.add(dark);
  addBox(x0 - 2, x0, Math.min(zTop, zTop + dir * 28), Math.max(zTop, zTop + dir * 28), true); addBox(x1, x1 + 2, Math.min(zTop, zTop + dir * 28), Math.max(zTop, zTop + dir * 28), true);
}
function ventGrate(x, z, ry, mat) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(7.4, 5.6, 0.5), mat); frame.position.y = 2.8; g.add(frame);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.6), new THREE.MeshBasicMaterial({ color: 0x080606 })); hole.position.set(0, 2.8, 0.27); g.add(hole);
  const slats = new THREE.Group(); slats.position.set(0, 2.8, 0.45); g.add(slats);
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 0.3), mat); s.position.y = -2 + i * 0.8; s.rotation.x = -0.5; slats.add(s); }
  for (const sx of [-3.3, 3.3]) for (const sy of [-2.4, 2.4]) { const sc = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.8, roughness: 0.3 })); sc.position.set(sx, 2.8 + sy, 0.5); g.add(sc); }
  g.position.set(x, 0, z); g.rotation.y = ry; W.group.add(g); return { g, slats };
}
function skateboard() {
  const P = new Parts();
  P.add(G.cap(), 0x2a2a30, [0, 1.1, 0], [1.6, 7, 0.35], [Math.PI / 2, 0, Math.PI / 2]);
  P.add(G.box(), 0xff5a2a, [0, 1.2, 0], [13, 0.12, 3.0]);
  for (const x of [-4.5, 4.5]) { P.add(G.box(), 0xb8bcc4, [x, 0.75, 0], [0.8, 0.5, 2.6]); for (const z of [-1.3, 1.3]) P.add(G.cyl(1, 1, 14), 0xf4e8c8, [x, 0.55, z], [0.55, 0.45, 0.55], [Math.PI / 2, 0, 0]); }
  const m = P.build(VC_TOON(), outlineMat(0.05)); m.castShadow = true; return m;
}
function marbleJar() {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 5.5, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false })); jar.position.y = 2.75; g.add(jar);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.7, 20), new THREE.MeshStandardMaterial({ color: 0xc83a2a, roughness: 0.5 })); lid.position.y = 5.8; g.add(lid);
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshStandardMaterial({ color: pick([0x3a8aff, 0xff4a4a, 0x4aff7a, 0xffd24a, 0xffffff, 0xa04aff]), roughness: 0.05, metalness: 0.1 })); m.position.set(rand(-1.5, 1.5), 0.6 + (i % 5) * 1.0, rand(-1.5, 1.5)); g.add(m); }
  return g;
}
function nailInBeam() { // the NAIL: next sword, hammered into a wooden beam in the basement
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.BoxGeometry(6, 34, 6), new THREE.MeshStandardMaterial({ map: tex('oak_wood_planks_diff', 1), roughness: 0.8 })); beam.position.y = 17; beam.castShadow = true; g.add(beam);
  return g;
}

export function buildNeighbor() {
  const before = W.group.children.length;
  const beige = new THREE.MeshStandardMaterial({ map: tex('beige_wall_001_diff', 1), normalMap: tex('beige_wall_001_nor', 1, false), roughness: 0.9 }); beige.map.repeat.set(3, 2); beige.normalMap.repeat.set(3, 2);
  const blue = new THREE.MeshStandardMaterial({ map: tex('blue_painted_planks_diff', 1), normalMap: tex('blue_painted_planks_nor', 1, false), roughness: 0.8 }); blue.map.repeat.set(4, 2); blue.normalMap.repeat.set(4, 2);
  const block = concreteMat([5, 3]), block2 = concreteMat([4, 3], 0x8a8a90);
  const metal = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.7, roughness: 0.35 });
  // ---- floors
  floor(300, 362, -32, 30, 'floor_tiles_06', 14, 0.35);
  floor(362, 462, -40, 30, 'wood_floor_deck', 26, 0.6);
  floor(300, 420, 32, 142, 'concrete_floor_worn_001', 30, 0.85);
  floor(300, 400, -262, -170, 'concrete_floor_worn_001', 26, 0.9);
  floor(316, 336, 29, 33, 'concrete_floor_worn_001', 4, 0.85); floor(360, 363, -10, 10, 'wood_floor_deck', 4, 0.6);
  // ---- laundry room walls (vent on the west wall, stairs down on the north wall)
  wall(298, 300, -32, 32, beige); wall(298, 341, -34, -32, beige); wall(357, 362, -34, -32, beige);
  wall(298, 316, 30, 32, beige); wall(336, 422, 30, 32, block);
  wall(360, 362, -42, -10, beige); wall(360, 362, 10, 30, beige);
  const hdrA = new THREE.Mesh(new THREE.BoxGeometry(2, 10, 20), beige); hdrA.position.set(361, 45, 0); W.group.add(hdrA);
  const hdrB = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 2), block); hdrB.position.set(326, 45, 31); W.group.add(hdrB);
  const hdrC = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 2), beige); hdrC.position.set(349, 43, -33); W.group.add(hdrC);
  // bedroom walls
  wall(362, 464, -42, -40, blue); wall(462, 464, -42, 32, blue); wall(422, 464, 30, 32, blue);
  // garage walls + roll-up door (the way out)
  wall(298, 300, 32, 144, block); wall(420, 422, 32, 144, block); wall(298, 330, 142, 144, block); wall(390, 422, 142, 144, block);
  const hdrG = new THREE.Mesh(new THREE.BoxGeometry(60, 12, 2), block); hdrG.position.set(360, 44, 143); W.group.add(hdrG);
  const gd = new THREE.Group(), gdm = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.6, metalness: 0.2 });
  for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(60, 4.6, 0.8), gdm); p.position.set(0, 2.5 + i * 4.75, 0); p.castShadow = true; gd.add(p); const l = new THREE.Mesh(new THREE.BoxGeometry(60, 0.3, 0.9), new THREE.MeshStandardMaterial({ color: 0xa8a49c })); l.position.set(0, 4.9 + i * 4.75, 0); gd.add(l); }
  const hand = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 1.4), metal); hand.position.set(0, 4, 0.9); gd.add(hand);
  gd.position.set(360, 0, 143); W.group.add(gd);
  N.garageDoor = { g: gd, box: addBox(330, 390, 142, 144, true, 40), open: 0, opening: false };
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(64, 42), new THREE.MeshBasicMaterial({ color: 0xbfe4ff })); outside.position.set(360, 21, 146); outside.rotation.y = Math.PI; W.group.add(outside);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(64, 30), new THREE.MeshStandardMaterial({ color: 0x5aa83a, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.set(360, 0.01, 158); W.group.add(grass);
  addBox(328, 330, 142, 175); addBox(390, 392, 142, 175); addBox(328, 392, 175, 177);
  // basement walls
  wall(298, 300, -264, -168, block2); wall(400, 402, -264, -168, block2); wall(298, 402, -264, -262, block2); wall(298, 341, -170, -168, block2); wall(357, 402, -170, -168, block2);
  const hdrD = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 2), block2); hdrD.position.set(349, 43, -169); W.group.add(hdrD);
  // baseboards
  baseboard(300, 300.6, -30, 30); baseboard(362, 462, -40, -39.4); baseboard(461.4, 462, -40, 30);
  // ---- stairs between laundry and basement
  stairs(341, 357, -32, -1, true); stairs(341, 357, -170, 1, false);
  // ---- vents (house 1 living room <-> laundry room)
  const vm = new THREE.MeshStandardMaterial({ color: 0xd8d8d0, roughness: 0.5, metalness: 0.4 });
  N.props.vent1 = ventGrate(129.7, 24, -Math.PI / 2, vm);
  N.props.vent2 = ventGrate(300.3, 0, Math.PI / 2, vm);
  // ---- windows
  windowGlow(330, 32, -31.3, 16, 12, 0); windowGlow(461.3, 30, -5, 24, 18, -Math.PI / 2); windowGlow(299.3, 32, 90, 18, 10, Math.PI / 2);
  // ================= LAUNDRY ROOM
  N.washer = washMachine(314, -24, false); N.dryer = washMachine(329, -24, true);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(30, 0.8, 7), new THREE.MeshStandardMaterial({ map: tex('oak_wood_planks_diff', 1) })); shelf.position.set(322, 30, -28); W.group.add(shelf);
  for (const [m, x, z, ry] of [['bleach_bottle', 340, -27, 0.3], ['all_purpose_cleaner', 344, -25, -0.4], ['bleach_bottle', 310, -28.4, 0], ['all_purpose_cleaner', 330, -28.5, 0]]) { const o = place(m, x, z, ry); if (o && z < -28) { o.position.y = 30.4; } else solid(o, 0.3); }
  const basket = place('wicker_basket_01', 350, 18, 0.4, 44); solid(basket, 0);
  clothPile(350, 18, 6, [0xe8e0d0, 0xd04a4a, 0x4a6ad0, 0xf0f0f0]);
  clothPile(312, 14, 7, [0xf2f2f2, 0x303030, 0x8a8aff, 0xffd0a0]);
  clothPile(340, 6, 5, [0x50b050, 0xf0f0f0, 0x202020]);
  const lint = new THREE.Mesh(new THREE.SphereGeometry(2, 10, 8), new THREE.MeshStandardMaterial({ color: 0xb0a8b4, roughness: 1 })); lint.scale.set(1.4, 0.5, 1); lint.position.set(326, 0.6, -10); W.group.add(lint);
  const box1 = place('cardboard_box_01', 306, -20, 0.2, 26); solid(box1, 0);
  // ================= BEDROOM (a kid's room)
  const bed = place('old_bed_frame', 440, -8, 0, 22);
  if (bed) { snapTo(bed, 'x', 461.6, 1); const f = footprint(bed);
    const mat = new THREE.Mesh(new THREE.BoxGeometry(f.x1 - f.x0 - 1.5, 4, f.z1 - f.z0 - 3), new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.9 })); mat.position.set((f.x0 + f.x1) / 2, 12.5, (f.z0 + f.z1) / 2 + 0.5); mat.castShadow = true; W.group.add(mat);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(f.x1 - f.x0 + 0.5, 1.4, (f.z1 - f.z0) * 0.62), new THREE.MeshStandardMaterial({ color: 0x3a6ad0, roughness: 0.95 })); blanket.position.set((f.x0 + f.x1) / 2, 14.8, f.z0 + (f.z1 - f.z0) * 0.62); blanket.castShadow = true; W.group.add(blanket);
    const hang = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8, (f.z1 - f.z0) * 0.62), blanket.material); hang.position.set(f.x0 - 0.2, 11, blanket.position.z); W.group.add(hang);
    const pil = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })); pil.scale.set(1.6, 0.45, 1); pil.position.set((f.x0 + f.x1) / 2, 15.2, f.z0 + 5); W.group.add(pil);
    legsOf(bed, 1.6, 1.4); hide(f.x0 + 1, f.x1 - 1, f.z0 + 1, f.z1 - 1); N.props.bed = f; }
  const ns = place('ClassicNightstand_01', 452, 22, -Math.PI / 2); if (ns) { snapTo(ns, 'x', 461.6, 1); solid(ns, 0); }
  const dc = place('drawer_cabinet', 385, -36, 0); if (dc) { snapTo(dc, 'z', -39.6, -1); solid(dc, 0); }
  const boom = place('boombox', 404, -36, 0.1); solid(boom, 0.2);
  for (const [m, x, z, ry, s] of [['rubber_duck_toy', 398, 8, 0.8, 26], ['football', 418, 18, 1.2, 20], ['baseball_01', 380, 14, 0, 30], ['gamepad', 392, -14, 0.6, 12]]) { const o = place(m, x, z, ry, s); if (o && m !== 'gamepad') solid(o, 0.1); }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(18, 40), new THREE.MeshStandardMaterial({ map: tex('dirty_carpet_diff', 2), color: 0xffd8e0, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(404, 0.06, -2); rug.receiveShadow = true; W.group.add(rug);
  clothPile(372, 22, 7, [0x202020, 0xd8d8d8, 0x6a3ad0, 0xff6a2a]);
  clothPile(424, -32, 6, [0x3a8ad8, 0xf0f0f0, 0x202020]);
  // ================= GARAGE
  const car = place('covered_car', 368, 92, 0.04, 20); if (car) { const f = footprint(car); addBox(f.x0 + 1, f.x1 - 1, f.z0 + 1, f.z1 - 1, true, f.y1); N.props.car = f; }
  for (const z of [56, 96]) { const sh = place('steel_frame_shelves_01', 304, z, Math.PI / 2, 20 * 0.095); if (sh) { snapTo(sh, 'x', 300.4, -1); const f = footprint(sh); addBox(f.x0, f.x1, f.z0, f.z1, true, f.y1); } }
  const tc = place('metal_tool_chest', 412, 48, -Math.PI / 2); if (tc) { snapTo(tc, 'x', 419.6, 1); solid(tc, 0); }
  const pt = place('propane_tank', 412, 126, 0); solid(pt, 0.2);
  const ty = place('old_tyre', 404, 136, 0.3); if (ty) { ty.rotation.set(0, 0.3, 0); solid(ty, 0); }
  const cr = place('wooden_crate_01', 314, 134, 0.1, 24); solid(cr, 0);
  const cb = place('cement_bag', 344, 136, 1.4); solid(cb, 0);
  const sp = place('spray_paint_bottles', 412, 66, 0.4, 26); solid(sp, 0.2);
  const gbox = place('cardboard_box_01', 318, 112, 1.2, 34); if (gbox) { solid(gbox, 0); }
  hide(300, 312, 50, 64); hide(300, 312, 90, 104); // under the low shelves
  // trip hazards for the boss fight
  const oil = place('oil_tin', 336, 124, 0.3, 30); if (oil) { N.oil = { o: oil, pos: new THREE.Vector3(336, 0, 124), state: 'stand', r: 7 }; addCircle(336, 124, 2); }
  const mj = marbleJar(); mj.position.set(398, 0, 80); W.group.add(mj); N.marbles = { o: mj, pos: new THREE.Vector3(398, 0, 80), state: 'stand', r: 8, balls: [] }; addCircle(398, 80, 2.6);
  const sk = skateboard(); sk.position.set(344, 0, 46); sk.rotation.y = 0.3; W.group.add(sk); N.skate = { o: sk, pos: new THREE.Vector3(344, 0, 46), state: 'stand', r: 6, vel: new THREE.Vector3(), face: 0.3 };
  const oilSpot = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x5a3810, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); oilSpot.rotation.x = -Math.PI / 2; oilSpot.position.set(332, 0.05, 116); oilSpot.scale.setScalar(0.01); oilSpot.visible = false; W.group.add(oilSpot); N.oil.spot = oilSpot;
  const button = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 0.6), new THREE.MeshStandardMaterial({ color: 0xeeeeee })); button.position.set(318, 22, 31.4); W.group.add(button);
  const btnR = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.4, 12), new THREE.MeshBasicMaterial({ color: 0xff3030 })); btnR.rotation.x = Math.PI / 2; btnR.position.set(318, 22, 31.8); W.group.add(btnR);
  // ================= BASEMENT (dark, pipes, boxes)
  const pipeM = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, metalness: 0.6, roughness: 0.5 }), pipeM2 = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.7, roughness: 0.4 });
  for (const [z, y, r, m] of [[-258, 40, 1.2, pipeM], [-255, 44, 0.8, pipeM2], [-258, 8, 1.6, pipeM2]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 100, 12), m); p.rotation.z = Math.PI / 2; p.position.set(350, y, z); W.group.add(p); }
  for (const [x, y, r] of [[397, 30, 1.2], [394, 24, 0.9]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 90, 12), pipeM); p.rotation.x = Math.PI / 2; p.position.set(x, y, -215); W.group.add(p); }
  const vp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 50, 12), pipeM2); vp.position.set(302, 25, -220); W.group.add(vp);
  for (const [x, z, ry, s] of [[312, -250, 0.2, 30], [326, -252, -0.3, 26], [314, -234, 0.9, 22], [388, -200, 0.1, 30], [390, -182, 0.5, 26], [372, -252, 0.3, 28]]) { const o = place('cardboard_box_01', x, z, ry, s); solid(o, 0); }
  for (const [x, z, ry] of [[340, -250, 0.1], [384, -236, 1.5]]) { const o = place('wooden_crate_01', x, z, ry, 24); solid(o, 0); }
  const pt2 = place('propane_tank', 306, -190, 0); solid(pt2, 0.2);
  const ty2 = place('old_tyre', 366, -186, 1.1); solid(ty2, 0);
  hide(306, 318, -258, -246); hide(380, 396, -206, -194);
  const nb = nailInBeam(); nb.position.set(350, 0, -218); W.group.add(nb); addBox(347, 353, -221, -215, true, 34); N.nail = { g: nb, pos: new THREE.Vector3(350, 0, -213) };
  const bulbM = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b0 })); bulbM.position.set(350, 40, -210); W.group.add(bulbM); N.bulb = bulbM;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffc070, transparent: true, opacity: 0.35, depthWrite: false })); halo.position.copy(bulbM.position); halo.scale.setScalar(9); W.group.add(halo);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 9, 6), new THREE.MeshBasicMaterial({ color: 0x222222 })); cord.position.set(350, 45.5, -210); W.group.add(cord);
  // ---- zones
  W.zones.push(
    { id: 'laundry', name: "THE NEIGHBOR'S LAUNDRY ROOM", x0: 298, x1: 361, z0: -60, z1: 31, next: true },
    { id: 'bed', name: 'THE KID\'S BEDROOM', x0: 361, x1: 464, z0: -42, z1: 31, next: true },
    { id: 'garage', name: 'THE GARAGE', x0: 298, x1: 422, z0: 31, z1: 180, next: true },
    { id: 'base', name: 'THE BASEMENT', x0: 298, x1: 402, z0: -264, z1: -140, next: true },
  );
  // ---- where the neighbor walks
  N.spots = {
    laundry: [[322, -10], [345, -14], [320, 4], [346, 0]],
    bed: [[384, 0], [404, -18], [420, 8], [404, 16], [384, -24]],
    garage: [[330, 70], [340, 112], [396, 106], [396, 56], [330, 50]],
  };
  N.doors = { 'laundry-bed': [361, 0], 'laundry-garage': [326, 31] };
  N.trapsAt = [[336, -6, 'laundry'], [376, 26, 'bed'], [412, -26, 'bed'], [326, 92, 'garage'], [404, 118, 'garage'], [372, -196, 'base']];
  N.fromChild = before;
}

export function placeNeighborFoods() {
  for (let i = 0; i < 14; i++) spawnFood('crumb', rand(304, 356), rand(-26, 26));
  for (const [x, z] of [[318, 20], [352, -18], [306, 8]]) spawnFood('avocado', x, z);
  for (const [x, z] of [[378, -10], [430, 24], [404, -30], [396, 22]]) spawnFood(pick(['potato', 'avocado']), x, z);
  spawnFood('bananas', 412, 6);
  for (const [x, z] of [[350, 64], [382, 130], [312, 80], [404, 92]]) spawnFood(pick(['onion', 'potato']), x, z);
  spawnFood('bananas', 324, 136);
  for (const [x, z] of [[330, -196], [372, -224], [318, -212]]) spawnFood('onion', x, z);
  spawnFood('bigcake', 364, -246);
  for (const [x, z] of [[310, -180], [390, -250], [352, -192]]) spawnFood('buns', x, z);
}
