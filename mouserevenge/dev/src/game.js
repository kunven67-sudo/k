// MOUSE REVENGE: the game
import { THREE, renderer, scene, camera, resize, quality, clamp, lerp, rand, pick, damp, angDiff, ease, backOut,
  loadModels, Snd, Save, Input, buzz, Parts, G, VC_TOON } from './core.js';
import { MouseModel, CatModel, makeAnt, makeRoach, makeSpider, makeBeetle, blobShadow } from './chars.js';
import { W, buildWorld, placeFoods, spawnFood, setFoodBites, FOOD, collide, camClip, zoneAt } from './world.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const body = document.body;
let state = 'load', T = 0, hitStop = 0, shake = 0;
const D = () => Save.d;
const size = () => Math.cbrt(D().mass);
const TIER_GOAL = 4;

// ---------------------------------------------------------------- player
const P = {
  pos: V(-34, 0, 0), vel: V(), y: 0, vy: 0, face: Math.PI / 2, model: null, hp: 100, sz: 1, szShow: 1,
  punch: null, combo: 0, comboT: 0, queued: false, flexT: null, chompT: 0, chompCd: 0, rollT: 0, rollCd: 0, hurt: 0,
  inv: 0, ko: false, koT: 0, slowT: 0, lastHit: 99, onGround: true, move: 0, doorHits: 0,
};
function stats() {
  const u = D().up, s = P.sz;
  return {
    dmg: 9 * (1 + 0.32 * u.arms) * Math.pow(s, 0.9),
    maxhp: 100 * (1 + 0.25 * u.chest) * Math.pow(s, 0.85),
    speed: 8 * (1 + 0.07 * u.legs) * Math.pow(s, 0.7),
    bite: 1 + Math.floor(u.jaws / 2), chompCd: 0.3 / (1 + 0.1 * u.jaws), eatBonus: 1 + 0.05 * u.jaws,
  };
}

// ---------------------------------------------------------------- camera
const Cam = { yaw: -Math.PI / 2, pitch: 0.38, dist: 4, tgt: V(), pos: V(), look: V(), mode: 'follow', cine: null };
function camFollow(dt, snap) {
  if (Input.camDX || Input.camDY) {
    Cam.yaw -= Input.camDX * 0.006; Cam.pitch = clamp(Cam.pitch + Input.camDY * 0.004, 0.08, 1.2);
    Input.camDX = Input.camDY = 0;
  }
  const s = P.szShow;
  const d = 3.0 + 2.9 * s;
  Cam.tgt.set(P.pos.x, P.y + 0.75 * s, P.pos.z);
  // tight spot (wall behind you)? lift the camera up and look down instead of hugging the mouse
  let want = null, bestD = -1, best = null;
  for (const add of [0, 0.35, 0.7, 1.05]) {
    const pt = Math.min(1.35, Cam.pitch + add);
    const w = V(Cam.tgt.x + Math.sin(Cam.yaw) * Math.cos(pt) * d, Cam.tgt.y + Math.sin(pt) * d, Cam.tgt.z + Math.cos(Cam.yaw) * Math.cos(pt) * d);
    camClip(Cam.tgt, w, 0.9);
    const got = w.distanceTo(Cam.tgt);
    if (got > bestD) { bestD = got; best = w; }
    if (got > d * 0.75) { want = w; break; }
  }
  if (!want) want = best;
  if (snap) { Cam.pos.copy(want); Cam.look.copy(Cam.tgt); }
  else { Cam.pos.lerp(want, 1 - Math.exp(-12 * dt)); Cam.look.lerp(Cam.tgt, 1 - Math.exp(-16 * dt)); }
  camera.position.copy(Cam.pos); camera.lookAt(Cam.look);
}
// furniture between the camera and the mouse turns see-through
const ray = new THREE.Raycaster(); let fadeN = 0; const _fd = V();
function fadeBlockers(dt, target) {
  if (++fadeN % 3 === 0) {
    for (const o of W.fade) o.userData.hit = false;
    _fd.subVectors(target, camera.position); const len = _fd.length();
    ray.set(camera.position, _fd.normalize()); ray.far = Math.max(0.1, len - 0.3 * P.szShow);
    for (const h of ray.intersectObjects(W.fade, true)) { let o = h.object; while (o && !W.fade.includes(o)) o = o.parent; if (o) o.userData.hit = true; }
  }
  for (const o of W.fade) {
    const want = o.userData.hit ? 0.22 : 1;
    o.traverse(m => {
      if (!m.isMesh) return;
      const op = damp(m.userData.op, want, 10, dt); if (Math.abs(op - m.userData.op) < 0.001 && op === want) return;
      m.userData.op = op; const tr = op < 0.98;
      if (m.material.transparent !== tr) { m.material.transparent = tr; m.material.depthWrite = !tr; m.material.needsUpdate = true; }
      m.material.opacity = tr ? op : 1; m.castShadow = true;
    });
  }
}
function camShake() {
  if (shake > 0) { camera.position.x += rand(-1, 1) * shake * P.szShow * 0.1; camera.position.y += rand(-1, 1) * shake * P.szShow * 0.1; }
}

// ---------------------------------------------------------------- floating text
const nums = $('nums'); const _v = V();
function floatText(txt, pos, cls = '', life = 0.9, rise = 60) {
  const el = document.createElement('div'); el.className = 'num o ' + cls; el.textContent = txt; nums.appendChild(el);
  FT.push({ el, pos: pos.clone(), t: 0, life, rise, dx: rand(-20, 20) });
}
const FT = [];
function updFloat(dt) {
  const w = innerWidth, h = innerHeight;
  for (let i = FT.length - 1; i >= 0; i--) {
    const f = FT[i]; f.t += dt;
    if (f.t >= f.life) { f.el.remove(); FT.splice(i, 1); continue; }
    _v.copy(f.pos).project(camera);
    if (_v.z > 1) { f.el.style.opacity = 0; continue; }
    const k = f.t / f.life;
    const x = (_v.x * 0.5 + 0.5) * w + f.dx * k, y = (-_v.y * 0.5 + 0.5) * h - f.rise * k;
    const sc = k < 0.15 ? 0.6 + k / 0.15 * 0.6 : 1.2 - Math.min(0.2, (k - 0.15));
    f.el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${sc})`;
    f.el.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
  }
}
let bannerT = null;
function banner(big, small = '') { const b = $('banner'); b.innerHTML = big + (small ? `<small>${small}</small>` : ''); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
let toastT = 0;
function toast(t, sec = 2.2) { $('toast').innerHTML = t; $('toast').classList.add('on'); toastT = sec; }
let hintT = 0;
function hint(t, sec = 0.4) { $('hint').textContent = t; $('hint').classList.add('on'); hintT = sec; }

// ---------------------------------------------------------------- particles
const PART = []; const partGeo = new THREE.OctahedronGeometry(1, 0); const partMats = {};
function pm(c) { return partMats[c] || (partMats[c] = new THREE.MeshBasicMaterial({ color: c })); }
function burst(pos, color, n, spd, sz, life = 0.6, up = 1, grav = 1) {
  for (let i = 0; i < n; i++) {
    let p = PART.find(q => !q.on);
    if (!p) { if (PART.length > 160) return; p = { m: new THREE.Mesh(partGeo, pm(color)), v: V() }; scene.add(p.m); PART.push(p); }
    p.on = true; p.m.visible = true; p.m.material = pm(color); p.t = 0; p.life = life * rand(0.7, 1.2); p.s = sz * rand(0.6, 1.3); p.g = grav;
    p.m.position.copy(pos); const a = rand(0, Math.PI * 2);
    p.v.set(Math.cos(a) * spd * rand(0.3, 1), spd * up * rand(0.5, 1.2), Math.sin(a) * spd * rand(0.3, 1));
  }
}
function updParts(dt) {
  for (const p of PART) {
    if (!p.on) continue; p.t += dt;
    if (p.t >= p.life) { p.on = false; p.m.visible = false; continue; }
    p.v.y -= 22 * p.g * dt * Math.max(0.3, P.szShow * 0.5); p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < 0.02) { p.m.position.y = 0.02; p.v.multiplyScalar(0.5); p.v.y = Math.abs(p.v.y) * 0.3; }
    p.m.scale.setScalar(p.s * (1 - p.t / p.life)); p.m.rotation.x += dt * 6; p.m.rotation.y += dt * 5;
  }
}
const POW = ['POW!', 'BAM!', 'WHAM!', 'BONK!', 'SMACK!', 'THWACK!'];

// ---------------------------------------------------------------- enemies
const EN = [];
const ENEMY = {
  ant: { make: makeAnt, size: 0.38, hp: 14, dmg: 3, speed: 5.5, value: 0.06, aggro: 9, reach: 0.55, cd: 1.3, wind: 0.38, prot: 3 },
  roach: { make: makeRoach, size: 0.85, hp: 42, dmg: 7, speed: 9.5, value: 0.26, aggro: 13, reach: 0.9, cd: 1.2, wind: 0.4, prot: 9, flee: true },
  spider: { make: () => makeSpider(false), size: 1.5, hp: 150, dmg: 13, speed: 7, value: 1.1, aggro: 17, reach: 1.5, cd: 1.5, wind: 0.5, prot: 30, web: true },
  beetle: { make: makeBeetle, size: 2.3, hp: 420, dmg: 22, speed: 5.5, value: 2.6, aggro: 15, reach: 1.9, cd: 1.9, wind: 0.6, prot: 70, charge: true },
  baby: { make: () => makeSpider(false), size: 0.75, hp: 40, dmg: 6, speed: 9, value: 0.2, aggro: 40, reach: 0.8, cd: 1.1, wind: 0.35, prot: 6 },
};
const SPAWNS = {
  kitchen: { box: [-36, 36, -24, 36], list: { ant: 6, roach: 3 } },
  living: { box: [46, 126, -34, 34], list: { roach: 2, spider: 3, beetle: 2 } },
};
function spawnEnemy(kind, x, z, zone) {
  const E = ENEMY[kind], b = E.make();
  if (kind === 'baby') b.root.scale.setScalar(E.size); else b.root.scale.setScalar(E.size);
  b.root.position.set(x, 0, z); scene.add(b.root);
  const e = { kind, E, b, pos: V(x, 0, z), vel: V(), face: rand(0, 6.28), size: E.size, hp: E.hp, max: E.hp, zone, home: V(x, 0, z),
    st: 'wander', t: rand(0, 3), atk: 0, cd: rand(0.5, 1.5), ko: false, koT: 0, bites: 0, hurt: 0, wanderTo: V(x, 0, z), alive: true, move: 0, warn: 0 };
  e.r = E.size * 0.45;
  EN.push(e); return e;
}
function removeEnemy(e) { e.alive = false; scene.remove(e.b.root); const i = EN.indexOf(e); if (i >= 0) EN.splice(i, 1); }
const respawnQ = [];
function fillSpawns(dt) {
  for (const [zone, S] of Object.entries(SPAWNS)) {
    for (const [kind, n] of Object.entries(S.list)) {
      const have = EN.filter(e => e.zone === zone && e.kind === kind).length + respawnQ.filter(q => q.zone === zone && q.kind === kind).length;
      for (let i = have; i < n; i++) respawnQ.push({ zone, kind, t: state === 'load' ? 0 : rand(14, 30) });
    }
  }
  for (let i = respawnQ.length - 1; i >= 0; i--) {
    const q = respawnQ[i]; q.t -= dt;
    if (q.t > 0) continue;
    const B = SPAWNS[q.zone].box;
    for (let k = 0; k < 12; k++) {
      const x = rand(B[0], B[1]), z = rand(B[2], B[3]);
      if (Math.hypot(x - P.pos.x, z - P.pos.z) < 16 + P.sz * 3 && state !== 'load') continue;
      const p = V(x, 0, z); collide(p, ENEMY[q.kind].size * 0.5);
      spawnEnemy(q.kind, p.x, p.z, q.zone); respawnQ.splice(i, 1); break;
    }
  }
}
function hurtPlayer(dmg, from, kb = 6) {
  if (P.inv > 0 || P.ko || state !== 'play') return;
  P.hp -= dmg; P.hurt = 0.3; P.inv = 0.5; P.lastHit = 0;
  floatText('-' + Math.round(dmg), V(P.pos.x, P.y + 1.4 * P.sz, P.pos.z), 'dmg', 0.8);
  Snd.play(pick(['hurt', 'sq01', 'sq07']), 0.8, 1.7); buzz(40); shake = Math.max(shake, 0.6);
  if (from) { const d = V(P.pos.x - from.x, 0, P.pos.z - from.z).normalize(); P.vel.addScaledVector(d, kb * Math.sqrt(P.sz)); }
  if (P.hp <= 0) faint();
}
function faint() {
  P.hp = 0; P.ko = true; P.koT = 0; Snd.play('hurt2', 1, 0.8);
  const lost = Math.floor(D().protein * 0.1); D().protein -= lost;
  banner('YOU FAINTED!', lost ? `Lost ${lost} protein. Back to the mouse hole...` : 'Back to the mouse hole...');
}

// enemy brain
const _t = V();
function updEnemy(e, dt) {
  e.t += dt; e.hurt = Math.max(0, e.hurt - dt * 4); e.vel.multiplyScalar(Math.exp(-6 * dt));
  const E = e.E;
  if (e.ko) {
    e.koT += dt; e.move = 0;
    if (e.koT > 25) { removeEnemy(e); return; }
    if (e.koT > 21) e.b.root.visible = Math.floor(e.koT * 8) % 2 === 0;
    if (Math.random() < dt * 2) burst(V(e.pos.x, e.size * 0.9, e.pos.z), 0xffe23b, 1, 1.5, 0.06 * e.size, 0.5, 0.6, 0.2);
  } else {
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    const sameZone = zoneAt(P.pos.x, P.pos.z).id === e.zone || e.kind === 'baby';
    const reach = E.reach + P.sz * 0.35;
    e.cd -= dt;
    let wantDir = null, spd = 0;
    if (e.st === 'atk') {
      e.atk += dt / E.wind; e.warn = Math.sin(e.atk * 20) * 0.5 + 0.5;
      if (E.charge && e.atk > 1) { e.st = 'charge'; e.chargeT = 0.45; e.atk = 0; e.cd = E.cd; Snd.play('roar', 0.6, 1.4); }
      else if (e.atk >= 1) {
        e.atk = 0; e.st = 'chase'; e.cd = E.cd; e.warn = 0;
        if (E.web && dist > reach) shootWeb(e.pos, e.size, 14, 5, 2.2);
        else if (dist < reach + 0.3 && P.y < 0.6 * P.sz) { hurtPlayer(E.dmg, e.pos); Snd.play('bug' + (1 + (Math.random() * 4 | 0)), 0.7, 1); }
      }
    } else if (e.st === 'charge') {
      e.chargeT -= dt; e.warn = 1;
      e.vel.set(Math.sin(e.face) * 22, 0, Math.cos(e.face) * 22);
      if (dist < reach && P.y < 0.6 * P.sz) { hurtPlayer(E.dmg, e.pos, 12); e.chargeT = 0; }
      if (e.chargeT <= 0) { e.st = 'chase'; e.warn = 0; }
    } else {
      const aggro = sameZone && !P.ko && dist < E.aggro + P.sz * 2;
      if (E.flee && e.hp < e.max * 0.4 && dist < 10) { wantDir = Math.atan2(-dx, -dz); spd = E.speed * 1.1; }
      else if (aggro) {
        e.st = 'chase'; wantDir = Math.atan2(dx, dz);
        const ranged = E.web && dist > reach + 2 && dist < 14;
        if (dist > reach * 0.85) spd = E.speed;
        if (e.cd <= 0 && (dist < reach + 0.2 || ranged || (E.charge && dist < 12 && dist > 4))) { e.st = 'atk'; e.atk = 0; e.face = wantDir; }
      } else {
        e.st = 'wander';
        if (e.pos.distanceTo(e.wanderTo) < 1 || Math.random() < dt * 0.15) {
          e.wanderTo.set(e.home.x + rand(-12, 12), 0, e.home.z + rand(-12, 12));
        }
        _t.subVectors(e.wanderTo, e.pos);
        wantDir = Math.atan2(_t.x, _t.z); spd = E.speed * 0.4 * (Math.sin(e.t * 0.7) > -0.3 ? 1 : 0);
      }
    }
    if (wantDir != null) e.face += angDiff(e.face, wantDir) * Math.min(1, dt * 8);
    e.move = spd / E.speed;
    e.pos.x += (Math.sin(e.face) * spd + e.vel.x) * dt; e.pos.z += (Math.cos(e.face) * spd + e.vel.z) * dt;
    collide(e.pos, e.r);
    // don't overlap the mouse
    const dd = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z), rr = e.r + P.sz * 0.33;
    if (dd < rr && dd > 0.001 && !P.ko) { const k = (rr - dd) / dd; e.pos.x -= (P.pos.x - e.pos.x) * k * 0.5; e.pos.z -= (P.pos.z - e.pos.z) * k * 0.5; }
  }
  e.b.root.position.copy(e.pos); e.b.root.rotation.y = e.face;
  e.b.update(dt, { t: T, move: e.move, atk: e.st === 'atk' ? Math.sin(e.atk * Math.PI) : 0, ko: e.ko, hurt: e.hurt, warn: e.warn });
}
function sepEnemies() {
  for (let i = 0; i < EN.length; i++) for (let j = i + 1; j < EN.length; j++) {
    const a = EN[i], b = EN[j]; if (a.ko || b.ko) continue;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), r = a.r + b.r;
    if (d < r && d > 0.001) { const k = (r - d) / d * 0.5; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; }
  }
}

// ---------------------------------------------------------------- webs (spit)
const SHOTS = []; const webMat = new THREE.MeshToonMaterial({ color: 0xf4f4ff });
function shootWeb(from, sz, spd, dmg, slow) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), webMat); m.scale.setScalar(0.25 * sz); scene.add(m);
  const p = V(from.x, 0.6 * sz, from.z);
  const tgt = V(P.pos.x + P.vel.x * 0.2, 0.4 * P.sz, P.pos.z + P.vel.z * 0.2);
  const v = tgt.sub(p).normalize().multiplyScalar(spd);
  SHOTS.push({ m, p, v, dmg, slow, life: 3, r: 0.3 * sz }); Snd.play('splat', 0.8, 1.3);
}
function updShots(dt) {
  for (let i = SHOTS.length - 1; i >= 0; i--) {
    const s = SHOTS[i]; s.life -= dt; s.p.addScaledVector(s.v, dt); s.m.position.copy(s.p); s.m.rotation.x += dt * 8;
    const hit = Math.hypot(s.p.x - P.pos.x, s.p.z - P.pos.z) < s.r + P.sz * 0.4 && Math.abs(s.p.y - (P.y + 0.5 * P.sz)) < P.sz;
    if (hit && P.rollT <= 0) { hurtPlayer(s.dmg, s.p, 2); P.slowT = s.slow; toast('STUCK IN WEB! (slow)', 1.4); burst(s.p, 0xffffff, 8, 3, 0.1 * P.sz); }
    if (hit || s.life <= 0 || s.p.y < 0) { scene.remove(s.m); SHOTS.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- SPIDER QUEEN
const Q = { b: null, on: false, hp: 2600, max: 2600, pos: V(), face: 0, y: 0, vy: 0, st: 'idle', t: 0, atk: 0, n: 0, ko: false, koT: 0, stun: 0, hurt: 0, bites: 10, ring: null, ringT: -1, mark: null, landAt: V(), size: 7 };
function makeQueen() {
  Q.b = makeSpider(true); Q.b.root.scale.setScalar(Q.size); scene.add(Q.b.root);
  Q.pos.copy(W.queenHome); Q.face = 0; Q.b.root.position.copy(Q.pos);
  Q.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  Q.ring.rotation.x = -Math.PI / 2; Q.ring.visible = false; scene.add(Q.ring);
  Q.mark = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0xff0033, transparent: true, opacity: 0.35, depthWrite: false }));
  Q.mark.rotation.x = -Math.PI / 2; Q.mark.position.y = 0.07; Q.mark.visible = false; scene.add(Q.mark);
  if (D().queen) { Q.ko = true; Q.b.root.visible = false; }
}
function startBoss() {
  Q.on = true; Q.hp = Q.max; Q.st = 'intro'; Q.t = 0; Q.n = 0;
  $('boss').style.display = 'block'; Snd.playMusic('m_boss');
  cineStart(2.6, () => { Q.st = 'idle'; Q.t = 0; });
  banner('SPIDER QUEEN', 'Ruler of the bathroom'); Snd.play('qhiss', 1, 0.8); Snd.play('roar', 1, 0.6);
}
function updQueen(dt) {
  if (!Q.b) return;
  Q.hurt = Math.max(0, Q.hurt - dt * 4);
  const dx = P.pos.x - Q.pos.x, dz = P.pos.z - Q.pos.z, dist = Math.hypot(dx, dz);
  let move = 0, atkPose = 0, warn = 0;
  if (Q.ko) {
    Q.koT += dt;
  } else if (Q.on && state === 'play') {
    Q.t += dt;
    const phase2 = Q.hp < Q.max * 0.5;
    const inBath = zoneAt(P.pos.x, P.pos.z).id === 'bath';
    if (Q.st === 'idle' && !inBath) { Q.t = 0; const h = Math.atan2(W.queenHome.x - Q.pos.x, W.queenHome.z - Q.pos.z); if (Q.pos.distanceTo(W.queenHome) > 1) { Q.face += angDiff(Q.face, h) * Math.min(1, dt * 3); Q.pos.x += Math.sin(Q.face) * 5 * dt; Q.pos.z += Math.cos(Q.face) * 5 * dt; move = 1; } }
    else if (Q.st === 'idle') {
      const want = Math.atan2(dx, dz); Q.face += angDiff(Q.face, want) * Math.min(1, dt * 3);
      if (dist > 6) { move = 1; Q.pos.x += Math.sin(Q.face) * 6 * dt; Q.pos.z += Math.cos(Q.face) * 6 * dt; }
      if (Q.t > (phase2 ? 1.1 : 1.7)) {
        Q.n++; Q.t = 0;
        const babies = EN.filter(e => e.kind === 'baby' && !e.ko).length;
        const r = Math.random();
        if (phase2 && (Q.n % 3 === 0)) { Q.st = 'jump'; Snd.play('roar', 1, 0.7); }
        else if (babies < 3 && Q.n % 4 === 2) Q.st = 'babies';
        else if (dist < 9 && r < 0.65) Q.st = 'stab';
        else Q.st = 'web';
      }
    } else if (Q.st === 'stab') {
      const k = Q.t / 0.75; atkPose = Math.min(1, k); warn = Math.sin(Q.t * 30) * 0.5 + 0.5;
      if (k < 1) { const want = Math.atan2(dx, dz); Q.face += angDiff(Q.face, want) * Math.min(1, dt * 4); }
      else if (k < 1.35) { move = 1; Q.pos.x += Math.sin(Q.face) * 24 * dt; Q.pos.z += Math.cos(Q.face) * 24 * dt; atkPose = 1;
        if (dist < 5.5 && Math.abs(angDiff(Q.face, Math.atan2(dx, dz))) < 1.1 && !Q.stabbed) { Q.stabbed = true; hurtPlayer(45, Q.pos, 14); Snd.play('slam', 1, 0.7); } }
      else { Q.st = 'idle'; Q.t = 0; Q.stabbed = false; }
    } else if (Q.st === 'web') {
      const want = Math.atan2(dx, dz); Q.face += angDiff(Q.face, want) * Math.min(1, dt * 5);
      atkPose = 0.4;
      const shots = phase2 ? 5 : 3;
      if (Q.t > 0.45 && (Q.webN || 0) < shots && Q.t > 0.45 + (Q.webN || 0) * 0.28) { Q.webN = (Q.webN || 0) + 1; shootWeb(V(Q.pos.x + Math.sin(Q.face) * 3, 0, Q.pos.z + Math.cos(Q.face) * 3), 4, 20, 12, 2.4); }
      if (Q.t > 0.6 + shots * 0.28) { Q.st = 'idle'; Q.t = 0; Q.webN = 0; }
    } else if (Q.st === 'babies') {
      atkPose = 0.6; warn = 0.4;
      if (Q.t > 0.6 && !Q.spawned) { Q.spawned = true; Snd.play('qhiss', 1, 1.2);
        for (let i = 0; i < 3; i++) { const a = Q.face + (i - 1) * 1.2; const p = V(Q.pos.x + Math.sin(a) * 5, 0, Q.pos.z + Math.cos(a) * 5); collide(p, 0.5); spawnEnemy('baby', p.x, p.z, 'bath'); burst(V(p.x, 1, p.z), 0xffffff, 8, 3, 0.15); } }
      if (Q.t > 1.2) { Q.st = 'idle'; Q.t = 0; Q.spawned = false; }
    } else if (Q.st === 'jump') {
      if (Q.t < 0.3) { atkPose = 0.5; }
      else if (Q.t < 1.4) {
        if (!Q.marked) { Q.marked = true; Q.landAt.set(clamp(P.pos.x, 74, 106), 0, clamp(P.pos.z, -81, -45)); Q.from = Q.pos.clone(); }
        const k = (Q.t - 0.3) / 1.1; Q.pos.lerpVectors(Q.from, Q.landAt, ease(k)); Q.y = Math.sin(k * Math.PI) * 14;
        Q.mark.visible = true; Q.mark.position.set(Q.landAt.x, 0.07, Q.landAt.z); Q.mark.scale.setScalar(2 + k * 5);
        if (k > 0.7) Q.landAt.lerp(V(P.pos.x, 0, P.pos.z), 0); // locked
      } else if (!Q.landed) {
        Q.landed = true; Q.y = 0; Q.mark.visible = false; shake = 2; buzz(120); Snd.play('boom', 1, 0.7); Snd.play('slam', 1, 0.5);
        burst(V(Q.pos.x, 0.5, Q.pos.z), 0xd8d0c0, 26, 10, 0.4, 0.8);
        Q.ringT = 0; Q.ring.visible = true; Q.ring.position.set(Q.pos.x, 0.1, Q.pos.z);
        if (dist < 5) hurtPlayer(40, Q.pos, 16);
        Q.stun = 2.4; toast('SHE IS DIZZY! HIT HER NOW!', 1.6);
      } else {
        Q.stun -= dt;
        if (Q.stun <= 0) { Q.st = 'idle'; Q.t = 0; Q.landed = false; Q.marked = false; }
      }
    }
    // shockwave ring: jump over it
    if (Q.ringT >= 0) {
      Q.ringT += dt; const R = Q.ringT * 16;
      Q.ring.scale.setScalar(R); Q.ring.material.opacity = Math.max(0, 0.9 - Q.ringT * 0.9);
      const pd = Math.hypot(P.pos.x - Q.ring.position.x, P.pos.z - Q.ring.position.z);
      if (Math.abs(pd - R) < 0.9 && P.y < 0.3 * P.sz && !Q.ringHit) { Q.ringHit = true; hurtPlayer(25, Q.ring.position, 10); }
      if (Q.ringT > 1.1) { Q.ringT = -1; Q.ring.visible = false; Q.ringHit = false; }
    }
    Q.pos.x = clamp(Q.pos.x, 74, 106); Q.pos.z = clamp(Q.pos.z, -81, -45);
    collide(Q.pos, 3.2);
    const rr = 3.4 + P.sz * 0.35;
    if (dist < rr && dist > 0.01 && Q.y < 2) { P.pos.x = Q.pos.x + dx / dist * rr; P.pos.z = Q.pos.z + dz / dist * rr; }
    $('boss').querySelector('i').style.width = (Q.hp / Q.max * 100) + '%';
  }
  const stunned = Q.st === 'jump' && Q.landed;
  Q.b.root.position.set(Q.pos.x, Q.y, Q.pos.z); Q.b.root.rotation.y = Q.face;
  Q.b.update(dt, { t: T, move, atk: atkPose, ko: Q.ko, hurt: Q.hurt, warn });
  if (stunned && Math.random() < dt * 8) burst(V(Q.pos.x, 7, Q.pos.z), 0xffe23b, 1, 3, 0.25, 0.6, 0.5, 0.2);
}
function queenDown() {
  Q.ko = true; Q.koT = 0; Q.on = false; D().queen = true; Q.st = 'ko'; Q.y = 0; Q.ring.visible = false; Q.mark.visible = false;
  for (const e of [...EN]) if (e.kind === 'baby') { e.ko = true; e.koT = 15; }
  $('boss').style.display = 'none';
  banner('QUEEN DOWN!', 'Eat her!'); Snd.play('fanfare', 0.8, 1, 0); Snd.playMusic('m_explore2');
  spawnFood('cake', 90, -50, false);
  toast('A carrot cake! Eat everything until SIZE 4!', 3);
  setStep(8);
}

// ---------------------------------------------------------------- combat
function tryPunch() {
  if (P.ko || P.rollT > 0 || P.flexT != null) return;
  if (P.punch) { P.queued = true; return; }
  startPunch();
}
function startPunch() {
  const kind = P.combo === 2 ? 'slam' : 'jab';
  P.punch = { t: 0, side: P.combo % 2 === 0 ? 1 : -1, kind, hit: false, dur: kind === 'slam' ? 0.42 : 0.28 };
  P.combo = (P.combo + 1) % 3; P.comboT = 0.7; P.punches = (P.punches || 0) + 1;
  // auto-aim at the closest thing in front
  let best = null, bd = 3 + P.sz * 2.4;
  const cands = EN.filter(e => !e.ko).map(e => ({ p: e.pos, r: e.r }));
  if (Q.on && !Q.ko) cands.push({ p: Q.pos, r: 3.2 });
  if (W.door && !W.door.open) cands.push({ p: V(90, 0, -41), r: 0.5, door: true });
  for (const c of cands) {
    const d = Math.hypot(c.p.x - P.pos.x, c.p.z - P.pos.z) - c.r;
    if (d < bd && Math.abs(angDiff(P.face, Math.atan2(c.p.x - P.pos.x, c.p.z - P.pos.z))) < 1.6) { bd = d; best = c; }
  }
  if (best) P.face = Math.atan2(best.p.x - P.pos.x, best.p.z - P.pos.z);
  Snd.play('whoosh', 0.5, kind === 'slam' ? 0.7 : 1.3);
}
function doHit() {
  const s = stats(), slam = P.punch.kind === 'slam';
  const fx = Math.sin(P.face), fz = Math.cos(P.face);
  const reach = (slam ? 1.25 : 0.95) * P.sz;
  const hx = P.pos.x + fx * reach * 0.6, hz = P.pos.z + fz * reach * 0.6;
  let any = false;
  const hitOne = (pos, r, big, apply) => {
    const d = Math.hypot(pos.x - hx, pos.z - hz) - r;
    const ang = Math.abs(angDiff(P.face, Math.atan2(pos.x - P.pos.x, pos.z - P.pos.z)));
    if (d < reach * (slam ? 1.1 : 0.8) && (ang < (slam ? 1.7 : 1.1) || d < 0.2)) { apply(); any = true; return true; }
    return false;
  };
  for (const e of EN) {
    if (e.ko) continue;
    hitOne(e.pos, e.r, false, () => {
      let dmg = s.dmg * (slam ? 1.8 : 1), crit = Math.random() < 0.12; if (crit) dmg *= 2;
      if (e.size > P.sz * 1.45) { dmg *= 0.55; if (!e.warnedBig) { e.warnedBig = true; toast('That bug is BIG. Get bigger or hit the GYM!', 1.8); } }
      e.hp -= dmg; e.hurt = 1;
      const kb = clamp(P.sz / e.size, 0.2, 3) * (slam ? 9 : 5);
      e.vel.set(Math.sin(P.face) * kb, 0, Math.cos(P.face) * kb);
      if (e.st === 'atk' && dmg > e.max * 0.2) { e.st = 'chase'; e.atk = 0; e.warn = 0; }
      floatText(Math.round(dmg) + (crit ? '!' : ''), V(e.pos.x, e.size * 1.2, e.pos.z), crit ? 'pow' : '', 0.7);
      if (e.hp <= 0) koEnemy(e);
    });
  }
  if (Q.on && !Q.ko) hitOne(Q.pos, 3.2, true, () => {
    const stunned = Q.st === 'jump' && Q.landed;
    let dmg = s.dmg * (slam ? 1.8 : 1) * (stunned ? 1.7 : 1), crit = Math.random() < 0.12; if (crit) dmg *= 2;
    Q.hp -= dmg; Q.hurt = 1;
    floatText(Math.round(dmg) + (crit ? '!' : ''), V(Q.pos.x, 7, Q.pos.z), crit || stunned ? 'pow' : '', 0.7);
    if (Q.hp <= 0) queenDown();
  });
  if (W.door && !W.door.open) {
    const dpos = V(clamp(P.pos.x, 82, 98), 0, -41);
    hitOne(dpos, 0.3, true, () => {
      if (P.sz < 3) { toast('Too small to push this door. Get to SIZE 3!', 2); Snd.play('door', 0.7, 1.3); return; }
      P.doorHits++; W.door.mesh.rotation.y = -0.08 * P.doorHits; Snd.play('door', 1, 0.8); shake = 1;
      if (P.doorHits >= 3) { W.door.open = true; W.door.box.off = true; W.camBoxes.forEach(b => { if (b.x0 === 82 && b.x1 === 98) b.off = true; }); D().door = true; Snd.play('boom', 1, 0.9); banner('BUSTED IT OPEN!'); setStep(7); }
    });
  }
  if (any) {
    hitStop = slam ? 0.09 : 0.055; shake = Math.max(shake, slam ? 1.3 : 0.6); buzz(slam ? 35 : 18);
    Snd.play('punch' + pick(['03', '10', '20', '27']), 0.9, slam ? 0.75 : 1.05);
    floatText(pick(POW), V(hx, P.sz * 1.3, hz), 'pow', 0.6, 80);
    burst(V(hx, 0.6 * P.sz, hz), 0xffffff, 6, 5, 0.06 * P.sz, 0.3);
  }
  if (slam) { burst(V(hx, 0.1, hz), 0xd8c8b0, 14, 6, 0.08 * P.sz, 0.5, 0.5); Snd.play('slam2', 0.7, 0.9); }
}
function koEnemy(e) {
  e.ko = true; e.koT = 0; e.st = 'ko'; e.warn = 0; e.bites = Math.max(1, Math.ceil(e.size / P.sz * 2));
  Snd.play('bug' + (1 + (Math.random() * 4 | 0)), 0.9, 0.8); Snd.play('boing', 0.6, 1.2);
  burst(V(e.pos.x, e.size, e.pos.z), 0xffe23b, 10, 5, 0.1 * e.size, 0.6);
  D().kos++; if (D().step === 1) setStep(2);
}

// ---------------------------------------------------------------- eating
function gain(value, pos, prot) {
  const s = stats();
  const v = value * s.eatBonus;
  D().mass += v;
  const pr = prot != null ? prot : Math.max(1, Math.round(v * 30));
  D().protein += pr; D().eaten++;
  P.hp = Math.min(s.maxhp, P.hp + s.maxhp * Math.min(0.25, 0.03 + v * 0.1));
  floatText('+' + pr, pos, 'food', 0.9, 70);
}
function tryEat(dt) {
  P.chompCd -= dt;
  if (P.chompCd > 0 || P.ko || P.punch) return;
  const s = stats(), r0 = P.sz * 0.42;
  // knocked-out bugs
  for (const e of EN) {
    if (!e.ko) continue;
    const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
    if (d < r0 + e.r + 0.25) {
      chomp(V(e.pos.x, e.size * 0.4, e.pos.z), e.pos);
      e.bites -= s.bite; e.b.root.scale.setScalar(e.size * Math.max(0.35, 0.35 + 0.65 * Math.max(0, e.bites) / Math.ceil(e.size / P.sz * 2)));
      if (e.bites <= 0) {
        gain(e.E.value, V(e.pos.x, e.size, e.pos.z), e.E.prot + Math.round(e.E.value * 20));
        if (e.size > P.sz * 0.6) Snd.play(pick(['burp1', 'burp2']), 0.8, 1.2);
        removeEnemy(e);
        if (D().step === 2) setStep(3);
      }
      P.chompCd = s.chompCd; return;
    }
  }
  // the queen
  if (Q.ko && Q.b.root.visible && Q.bites > 0) {
    const d = Math.hypot(Q.pos.x - P.pos.x, Q.pos.z - P.pos.z);
    if (d < r0 + 3.6) {
      chomp(V(Q.pos.x, 2, Q.pos.z), Q.pos); Q.bites -= s.bite;
      Q.b.root.scale.setScalar(Q.size * Math.max(0.3, Q.bites / 10));
      if (Q.bites <= 0) { gain(20, V(Q.pos.x, 4, Q.pos.z), 600); Q.b.root.visible = false; Snd.play('burp1', 1, 0.6); banner('BIG BURP', 'The Queen is gone'); }
      P.chompCd = s.chompCd; return;
    }
  }
  // food
  for (const f of W.foods) {
    if (!f.alive) continue;
    const d = Math.hypot(f.mesh.position.x - P.pos.x, f.mesh.position.z - P.pos.z);
    if (d < r0 + f.r + 0.2) {
      if (P.sz + 0.001 < f.F.need) { hint(`${f.F.name}: need SIZE ${f.F.need.toFixed(1)}`, 0.5); continue; }
      chomp(V(f.mesh.position.x, Math.min(f.h, P.sz) * 0.6, f.mesh.position.z), f.mesh.position);
      const took = Math.min(s.bite, f.bites); f.bites -= took;
      if (f.F.bites > 1) gain(f.F.value * took / f.F.bites, V(f.mesh.position.x, f.h + 0.4, f.mesh.position.z));
      if (f.bites <= 0) {
        if (f.F.bites === 1) gain(f.F.value, V(f.mesh.position.x, 0.6, f.mesh.position.z));
        f.alive = false; f.mesh.visible = false; f.timer = f.F.respawn * rand(0.8, 1.2);
        if (f.F.value > 0.8) Snd.play(pick(['burp1', 'burp2']), 0.7, 1.3);
      } else setFoodBites(f);
      if (D().step === 0 && D().eaten >= 6) setStep(1);
      P.chompCd = s.chompCd; return;
    }
  }
}
function chomp(at, faceTo) {
  P.chompT = 0.22; P.face = Math.atan2(faceTo.x - P.pos.x, faceTo.z - P.pos.z);
  Snd.play('eat' + (1 + (Math.random() * 4 | 0)), 0.8, 1.35);
  burst(at, 0xd9a35c, 4, 2.5, 0.05 * P.sz, 0.4);
}
function updFoods(dt) {
  for (const f of W.foods) {
    if (f.alive) {
      if (f.lockT != null) f.lockT -= dt;
      continue;
    }
    if (!f.home) continue;
    f.timer -= dt;
    if (f.timer <= 0 && Math.hypot(f.x - P.pos.x, f.z - P.pos.z) > 8 + P.sz * 2) { f.alive = true; f.bites = f.F.bites; f.mesh.visible = true; setFoodBites(f); }
  }
}

// ---------------------------------------------------------------- objectives
const STEPS = [
  'Eat crumbs to grow. Just run into them!',
  'Punch a bug! Tap <b>PUNCH</b> (3 taps = big slam)',
  'Knocked-out bugs are food. Run into one to eat it!',
  'Protein = gains. Tap <b>GYM</b> to get buff!',
  'Get to <b>SIZE 1.5</b> and eat a kiwi',
  'Get to <b>SIZE 2</b> and go into the living room',
  'Get to <b>SIZE 3</b>, then punch the bathroom door open',
  'Beat the <b>SPIDER QUEEN</b>',
  'Eat everything until you hit <b>SIZE 4</b>',
  'House cleared! Keep growing and get swole',
];
function setStep(n) { if (D().step >= n) return; D().step = n; $('obj').innerHTML = STEPS[n]; Snd.play('bell', 0.4, 1.2); Save.save(); }
function checkSteps() {
  const d = D();
  if (d.step === 3 && d.firstGym) setStep(4);
  if (d.step === 4 && P.sz >= 1.5) setStep(5);
  if (d.step === 5 && P.sz >= 2 && zoneAt(P.pos.x, P.pos.z).id === 'living') setStep(6);
  if (d.step === 6 && d.door) setStep(7);
  if (d.step === 7 && d.queen) setStep(8);
  if (d.step >= 8 && d.queen && P.sz >= TIER_GOAL && !d.tierDone && state === 'play') tierUp();
  if (d.step < 3 && d.protein >= 12 && !d.firstGym && d.step >= 2) setStep(3);
  $('gymBtn').classList.toggle('pulse', !d.firstGym && d.protein >= 12);
}

// ---------------------------------------------------------------- HUD
let lastZone = '';
function updHUD() {
  const s = stats();
  $('sizeNum').textContent = P.sz.toFixed(P.sz < 10 ? 2 : 1);
  const cm = P.sz * 6;
  $('sizeCm').textContent = cm < 100 ? cm.toFixed(1) + ' cm' : (cm / 100).toFixed(2) + ' m';
  const hpk = clamp(P.hp / s.maxhp, 0, 1);
  $('hpBar').querySelector('i').style.width = (hpk * 100) + '%'; $('hpBar').classList.toggle('low', hpk < 0.3);
  const goal = TIER_GOAL, k = clamp((P.sz - 1) / (goal - 1), 0, 1);
  $('growBar').querySelector('i').style.width = (k * 100) + '%';
  $('growTxt').textContent = D().tierDone ? 'HOUSE CLEARED' : 'TO SIZE ' + goal;
  $('protN').textContent = D().protein;
  const z = zoneAt(P.pos.x, P.pos.z);
  if (z.id !== lastZone) {
    if (lastZone) banner(z.name);
    lastZone = z.id;
    if (z.id === 'bath' && !D().queen && !Q.on) startBoss();
    else if (!Q.on) Snd.playMusic(z.id === 'kitchen' ? 'm_explore' : 'm_explore2');
  }
}

// ---------------------------------------------------------------- the gym
const UPS = [
  { id: 'arms', name: 'ARMS', ds: 'Punch harder. Biceps get HUGE.', col: '#ff6b6b' },
  { id: 'chest', name: 'CHEST', ds: 'More health. Pecs + abs.', col: '#6bb8ff' },
  { id: 'legs', name: 'LEGS', ds: 'Run faster.', col: '#7dff7a' },
  { id: 'jaws', name: 'JAWS', ds: 'Bigger bites, eat faster, more protein.', col: '#ffd23b' },
];
const MAXLV = 10;
const cost = lv => Math.round(12 * Math.pow(1.5, lv));
function buildGym() {
  const box = $('ups'); box.innerHTML = '';
  for (const u of UPS) {
    const lv = D().up[u.id];
    const el = document.createElement('div'); el.className = 'up';
    el.innerHTML = `<div class="ic" style="background:${u.col}">${gymIcon(u.id)}</div><div class="tx"><div class="nm o">${u.name} <span style="font-size:14px">LV ${lv}</span></div><div class="ds">${u.ds}</div><div class="pips">${Array.from({ length: MAXLV }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div>` +
      (lv >= MAXLV ? '<button disabled>MAX</button>' : `<button ${D().protein < cost(lv) ? 'disabled' : ''}><span class="pi"></span>${cost(lv)}</button>`);
    const b = el.querySelector('button');
    if (lv < MAXLV) b.onclick = () => buy(u);
    box.appendChild(el);
  }
  $('protN2').textContent = D().protein;
}
function gymIcon(id) {
  const s = 'position:absolute;background:#fff;border:2px solid #22101a;';
  if (id === 'arms') return `<i style="${s}left:8px;top:22px;width:34px;height:14px;border-radius:8px"></i><i style="${s}left:22px;top:8px;width:18px;height:22px;border-radius:50%"></i>`;
  if (id === 'chest') return `<i style="${s}left:6px;top:14px;width:19px;height:16px;border-radius:50%"></i><i style="${s}left:24px;top:14px;width:19px;height:16px;border-radius:50%"></i><i style="${s}left:17px;top:32px;width:14px;height:8px;border-radius:4px"></i>`;
  if (id === 'legs') return `<i style="${s}left:16px;top:6px;width:16px;height:26px;border-radius:8px"></i><i style="${s}left:12px;top:30px;width:26px;height:10px;border-radius:6px"></i>`;
  return `<i style="${s}left:8px;top:10px;width:32px;height:24px;border-radius:50% 50% 30% 30%"></i><i style="${s}left:16px;top:28px;width:7px;height:12px;border-radius:2px"></i><i style="${s}left:25px;top:28px;width:7px;height:12px;border-radius:2px"></i>`;
}
function buy(u) {
  const lv = D().up[u.id], c = cost(lv);
  if (D().protein < c || lv >= MAXLV) return;
  D().protein -= c; D().up[u.id]++; D().firstGym = true;
  P.model.band.visible = true;
  P.model.setUpgrades(D().up);
  P.hp = stats().maxhp;
  P.flexT = 0; Snd.play('ooh', 0.9, 1.5); Snd.play('boing', 0.6, 0.9);
  setTimeout(() => Snd.play('sq05', 0.6, 1.8), 300);
  floatText('+' + u.name + '!', V(P.pos.x, P.y + 1.8 * P.sz, P.pos.z), 'pow', 1.2, 50);
  burst(V(P.pos.x, P.sz, P.pos.z), 0xffe86b, 14, 4, 0.06 * P.sz, 0.8, 1, 0.4);
  Save.save(); buildGym();
}
function openGym() {
  if (state !== 'play' || P.ko) return;
  state = 'gym'; $('gym').classList.add('open'); buildGym(); Snd.playMusic('m_gym'); Input.reset();
  body.classList.remove('play');
}
function closeGym() {
  $('gym').classList.remove('open'); state = 'play'; body.classList.add('play'); P.flexT = null;
  lastZone = ''; if (Q.on) Snd.playMusic('m_boss');
}

// ---------------------------------------------------------------- player update
const _mv = V();
function updPlayer(dt) {
  const s = stats();
  P.sz = size();
  P.szShow = damp(P.szShow, P.sz, 3, dt);
  P.hurt = Math.max(0, P.hurt - dt * 3); P.inv -= dt; P.lastHit += dt; P.rollCd -= dt; P.slowT -= dt;
  if (P.chompT > 0) P.chompT -= dt;
  if (P.flexT != null) { P.flexT += dt; if (P.flexT > 1.6) P.flexT = null; }
  if (P.ko) {
    P.koT += dt;
    if (P.koT > 2.4) {
      P.ko = false; P.pos.copy(W.hole); P.pos.x += 4; P.vel.set(0, 0, 0); P.hp = s.maxhp; P.face = Math.PI / 2; Cam.yaw = -Math.PI / 2; camFollow(0, true);
      if (Q.on) { Q.on = false; $('boss').style.display = 'none'; Q.pos.copy(W.queenHome); Q.st = 'idle'; Q.hp = Q.max; lastZone = ''; for (const e of [...EN]) if (e.kind === 'baby') removeEnemy(e); }
    }
  } else {
    if (P.lastHit > 4 && P.hp < s.maxhp) P.hp = Math.min(s.maxhp, P.hp + s.maxhp * 0.07 * dt);
    const m = Input.readMove();
    const fx = -Math.sin(Cam.yaw), fz = -Math.cos(Cam.yaw), rx = Math.cos(Cam.yaw), rz = -Math.sin(Cam.yaw);
    _mv.set(rx * m.x - fx * m.y, 0, rz * m.x - fz * m.y);
    let spd = s.speed * (P.slowT > 0 ? 0.45 : 1) * (P.punch ? 0.35 : 1) * (P.chompT > 0 ? 0.6 : 1);
    if (P.flexT != null) spd = 0;
    if (m.d > 0.08 && spd > 0) {
      const want = Math.atan2(_mv.x, _mv.z);
      if (!P.punch) P.face += angDiff(P.face, want) * Math.min(1, dt * 14);
      P.pos.x += _mv.x * spd * dt; P.pos.z += _mv.z * spd * dt;
      if (Input.camId === null) Cam.yaw += angDiff(Cam.yaw, Math.atan2(-_mv.x, -_mv.z)) * Math.min(1, dt * 1.1 * Math.abs(m.x));
    }
    P.move = damp(P.move, m.d * (spd > 0 ? 1 : 0), 10, dt);
    // roll
    if (Input.dash && P.rollCd <= 0 && !P.punch) { P.rollT = 0.32; P.rollCd = 0.75; P.inv = 0.35; Snd.play('whoosh', 0.7, 0.8); if (m.d > 0.1) P.face = Math.atan2(_mv.x, _mv.z); }
    if (P.rollT > 0) { P.rollT -= dt; P.pos.x += Math.sin(P.face) * s.speed * 1.9 * dt; P.pos.z += Math.cos(P.face) * s.speed * 1.9 * dt; }
    // jump
    if (Input.jump && P.onGround) { P.vy = Math.sqrt(2 * 30 * Math.pow(P.sz, 0.6) * 1.1 * P.sz); P.onGround = false; Snd.play('jump', 0.6, 1.3); }
    // punch
    if (Input.punch) tryPunch();
    if (P.punch) {
      P.punch.t += dt;
      const hitAt = P.punch.kind === 'slam' ? 0.24 : 0.1;
      if (!P.punch.hit && P.punch.t >= hitAt) { P.punch.hit = true; doHit(); }
      if (P.punch.t >= P.punch.dur) { P.punch = null; if (P.queued) { P.queued = false; startPunch(); } }
    }
    P.comboT -= dt; if (P.comboT <= 0 && !P.punch) P.combo = 0;
    tryEat(dt);
  }
  // physics
  P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; P.vel.multiplyScalar(Math.exp(-7 * dt));
  if (!P.onGround) {
    P.vy -= 30 * Math.pow(P.sz, 0.6) * dt; P.y += P.vy * dt;
    if (P.y <= 0) { P.y = 0; P.vy = 0; P.onGround = true; burst(V(P.pos.x, 0.05, P.pos.z), 0xe0d6c8, 5, 2, 0.05 * P.sz, 0.35, 0.4); Snd.play('plop', 0.4, 1.1); }
  }
  collide(P.pos, P.sz * 0.33);
  const M = P.model;
  M.root.position.set(P.pos.x, P.y, P.pos.z); M.root.rotation.y = P.face;
  const sq = P.onGround ? 1 : 1 + clamp(P.vy * 0.02, -0.15, 0.2);
  M.root.scale.set(P.szShow / Math.sqrt(sq), P.szShow * sq, P.szShow / Math.sqrt(sq));
  M.shadow.position.y = 0.02 - P.y / P.szShow;
  M.update(dt, { t: T, move: P.move, punch: P.punch, flex: P.flexT, chomp: P.chompT, hurt: P.hurt, ko: P.ko, roll: P.rollT, air: !P.onGround });
}

// ---------------------------------------------------------------- cutscene helpers
let cine = null;
function cineStart(dur, done) { cine = { t: 0, dur, done }; body.classList.add('cine'); }
function cineUpd(dt) {
  if (!cine) return false;
  cine.t += dt;
  if (Q.on && Q.st === 'intro') {
    const k = clamp(cine.t / cine.dur, 0, 1);
    const tgt = V(Q.pos.x, 4, Q.pos.z);
    camera.position.set(Q.pos.x + Math.sin(Q.face + 0.6) * (16 - k * 4), 7 + k * 2, Q.pos.z + Math.cos(Q.face + 0.6) * (16 - k * 4)); camera.lookAt(tgt);
    Q.b.update(dt, { t: T, move: 0, atk: Math.sin(k * Math.PI) * 0.8, ko: false, hurt: 0, warn: 0 });
  }
  if (cine.t >= cine.dur) { const d = cine.done; cine = null; body.classList.remove('cine'); camFollow(0, true); if (d) d(); }
  return true;
}
function setNight(n) {
  W.hemi.intensity = n ? 0.6 : 1.15; W.hemi.color.set(n ? 0x8094ff : 0xfff3dd); W.hemi.groundColor.set(n ? 0x2a2440 : 0x6a5242);
  W.sun.intensity = n ? 1.5 : 2.2; W.sun.color.set(n ? 0x9ab4ff : 0xffe6c0);
  renderer.toneMappingExposure = n ? 1.0 : 1.05;
  if (W.night) W.night.visible = n;
  W.group.traverse(o => { if (o.material && o.material.isMeshBasicMaterial && o.material.color && o.material.color.getHex && (o.material.color.getHex() === 0xfff6d8 || o.material.color.getHex() === 0x223366)) o.material.color.set(n ? 0x223366 : 0xfff6d8); });
}
function sunFollow(x, z, s) {
  const sun = W.sun; sun.position.set(x + 30, 70, z + 45); sun.target.position.set(x, 0, z);
  const e = 14 + s * 9; const c = sun.shadow.camera;
  if (c.right !== e) { c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 10; c.far = 200; c.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------- OPENING: the cat eats them, you run
const OP = { t: 0, cat: null, mom: null, dad: null, cheese: null, phase: 0, slamT: 0, slamAt: V(), mark: null, arrow: null, catPos: V(), catFace: 0, gulped: 0 };
function startOpening() {
  state = 'opening'; body.classList.remove('title'); body.classList.add('play', 'cine', 'chase'); $('skip').style.display = 'block';
  setNight(true); Snd.playMusic(null);
  OP.t = 0; OP.phase = 0; OP.gulped = 0; OP.ending = false; OP.bonk = 0; OP.burp = 0;
  OP.mom = new MouseModel({ fur: 0xa48f86, bow: true, angry: false }); OP.dad = new MouseModel({ fur: 0x76655d, stache: true, angry: false });
  OP.mom.root.position.set(18, 0, 18); OP.dad.root.position.set(20.5, 0, 16.5);
  OP.mom.root.rotation.y = 0.6; OP.dad.root.rotation.y = -0.9;
  scene.add(OP.mom.root, OP.dad.root);
  OP.cheese = spawnFood('cheese', 19.5, 19.5, false); OP.cheese.mesh.scale.setScalar(1.3);
  OP.cat = new CatModel(); OP.catPos.set(62, 0, -2); OP.catFace = -1.5; scene.add(OP.cat.root);
  OP.cat.root.scale.setScalar(1.7);
  P.pos.set(14, 0, 22); P.face = 2.3; P.y = 0; P.hp = stats().maxhp; P.model.band.visible = false;
  P.model.root.scale.setScalar(1); P.szShow = 1;
  OP.mark = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0xff0033, transparent: true, opacity: 0.4, depthWrite: false }));
  OP.mark.rotation.x = -Math.PI / 2; OP.mark.position.y = 0.08; OP.mark.visible = false; scene.add(OP.mark);
  const ap = new Parts().add(G.cone(12), 0xffd23b, [0, 0, 0], [0.9, 1.6, 0.9], [Math.PI, 0, 0]).add(G.cyl(1, 1, 10), 0xffd23b, [0, 1.4, 0], [0.4, 1.6, 0.4]);
  OP.arrow = ap.build(VC_TOON()); OP.arrow.position.set(-37, 4, 0); OP.arrow.visible = false; scene.add(OP.arrow);
  for (const e of EN) e.b.root.visible = false;
  $('fade').style.opacity = 0;
}
function opCam(px, py, pz, lx, ly, lz, k = 1) { camera.position.lerp(V(px, py, pz), k); Cam.look.lerp(V(lx, ly, lz), k); camera.lookAt(Cam.look); }
function updOpening(dt) {
  OP.t += dt; const t = OP.t;
  const cat = OP.cat, mom = OP.mom, dad = OP.dad;
  let cst = { t: T, move: 0, crouch: 0, leap: 0, jaw: 0, headX: 0, headY: 0 };
  mom.update(dt, { t: T, move: 0, chomp: (t % 1.1) < 0.22 && OP.gulped < 1 ? t % 1.1 : 0 });
  dad.update(dt, { t: T + 0.5, move: 0, chomp: ((t + 0.5) % 1.3) < 0.22 && OP.gulped < 2 ? (t + 0.5) % 1.3 : 0 });
  if (OP.phase === 0) { // the family eating cheese
    opCam(12, 2.0, 25.5, 19, 0.7, 17.5, t < 0.1 ? 1 : 0.05);
    P.model.update(dt, { t: T, move: 0, chomp: 0 });
    if (t > 0.3 && t < 0.4) Snd.play('sq03', 0.6, 1.8);
    if (t > 3.4) { OP.phase = 1; Snd.play('meow', 0.9, 0.55, 0); }
  } else if (OP.phase === 1) { // the cat creeps in
    const k = clamp((t - 3.4) / 3, 0, 1);
    OP.catPos.lerpVectors(V(62, 0, -2), V(26, 0, 4), ease(k)); OP.catFace = Math.atan2(19 - OP.catPos.x, 18 - OP.catPos.z);
    cst.move = 0.6; cst.crouch = 0.6 + Math.sin(t * 3) * 0.1;
    opCam(16, 1.2, 23, OP.catPos.x, 6, OP.catPos.z, 0.06);
    P.model.update(dt, { t: T, move: 0 });
    if (t > 6.5) { OP.phase = 2; Snd.play('qhiss', 0.7, 1.4); }
  } else if (OP.phase === 2) { // pounce + gulp gulp
    const k = clamp((t - 6.5) / 0.6, 0, 1);
    OP.catPos.lerpVectors(V(26, 0, 4), V(21.5, 0, 12.5), ease(k));
    cst.leap = Math.sin(k * Math.PI); cat.root.position.y = Math.sin(k * Math.PI) * 6;
    cst.jaw = t > 6.9 ? 1 : 0; cst.headX = 0.5;
    opCam(10, 3, 27, 20, 3, 14, 0.08);
    if (t > 7.4 && OP.gulped === 0) { OP.gulped = 1; mom.root.visible = false; Snd.play('scream', 0.8, 1.9); Snd.play('eat2', 1, 0.6); shake = 1; }
    if (t > 7.4) cst.jaw = Math.max(0, 1 - (t - 7.4) * 4);
    if (t > 8.0) { cst.jaw = Math.min(1, (t - 8.0) * 6); cst.headX = 0.7; }
    if (t > 8.3 && OP.gulped === 1) { OP.gulped = 2; dad.root.visible = false; Snd.play('scream', 0.8, 1.5); Snd.play('eat1', 1, 0.6); shake = 1; }
    if (t > 8.3) cst.jaw = Math.max(0, 1 - (t - 8.3) * 4);
    if (t > 9.0) { cst.jaw = 0.8; cst.headX = -0.3; if (!OP.burp) { OP.burp = 1; Snd.play('burp2', 1, 0.5, 0); } }
    P.model.update(dt, { t: T, move: 0, hurt: t > 7.4 && t < 7.6 ? 0.3 : 0 });
    if (t > 10.2) { OP.phase = 3; }
  } else if (OP.phase === 3) { // the cat looks at YOU
    cst.headY = 0.7; cst.headX = 0.2; cst.jaw = 0.3;
    opCam(13, 1.5, 24.5, 21, 6, 13, 0.1);
    P.model.update(dt, { t: T, move: 0 });
    if (t > 11.4) {
      OP.phase = 4; $('run').classList.add('show'); Snd.play('meow', 1, 0.75, 0); Snd.playMusic('m_chase', 0.2);
      body.classList.remove('cine'); $('obj').innerHTML = 'GET TO THE <b>MOUSE HOLE!</b>';
      OP.arrow.visible = true; Cam.yaw = Math.atan2(P.pos.x - 21, P.pos.z - 13); camFollow(0, true); Input.reset(); OP.slamT = 2.4; OP.chaseT = 0;
    }
  } else if (OP.phase === 4) { // the chase (you can't lose, just run)
    OP.chaseT += dt;
    const d = Math.hypot(P.pos.x - OP.catPos.x, P.pos.z - OP.catPos.z);
    const want = Math.atan2(P.pos.x - OP.catPos.x, P.pos.z - OP.catPos.z);
    OP.catFace += angDiff(OP.catFace, want) * Math.min(1, dt * 3);
    const cs = OP.chaseT < 1.1 ? 0 : d > 14 ? 9.5 : d < 7 ? 4.5 : 6.2;
    OP.catPos.x += Math.sin(OP.catFace) * cs * dt; OP.catPos.z += Math.cos(OP.catFace) * cs * dt;
    collide(OP.catPos, 2.5); cst.move = cs > 0 ? 1 : 0; if (cs === 0) { cst.headX = -0.3; cst.jaw = 0.6; } cst.jaw = 0.25 + Math.sin(t * 6) * 0.15;
    OP.slamT -= dt;
    if (OP.slamT <= 0 && !OP.mark.visible) { OP.mark.visible = true; OP.slamAt.set(P.pos.x + P.vel.x * 0.3 + Math.sin(P.face) * 3, 0.08, P.pos.z + Math.cos(P.face) * 3); OP.markT = 0.7; }
    if (OP.mark.visible) {
      OP.markT -= dt; OP.mark.position.set(OP.slamAt.x, 0.08, OP.slamAt.z); OP.mark.scale.setScalar(2.4 + Math.sin(T * 20) * 0.2);
      cst.leap = 0.5;
      if (OP.markT <= 0) {
        OP.mark.visible = false; OP.slamT = rand(1.3, 2); shake = 1.6; buzz(60); Snd.play('slam', 1, 0.7);
        burst(V(OP.slamAt.x, 0.3, OP.slamAt.z), 0xe0d6c8, 14, 7, 0.12, 0.5);
        if (Math.hypot(P.pos.x - OP.slamAt.x, P.pos.z - OP.slamAt.z) < 2.8) {
          P.hurt = 0.4; Snd.play('sq07', 1, 1.9); const k = V(P.pos.x - OP.slamAt.x, 0, P.pos.z - OP.slamAt.z).normalize(); P.vel.addScaledVector(k, 14); P.vy = 6; P.onGround = false;
        }
      }
    }
    OP.arrow.position.y = 4 + Math.sin(T * 6) * 0.6; OP.arrow.rotation.y += dt * 3;
    updPlayer(dt); camFollow(dt);
    if (P.pos.x < -35.5 && Math.abs(P.pos.z) < 3.2) { OP.phase = 5; OP.t5 = 0; Snd.play('boing', 1, 0.6, 0); }
  } else if (OP.phase === 5) { // made it. the cat smacks the wall
    OP.t5 += dt;
    P.model.root.visible = OP.t5 < 0.25;
    const want = V(-33, 0, OP.catPos.z * 0.5);
    OP.catPos.lerp(want, dt * 3); cst.move = 0.5; cst.jaw = 0.5;
    opCam(-27, 3.5, 13, -37, 4, 0, 0.07);
    if (OP.t5 > 0.9 && !OP.bonk) { OP.bonk = 1; shake = 2.2; Snd.play('slam', 1, 0.5); Snd.play('meow', 1, 1.4, 0); }
    if (OP.t5 > 2.0) endOpening();
  }
  if (shake > 0 && OP.phase !== 4) { camera.position.x += rand(-1, 1) * shake * 0.15; camera.position.y += rand(-1, 1) * shake * 0.15; }
  cat.root.position.x = OP.catPos.x; cat.root.position.z = OP.catPos.z; cat.root.rotation.y = OP.catFace;
  if (OP.phase !== 2) cat.root.position.y = 0;
  cat.update(dt, cst);
  sunFollow(camera.position.x, camera.position.z, 3);
}
function endOpening() {
  if (state !== 'opening' || OP.ending) return;
  OP.ending = true;
  $('skip').style.display = 'none'; $('run').classList.remove('show');
  $('fade').style.transition = 'opacity .5s'; $('fade').style.opacity = 1;
  Snd.playMusic(null, 0.4);
  setTimeout(() => {
    for (const o of [OP.cat.root, OP.mom.root, OP.dad.root, OP.mark, OP.arrow]) scene.remove(o);
    if (OP.cheese) { OP.cheese.alive = false; OP.cheese.mesh.visible = false; OP.cheese.home = false; }
    P.model.root.visible = true; body.classList.remove('chase', 'cine');
    D().opening = true; Save.save();
    titleSlam(() => beginPlay());
  }, 600);
}
function titleSlam(done) {
  const b = $('banner'); b.style.top = '38%'; b.style.zIndex = 30;
  b.innerHTML = '<span style="font-size:80px;color:#ff3b3b">MOUSE REVENGE</span>'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  Snd.play('punch20', 1, 0.6, 0); Snd.play('boom', 0.7, 0.8, 0);
  setTimeout(() => { b.style.top = ''; b.style.zIndex = ''; b.classList.remove('show'); done(); }, 2300);
}

// ---------------------------------------------------------------- play start / title
function beginPlay() {
  state = 'play'; body.classList.remove('title', 'cine', 'chase'); body.classList.add('play');
  setNight(false);
  P.pos.copy(W.hole); P.pos.x += 4; P.face = Math.PI / 2; P.y = 0; P.vel.set(0, 0, 0); P.ko = false; P.punch = null; P.flexT = null;
  P.sz = P.szShow = size(); P.hp = stats().maxhp; P.model.setUpgrades(D().up); P.model.band.visible = (D().up.arms + D().up.chest + D().up.legs + D().up.jaws) > 0;
  P.model.root.visible = true;
  for (const e of EN) e.b.root.visible = true;
  Cam.yaw = -Math.PI / 2; Cam.pitch = 0.36; camFollow(0, true);
  $('obj').innerHTML = STEPS[Math.min(D().step, STEPS.length - 1)];
  lastZone = ''; Input.reset();
  $('fade').style.transition = 'opacity .6s'; $('fade').style.opacity = 0;
  $('joyHint').textContent = D().eaten < 3 ? 'Drag here to move. Swipe right side to look.' : '';
  if (D().tierDone) $('growTxt').textContent = 'HOUSE CLEARED';
}
function goTitle() {
  state = 'title'; body.className = 'title'; Snd.playMusic('m_menu');
  setNight(true);
  P.pos.set(-35.2, 0, 0.3); P.face = Math.PI / 2 + 0.25; P.y = 0; P.sz = P.szShow = size(); P.ko = false; P.punch = null; P.flexT = null; P.model.root.visible = true;
  P.model.setUpgrades(D().up); P.model.band.visible = (D().up.arms + D().up.chest + D().up.legs + D().up.jaws) > 0;
  const has = D().opening;
  $('playBtn').textContent = has ? 'CONTINUE' : 'PLAY';
  $('newBtn').style.display = has ? '' : 'none';
  $('tsave').textContent = has ? `Size ${size().toFixed(2)}  |  Protein ${D().protein}` : '';
  for (const e of EN) e.b.root.visible = false;
  $('fade').style.opacity = 0; titleT = 0;
}
let titleT = 0, catEyes = null;
function makeCatEyes() {
  catEyes = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xffe14a });
  for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m); e.scale.set(0.9, 0.7, 0.3); e.position.set(s * 1.6, 0, 0); catEyes.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0x000000 })); p.scale.set(0.15, 0.62, 0.32); p.position.set(s * 1.6, 0, 0.05); catEyes.add(p); }
  catEyes.position.set(-12, 6, 22); catEyes.lookAt(-35, 1, 0); scene.add(catEyes);
  W.night = new THREE.PointLight(0xffc890, 14, 14, 1.6); scene.add(W.night);
}
function updTitle(dt) {
  titleT += dt;
  const s = P.szShow;
  P.model.root.position.set(P.pos.x, 0, P.pos.z); P.model.root.rotation.y = P.face; P.model.root.scale.setScalar(s);
  const cyc = titleT % 4.5;
  P.model.update(dt, { t: T, move: 0, flex: cyc > 1.2 && cyc < 3.4 ? cyc - 1.2 : null });
  if (cyc > 1.2 && cyc - dt <= 1.2) Snd.play('ooh', 0.35, 1.6);
  const d = 3.2 + s * 1.6, sw = Math.sin(titleT * 0.25) * 0.25;
  camera.position.set(P.pos.x + d, 0.55 * s + 0.35, P.pos.z + d * (0.32 + sw * 0.2));
  camera.lookAt(P.pos.x, 0.72 * s, P.pos.z + 1.25 * s + 0.6);
  W.night.position.set(P.pos.x + 2.5, 3 + s, P.pos.z - 1.5);
  if (catEyes) { catEyes.visible = true; const bl = (titleT % 3.7) < 0.12; catEyes.scale.set(1, bl ? 0.08 : 1, 1); catEyes.position.z = 22 + Math.sin(titleT * 0.4) * 2; }
  sunFollow(P.pos.x, P.pos.z, s);
}

// ---------------------------------------------------------------- tier up (SIZE ZOOM)
let ZM = null;
function tierUp() {
  state = 'zoom'; D().tierDone = true; setStep(9);
  body.classList.add('cine'); Input.reset();
  ZM = { t: 0, from: camera.position.clone(), look: Cam.look.clone() };
  Snd.playMusic(null, 0.3); Snd.play('ooh', 1, 1.2, 0);
  banner('TIER UP!', 'SIZE 4');
}
function updZoom(dt) {
  ZM.t += dt; const t = ZM.t;
  P.flexT = t < 1.6 ? t : null;
  P.model.root.scale.setScalar(P.szShow * (1 + Math.sin(clamp(t / 1.2, 0, 1) * Math.PI) * 0.25));
  P.model.update(dt, { t: T, move: 0, flex: P.flexT });
  const k = ease(clamp((t - 1.2) / 3.4, 0, 1));
  const top = V(P.pos.x * 0.4 + 27, 120 + P.szShow * 8, P.pos.z * 0.4 + 70), look = V(P.pos.x * 0.4 + 27, 0, P.pos.z * 0.4 - 15);
  camera.position.lerpVectors(ZM.from, top, k);
  const l = ZM.look.clone().lerp(look, k); camera.lookAt(l);
  if (t > 1.25 && !ZM.boom) { ZM.boom = 1; Snd.play('boom', 1, 0.6, 0); shake = 1; Snd.play('fanfare', 0.9, 1, 0); }
  if (t > 5.2 && !ZM.card) { ZM.card = 1; $('tier').classList.add('open'); }
  W.sun.shadow.camera.right !== 200 && sunFollow(45, -20, 22);
}

// ---------------------------------------------------------------- settings / menus wiring
function wireUI() {
  const click = () => Snd.play('click', 0.6, 1.2, 0);
  $('playBtn').onclick = () => { click(); Snd.unlock(); if (D().opening) { $('fade').style.opacity = 1; setTimeout(beginPlay, 350); } else startOpening(); };
  $('newBtn').onclick = () => { click(); $('confirm').classList.add('open'); };
  $('cNo').onclick = () => { click(); $('confirm').classList.remove('open'); };
  $('cYes').onclick = () => { click(); $('confirm').classList.remove('open'); Save.reset(); location.reload(); };
  const openSet = () => { click(); $('settings').classList.add('open'); syncSet(); };
  $('setBtn').onclick = openSet; $('pSetBtn').onclick = openSet;
  $('setClose').onclick = () => { click(); $('settings').classList.remove('open'); Save.save(); };
  $('credBtn').onclick = () => { click(); $('credits').classList.add('open'); };
  $('credClose').onclick = () => { click(); $('credits').classList.remove('open'); };
  $('gymBtn').onclick = () => { click(); openGym(); };
  $('gymClose').onclick = () => { click(); closeGym(); };
  $('pauseBtn').onclick = () => { click(); if (state !== 'play') return; state = 'pause'; $('pause').classList.add('open'); Snd.music && Snd.music.pause(); };
  $('resBtn').onclick = () => { click(); $('pause').classList.remove('open'); state = 'play'; Snd.music && Snd.music.play().catch(() => {}); Input.reset(); };
  $('quitBtn').onclick = () => { click(); $('pause').classList.remove('open'); Save.save(); Q.on = false; $('boss').style.display = 'none'; goTitle(); };
  $('skip').onclick = () => { click(); if (state === 'opening') endOpening(); };
  $('tierOk').onclick = () => { click(); $('tier').classList.remove('open'); body.classList.remove('cine'); state = 'play'; camFollow(0, true); $('obj').innerHTML = STEPS[9]; lastZone = ''; };
  $('sMus').oninput = e => { D().mus = +e.target.value; Snd.setMus(D().mus); };
  $('sSfx').oninput = e => { D().sfx = +e.target.value; Snd.setSfx(D().sfx); };
  $('vOn').onclick = () => { D().vib = true; syncSet(); buzz(30); }; $('vOff').onclick = () => { D().vib = false; syncSet(); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { D().q = b.dataset.q; applyQuality(); syncSet(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { Save.save(); if (state === 'play') { state = 'pause'; $('pause').classList.add('open'); } } });
}
function syncSet() {
  $('sMus').value = D().mus; $('sSfx').value = D().sfx;
  $('vOn').classList.toggle('on', D().vib); $('vOff').classList.toggle('on', !D().vib);
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === D().q));
}
function applyQuality() {
  const q = D().q, dpr = window.devicePixelRatio || 1;
  if (q === 'low') { quality.ratio = Math.min(dpr, 0.9); setShadows(false); }
  else if (q === 'high') { quality.ratio = Math.min(dpr, 2); setShadows(true); }
  else { quality.ratio = Math.min(dpr, 1.5); setShadows(true); fps.n = 0; fps.acc = 0; fps.tries = 0; }
  resize();
}
function setShadows(on) {
  if (renderer.shadowMap.enabled === on) return;
  renderer.shadowMap.enabled = on; W.sun.castShadow = on;
  scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
}
const fps = { acc: 0, n: 0, tries: 0 };
function autoQuality(dt) {
  if (D().q !== 'auto' || state !== 'play' || fps.tries > 2) return;
  fps.acc += dt; fps.n++;
  if (fps.acc > 4) {
    const f = fps.n / fps.acc; fps.acc = 0; fps.n = 0;
    if (f < 40) { fps.tries++; if (quality.ratio > 1.05) { quality.ratio = Math.max(1, quality.ratio - 0.3); resize(); } else if (renderer.shadowMap.enabled) setShadows(false); else quality.ratio = 0.8, resize(); }
    else fps.tries = 3;
  }
}

// ---------------------------------------------------------------- main loop
let last = performance.now(), saveT = 0, cullN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  T += dt;
  if (hitStop > 0) { hitStop -= dt; dt *= 0.08; }
  shake = Math.max(0, shake - (state === 'opening' ? 3 : 5) * dt);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
  if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').classList.remove('on'); }
  if (state === 'title') updTitle(dt);
  else if (state === 'opening') { if (!OP.ending) updOpening(dt); }
  else if (state === 'play') {
    if (!cineUpd(dt)) {
      D().playTime += dt;
      updPlayer(dt);
      for (let i = EN.length - 1; i >= 0; i--) if (EN[i]) updEnemy(EN[i], dt);
      sepEnemies(); updQueen(dt); updShots(dt); updFoods(dt); fillSpawns(dt);
      camFollow(dt); camShake(); fadeBlockers(dt, V(P.pos.x, P.y + 0.6 * P.szShow, P.pos.z)); updHUD(); checkSteps(); autoQuality(dt);
      sunFollow(P.pos.x, P.pos.z, P.szShow);
      if ($('joyHint').textContent && (Input.joyId !== null || D().eaten > 2)) $('joyHint').textContent = '';
      saveT += dt; if (saveT > 6) { saveT = 0; Save.save(); }
      if (++cullN % 8 === 0) { // far tiny stuff is hidden (saves phone power)
        const fr = 34 + P.szShow * 6;
        for (const f of W.foods) if (f.alive) f.mesh.visible = f.F.value > 0.5 || Math.hypot(f.mesh.position.x - P.pos.x, f.mesh.position.z - P.pos.z) < fr;
        for (const e of EN) e.b.root.visible = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < fr + 14 * e.size;
      }
    } else { updQueen(0); }
  } else if (state === 'gym') {
    // camera in front of the mouse so you see the flex
    P.sz = size(); P.szShow = damp(P.szShow, P.sz, 3, dt);
    if (P.flexT != null) { P.flexT += dt; if (P.flexT > 1.6) P.flexT = null; }
    P.model.update(dt, { t: T, move: 0, flex: P.flexT });
    const s = P.szShow, ox = Math.sin(P.face), oz = Math.cos(P.face);
    const want = V(P.pos.x + ox * 3.4 * s - oz * 1.3 * s, 1.0 * s, P.pos.z + oz * 3.4 * s + ox * 1.3 * s);
    camClip(V(P.pos.x, s, P.pos.z), want, 0.3);
    camera.position.lerp(want, 1 - Math.exp(-6 * dt));
    Cam.look.lerp(V(P.pos.x + oz * 1.0 * s, 0.75 * s, P.pos.z - ox * 1.0 * s), 1 - Math.exp(-6 * dt)); camera.lookAt(Cam.look);
    fadeBlockers(dt, V(P.pos.x, 0.6 * s, P.pos.z));
  } else if (state === 'zoom') updZoom(dt);
  else if (state === 'pause') { /* frozen */ }
  if (state === 'zoom' && shake > 0) { camera.position.x += rand(-1, 1) * shake; camera.position.y += rand(-1, 1) * shake; }
  updParts(dt); updFloat(dt);
  if (catEyes && state !== 'title') catEyes.visible = false;
  Input.clear();
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- boot
async function boot() {
  Save.load(); Snd.setMus(D().mus); Snd.setSfx(D().sfx);
  applyQuality(); resize();
  await loadModels();
  buildWorld();
  if (D().door) { W.door.open = true; W.door.box.off = true; W.door.mesh.rotation.y = -1.6; W.camBoxes.forEach(b => { if (b.x0 === 82 && b.x1 === 98) b.off = true; }); }
  placeFoods();
  P.model = new MouseModel({ up: D().up }); scene.add(P.model.root);
  makeQueen(); makeCatEyes();
  fillSpawns(0); state = 'title';
  for (const e of EN) e.b.root.visible = false;
  Input.init(); wireUI(); syncSet();
  if (D().queen && !D().tierDone) spawnFood('cake', 90, -50, false);
  goTitle();
  // first frames compile shaders; hide that behind the fade
  renderer.compile(scene, camera);
  requestAnimationFrame(frame);
  window.__cam = camera; window.__rinfo = renderer.info; window.__MR = { OP, P, EN, Q, W, D, stats, setState: s => state = s, get state() { return state; }, Cam, Input, Snd };
}
// the door swings open once busted
setInterval(() => { if (W.door && W.door.open && W.door.mesh.rotation.y > -1.6) W.door.mesh.rotation.y = Math.max(-1.6, W.door.mesh.rotation.y - 0.12); }, 16);
boot().catch(e => { document.body.innerHTML = '<div style="padding:20px;font-size:18px;color:#fff">Something broke while loading: ' + e.message + '</div>'; console.error(e); });
