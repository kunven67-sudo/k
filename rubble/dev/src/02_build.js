/* RUBBLE buildings + maps */
const BTYPES = {
  house: { floors: [2, 2], fh: 3.0, bays: [3, 3], bw: 3.0, col: 0.34, slab: 0.3, colMat: 'wood', slabMat: 'wood', infill: 'wood', bay: 'window', back: '#4a3a2c', roof: 'gable' },
  shop: { floors: [1, 2], fh: 3.6, bays: [3, 4], bw: 3.4, col: 0.4, slab: 0.35, colMat: 'concrete', slabMat: 'concrete', infill: 'plaster', bay: 'shopfront', back: '#3d3a33', roof: 'flat' },
  apartment: { floors: [5, 8], fh: 3.0, bays: [3, 5], bw: 3.6, col: 0.45, slab: 0.35, colMat: 'concrete', slabMat: 'concrete', infill: 'brick', bay: 'window', back: '#3a2f2a', roof: 'tank' },
  tower: { floors: [13, 19], fh: 3.2, bays: [4, 5], bw: 4.0, col: 0.5, slab: 0.4, colMat: 'concrete', slabMat: 'concrete', infill: 'glass', bay: 'glass', back: '#262b31', roof: 'antenna' },
};
function makeBuilding(type, x0, o = {}) {
  const T = BTYPES[type];
  const floors = o.floors || rndi(T.floors[0], T.floors[1]), bays = o.bays || rndi(T.bays[0], T.bays[1]);
  const bw = T.bw, fh = T.fh, cw = T.col, st = T.slab;
  const B = { type, pieces: [], bays: [], x0, x1: x0 + bays * bw, cx: x0 + bays * bw / 2, floors, fh, dirty: false, T, top: floors * fh, seed: Math.random() * 1e4 };
  const xs = []; for (let i = 0; i <= bays; i++) xs.push(x0 + i * bw);
  const add = (x, y, w, h, m, k, span) => { const p = new Piece(x, y, w, h, m, { build: B, kind: k }); if (span !== undefined) p.span = span; B.pieces.push(p); return p; };
  const slabs = [];
  for (let f = 0; f < floors; f++) {
    const yb = f * fh, colH = fh - st;
    const cols = xs.map(x => add(x, yb + colH / 2, cw, colH, T.colMat, 'col'));
    const row = [];
    for (let i = 0; i < bays; i++) row.push(add((xs[i] + xs[i + 1]) / 2, yb + colH + st / 2, bw + (i === 0 || i === bays - 1 ? cw / 2 : 0) * 0, st, T.slabMat, 'slab', 2));
    slabs.push(row);
    for (let i = 0; i < bays; i++) {
      let kind = T.bay;
      if (f === 0 && type === 'house' && i === Math.floor(bays / 2)) kind = 'door';
      if (f === 0 && type === 'apartment' && i === 0) kind = 'door';
      if (f === 0 && type === 'tower') kind = 'lobby';
      if (type === 'shop' && f > 0) kind = 'window';
      B.bays.push({ B, x0: xs[i] + cw / 2, x1: xs[i + 1] - cw / 2, y0: yb, y1: yb + colH, kind, infill: T.infill, cols: [cols[i], cols[i + 1]], slab: row[i], below: f > 0 ? slabs[f - 1][i] : null, broken: false, lit: Math.random() < 0.55, f, i, furn: rndi(0, 5), seed: Math.random() * 100 });
    }
  }
  // roofs
  const topY = floors * fh;
  if (T.roof === 'gable') {
    let w = bays * bw + 0.6, y = topY, k = 0;
    while (w > 1.2 && k < 5) { add(B.cx, y + 0.3, w, 0.6, 'wood', 'roof', 3); y += 0.6; w -= 1.5; k++; }
    add(x0 + bw * 0.6, topY + 1.4, 0.7, 2.2, 'brick', 'chimney');
    B.top = y;
  } else if (T.roof === 'tank') {
    add(x0 + 0.3, topY + 0.45, 0.4, 0.9, 'brick', 'parapet'); add(B.x1 - 0.3, topY + 0.45, 0.4, 0.9, 'brick', 'parapet');
    const tx = x0 + bw * (bays - 1);
    add(tx - 0.7, topY + 1.2, 0.18, 2.4, 'metal', 'leg'); add(tx + 0.7, topY + 1.2, 0.18, 2.4, 'metal', 'leg');
    add(tx, topY + 2.55, 2.2, 0.3, 'metal', 'tank', 2);
    add(tx, topY + 3.6, 2.0, 1.8, 'wood', 'tank');
    B.top = topY + 4.5;
  } else if (T.roof === 'antenna') {
    add(B.cx - bw * 0.8, topY + 0.6, 2.2, 1.2, 'metal', 'ac'); add(B.cx + bw * 0.7, topY + 0.5, 1.6, 1.0, 'metal', 'ac');
    add(B.cx, topY + 4, 0.22, 8, 'metal', 'antenna');
    B.top = topY + 8;
  } else if (T.roof === 'flat') {
    add(x0 + 0.25, topY + 0.35, 0.35, 0.7, 'concrete', 'parapet'); add(B.x1 - 0.25, topY + 0.35, 0.35, 0.7, 'concrete', 'parapet');
    B.sign = { text: pick(['DINER', 'MARKET', 'PAWN', 'LAUNDRY', 'PIZZA', 'GYM', 'HARDWARE', 'LIQUOR']), hue: rndi(0, 360) };
  }
  linkPieces(B.pieces);
  BUILDINGS.add(B);
  return B;
}
function makeGasStation(x0) {
  const B = { type: 'gas', pieces: [], bays: [], x0, x1: x0 + 22, cx: x0 + 11, floors: 1, fh: 4, dirty: false, T: BTYPES.shop, top: 6.2, seed: Math.random() * 1e4 };
  const add = (x, y, w, h, m, k, span) => { const p = new Piece(x, y, w, h, m, { build: B, kind: k }); if (span !== undefined) p.span = span; B.pieces.push(p); return p; };
  // canopy
  add(x0 + 2, 2.75, 0.45, 5.5, 'metal', 'post'); add(x0 + 12, 2.75, 0.45, 5.5, 'metal', 'post');
  add(x0 + 7, 5.75, 13, 0.5, 'metal', 'canopy', 4);
  // little shop
  const cols = [add(x0 + 14.5, 1.6, 0.4, 3.2, 'concrete', 'col'), add(x0 + 18.25, 1.6, 0.4, 3.2, 'concrete', 'col'), add(x0 + 22, 1.6, 0.4, 3.2, 'concrete', 'col')];
  const s1 = add(x0 + 16.4, 3.4, 3.9, 0.4, 'concrete', 'slab', 2), s2 = add(x0 + 20.1, 3.4, 3.9, 0.4, 'concrete', 'slab', 2);
  B.bays.push({ B, x0: x0 + 14.7, x1: x0 + 18.05, y0: 0, y1: 3.2, kind: 'shopfront', infill: 'plaster', cols: [cols[0], cols[1]], slab: s1, below: null, broken: false, lit: true, f: 0, i: 0, furn: 2, seed: 3 });
  B.bays.push({ B, x0: x0 + 18.45, x1: x0 + 21.8, y0: 0, y1: 3.2, kind: 'door', infill: 'plaster', cols: [cols[1], cols[2]], slab: s2, below: null, broken: false, lit: true, f: 0, i: 1, furn: 1, seed: 7 });
  B.sign = { text: 'FUEL', hue: 0 };
  linkPieces(B.pieces);
  BUILDINGS.add(B);
  // pumps (they blow up)
  spawnProp('pump', x0 + 5, 0.9); spawnProp('pump', x0 + 9, 0.9);
  return B;
}
function bayHeld(bay) {
  const ok = p => p && !p.dead && !p.loose;
  return ok(bay.cols[0]) && ok(bay.cols[1]) && ok(bay.slab) && (!bay.below || ok(bay.below));
}
function breakBay(bay, src) {
  if (bay.broken) return; bay.broken = true;
  const cx = (bay.x0 + bay.x1) / 2, cy = (bay.y0 + bay.y1) / 2, w = bay.x1 - bay.x0, h = bay.y1 - bay.y0;
  const sv = src ? V(clamp((cx - src.x) * 0.4, -12, 12), clamp((cy - src.y) * 0.3, -4, 10)) : V(0, 0);
  if (bay.kind === 'glass' || bay.kind === 'lobby' || bay.kind === 'shopfront') { glassBurst(cx, cy, w, h, sv); sfx('glass', 0.55, rnd(0.85, 1.15), cx, cy, 5); }
  else {
    glassBurst(cx, cy + 0.2, w * 0.4, h * 0.4, sv); sfx('glass', 0.35, rnd(1, 1.2), cx, cy, 5);
    if (PIECES.size < MAXP.pieces) {
      const m = bay.infill, n = bay.kind === 'door' ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const pw = w / n * rnd(0.75, 0.95), ph = h * rnd(0.3, 0.5);
        new Piece(bay.x0 + w / n * (k + 0.5), bay.y0 + ph / 2 + (k % 2) * h * 0.45, pw, ph, m, { loose: true, angle: rnd(-0.2, 0.2), vel: V(sv.x + rnd(-1, 1), sv.y + rnd(0, 2)), av: rnd(-2, 2) });
      }
    }
    dustBurst(cx, cy, w, h, MAT[bay.infill], 1);
  }
}

/* ---------- maps ---------- */
const MAPS = {
  city: { name: 'CITY BLOCK', w: 360, sky: 'day' },
  downtown: { name: 'DOWNTOWN', w: 420, sky: 'dusk' },
  lot: { name: 'EMPTY LOT', w: 260, sky: 'day' },
};
function buildMap(id) {
  const M = MAPS[id] || MAPS.city;
  WORLD_L = -M.w / 2; WORLD_R = M.w / 2;
  resetAll();
  newWorld();
  ENV.night = M.sky === 'night'; ENV.dusk = M.sky === 'dusk';
  if (id === 'lot') {
    for (let i = 0; i < 6; i++) spawnProp('crate', rnd(-30, 30), 0.6 + i * 0.01);
    for (let i = 0; i < 4; i++) spawnProp('barrel', rnd(-40, 40), 0.7);
    spawnProp('beam', 14, 0.3);
    for (let i = 0; i < 10; i++) spawnPerson(rnd(-35, 35), 1.2);
    spawnCar('car', -50, 1); spawnCar('truck', 45, -1);
    return;
  }
  const seq = id === 'downtown' ? ['tower', 'tower', 'apartment', 'tower', 'shop', 'tower', 'apartment', 'tower'] : ['house', 'shop', 'apartment', 'house', 'tower', 'gas', 'apartment', 'house', 'shop', 'apartment', 'tower', 'house'];
  let x = WORLD_L + 12, k = 0;
  const plazaL = -14, plazaR = 14;
  while (x < WORLD_R - 30) {
    if (x > plazaL - 8 && x < plazaR) { x = plazaR + 2; continue; }
    const t = seq[k++ % seq.length];
    let B;
    if (t === 'gas') B = makeGasStation(x);
    else B = makeBuilding(t, x);
    x = B.x1 + rnd(4, 9);
  }
  // people: street + inside
  for (let i = 0; i < (id === 'downtown' ? 26 : 20); i++) spawnPerson(rnd(WORLD_L + 15, WORLD_R - 15), 1.2);
  for (let i = 0; i < 9; i++) spawnPerson(rnd(-12, 12), 1.2);
  let inside = 0;
  for (const B of BUILDINGS) for (const bay of B.bays) if (bay.f > 0 && Math.random() < 0.22 && inside < 26) { spawnPerson((bay.x0 + bay.x1) / 2, bay.y0 + 0.08); inside++; }
  // cars + props
  spawnCar('car', -40, 1); spawnCar('car', 30, -1); spawnCar('bus', 70, -1); spawnCar('car', -90, 1);
  spawnProp('barrel', 8, 0.7); spawnProp('barrel', 9.2, 0.7); spawnProp('crate', -6, 0.6); spawnProp('crate', -6, 1.8);
}
