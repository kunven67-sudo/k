/* RUBBLE chaos: tornado, tsunami, lava, meteors, earthquake, black hole, storm, zombies */
const CHAOS = { tornados: [], waves: [], holes: [], quake: 0, meteorT: 0, lavaSrc: [] };
let LAVA = null, LAVA_X0 = 0; const LCELL = 0.5;
function resetChaos() { CHAOS.tornados.length = 0; CHAOS.waves.length = 0; CHAOS.holes.length = 0; CHAOS.quake = 0; CHAOS.meteorT = 0; CHAOS.lavaSrc.length = 0; LAVA = new Float32Array(Math.ceil((WORLD_R - WORLD_L) / LCELL) + 2); LAVA_X0 = WORLD_L; LAVA.any = 0; }
function lavaAt(x) { if (!LAVA) return 0; const i = Math.floor((x - LAVA_X0) / LCELL); return i >= 0 && i < LAVA.length ? LAVA[i] : 0; }

/* ---------- tornado ---------- */
function startTornado(x) { CHAOS.tornados.push({ x, dir: x > CAM.x ? -1 : 1, t: 0, life: 18, ph: 0 }); sfx('wind_loop', 0.6, 0.8); }
function updTornados(dt) {
  let loud = 0;
  for (let i = CHAOS.tornados.length - 1; i >= 0; i--) {
    const T = CHAOS.tornados[i]; T.t += dt; T.ph += dt * 6; T.x += T.dir * 4.5 * dt + Math.sin(T.t * 0.7) * 3 * dt;
    if (T.x < WORLD_L + 10) T.dir = 1; if (T.x > WORLD_R - 10) T.dir = -1;
    const k = Math.min(1, T.t / 2) * Math.min(1, (T.life - T.t) / 2); loud = Math.max(loud, k);
    if (T.t > T.life) { CHAOS.tornados.splice(i, 1); continue; }
    bodiesIn(T.x, 25, 26, (b) => {
      const u = udata(b); if (!u.t || u.t === 'ground') return;
      const c = b.getWorldCenter(); const dx = T.x - c.x, ad = Math.abs(dx); const rad = 3 + c.y * 0.28;
      if (b.isStatic()) { if (u.t === 'piece' && ad < rad + 1 && c.y < 42 && Math.random() < dt * 1.6 * k) u.o.damage(rnd(30, 90), T.x, c.y); return; }
      if (ad > rad + 9) return;
      const m = bodyMass(b), inK = clamp(1 - (ad - rad) / 9, 0, 1) * k;
      const lift = c.y < 46 ? 26 : -4;
      b.applyForceToCenter(V(dx * m * 5 * inK + Math.sign(dx || 1) * m * 6 * inK, m * lift * inK + m * Math.sin(T.ph + c.y) * 6 * inK), true);
      b.applyTorque(m * 3 * inK, true);
      if (u.t === 'part' && u.o.ctl > 0.5 && inK > 0.3) { u.o.goLimp(4, true); u.o.scream(1); }
    });
    for (let n = 0; n < 4 * QUAL.mul; n++) { const h = rnd(0, 40); const r = 2 + h * 0.28; const a = T.ph * 1.5 + rnd(0, TAU); part('dust', T.x + Math.cos(a) * r, h, Math.sin(a) * 9 + T.dir * 4, rnd(2, 6), rnd(0.5, 1.2), rnd(0.5, 1.2), 'rgba(110,104,96,.5)', { g: 0, drag: 0.4, grow: 0.6 }); }
    if (Math.random() < 0.15) panicAll(T.x, 5, 40);
  }
  return loud;
}

/* ---------- tsunami ---------- */
function startTsunami(fromLeft) {
  const dir = fromLeft ? 1 : -1; CHAOS.waves.push({ dir, front: dir > 0 ? WORLD_L : WORLD_R, H: 17, t: 0, rec: 0 });
  sfx('rumble', 1, 0.6); sfx('splash', 1, 0.5); panicAll(CAM.x, 0, 500);
}
function waterLevel(x) {
  let h = 0;
  for (const w of CHAOS.waves) {
    const behind = (w.front - x) * w.dir; // >0 when x is behind the front
    if (behind < -4) continue;
    const curl = behind < 0 ? Math.max(0, 1 + behind / 4) : 1;
    h = Math.max(h, w.H * curl * clamp(1 - behind / 260, 0.35, 1) * (1 - w.rec));
  }
  return h;
}
function updTsunami(dt) {
  for (let i = CHAOS.waves.length - 1; i >= 0; i--) {
    const w = CHAOS.waves[i]; w.t += dt; w.front += w.dir * 15 * dt;
    if (w.t > 26) w.rec = Math.min(1, w.rec + dt / 6);
    if (w.rec >= 1) { CHAOS.waves.splice(i, 1); continue; }
    // the wall of water
    const fx = w.front;
    if (Math.random() < 0.9 * QUAL.mul) for (let n = 0; n < 3; n++) part('water', fx + rnd(-2, 1) * w.dir, rnd(2, w.H * (1 - w.rec)), w.dir * rnd(8, 16), rnd(2, 8), rnd(0.6, 1.3), rnd(0.2, 0.5), null, { g: 0.6, drag: 0.3 });
    if (Math.random() < dt * 2) sfx('splash', 0.7, rnd(0.5, 0.8), fx, 5, 3);
  }
  if (!CHAOS.waves.length) return;
  bodiesIn(CAM.x, 20, Math.max(W, H) / CAM.z + 80, (b) => {
    const u = udata(b); if (!u.t || u.t === 'ground') return;
    const c = b.getWorldCenter(); const lvl = waterLevel(c.x); if (c.y > lvl) return;
    let flow = 0; for (const w of CHAOS.waves) { const behind = (w.front - c.x) * w.dir; if (behind > -4 && behind < 70) flow += w.dir * (w.rec > 0 ? -5 : 13) * clamp(1 - behind / 70, 0.2, 1); }
    if (b.isStatic()) { if (u.t === 'piece' && Math.abs(flow) > 6 && Math.random() < dt * 1.4) u.o.damage(rnd(25, 70), c.x - Math.sign(flow) * 3, c.y); return; }
    const m = bodyMass(b), v = b.getLinearVelocity();
    b.applyForceToCenter(V((flow - v.x) * m * 2.2, m * 15 + (0 - v.y) * m * 1.2), true);
    if (u.t === 'part' && u.o.ctl > 0.5) { u.o.goLimp(5, true); u.o.scream(1); }
    if (u.o && u.o.fire) u.o.fire.life = 0;
  });
  for (const f of FIRES) { const p = f.pos(); if (p && p.y < waterLevel(p.x)) f.life = 0; }
}

/* ---------- lava ---------- */
function startLava(x, y) { CHAOS.lavaSrc.push({ x, y: Math.max(1, y), t: 0 }); sfx('fire', 0.6, 0.6, x, y); }
function updLava(dt) {
  if (!LAVA) return;
  for (let i = CHAOS.lavaSrc.length - 1; i >= 0; i--) {
    const s = CHAOS.lavaSrc[i]; s.t += dt;
    if (s.t > 8) { CHAOS.lavaSrc.splice(i, 1); continue; }
    const ci = Math.floor((s.x - LAVA_X0) / LCELL); if (ci >= 0 && ci < LAVA.length) LAVA[ci] += dt * 2.6;
    for (let n = 0; n < 2; n++) part('lava', s.x + rnd(-0.3, 0.3), s.y, rnd(-0.6, 0.6), rnd(-2, 0), rnd(0.4, 0.8), rnd(0.18, 0.32), null, { g: 1 });
    if (FRAME % 3 === 0) light(s.x, s.y, 8, 0.8, 'fire', 0.12);
  }
  // flow + cool
  let any = 0; const L = LAVA, n = L.length;
  for (let it = 0; it < 2; it++) for (let i = 1; i < n - 1; i++) { const d = (L[i] - L[i + 1]) * 0.22; if (d > 0.0005 || d < -0.0005) { L[i] -= d; L[i + 1] += d; } }
  for (let i = 0; i < n; i++) { if (L[i] > 0.002) { L[i] *= (1 - dt * 0.012); any++; } else L[i] = 0; }
  LAVA.any = any;
  if (!any) return;
  // burn + melt
  if (FRAME % 2 === 0) bodiesIn(CAM.x, 3, Math.max(W, H) / CAM.z + 60, (b) => {
    const u = udata(b); if (!u.t || u.t === 'ground') return;
    const c = b.getWorldCenter(); const h = lavaAt(c.x); if (h < 0.05) return;
    const bottom = c.y - 0.6; if (bottom > h) return;
    if (b.isStatic()) { if (u.t === 'piece') { u.o.burn = Math.min(1, (u.o.burn || 0) + dt * 0.3); u.o.damage(dt * 2 * 40); } return; }
    const m = bodyMass(b), v = b.getLinearVelocity();
    b.applyForceToCenter(V(-v.x * m * 3, m * 9 - v.y * m * 2.5), true);
    if (u.t === 'part') { const q = u.o; q.char = Math.min(1, q.char + dt * 0.8); q.hurt(dt * 2 * 30); if (!q.dead) { q.scream(1); if (q.ctl > 0.5) q.goLimp(3, true); } if (Math.random() < dt * 4) part('smoke', c.x, c.y, 0, 2, 1.5, 0.4, null, { g: 0, grow: 0.8 }); }
    else if (u.t === 'organ') { if (Math.random() < dt) { part('smoke', c.x, c.y, 0, 2, 1.5, 0.4, null, { g: 0, grow: 0.8 }); u.o.remove(); } }
    else if (u.t === 'piece') { u.o.burn = Math.min(1, (u.o.burn || 0) + dt * 0.5); u.o.damage(dt * 2 * 25); }
    else if (u.o && u.o.burnHit) u.o.burnHit(dt * 2, u);
    if (!u.o.fire && Math.random() < dt) new Fire(b, c.x, c.y, 8);
  });
}

/* ---------- earthquake ---------- */
function startQuake() { CHAOS.quake = 9; sfx('rumble', 1, 0.7); later(3, () => sfx('rumble', 1, 0.6)); later(6, () => sfx('rumble', 0.8, 0.65)); panicAll(CAM.x, 0, 500); }
function updQuake(dt) {
  if (CHAOS.quake <= 0) return; CHAOS.quake -= dt; const k = Math.min(1, CHAOS.quake / 2);
  shake(0.55 * k);
  const ph = Math.sin(TIME.t * 23) * k;
  bodiesIn(CAM.x, 10, Math.max(W, H) / CAM.z + 40, (b) => {
    const u = udata(b); if (!u.t || u.t === 'ground') return;
    if (b.isStatic()) { if (u.t === 'piece' && u.o.y < 30 && Math.random() < dt * 0.25 * k * (u.o.kind === 'col' ? 2.2 : 1)) u.o.damage(rnd(25, 75)); return; }
    const c = b.getWorldCenter(); if (c.y > 4) return; const m = bodyMass(b);
    b.applyLinearImpulse(V(ph * m * 0.9, Math.abs(ph) * m * 0.5 * Math.random()), c, true);
    if (u.t === 'part' && u.o.ctl > 0.5 && Math.random() < dt * 1.2) { u.o.goLimp(2, true); u.o.scream(0.8); }
  });
  if (Math.random() < dt * 6) dustBurst(CAM.x + rnd(-40, 40), 0.2, 3, 0.3, MAT.concrete, 0.6);
}

/* ---------- black hole ---------- */
function startHole(x, y) { CHAOS.holes.push({ x, y: Math.max(y, 4), t: 0, life: 7.5, eaten: [] }); sfx('rumble', 1, 0.45, x, y); sfx('s_ccfx', 0.8, 0.5, x, y); }
function updHoles(dt) {
  for (let i = CHAOS.holes.length - 1; i >= 0; i--) {
    const H_ = CHAOS.holes[i]; H_.t += dt; const k = Math.min(1, H_.t / 1.5); const R = 4 + H_.t * 2.4;
    if (H_.t > H_.life) { spitOut(H_); CHAOS.holes.splice(i, 1); continue; }
    shake(0.25 * k);
    bodiesIn(H_.x, H_.y, 75, (b) => {
      const u = udata(b); if (!u.t || u.t === 'ground' || !b.isActive()) return;
      const c = b.getWorldCenter(); const dx = H_.x - c.x, dy = H_.y - c.y, d = Math.hypot(dx, dy) || 0.01;
      if (b.isStatic()) { if (u.t === 'piece' && d < R && Math.random() < dt * 2.2) u.o.damage(rnd(40, 110), H_.x, H_.y); return; }
      if (d < 1.4) { eat(H_, b, u); return; }
      const m = bodyMass(b); const F = m * 1100 * k / (d + 4);
      b.applyForceToCenter(V(dx / d * F - dy / d * F * 0.35, dy / d * F + dx / d * F * 0.35 + m * 13 * k * clamp(1 - d / 60, 0, 1)), true);
      if (u.t === 'part' && u.o.ctl > 0.5 && d < 40) { u.o.goLimp(5, true); u.o.scream(1); }
    });
    for (let n = 0; n < 3 * QUAL.mul; n++) { const a = rnd(0, TAU), r = rnd(5, 14); part('spark', H_.x + Math.cos(a) * r, H_.y + Math.sin(a) * r, -Math.sin(a) * 8 - Math.cos(a) * 6, Math.cos(a) * 8 - Math.sin(a) * 6, 0.8, 0.06, null, { g: 0, col: 'hole' }); }
  }
}
function eat(H_, b, u) {
  if (u.t === 'part') { const p = u.o; if (H_.eaten.includes(p)) return; for (const pb of Object.values(p.parts)) pb.setActive(false); H_.eaten.push(p); p.inHole = true; return; }
  if (u.t === 'car') { const c = u.o; if (H_.eaten.includes(c)) return; c.body.setActive(false); for (const w of c.wheels) w.setActive(false); H_.eaten.push(c); return; }
  b.setActive(false); H_.eaten.push(b);
}
function spitOut(H_) {
  explode(H_.x, H_.y, 9, { nofire: true });
  for (const e of H_.eaten) {
    const a = rnd(0, TAU), sp = rnd(20, 55);
    const go = (b) => { if (!b) return; try { b.setActive(true); b.setPosition(V(H_.x + Math.cos(a) * rnd(1, 3), H_.y + Math.sin(a) * rnd(1, 3))); b.setLinearVelocity(V(Math.cos(a) * sp, Math.sin(a) * sp + 8)); b.setAwake(true); } catch (er) { } };
    if (e instanceof Person) { if (e.removed) continue; e.inHole = false; for (const pb of Object.values(e.parts)) go(pb); if (Math.random() < 0.7) e.gib(V(Math.cos(a) * sp * 0.3, 6)); else { e.hurt(80); e.goLimp(4, true); } }
    else if (e instanceof Car) { if (e.dead) continue; go(e.body); for (const w of e.wheels) go(w); e.hp = 0; e.wreck = true; e.burnT = rnd(1, 3); }
    else { const u = udata(e); if (u.o && u.o.dead) continue; go(e); }
  }
  H_.eaten.length = 0;
}

/* ---------- meteors ---------- */
function startMeteors() { CHAOS.meteorT = 11; sfx('rumble', 0.8, 0.9); }
function updMeteors(dt) {
  if (CHAOS.meteorT <= 0) return; CHAOS.meteorT -= dt;
  CHAOS.mt = (CHAOS.mt || 0) - dt;
  if (CHAOS.mt <= 0) { CHAOS.mt = rnd(0.25, 0.6); const x = CAM.x + rnd(-55, 55), y = CAM.y + H / CAM.z * 0.55 + rnd(20, 40); spawnProp('meteor', x, y, { vel: V(rnd(-14, 14), rnd(-45, -32)) }); }
}

/* ---------- weather ---------- */
function updWeather(dt) {
  const want = ENV.weather === 'clear' ? 0 : ENV.weather === 'rain' ? 0.7 : 1;
  ENV.rainAmt += (want - ENV.rainAmt) * Math.min(1, dt * 0.6);
  ENV.wind = ENV.weather === 'storm' ? 3 + Math.sin(TIME.t * 0.3) * 2 : ENV.weather === 'rain' ? 1 : 0;
  for (let i = ENV.lightning.length - 1; i >= 0; i--) { ENV.lightning[i].life -= dt; if (ENV.lightning[i].life <= 0) ENV.lightning.splice(i, 1); }
  if (ENV.weather === 'storm') { ENV.boltT = (ENV.boltT ?? 2) - dt; if (ENV.boltT <= 0) { ENV.boltT = rnd(2.5, 6.5); lightningStrike(CAM.x + rnd(-45, 45)); } }
}
function lightningStrike(x) {
  // strike the tallest thing near x
  let bx = x, by = 0, best = -1;
  for (let k = -3; k <= 3; k++) { const tx = x + k * 1.5; const gy = groundYAt(tx, 220); if (gy > best) { best = gy; bx = tx; by = gy; } }
  const pts = []; let px = bx + rnd(-20, 20), py = by + 150;
  pts.push([px, py]); while (py > by + 2) { py -= rnd(4, 10); px += (bx - px) * 0.25 + rnd(-3, 3); pts.push([px, Math.max(by, py)]); }
  pts.push([bx, by]);
  ENV.lightning.push({ pts, life: 0.28 }); ENV.flashT = 1; light(bx, by + 10, 70, 2.2, 'blue', 0.35);
  later(rnd(0.05, 0.4), () => sfx('thunder', 1, rnd(0.85, 1.1), bx, by));
  const b = bodyAt(bx, by - 0.2, 0.6); const u = b ? udata(b) : null;
  if (u && u.t === 'part') { u.o.char = 1; u.o.hurt(150); u.o.burstHead(V(0, 6)); }
  explode(bx, by, 0.9, { silent: true });
  igniteAt(bx, by - 0.3, 14);
}

/* ---------- zombies ---------- */
function zombieOutbreak() {
  const alive = [...PEOPLE].filter(p => !p.dead && !p.zombie);
  if (!alive.length) return;
  alive.sort(() => Math.random() - 0.5);
  const n = Math.max(1, Math.ceil(alive.length * 0.35));
  for (let i = 0; i < alive.length; i++) { if (i < n) alive[i].turnZombie(); else { const c = alive[i].pos(); alive[i].panic(c.x - pick([-1, 1]), 0, 12); } }
  sfx('pain', 1, 0.5); later(0.4, () => sfx('scream', 0.9, 1));
}
