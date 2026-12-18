// MOUSE REVENGE: the game
import { THREE, renderer, scene, camera, resize, quality, clamp, lerp, rand, pick, damp, angDiff, ease, backOut,
  loadModels, Snd, Save, Input, buzz, Parts, G, VC_TOON } from './core.js';
import { MouseModel, CatModel, makeAnt, makeRoach, makeSpider, makeBeetle, makeWasp, makeMosquito, makeFly, makeScorpion, makeCentipede, makeNest, makeMoth, makeCricket, itemMesh, blobShadow } from './chars.js';
import { NX } from './next.js';
import { N } from './world2.js';
import { nextVis, initNext, updNext, nextOnAttack, nextOnFaint, nextRespawn, nextMusic, nextStepText, updNailPull, setVent, nextCardOk, isNextZone, NEXT_GOAL } from './next.js';
import { FX, burst, slashArc, bolt, splat, ring, makeStars, makeIce, updFX } from './fx.js';
import { has, mods, awardPoints, canUnlock, nodeInfo, spFree, GEAR, wearing, swordCost, SWORD_MAXLV, enchCost, ENCH_MAX, ENCH } from './skills.js';
import { initGym, buildGym, setTab, MAXLV, cost } from './gymui.js';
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
  punch: null, combo: 0, comboT: 0, queued: false, flexT: null, chompT: 0, chompCd: 0, rollT: 0, rollCd: 0, rollEnd: 9, hurt: 0,
  inv: 0, ko: false, koT: 0, slowT: 0, lastHit: 99, onGround: true, move: 0, doorHits: 0,
  slash: null, pound: false, spinT: 0, spinTick: 0, whipSet: null, held: null, throwT: 0, jumps: 0, flipT: 0,
  idle: null, idleT: 0, lean: 0, landT: 0, runT: 0, act: null, windT: 0, pois: 0, finE: null, stars: null,
};
function stats() {
  const u = D().up, s = P.sz, M = mods();
  const maxhp = 100 * (1 + 0.25 * u.chest) * Math.pow(s, 0.85) * M.hp;
  const rage = has('rage') && P.hp > 0 && P.hp < maxhp * 0.3;
  return {
    dmg: 9 * (1 + 0.32 * u.arms) * Math.pow(s, 0.9) * M.dmg * (rage ? 1.4 : 1), fist: M.fist, sword: 1.35 * M.sword,
    maxhp, speed: 8 * (1 + 0.07 * u.legs) * Math.pow(s, 0.7) * M.speed,
    bite: 1 + Math.floor(u.jaws / 2) + M.bite, chompCd: 0.3 / (1 + 0.1 * u.jaws), eatBonus: 1 + 0.05 * u.jaws,
    prot: M.prot, armor: M.armor, crit: M.crit, atk: M.atkSpeed, slamR: M.slamR, slamD: M.slamD, regen: M.regen, regenDelay: M.regenDelay,
    eatHeal: M.eatHeal, reach: M.reach, ench: M.ench, dashCd: M.dashCd, rage,
  };
}
const swordOn = () => D().sword && D().wep === 'sword';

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

const POW = ['POW!', 'BAM!', 'WHAM!', 'BONK!', 'SMACK!', 'THWACK!'];

// ---------------------------------------------------------------- enemies
const EN = [];
// fin = finisher move when it is weak. fly = hover height. gut = guts color (realistic gore)
const ENEMY = {
  ant: { make: makeAnt, size: 0.38, hp: 14, dmg: 3, speed: 5.5, value: 0.06, aggro: 9, reach: 0.55, cd: 1.3, wind: 0.38, prot: 3, gut: 0xb8c24a },
  roach: { make: makeRoach, size: 0.85, hp: 42, dmg: 7, speed: 9.5, value: 0.26, aggro: 13, reach: 0.9, cd: 1.2, wind: 0.4, prot: 9, flee: true, fin: 'stomp', gut: 0xc8c070 },
  spider: { make: () => makeSpider(false), size: 1.5, hp: 150, dmg: 13, speed: 7, value: 1.1, aggro: 17, reach: 1.5, cd: 1.5, wind: 0.5, prot: 30, web: true, fin: 'spin', gut: 0x8ab83a },
  beetle: { make: makeBeetle, size: 2.3, hp: 420, dmg: 22, speed: 5.5, value: 2.6, aggro: 15, reach: 1.9, cd: 1.9, wind: 0.6, prot: 70, charge: true, fin: 'crack', gut: 0x9ac24a },
  baby: { make: () => makeSpider(false), size: 0.75, hp: 40, dmg: 6, speed: 9, value: 0.2, aggro: 40, reach: 0.8, cd: 1.1, wind: 0.35, prot: 6, gut: 0x8ab83a },
  wasp: { make: () => makeWasp(false), size: 1.1, hp: 80, dmg: 11, speed: 9, value: 0.55, aggro: 18, reach: 1.1, cd: 2.1, wind: 0.55, prot: 16, fly: 2.6, dive: true, fin: 'wings', gut: 0xe0d050 },
  wguard: { make: () => makeWasp(true), size: 1.9, hp: 520, dmg: 20, speed: 8, value: 2.2, aggro: 30, reach: 1.6, cd: 1.9, wind: 0.6, prot: 70, fly: 3.4, dive: true, fin: 'wings', gut: 0xe0c040 },
  mosquito: { make: makeMosquito, size: 0.6, hp: 22, dmg: 3, speed: 8, value: 0.12, aggro: 14, reach: 0.8, cd: 1.5, wind: 0.4, prot: 5, fly: 1.5, drain: true, gut: 0xc02a2a },
  fly: { make: makeFly, size: 0.5, hp: 10, dmg: 0, speed: 7, value: 0.05, aggro: 0, reach: 0, cd: 9, wind: 1, prot: 2, fly: 1.1, passive: true, gut: 0xb0b060 },
  centipede: { make: makeCentipede, size: 1.5, hp: 380, dmg: 15, speed: 10, value: 1.8, aggro: 16, reach: 1.4, cd: 1.4, wind: 0.42, prot: 45, seg: true, fin: 'knot', gut: 0xc8b048 },
  scorpion: { make: makeScorpion, size: 2.0, hp: 620, dmg: 18, speed: 6, value: 3.2, aggro: 16, reach: 1.7, cd: 1.6, wind: 0.5, prot: 85, sting: true, fin: 'tail', gut: 0xb8c050 },
};
ENEMY.moth = { make: makeMoth, size: 1.2, hp: 60, dmg: 6, speed: 7, value: 0.5, aggro: 16, reach: 1.1, cd: 1.8, wind: 0.5, prot: 14, fly: 2.4, dust: true, fin: 'wings', gut: 0xd8c890 };
ENEMY.cricket = { make: makeCricket, size: 1.3, hp: 110, dmg: 12, speed: 11, value: 0.9, aggro: 18, reach: 1.3, cd: 1.3, wind: 0.4, prot: 22, fin: 'stomp', gut: 0xa8b860 };
// the neighbor's house: the same kinds of bugs, but way bigger
for (const k of ['roach', 'spider', 'beetle', 'centipede', 'scorpion', 'mosquito', 'moth', 'cricket']) {
  const E = ENEMY[k];
  ENEMY['n' + k] = { ...E, size: E.size * 1.9, hp: E.hp * 3.4, dmg: E.dmg * 3, value: E.value * 3.2, prot: Math.round(E.prot * 2.6), speed: E.speed * 1.35, aggro: E.aggro * 1.7, reach: E.reach * 1.9, fly: E.fly ? E.fly * 1.9 : 0, big: true };
}
const nxOn = () => D().tierDone;
const SPAWNS = {
  kitchen: { box: [-36, 36, -24, 36], list: { ant: 6, roach: 3, fly: 4, wasp: [2, () => D().nest] } },
  living: { box: [46, 126, -34, 34], list: { roach: 2, spider: 3, beetle: 2, mosquito: 3, centipede: [1, () => P.sz >= 2.4 || D().queen] } },
  bath: { box: [74, 106, -80, -47], list: { scorpion: [2, () => D().queen] } },
  laundry: { box: [304, 356, -14, 26], list: { nmoth: [3, nxOn], nroach: [2, nxOn], nmosquito: [2, nxOn] } },
  bed: { box: [366, 436, -28, 24], list: { nspider: [2, nxOn], ncricket: [2, nxOn], nbeetle: [1, nxOn], nmoth: [1, nxOn] } },
  garage: { box: [304, 416, 36, 138], list: { ncricket: [3, nxOn], nbeetle: [2, nxOn], ncentipede: [1, nxOn], nroach: [2, nxOn] } },
  base: { box: [304, 396, -258, -180], list: { nspider: [3, nxOn], nscorpion: [2, nxOn], ncentipede: [2, nxOn] } },
};
function spawnEnemy(kind, x, z, zone) {
  const E = ENEMY[kind], b = E.make();
  b.root.scale.setScalar(E.size);
  b.root.position.set(x, 0, z); scene.add(b.root);
  const e = { kind, E, b, pos: V(x, 0, z), vel: V(), face: rand(0, 6.28), size: E.size, hp: E.hp, max: E.hp, zone, home: V(x, 0, z),
    st: 'wander', t: rand(0, 3), atk: 0, cd: rand(0.5, 1.5), ko: false, koT: 0, bites: 0, hurt: 0, wanderTo: V(x, 0, z), alive: true, move: 0, warn: 0,
    y: E.fly || 0, vy: 0, air: false, burn: 0, pois: 0, poisN: 0, slow: 0, frozen: 0, stun: 0, dazed: 0, stuck: 0 };
  e.r = E.size * (E.seg ? 0.35 : 0.45);
  if (E.fly) b.koY = 0.35;
  EN.push(e); return e;
}
function removeEnemy(e) {
  e.alive = false; scene.remove(e.b.root); const i = EN.indexOf(e); if (i >= 0) EN.splice(i, 1);
  if (P.held === e) P.held = null;
}
const respawnQ = [];
function fillSpawns(dt) {
  for (const [zone, S] of Object.entries(SPAWNS)) {
    for (const [kind, v] of Object.entries(S.list)) {
      const n = Array.isArray(v) ? (v[1]() ? v[0] : 0) : v;
      const have = EN.filter(e => e.zone === zone && e.kind === kind && !e.nestKid).length + respawnQ.filter(q => q.zone === zone && q.kind === kind).length;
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
      const e = spawnEnemy(q.kind, p.x, p.z, q.zone); if (state !== 'play') e.b.root.visible = false;
      respawnQ.splice(i, 1); break;
    }
  }
}
let windCd = 0;
function hurtPlayer(dmg, from, kb = 6) {
  if (P.inv > 0 || P.ko || state !== 'play' || P.act) return;
  const s = stats();
  dmg *= 1 - s.armor;
  if (P.hp - dmg <= 0 && has('wind') && windCd <= 0) { // SECOND WIND
    windCd = 90; P.hp = s.maxhp * 0.3; P.inv = 1.2; banner('SECOND WIND!'); Snd.play('ooh', 1, 1.1, 0); burst(V(P.pos.x, P.sz, P.pos.z), 0x8ad8ff, 18, 6, 0.08 * P.sz, 0.8); return;
  }
  P.hp -= dmg; P.hurt = 0.3; P.inv = 0.5; P.lastHit = 0;
  floatText('-' + Math.round(dmg), V(P.pos.x, P.y + 1.4 * P.sz, P.pos.z), 'dmg', 0.8);
  Snd.play(pick(['hurt', 'sq01', 'sq07']), 0.8, 1.7); buzz(40); shake = Math.max(shake, 0.6);
  if (from) { const d = V(P.pos.x - from.x, 0, P.pos.z - from.z).normalize(); P.vel.addScaledVector(d, kb * Math.sqrt(P.sz)); }
  if (P.hp <= 0) faint();
}
function faint() {
  P.hp = 0; P.ko = true; P.koT = 0; Snd.play('hurt2', 1, 0.8);
  if (P.held) dropHeld();
  const lost = Math.floor(D().protein * 0.1); D().protein -= lost;
  const far = D().area === 'next', where = far ? 'Back to the vent...' : 'Back to the mouse hole...';
  banner('YOU FAINTED!', lost ? `Lost ${lost} protein. ${where}` : where); nextOnFaint();
}

// DoT / status numbers
function dot(e, dmg, cls) {
  if (e.ko || !e.alive) return;
  e.hp -= dmg; e.hurt = Math.max(e.hurt, 0.4);
  floatText(Math.max(1, Math.round(dmg)), V(e.pos.x, e.y + e.size * 1.1, e.pos.z), cls, 0.6, 40);
  if (e.hp <= 0) koEnemy(e, { dot: true });
}
// enemy brain
const _t = V();
function updEnemy(e, dt) {
  e.t += dt; e.hurt = Math.max(0, e.hurt - dt * 4); e.vel.multiplyScalar(Math.exp(-6 * dt));
  const E = e.E;
  // status effects
  e.slow -= dt; e.stun -= dt; e.frozen -= dt; e.dazed -= dt; e.stuck -= dt;
  if (e.burn > 0 && !e.ko) {
    e.burn -= dt; e.burnTick = (e.burnTick || 0) - dt;
    if (e.burnTick <= 0) { e.burnTick = 0.5; dot(e, e.burnDmg, 'fire'); }
    if (Math.random() < dt * 14) burst(V(e.pos.x + rand(-0.3, 0.3) * e.size, e.y + e.size * 0.5, e.pos.z + rand(-0.3, 0.3) * e.size), pick([0xff7a1a, 0xffd23b, 0xff3b1a]), 1, 1.5, 0.09 * e.size, 0.45, 1.4, -0.4);
  }
  if (e.pois > 0 && !e.ko) {
    e.pois -= dt; e.poisTick = (e.poisTick || 0) - dt;
    if (e.poisTick <= 0) { e.poisTick = 0.6; dot(e, e.poisDmg * e.poisN, 'pois'); }
    if (Math.random() < dt * 6) burst(V(e.pos.x, e.y + e.size * 0.8, e.pos.z), 0x7dff5a, 1, 1, 0.07 * e.size, 0.6, 0.8, -0.2, 1);
    if (e.pois <= 0) e.poisN = 0;
  }
  if (e.ice && e.frozen <= 0) { e.b.root.remove(e.ice); e.ice = null; Snd.play('shatter', 0.6, 1.3); burst(V(e.pos.x, e.y + e.size * 0.5, e.pos.z), 0xbff0ff, 8, 4, 0.08 * e.size, 0.5); }
  if (e.held) { // in the mouse's hands
    e.move = e.ko ? 0 : 1; e.st = 'held';
  } else if (e.thrown) {
    updThrown(e, dt);
  } else if (e.ko) {
    e.koT += dt; e.move = 0;
    if (e.y > 0 || e.vy) { e.vy -= 30 * dt; e.y += e.vy * dt; if (e.y <= 0) { e.y = 0; e.vy = 0; Snd.play('plop', 0.5, 1.2); } }
    if (e.koT > 25) { removeEnemy(e); return; }
    if (e.koT > 21) e.b.root.visible = Math.floor(e.koT * 8) % 2 === 0;
    if (Math.random() < dt * 2) burst(V(e.pos.x, e.y + e.size * 0.9, e.pos.z), 0xffe23b, 1, 1.5, 0.06 * e.size, 0.5, 0.6, 0.2);
  } else {
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    const sameZone = zoneAt(P.pos.x, P.pos.z).id === e.zone || e.kind === 'baby' || e.nestKid;
    const reach = E.reach + P.sz * 0.35;
    const lowP = P.y < 0.6 * P.sz;
    e.cd -= dt;
    let wantDir = null, spd = 0;
    const frozen = e.frozen > 0, stunned = e.stun > 0 || frozen, dazed = e.dazed > 0;
    const spdK = e.slow > 0 ? (e.slowK || 0.5) : 1;
    // launched into the air (uppercut / explosions)
    if (e.air) {
      e.vy -= 30 * dt; e.y += e.vy * dt;
      const floor = E.fly ? Math.min(E.fly, e.y) : 0;
      if (e.y <= floor && e.vy < 0) { e.y = floor; e.vy = 0; e.air = false; if (!E.fly) { Snd.play('plop', 0.6, 0.9); burst(V(e.pos.x, 0.1, e.pos.z), 0xe0d6c8, 5, 2, 0.06 * e.size, 0.4, 0.4); } }
    } else if (stunned) {
      e.st = 'chase'; e.atk = 0; e.warn = 0;
    } else if (dazed) {
      e.st = 'dazed'; e.atk = 0; e.warn = 0; wantDir = e.face + Math.sin(e.t * 3) * 0.5; spd = E.speed * 0.15;
    } else if (e.st === 'atk') {
      e.atk += dt / E.wind * (e.slow > 0 ? 0.6 : 1); e.warn = Math.sin(e.atk * 20) * 0.5 + 0.5;
      if (E.dive) { e.y = damp(e.y, E.fly + 1.2, 6, dt); wantDir = Math.atan2(dx, dz); }
      if (E.charge && e.atk > 1) { e.st = 'charge'; e.chargeT = 0.45; e.atk = 0; e.cd = E.cd; Snd.play('roar', 0.6, 1.4); }
      else if (E.dive && e.atk > 1) { e.st = 'dive'; e.atk = 0; e.cd = E.cd; e.diveTo = V(P.pos.x + P.vel.x * 0.25, 0, P.pos.z + P.vel.z * 0.25); Snd.play(pick(['ins0', 'ins2']), 0.8, 1.2); }
      else if (E.sting && e.atk >= 1) {
        e.atk = 0; e.st = 'chase'; e.cd = E.cd; e.warn = 0;
        if (e.stab) { e.vel.set(Math.sin(e.face) * 14, 0, Math.cos(e.face) * 14); if (dist < reach * 1.7 && lowP) { hurtPlayer(E.dmg * 1.3, e.pos, 8); P.pois = 3; toast('POISONED!', 1.2); Snd.play('bub1', 0.8, 0.8); } Snd.play('blade2', 0.7, 0.6); }
        else if (dist < reach + 0.3 && lowP) { hurtPlayer(E.dmg * 0.7, e.pos, 5); Snd.play('pinch', 1, 0.9); }
        else Snd.play('pinch', 0.6, 1.1);
        e.stab = false;
      } else if (e.atk >= 1) {
        e.atk = 0; e.st = 'chase'; e.cd = E.cd; e.warn = 0;
        if (E.web && dist > reach) shootWeb(e.pos, e.size, 14, 5, 2.2);
        else if (dist < reach + 0.3 && (lowP || E.fly)) {
          hurtPlayer(E.dmg, e.pos); Snd.play('bug' + (1 + (Math.random() * 4 | 0)), 0.7, 1);
          if (E.dust) { P.slowT = Math.max(P.slowT, 1.4); burst(V(P.pos.x, P.sz, P.pos.z), 0xd8c8a0, 10, 3, 0.1 * P.sz, 0.8, 0.4, 0.1); floatText('DUST!', V(P.pos.x, P.sz * 1.8, P.pos.z), 'dmg', 0.7); }
          if (E.drain) { e.hp = Math.min(e.max * 1.5, e.hp + E.dmg); burst(V(e.pos.x, e.y, e.pos.z), 0xff3040, 4, 2, 0.05, 0.4); floatText('SLURP', V(e.pos.x, e.y + 0.6, e.pos.z), 'dmg', 0.6); }
        }
      }
    } else if (e.st === 'charge') {
      e.chargeT -= dt; e.warn = 1;
      e.vel.set(Math.sin(e.face) * 22, 0, Math.cos(e.face) * 22);
      if (dist < reach && lowP) { hurtPlayer(E.dmg, e.pos, 12); e.chargeT = 0; }
      if (e.chargeT <= 0) { e.st = 'chase'; e.warn = 0; }
    } else if (e.st === 'dive') { // wasp dives at where you were
      _t.subVectors(e.diveTo, e.pos); const dd = Math.hypot(_t.x, _t.z);
      e.face = Math.atan2(_t.x, _t.z); spd = 0; e.warn = 1;
      const sp = 26 * dt; e.pos.x += _t.x / Math.max(dd, 0.01) * Math.min(sp, dd); e.pos.z += _t.z / Math.max(dd, 0.01) * Math.min(sp, dd);
      e.y = damp(e.y, 0.35 * e.size, 10, dt);
      if (Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) < reach && P.y < 0.8 * P.sz && !e.hitDive) { e.hitDive = true; hurtPlayer(E.dmg, e.pos, 8); }
      if (dd < 0.4) {
        e.warn = 0; e.st = 'chase';
        if (!e.hitDive) { e.stuck = 1.6; e.y = 0.3 * e.size; toast('STINGER STUCK! HIT IT!', 1.1); Snd.play('crack', 0.7, 1.4); burst(V(e.pos.x, 0.1, e.pos.z), 0xe0d6c8, 6, 2, 0.05 * e.size, 0.4, 0.4); }
        e.hitDive = false;
      }
    } else if (e.stuck > 0) { // stinger stuck in the floor: wiggles, free punches
      e.st = 'chase'; e.move = 1; e.y = 0.3 * e.size; e.face += Math.sin(e.t * 30) * 0.05;
    } else {
      const aggro = sameZone && !P.ko && !E.passive && dist < E.aggro + P.sz * 2;
      if (E.passive) { // flies: buzz around, run from you
        if (dist < 4 + P.sz * 1.5) { wantDir = Math.atan2(-dx, -dz) + Math.sin(e.t * 9) * 0.8; spd = E.speed * 1.3; }
        else { if (e.pos.distanceTo(e.wanderTo) < 1 || Math.random() < dt * 0.6) e.wanderTo.set(e.home.x + rand(-10, 10), 0, e.home.z + rand(-10, 10)); _t.subVectors(e.wanderTo, e.pos); wantDir = Math.atan2(_t.x, _t.z) + Math.sin(e.t * 7) * 0.6; spd = E.speed * 0.6; }
      } else if (E.flee && e.hp < e.max * 0.4 && dist < 10) { wantDir = Math.atan2(-dx, -dz); spd = E.speed * 1.1; }
      else if (aggro) {
        e.st = 'chase'; wantDir = Math.atan2(dx, dz);
        const ranged = E.web && dist > reach + 2 && dist < 14;
        if (dist > reach * 0.85) spd = E.speed;
        if (E.fly && !E.dive) wantDir += Math.sin(e.t * 4) * 0.5;
        if (e.cd <= 0 && (dist < reach + 0.2 || ranged || (E.charge && dist < 12 && dist > 4) || (E.dive && dist < 9 && dist > 2) || (E.sting && dist < reach * 1.9))) {
          e.st = 'atk'; e.atk = 0; e.face = wantDir;
          if (E.sting) e.stab = dist > reach * 0.9 || Math.random() < 0.35;
        }
      } else {
        e.st = 'wander';
        if (e.pos.distanceTo(e.wanderTo) < 1 || Math.random() < dt * 0.15) {
          e.wanderTo.set(e.home.x + rand(-12, 12), 0, e.home.z + rand(-12, 12));
        }
        _t.subVectors(e.wanderTo, e.pos);
        wantDir = Math.atan2(_t.x, _t.z); spd = E.speed * 0.4 * (Math.sin(e.t * 0.7) > -0.3 ? 1 : 0);
      }
      if (E.fly) e.y = damp(e.y, E.fly + Math.sin(e.t * 3 + e.home.x) * 0.25, 4, dt);
    }
    spd *= spdK;
    if (wantDir != null) e.face += angDiff(e.face, wantDir) * Math.min(1, dt * 8);
    e.move = frozen ? 0 : E.fly ? 1 : spd / E.speed;
    if (!frozen) { e.pos.x += (Math.sin(e.face) * spd + e.vel.x) * dt; e.pos.z += (Math.cos(e.face) * spd + e.vel.z) * dt; }
    collide(e.pos, e.r);
    // don't overlap the mouse
    const dd = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z), rr = e.r + P.sz * 0.33;
    if (dd < rr && dd > 0.001 && !P.ko && !E.fly) { const k = (rr - dd) / dd; e.pos.x -= (P.pos.x - e.pos.x) * k * 0.5; e.pos.z -= (P.pos.z - e.pos.z) * k * 0.5; }
  }
  // looks
  const tint = e.frozen > 0 ? [0.1, 0.35, 0.6] : e.burn > 0 ? [0.5, 0.15, 0] : e.pois > 0 ? [0.05, 0.35, 0] : null;
  if (e.frozen > 0 && !e.ice) { e.ice = makeIce(); e.b.root.add(e.ice); }
  if (e.dazed > 0 && !e.ko && !e.stars) { e.stars = makeStars(); e.b.root.add(e.stars); }
  if (e.stars) { e.stars.position.y = 1.0 + (E.fly ? 0.3 : 0); e.stars.spin(T); if (e.dazed <= 0 || e.ko) { e.b.root.remove(e.stars); e.stars = null; } }
  e.b.root.position.set(e.pos.x, e.y, e.pos.z); e.b.root.rotation.y = e.face;
  const atk = e.st === 'atk' ? Math.sin(Math.min(1, e.atk) * Math.PI) : 0;
  e.b.update(dt, { t: T, move: e.move, atk, ko: e.ko, hurt: e.hurt, warn: e.warn, tint, frozen: e.frozen > 0, dazed: e.dazed > 0,
    pos: e.pos, face: e.face, sc: e.size, knot: e.knot || 0, flat: e.flat || 0, twitch: e.twitch,
    stab: e.st === 'atk' && e.stab ? Math.min(1, e.atk) : 0, pinch: e.st === 'atk' && E.sting && !e.stab ? 1 : 0 });
}
function sepEnemies() {
  for (let i = 0; i < EN.length; i++) for (let j = i + 1; j < EN.length; j++) {
    const a = EN[i], b = EN[j]; if (a.ko || b.ko || a.held || b.held || !!a.E.fly !== !!b.E.fly) continue;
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
  $('boss').style.display = 'block'; $('bossName').textContent = 'SPIDER QUEEN'; Snd.playMusic('m_boss'); musicNow = 'm_boss';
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
  const rear = Q.st === 'stab' && Q.t < 0.75 ? Math.min(1, Q.t / 0.4) : 0, crouch = Q.st === 'jump' && Q.t < 0.3 ? Q.t / 0.3 : 0;
  Q.b.update(dt, { t: T, move, atk: atkPose, ko: Q.ko, hurt: Q.hurt, warn, rear, crouch, dazed: stunned });
  if (stunned) { if (!Q.stars) { Q.stars = makeStars(); Q.stars.scale.setScalar(4); scene.add(Q.stars); } Q.stars.visible = true; Q.stars.position.set(Q.pos.x, 6.5, Q.pos.z); Q.stars.spin(T); }
  else if (Q.stars) Q.stars.visible = false;
}
function queenDown() {
  Q.ko = true; Q.koT = 0; Q.on = false; D().queen = true; Q.st = 'ko'; Q.y = 0; Q.ring.visible = false; Q.mark.visible = false;
  for (const e of [...EN]) if (e.kind === 'baby') { e.ko = true; e.koT = 15; }
  $('boss').style.display = 'none';
  banner('QUEEN DOWN!', 'Eat her!'); Snd.play('fanfare', 0.8, 1, 0); musicNow = '';
  if (!D().scars.includes('queen')) { D().scars.push('queen'); refreshLook(); setTimeout(() => toast('She clawed your face. That scar looks <b>sick</b>.', 2.6), 2600); }
  spawnFood('cake', 90, -50, false);
  toast('A carrot cake! Eat everything until SIZE 4!', 3);
  setStep(8);
}

// ---------------------------------------------------------------- combat
const elCol = () => ({ fire: 0xff8a2a, zap: 0xfff27a, ice: 0x9ae8ff, poison: 0x8aff5a }[D().el] || 0xffffff);
function finTarget() {
  for (const e of EN) if (e.dazed > 0 && !e.ko && !e.held && !e.thrown && e.alive && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < e.r + 1.6 * P.sz + 0.6) return e;
  return null;
}
function tryPunch() {
  if (P.ko || P.flexT != null || P.act) return;
  if (P.held) { throwHeld(); return; }
  const f = finTarget(); if (f && P.onGround && P.spinT <= 0 && P.rollT <= 0) { P.punch = P.slash = null; P.queued = false; startFinisher(f); return; }
  if (!P.onGround && has('pound') && !P.pound && P.y > 0.35 * P.sz) { startPound(); return; }
  if ((P.rollT > 0 || P.rollEnd < 0.15) && has('spin') && P.spinT <= 0) { startSpin(); return; }
  if (P.rollT > 0 || P.spinT > 0) return;
  if (P.punch || P.slash) { P.queued = true; return; }
  swordOn() ? startSlash() : startPunch();
}
function aimAssist(range) {
  let best = null, bd = range || 3 + P.sz * 2.4;
  const cands = EN.filter(e => !e.ko && !e.held && (!e.E.passive || e.pos.distanceTo(P.pos) < 2 * P.sz)).map(e => ({ p: e.pos, r: e.r }));
  if (Q.on && !Q.ko) cands.push({ p: Q.pos, r: 3.2 });
  if (NEST.awake && !NEST.dead) cands.push({ p: NEST.pos, r: 2.4 });
  if (W.door && !W.door.open) cands.push({ p: V(90, 0, -41), r: 0.5 });
  for (const c of cands) {
    const d = Math.hypot(c.p.x - P.pos.x, c.p.z - P.pos.z) - c.r;
    if (d < bd && Math.abs(angDiff(P.face, Math.atan2(c.p.x - P.pos.x, c.p.z - P.pos.z))) < 1.6) { bd = d; best = c; }
  }
  if (best) P.face = Math.atan2(best.p.x - P.pos.x, best.p.z - P.pos.z);
  return best;
}
function startPunch() {
  const kinds = has('upper') ? ['jab', 'jab', 'upper', 'slam'] : ['jab', 'jab', 'slam'];
  if (P.combo >= kinds.length) P.combo = 0;
  const kind = kinds[P.combo], at = stats().atk;
  const base = kind === 'slam' ? 0.42 : kind === 'upper' ? 0.36 : 0.28;
  P.punch = { t: 0, side: P.combo % 2 === 0 ? 1 : -1, kind, hit: false, dur: base / at, hitAt: (kind === 'slam' ? 0.24 : kind === 'upper' ? 0.17 : 0.1) / at };
  P.combo = (P.combo + 1) % kinds.length; P.comboT = 0.7; P.punches = (P.punches || 0) + 1;
  aimAssist();
  Snd.play('whoosh', 0.5, kind === 'slam' ? 0.7 : kind === 'upper' ? 0.9 : 1.3);
}
function startSlash() {
  const kinds = ['s1', 's2', 'spin', 'stab'];
  if (P.combo >= 4) P.combo = 0;
  const kind = kinds[P.combo], at = stats().atk, base = { s1: 0.32, s2: 0.32, spin: 0.5, stab: 0.46 }[kind];
  P.slash = { t: 0, kind, dur: base / at, hits: kind === 'spin' ? (has('whirl') ? [0.25, 0.55, 0.85] : [0.4]) : [kind === 'stab' ? 0.55 : 0.42], hi: 0 };
  P.combo = (P.combo + 1) % 4; P.comboT = 0.85; P.punches = (P.punches || 0) + 1;
  aimAssist(4 + P.sz * 3);
  Snd.play(pick(['sw1', 'sw2', 'sw3']), 0.9, kind === 'stab' ? 0.8 : kind === 'spin' ? 0.7 : 1.05);
}
// hit everything in an arc in front of the mouse (or all around). o: {reach, arc, all, dmg, kb, heavy, launch, pop, spike, up, door}
function attack(o) {
  const s = stats(); let n = 0;
  const top = P.y + P.sz * 1.4 + (o.up || 0) * P.sz;
  const inReach = (x, z, r, y0, y1) => {
    const d = Math.hypot(x - P.pos.x, z - P.pos.z) - r;
    if (d > o.reach) return false;
    if (!o.all && d > 0.25) { const ang = Math.abs(angDiff(P.face, Math.atan2(x - P.pos.x, z - P.pos.z))); if (ang > o.arc) return false; }
    return y0 < top && y1 > P.y - 0.3;
  };
  for (const e of [...EN]) {
    if (e.ko || e.held || e.thrown || !e.alive) continue;
    let ok = inReach(e.pos.x, e.pos.z, e.r, e.y, e.y + e.size);
    if (!ok && e.b.segWorld) for (const q of e.b.segWorld) if (inReach(q.x, q.z, e.r * 0.8, 0, e.size * 0.5)) { ok = true; break; }
    if (!ok) continue;
    dealDamage(e, o.dmg, { kb: o.kb, heavy: o.heavy, launch: o.launch, pop: o.pop, spike: o.spike, s }); n++;
  }
  if (Q.on && !Q.ko && inReach(Q.pos.x, Q.pos.z, 3.2, Q.y, Q.y + 7)) { hitQueen(o.dmg, s); n++; }
  if (NEST.awake && !NEST.dead && inReach(NEST.pos.x, NEST.pos.z, 2.4, NEST.y0, NEST.y0 + 6)) { hitNest(o.dmg, s); n++; }
  if (o.door && W.door && !W.door.open && inReach(clamp(P.pos.x, 82, 98), -41, 0.3, 0, 40)) hitDoor();
  n += nextOnAttack(inReach, o.dmg);
  return n;
}
function hitDoor() {
  if (P.sz < 3) { toast('Too small to push this door. Get to SIZE 3!', 2); Snd.play('door', 0.7, 1.3); return; }
  P.doorHits++; W.door.mesh.rotation.y = -0.08 * P.doorHits; Snd.play('door', 1, 0.8); shake = 1;
  if (P.doorHits >= 3) { W.door.open = true; W.door.box.off = true; W.camBoxes.forEach(b => { if (b.x0 === 82 && b.x1 === 98) b.off = true; }); D().door = true; Snd.play('boom', 1, 0.9); banner('BUSTED IT OPEN!'); setStep(7); }
}
function fistHit(kind) {
  const s = stats(), slam = kind === 'slam', up = kind === 'upper', base = s.dmg * s.fist;
  const fx = Math.sin(P.face), fz = Math.cos(P.face);
  const o = slam ? { reach: 1.25 * P.sz * s.slamR, arc: 1.7, dmg: base * 1.8 * s.slamD, kb: 9, heavy: true, spike: true, up: 0.3, door: true }
    : up ? { reach: 1.05 * P.sz, arc: 1.2, dmg: base * 1.3, kb: 2, launch: true, up: 1.2, door: true }
    : { reach: 0.95 * P.sz, arc: 1.1, dmg: base, kb: 5, up: 0.3, door: true };
  const hx = P.pos.x + fx * o.reach * 0.6, hz = P.pos.z + fz * o.reach * 0.6;
  const n = attack(o);
  if (n) {
    hitStop = slam || up ? 0.09 : 0.055; shake = Math.max(shake, slam ? 1.3 : up ? 1 : 0.6); buzz(slam ? 35 : 18);
    Snd.play('punch' + pick(['03', '10', '20', '27']), 0.9, slam ? 0.75 : 1.05);
    if (wearing('thimble')) Snd.play('clang', 0.35, 1.6);
    floatText(up ? 'UPPERCUT!' : pick(POW), V(hx, P.sz * 1.3, hz), 'pow', 0.6, 80);
    burst(V(hx, 0.6 * P.sz, hz), D().el && D().ench[D().el] ? elCol() : 0xffffff, 6, 5, 0.06 * P.sz, 0.3);
  }
  if (slam) { burst(V(hx, 0.1, hz), 0xd8c8b0, 14, 6, 0.08 * P.sz, 0.5, 0.5); Snd.play('slam2', 0.7, 0.9); if (s.slamR > 1) ring(V(hx, 0, hz), o.reach, 0xffffff, 0.3); }
}
function swordHit(kind, i) {
  const s = stats(), r = s.reach, base = s.dmg * s.sword, col = elCol(), whirl = has('whirl');
  const o = kind === 'spin' ? { reach: 1.75 * P.sz * r * (whirl ? 1.25 : 1), all: true, dmg: base * (whirl ? 0.85 : 1.4), kb: 7, up: 0.6, door: true }
    : kind === 'stab' ? { reach: 2.25 * P.sz * r, arc: 0.6, dmg: base * 2.3, kb: 11, heavy: true, up: 0.5, door: true }
    : { reach: 1.6 * P.sz * r, arc: 1.6, dmg: base, kb: 5, up: 0.7, door: true };
  const y = P.y + 0.75 * P.sz;
  if (kind === 'spin') slashArc(P.pos, 0, o.reach, col, 0, Math.PI * 2, y, 0.3, 0.3);
  else if (kind === 'stab') slashArc(P.pos, -P.face + Math.PI / 2 - 0.12, o.reach, col, 0, 0.24, y, 0.2, 0.6);
  else slashArc(P.pos, -P.face + Math.PI / 2 - 1.3, o.reach, col, 0, 2.6, y, 0.22, 0.4);
  const n = attack(o);
  if (n) {
    hitStop = kind === 'stab' ? 0.1 : 0.06; shake = Math.max(shake, kind === 'stab' ? 1.2 : 0.7); buzz(kind === 'stab' ? 35 : 20);
    Snd.play(pick(['blade1', 'blade2', 'blade3']), 1, kind === 'stab' ? 0.8 : 1);
    const hx = P.pos.x + Math.sin(P.face) * o.reach * 0.6, hz = P.pos.z + Math.cos(P.face) * o.reach * 0.6;
    floatText(kind === 'stab' ? 'STAB!' : kind === 'spin' ? 'SPIN!' : pick(['SLASH!', 'SLICE!', 'SHING!']), V(hx, P.sz * 1.4, hz), 'pow', 0.6, 80);
    burst(V(hx, 0.7 * P.sz, hz), col, 8, 6, 0.05 * P.sz, 0.3);
  }
}
// THE ONE PLACE damage happens (crits, enchants, life steal, finisher window, knock out)
function dealDamage(e, dmg, o = {}) {
  if (e.ko || !e.alive) return false;
  const s = o.s || stats();
  const crit = !o.noCrit && Math.random() < s.crit; if (crit) dmg *= 2;
  if (e.frozen > 0) dmg *= 1.3;
  if (e.stuck > 0) dmg *= 1.4;
  if (e.air && o.spike) { dmg *= 1.5; e.vy = -28; floatText('SPIKE!', V(e.pos.x, e.y + e.size, e.pos.z), 'pow', 0.7, 60); }
  if (e.size > P.sz * 1.45) { dmg *= 0.55; if (!e.warnedBig) { e.warnedBig = true; toast('That bug is BIG. Get bigger or hit the GYM!', 1.8); } }
  // weak enough = DAZED (finisher time)
  if (e.E.fin && !e.dazedOnce && !o.dot && e.hp - dmg <= e.max * 0.22) {
    e.dazedOnce = true;
    const big = ['spider', 'beetle', 'centipede', 'scorpion', 'wguard'].includes(e.kind) || e.E.big;
    if (big || Math.random() < 0.55) {
      e.hp = Math.max(1, Math.min(e.hp - dmg, e.max * 0.2)); e.hurt = 1; e.dazed = 5; e.st = 'chase'; e.atk = 0; e.warn = 0; e.air = false; e.y = e.E.fly ? Math.max(0.5, e.y * 0.4) : 0;
      floatText('DAZED!', V(e.pos.x, e.y + e.size * 1.4, e.pos.z), 'pow', 1, 50); Snd.play('bell', 0.6, 1.6);
      if (!D().seenFin) { D().seenFin = true; toast('It is DAZED! Tap <b>FINISH</b>!', 2.2); }
      if (!o.noEnch) applyEnch(e, dmg, o, s);
      return true;
    }
  }
  e.hp -= dmg; e.hurt = 1;
  if (o.kb) { const k = clamp(P.sz / e.size, 0.2, 3) * o.kb, a = o.dir ?? P.face; e.vel.set(Math.sin(a) * k, 0, Math.cos(a) * k); }
  if (o.launch && e.size <= P.sz * 1.6 && e.stuck <= 0) { e.air = true; e.vy = 11 * Math.sqrt(P.sz) / Math.sqrt(Math.max(0.5, e.size / P.sz)); e.st = 'chase'; e.atk = 0; e.warn = 0; }
  if (o.pop && e.size <= P.sz && !e.E.fly) { e.air = true; e.vy = 7 * Math.sqrt(P.sz); }
  if (e.st === 'atk' && dmg > e.max * 0.2) { e.st = 'chase'; e.atk = 0; e.warn = 0; }
  if (e.st === 'dive' && dmg > e.max * 0.1) { e.st = 'chase'; e.warn = 0; }
  floatText(Math.round(dmg) + (crit ? '!' : ''), V(e.pos.x, e.y + e.size * 1.2, e.pos.z), crit ? 'pow' : '', 0.7);
  if (!o.noEnch) applyEnch(e, dmg, o, s);
  if (e.hp <= 0) koEnemy(e, o);
  return true;
}
// enchants: one element + life steal
function applyEnch(e, dmg, o, s) {
  const el = D().el, lv = el ? D().ench[el] : 0, k = s.ench;
  if (el && lv) {
    const at = V(e.pos.x, e.y + e.size * 0.5, e.pos.z);
    if (el === 'fire') { e.burn = 3; e.burnDmg = Math.max(e.burnDmg || 0, dmg * 0.09 * lv * k); burst(at, 0xff7a1a, 6, 3, 0.08 * e.size, 0.4, 1.2, -0.3); Snd.play('fire', 0.45, 1.3); }
    else if (el === 'zap') {
      e.stun = Math.max(e.stun, 0.25 * k); Snd.play(pick(['zap', 'zap2']), 0.5, 1.2);
      let jumps = lv + 1, from = e;
      for (const o2 of EN) {
        if (jumps <= 0) break;
        if (o2 === e || o2.ko || o2.held || o2.E.passive) continue;
        if (Math.hypot(o2.pos.x - from.pos.x, o2.pos.z - from.pos.z) > 6 * Math.sqrt(P.sz)) continue;
        bolt(V(from.pos.x, from.y + from.size * 0.5, from.pos.z), V(o2.pos.x, o2.y + o2.size * 0.5, o2.pos.z));
        o2.stun = Math.max(o2.stun, 0.4); dealDamage(o2, dmg * 0.4 * k, { noEnch: true, noCrit: true, s }); jumps--; from = o2;
      }
      burst(at, 0xfff27a, 5, 5, 0.05 * e.size, 0.25);
    } else if (el === 'ice') {
      e.slow = 2.5; e.slowK = 0.6 - 0.1 * lv;
      if (o.heavy && !e.E.passive) { e.frozen = (0.9 + 0.4 * lv) * k; Snd.play('freeze', 0.6, 1.2); } else Snd.play('ice', 0.4, 1.4);
      burst(at, 0xbff0ff, 6, 3, 0.07 * e.size, 0.5);
    } else if (el === 'poison') {
      e.pois = 5; e.poisN = Math.min(5, (e.poisN || 0) + 1); e.poisDmg = Math.max(e.poisDmg || 0, dmg * 0.045 * lv * k);
      Snd.play(pick(['bub1', 'bub2']), 0.45, 1.2); burst(at, 0x7dff5a, 5, 2, 0.06 * e.size, 0.6, 0.8, 0.3, 1);
    }
  }
  steal(dmg);
}
function steal(dmg) {
  const st = D().ench.steal; if (!st) return;
  const s = stats(), heal = dmg * 0.04 * st;
  if (P.hp < s.maxhp) { P.hp = Math.min(s.maxhp, P.hp + heal); if (Math.random() < 0.5) burst(V(P.pos.x, P.y + P.sz, P.pos.z), 0xff3b6b, 3, 2, 0.05 * P.sz, 0.5, 1, -0.2); }
}
// boss hits (queen, nest): elements just add damage
function bossEnch(dmg) {
  const el = D().el, lv = el ? D().ench[el] : 0, k = stats().ench; let x = 0;
  if (lv) { x = dmg * { fire: 0.15, zap: 0.12, ice: 0.1, poison: 0.14 }[el] * lv * k; Snd.play({ fire: 'fire', zap: 'zap2', ice: 'ice', poison: 'bub1' }[el], 0.4, 1.3); }
  steal(dmg); return x;
}
function hitQueen(dmg, s) {
  s = s || stats();
  const stunned = Q.st === 'jump' && Q.landed;
  dmg *= stunned ? 1.7 : 1; const crit = Math.random() < s.crit; if (crit) dmg *= 2;
  dmg += bossEnch(dmg);
  Q.hp -= dmg; Q.hurt = 1;
  floatText(Math.round(dmg) + (crit ? '!' : ''), V(Q.pos.x, 7, Q.pos.z), crit || stunned ? 'pow' : '', 0.7);
  if (D().el && D().ench[D().el]) burst(V(Q.pos.x, 4, Q.pos.z), elCol(), 8, 5, 0.25, 0.4);
  if (Q.hp <= 0) queenDown();
}
function koEnemy(e, o = {}) {
  if (e.ko) return;
  e.ko = true; e.koT = 0; e.st = 'ko'; e.warn = 0; e.dazed = 0; e.air = false; e.stuck = 0;
  e.bites = Math.max(1, Math.ceil(e.size / P.sz * 2)); e.bites0 = e.bites;
  if (e.E.fly) e.vy = 0;
  if (e.frozen > 0) { e.frozen = 0; }
  Snd.play('bug' + (1 + (Math.random() * 4 | 0)), 0.9, 0.8); Snd.play(o.fin ? 'bugdie' : 'boing', 0.6, 1.2);
  gore(e, o.fin ? 2 : 1);
  if (e.pois > 0 && e.poisN) { // toxic pop
    burst(V(e.pos.x, e.y + e.size * 0.5, e.pos.z), 0x7dff5a, 16, 4, 0.12 * e.size, 0.9, 0.6, 0.1, 1); Snd.play('slime', 0.7, 1);
    for (const o2 of EN) if (o2 !== e && !o2.ko && Math.hypot(o2.pos.x - e.pos.x, o2.pos.z - e.pos.z) < 3 * e.size + 2) { o2.pois = 5; o2.poisN = Math.min(5, (o2.poisN || 0) + 2); o2.poisDmg = Math.max(o2.poisDmg || 0, e.poisDmg || 1); }
  }
  D().kos++; if (D().step === 1) setStep(2);
}
// GORE: realistic = guts, chunks, legs flying, splats that stay. cartoon = puffs, stars, goofy words
function gore(e, power) {
  const c = V(e.pos.x, e.y + e.size * 0.4, e.pos.z);
  if (D().gore === 'real') {
    burst(c, e.E.gut, 5 + power * 6, 3 + power * 2.5, 0.06 * e.size, 0.8, 1, 1, 1);
    if (power > 1) { burst(c, 0x3a2414, 5, 5, 0.11 * e.size, 1.2, 1.3, 1, 2); burst(c, 0x1a120c, 4, 6, 0.1 * e.size, 1.4, 1.4, 1, 3); }
    splat(e.pos.x, e.pos.z, e.size * (0.45 + 0.35 * power), e.E.gut);
    Snd.play('squish' + (1 + (Math.random() * 4 | 0)), 0.8, 1.1);
  } else {
    burst(c, 0xffffff, 6 + power * 3, 4, 0.13 * e.size, 0.5, 0.7, 0.2);
    burst(c, pick([0xff6bd0, 0x6bd0ff, 0xffe23b]), 5 + power * 3, 5, 0.08 * e.size, 0.7);
    if (power > 1) floatText(pick(['SPLAT!', 'BONK!', 'KA-POW!']), V(e.pos.x, e.y + e.size * 1.6, e.pos.z), 'pow', 0.9, 60);
    Snd.play('boing', 0.5, 0.8);
  }
}
// ground pound, spin punch, tail whip
function startPound() { P.pound = true; P.vy = -42 * Math.sqrt(P.sz); Snd.play('whoosh', 0.8, 0.6); Snd.play('grunt1', 0.6, 1.4); }
function poundHit() {
  const s = stats(), R = 2.3 * P.sz * s.slamR;
  const n = attack({ reach: R, all: true, dmg: s.dmg * s.fist * 2 * s.slamD, kb: 12, heavy: true, pop: true, up: 0.6 });
  ring(P.pos, R, 0xffffff, 0.45); ring(P.pos, R * 0.6, 0xffe6a0, 0.3);
  burst(V(P.pos.x, 0.2, P.pos.z), 0xd8c8b0, 24, 9, 0.1 * P.sz, 0.6, 0.5);
  shake = 1.8; hitStop = 0.1; buzz(60); Snd.play('slam', 1, 0.7); Snd.play('boom', 0.6, 1.2);
  if (n) floatText('GROUND POUND!', V(P.pos.x, P.sz * 1.8, P.pos.z), 'pow', 0.8, 60);
}
function startSpin() { P.spinT = 0.55; P.spinTick = 0; P.rollT = 0; Snd.play('whoosh', 0.8, 0.7); Snd.play('grunt2', 0.5, 1.5); }
function updSpin(dt) {
  P.spinT -= dt; P.spinTick -= dt;
  if (P.spinTick <= 0) {
    P.spinTick = 0.11; const s = stats();
    if (attack({ reach: 1.35 * P.sz, all: true, dmg: s.dmg * s.fist * 0.6, kb: 6, up: 0.4 })) { Snd.play('punch' + pick(['10', '15']), 0.7, 1.2); hitStop = 0.03; }
    Snd.play('whoosh', 0.4, 1.4); slashArc(P.pos, rand(0, 6), 1.35 * P.sz, 0xffffff, 0, 2.4, P.y + 0.6 * P.sz, 0.15, 0.25);
  }
  if (Math.random() < 0.7) burst(V(P.pos.x + rand(-1, 1) * P.sz, 0.1, P.pos.z + rand(-1, 1) * P.sz), 0xd8c8b0, 1, 3, 0.05 * P.sz, 0.4, 1.4, 0.3);
}
function updWhip() {
  if (!has('whip') || !P.whipSet) return;
  const s = stats();
  for (const e of EN) {
    if (e.ko || e.held || P.whipSet.has(e)) continue;
    if (Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - e.r < 1.3 * P.sz && e.y < P.y + P.sz) {
      P.whipSet.add(e); dealDamage(e, s.dmg * 0.7, { kb: 9, dir: Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z), s });
      Snd.play('swat', 0.7, 1.1); floatText('WHIP!', V(e.pos.x, e.y + e.size, e.pos.z), 'pow', 0.5, 50); hitStop = 0.04;
    }
  }
}
// grab + throw
function tryGrab() {
  if (!has('grab') || P.ko || P.act || P.flexT != null) return;
  if (P.held) { throwHeld(); return; }
  let best = null, bd = 1.3 * P.sz + 0.7;
  for (const e of EN) {
    if (e.held || e.thrown || !e.alive) continue;
    if (!e.ko && (e.size > P.sz * 0.95 || e.E.seg)) continue;
    const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - e.r;
    if (d < bd && e.y < P.y + P.sz * 1.6) { bd = d; best = e; }
  }
  if (!best) { hint('Nothing small enough to grab', 0.9); return; }
  P.held = best; best.held = true; best.st = 'held'; best.atk = 0; best.warn = 0; best.air = false; best.dazed = 0;
  P.punch = P.slash = null;
  Snd.play('grunt2', 0.7, 1.3); Snd.play(pick(['ins1', 'ins3']), 0.6, 1);
}
function throwHeld() {
  const e = P.held; if (!e) return; P.held = null; e.held = false; P.throwT = 0.3;
  aimAssist(14 + P.sz * 2);
  const sp = 24 * Math.sqrt(P.sz) / Math.sqrt(Math.max(0.4, e.size / P.sz));
  e.thrown = { vx: Math.sin(P.face) * sp, vz: Math.cos(P.face) * sp, vy: 4, t: 0, hit: new Set() };
  Snd.play('whoosh', 0.9, 0.7); Snd.play('grunt1', 0.7, 1.2);
}
function dropHeld() { const e = P.held; if (!e) return; P.held = null; e.held = false; e.y = e.ko ? 0 : e.E.fly || 0; }
function updThrown(e, dt) {
  const t = e.thrown, s = stats(); t.t += dt; t.vy -= 30 * dt;
  e.pos.x += t.vx * dt; e.pos.z += t.vz * dt; e.y += t.vy * dt; e.face += dt * 14; e.move = 1;
  const bx = e.pos.x, bz = e.pos.z; collide(e.pos, e.r); const wall = Math.hypot(bx - e.pos.x, bz - e.pos.z) > 0.01;
  const dmg = s.dmg * 1.8 + e.size * 8;
  for (const o of [...EN]) {
    if (o === e || o.ko || o.held || t.hit.has(o)) continue;
    if (Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < o.r + e.r + 0.2 && Math.abs(o.y - e.y) < o.size + e.size) {
      t.hit.add(o); dealDamage(o, dmg, { kb: 10, dir: Math.atan2(t.vx, t.vz), s }); Snd.play('punch' + pick(['03', '20']), 0.9, 0.9);
      floatText('STRIKE!', V(o.pos.x, o.y + o.size * 1.3, o.pos.z), 'pow', 0.6, 60); shake = Math.max(shake, 0.8);
    }
  }
  if (Q.on && !Q.ko && !t.hitQ && Math.hypot(Q.pos.x - e.pos.x, Q.pos.z - e.pos.z) < 3.6) { t.hitQ = true; hitQueen(dmg * 1.3, s); Snd.play('punch20', 1, 0.8); }
  if (NEST.awake && !NEST.dead && !t.hitN && Math.hypot(NEST.pos.x - e.pos.x, NEST.pos.z - e.pos.z) < 2.8 && e.y > NEST.y0 - 1) { t.hitN = true; hitNest(dmg * 2, s); t.vy = -5; }
  if (e.y <= 0 || wall || t.t > 2.2) {
    e.y = 0; e.thrown = null; Snd.play('plop', 0.7, 0.9); burst(V(e.pos.x, 0.1, e.pos.z), 0xe0d6c8, 6, 3, 0.06 * e.size, 0.4, 0.5);
    if (!e.ko) dealDamage(e, s.dmg * 1.2, { noEnch: true, noCrit: true, s }); else if (D().gore === 'real') splat(e.pos.x, e.pos.z, e.size * 0.4, e.E.gut);
    if (e.E.fly && !e.ko) e.y = 0.3; 
  }
}

// ---------------------------------------------------------------- WASP NEST (mini-boss under the kitchen table)
const NEST = { pos: V(-2, 0, 8), hp: 1800, max: 1800, awake: false, dead: false, hurt: 0, spawnT: 0, guard: false, y0: 2, r: 1.1, n: null, fall: null, warnT: 0, kids: 0 };
function makeNestObj() {
  const n = makeNest(); NEST.n = n;
  const top = W.tableTop || 9, sy = Math.max(1.2, (top - 2.0) / 1.65), sx = Math.min(2.6, sy * 0.85);
  n.root.scale.set(sx, sy, sx); NEST.y0 = top - 1.65 * sy; NEST.r = 0.5 * sx + 0.3; NEST.sy = sy;
  n.root.position.set(NEST.pos.x, NEST.y0, NEST.pos.z); scene.add(n.root);
  NEST.dead = !!D().nest; n.root.visible = !NEST.dead;
}
function sleepNest() {
  NEST.awake = false; $('boss').style.display = 'none'; NEST.guard = false;
  for (const e of [...EN]) if (e.nestKid) removeEnemy(e);
  lastZone = '';
}
function wakeNest() {
  NEST.awake = true; NEST.spawnT = 1.2; Snd.playMusic('m_nest'); musicNow = 'm_nest';
  $('boss').style.display = 'block'; $('bossName').textContent = 'WASP NEST';
  banner('WASP NEST', 'The wasps want the honey back'); Snd.play('ins3', 1, 0.6); shake = 0.8;
}
function updNest(dt) {
  if (!NEST.n) return;
  NEST.hurt = Math.max(0, NEST.hurt - dt * 4);
  const dist = Math.hypot(P.pos.x - NEST.pos.x, P.pos.z - NEST.pos.z), inK = zoneAt(P.pos.x, P.pos.z).id === 'kitchen';
  if (NEST.fall) { // falling down after it is destroyed
    const F = NEST.fall; F.t += dt; F.vy -= 30 * dt; F.y = Math.max(0, F.y + F.vy * dt);
    NEST.n.root.position.y = F.y; NEST.n.root.rotation.z = Math.min(1.3, F.t * 2.2);
    if (F.y <= 0 && !F.landed) { F.landed = true; shake = 1.4; buzz(100); Snd.play('boom', 1, 0.8); Snd.play('crack', 1, 0.6); Snd.play('paper2', 1, 0.8);
      burst(V(NEST.pos.x, 0.5, NEST.pos.z), 0xc8b898, 26, 8, 0.22, 1.1, 1.2, 1, 2); burst(V(NEST.pos.x, 0.5, NEST.pos.z), 0xffc21a, 14, 6, 0.14, 0.9, 1, 1, 1); ring(NEST.pos, 7, 0xffe7a0, 0.6);
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; spawnFood('honey', NEST.pos.x + Math.sin(a) * 2.6, NEST.pos.z + Math.cos(a) * 2.6, false); }
      if (!D().gear.own.includes('thimble')) addPickup('thimble', NEST.pos.x + 3.5, NEST.pos.z);
    }
    if (F.landed && F.t > 2.4) { NEST.n.root.scale.multiplyScalar(Math.exp(-3 * dt)); if (F.t > 4) { NEST.n.root.visible = false; NEST.fall = null; } }
    return;
  }
  if (NEST.dead) return;
  NEST.n.update(dt, { t: T, hurt: NEST.hurt, warn: NEST.awake ? 0.15 + Math.sin(T * 6) * 0.1 : 0 });
  NEST.warnT -= dt;
  if (!NEST.awake) {
    if (state === 'play' && inK && dist < 9 + P.sz * 1.5 && !P.ko) {
      if (P.sz < 2.2) { if (NEST.warnT <= 0) { NEST.warnT = 9; toast('A WASP NEST under the table... too scary for now. Get to <b>SIZE 2.2</b>!', 2.6); Snd.play('ins3', 0.6, 0.8); } }
      else wakeNest();
    }
    return;
  }
  if (!inK || dist > 46 || P.ko) { if (!P.ko && !inK) { sleepNest(); NEST.hp = Math.min(NEST.max, NEST.hp + NEST.max * 0.25); } return; }
  // spawn wasps out of the hole at the bottom
  NEST.kids = EN.filter(e => e.nestKid && !e.ko).length;
  const half = NEST.hp < NEST.max * 0.5;
  NEST.spawnT -= dt;
  if (NEST.spawnT <= 0 && NEST.kids < (half ? 5 : 4)) {
    NEST.spawnT = half ? 2.6 : 3.6;
    const a = rand(0, 6.28), e = spawnEnemy('wasp', NEST.pos.x + Math.sin(a) * 1.5, NEST.pos.z + Math.cos(a) * 1.5, 'kitchen');
    e.nestKid = true; e.y = NEST.y0; e.cd = 1.2; Snd.play('ins' + (Math.random() * 6 | 0), 0.7, 1.3); burst(V(NEST.pos.x, NEST.y0, NEST.pos.z), 0xc8b898, 5, 2, 0.08, 0.5, -0.4);
  }
  if (half && !NEST.guard) {
    NEST.guard = true; const e = spawnEnemy('wguard', NEST.pos.x + 3, NEST.pos.z, 'kitchen'); e.nestKid = true; e.y = NEST.y0;
    banner('GUARD WASP!', 'The big one came out'); Snd.play('roar', 0.7, 1.6); Snd.play('ins3', 1, 0.5); shake = 0.6;
  }
  $('boss').querySelector('i').style.width = (NEST.hp / NEST.max * 100) + '%';
}
function hitNest(dmg, s) {
  s = s || stats(); if (NEST.dead) return;
  const crit = Math.random() < s.crit; if (crit) dmg *= 2;
  dmg += bossEnch(dmg);
  NEST.hp -= dmg; NEST.hurt = 1;
  floatText(Math.round(dmg) + (crit ? '!' : ''), V(NEST.pos.x, NEST.y0 + 0.8 * NEST.sy, NEST.pos.z), crit ? 'pow' : '', 0.7);
  burst(V(NEST.pos.x, NEST.y0 + 0.5 * NEST.sy, NEST.pos.z), 0xc8b898, 6, 4, 0.1, 0.6, 0.4, 1, 2); Snd.play('paper', 0.8, rand(0.8, 1.1));
  if (Math.random() < 0.35) burst(V(NEST.pos.x, NEST.y0 + 0.3 * NEST.sy, NEST.pos.z), 0xffc21a, 3, 3, 0.08, 0.6, 0.2, 1, 1);
  if (NEST.hp <= 0) nestDown();
}
function nestDown() {
  NEST.dead = true; NEST.awake = false; D().nest = true; $('boss').style.display = 'none';
  NEST.fall = { t: 0, y: NEST.y0, vy: 2 };
  for (const e of [...EN]) if (e.nestKid && !e.ko) { e.hp = 0; koEnemy(e, {}); }
  if (!D().scars.includes('nest')) { D().scars.push('nest'); refreshLook(); }
  banner('NEST DOWN!', 'Honey everywhere'); Snd.play('fanfare', 0.9, 1, 0); Snd.play('ooh', 0.8, 1.2);
  toast('You got a battle scar on your arm. Grab the <b>THIMBLE GLOVES</b>!', 3);
  musicNow = ''; Save.save();
}

// ---------------------------------------------------------------- the NEEDLE SWORD stuck in the queen's web
const SWW = { mesh: null, silk: null, pos: V(71.4, 0, -50), warnT: 0 };
function makeSwordWeb() {
  const m = itemMesh('needle'); SWW.mesh = m; m.scale.setScalar(4.6);
  m.position.set(SWW.pos.x - 0.4, 2.9, SWW.pos.z); m.rotation.set(0.38, 0, -0.1); scene.add(m);
  SWW.glow = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 32), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  SWW.glow.rotation.x = -Math.PI / 2; SWW.glow.position.set(SWW.pos.x + 0.6, 0.08, SWW.pos.z); scene.add(SWW.glow); SWW.glow.visible = !D().sword;
  // web silk wrapped around the blade
  const silk = new THREE.Group(), sm = new THREE.MeshToonMaterial({ color: 0xf4f4ff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 14), sm); t.position.set(0, 0.35 + i * 0.17, 0); t.rotation.set(Math.PI / 2 + rand(-0.4, 0.4), rand(-0.4, 0.4), 0); silk.add(t); }
  const blob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), sm); blob.position.y = 1.2; blob.scale.set(1, 2.2, 1); silk.add(blob);
  m.add(silk); SWW.silk = silk;
  m.visible = !D().sword;
}
function updSwordWeb(dt) {
  if (!SWW.mesh || D().sword || P.act || state !== 'play' || P.ko) return;
  SWW.warnT -= dt; SWW.glow.material.opacity = 0.3 + Math.sin(T * 3) * 0.2;
  if (Math.random() < dt * 3) burst(SWW.mesh.localToWorld(V(0.05, rand(0.2, 1.6), 0.05)), 0xffffff, 1, 0.5, 0.12, 0.5, 0.2, 0);
  if (Math.random() < dt * 2) burst(V(SWW.mesh.position.x + 0.2, rand(3, 7), SWW.pos.z + rand(-0.3, 0.3)), 0xffffff, 1, 0.6, 0.06, 0.8, 0.3, 0.05);
  const d = Math.hypot(P.pos.x - SWW.pos.x, P.pos.z - SWW.pos.z);
  if (d > 2.4 + P.sz * 0.6) return;
  if (!D().queen) return;
  if (D().up.arms < 4) { if (SWW.warnT <= 0) { SWW.warnT = 6; toast('A NEEDLE stuck in the web! Too tight to rip out... get <b>ARMS LV 4</b> in the GYM', 3); Snd.play('grunt2', 0.6, 1.2); } return; }
  if (P.held) dropHeld();
  P.act = { kind: 'sword', t: 0, dur: 3.6, from: P.pos.clone(), side: 1 };
  P.punch = P.slash = null; body.classList.add('cine'); Input.reset();
}
function updSwordPull(A, k, st, dt) {
  const at = V(SWW.pos.x + 0.6 + P.sz * 0.25, 0, SWW.pos.z);
  if (k < 0.08) { P.pos.lerpVectors(A.from, at, ease(k / 0.08)); st.move = 1; }
  P.face = -Math.PI / 2;
  if (k >= 0.08 && k < 0.42) { // grab + strain
    st.hold = true; const j = (k - 0.08) / 0.34;
    P.model.root.position.x += Math.sin(T * 50) * 0.03 * P.sz * j;
    SWW.mesh.rotation.z = -0.1 + Math.sin(T * 40) * 0.04 * j; SWW.mesh.position.x = SWW.pos.x - 0.4 + j * 0.25;
    if (Math.random() < dt * 9) burst(V(P.pos.x, P.sz * 1.3, P.pos.z), 0xbfe8ff, 1, 1.8, 0.05 * P.sz, 0.5, 1, 1, 1);
    if (!A.g1 && j > 0.05) { A.g1 = 1; Snd.play('grunt1', 1, 0.9); }
    if (!A.g2 && j > 0.55) { A.g2 = 1; Snd.play('grunt2', 1, 0.85); Snd.play('paper', 0.7, 0.6); }
    shake = 0.25 * j;
  }
  if (k >= 0.42 && !A.rip) { // RIP
    A.rip = 1; SWW.silk.visible = false; SWW.mesh.visible = false; SWW.glow.visible = false; shake = 1.5; buzz(90); hitStop = 0.1;
    Snd.play('rip', 1, 0.8); Snd.play('paper2', 1, 0.9); Snd.play('unsheathe', 1, 0.9);
    burst(V(SWW.pos.x, 4, SWW.pos.z), 0xffffff, 30, 7, 0.12, 1.2, 0.8, 0.3); burst(V(SWW.pos.x, 2.5, SWW.pos.z), 0xffffff, 14, 5, 0.18, 1, 0.5, 0.6, 2);
    D().sword = 1; D().wep = 'sword'; refreshLook();
  }
  if (k >= 0.42 && k < 0.62) { st.sword = true; st.slash = { t: (k - 0.42) / 0.2 * 0.5, dur: 0.5, kind: 'spin' }; if (!A.sp) { A.sp = 1; Snd.play('sw2', 1, 0.7); slashArc(P.pos, P.face, 2.2 * P.sz, 0xdfe8ff, 0, Math.PI * 2, P.sz * 0.9, 0.35); } }
  if (k >= 0.62) { // raise it up
    st.sword = true; st.hold = false; P.flexT = (k - 0.62) * A.dur; st.flex = P.flexT;
    if (!A.ff) { A.ff = 1; Snd.play('fanfare', 1, 1, 0); Snd.play('magic', 0.9, 1.2); banner('NEEDLE SWORD!', 'Tap SWAP to switch sword / fists'); burst(V(P.pos.x, P.sz * 2, P.pos.z), 0xfff4a0, 24, 6, 0.08 * P.sz, 1.1, 1, 0.3); }
    if (Math.random() < dt * 12) burst(V(P.pos.x + rand(-0.5, 0.5) * P.sz, P.sz * rand(1.2, 2.4), P.pos.z + rand(-0.5, 0.5) * P.sz), 0xffffff, 1, 1, 0.06 * P.sz, 0.5, 0.3, 0.1);
  }
  // camera: from the side so you see him rip it out
  const d = 3 + 2.6 * P.sz, want = V(P.pos.x + d * 0.85, 1.1 * P.sz + 1.2, P.pos.z - d * 0.55);
  camClip(V(P.pos.x, P.sz, P.pos.z), want, 0.6);
  camera.position.lerp(want, 1 - Math.exp(-5 * dt)); Cam.look.lerp(V(P.pos.x - 0.4 * P.sz, 1.0 * P.sz, P.pos.z), 1 - Math.exp(-7 * dt)); camera.lookAt(Cam.look);
  if (A.t >= A.dur) { endAct(); toast('SWORD: SLASH, SLASH, SPIN, STAB. Sharpen it in the GYM > GEAR', 3.2); Save.save(); }
}

// ---------------------------------------------------------------- junk gear lying around the house
const PICK = [];
function addPickup(kind, x, z) {
  const m = itemMesh(kind); const sc = kind === 'sock' ? 3 : 3.4; m.scale.setScalar(sc);
  const p = V(x, 0, z); collide(p, 1); m.position.set(p.x, 1, p.z); scene.add(m);
  const glow = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, 32), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(p.x, 0.08, p.z); scene.add(glow);
  PICK.push({ kind, m, glow, pos: p, sc, taken: false });
}
function placePickups() {
  const own = D().gear.own;
  if (!own.includes('cap')) addPickup('cap', -32, 32);
  if (!own.includes('sock')) addPickup('sock', 121, 29);
  if (D().nest && !own.includes('thimble')) addPickup('thimble', NEST.pos.x + 3.5, NEST.pos.z);
}
function updPickups(dt) {
  for (const I of PICK) {
    if (I.taken) continue;
    I.m.rotation.y += dt * 1.6; I.m.position.y = 0.9 + Math.sin(T * 2.4) * 0.25;
    I.glow.material.opacity = 0.35 + Math.sin(T * 4) * 0.2; I.glow.scale.setScalar(1 + Math.sin(T * 3) * 0.1);
    if (Math.random() < dt * 3) burst(V(I.pos.x + rand(-0.6, 0.6), 1 + rand(0, 1), I.pos.z + rand(-0.6, 0.6)), 0xfff4a0, 1, 1, 0.07, 0.6, 0.5, 0.1);
    if (state === 'play' && !P.act && !P.ko && Math.hypot(P.pos.x - I.pos.x, P.pos.z - I.pos.z) < 1.2 + P.sz * 0.4) {
      if (P.held) dropHeld();
      P.act = { kind: 'pickup', t: 0, dur: 2.1, I, from: P.pos.clone() }; P.punch = P.slash = null; body.classList.add('cine'); Input.reset();
      P.face = Math.atan2(I.pos.x - P.pos.x, I.pos.z - P.pos.z); Snd.play('gem', 0.8, 1.2);
    }
  }
}
function updPickup(A, k, st, dt) {
  const I = A.I;
  if (k < 0.3) { st.pick = Math.sin(k / 0.3 * Math.PI * 0.5); I.m.position.lerp(V(P.pos.x + Math.sin(P.face) * 0.5 * P.sz, 0.3 * P.sz, P.pos.z + Math.cos(P.face) * 0.5 * P.sz), 1 - Math.exp(-10 * dt)); }
  else if (!A.got) {
    A.got = 1; I.taken = true; scene.remove(I.m); scene.remove(I.glow);
    const G_ = GEAR[I.kind]; if (!D().gear.own.includes(I.kind)) D().gear.own.push(I.kind); D().gear.on[G_.slot] = I.kind; refreshLook();
    Snd.play('equip', 1, 1); Snd.play(I.kind === 'thimble' ? 'clang' : 'paper', 0.8, 1); P.flexT = 0;
    banner(G_.name.toUpperCase() + '!', G_.ds); burst(V(P.pos.x, P.sz, P.pos.z), 0xfff4a0, 18, 5, 0.07 * P.sz, 0.9, 1, 0.3);
    if (!D().seenGear) { D().seenGear = true; toast('Swap your gear in the <b>GYM &gt; GEAR</b>', 2.6); }
    Save.save();
  }
  if (A.got) { P.flexT = (k - 0.3) * A.dur; st.flex = P.flexT; }
  const d = 2.4 + 2.4 * P.sz, want = V(P.pos.x + Math.sin(P.face) * d, 0.9 * P.sz + 0.6, P.pos.z + Math.cos(P.face) * d);
  camClip(V(P.pos.x, P.sz, P.pos.z), want, 0.6); fadeBlockers(dt, V(P.pos.x, 0.6 * P.sz, P.pos.z));
  camera.position.lerp(want, 1 - Math.exp(-5 * dt)); Cam.look.lerp(V(P.pos.x, 0.8 * P.sz, P.pos.z), 1 - Math.exp(-7 * dt)); camera.lookAt(Cam.look);
  if (A.t >= A.dur) endAct();
}

// ---------------------------------------------------------------- ACTS: finishers, ripping out the sword, picking up gear
const FIN_DUR = { stomp: 1.15, wings: 1.25, knot: 1.4, spin: 1.3, crack: 1.25, tail: 1.35 };
const FIN_NAME = { stomp: 'STOMPED!', wings: 'WINGS RIPPED!', knot: 'TIED IN A KNOT!', spin: 'SPIDER SPIN!', crack: 'SHELL CRACKED!', tail: 'OWN STINGER!' };
function startFinisher(e) {
  const type = e.E.fin;
  P.act = { kind: 'fin', e, type, t: 0, dur: FIN_DUR[type], from: P.pos.clone(), ep: e.pos.clone(), side: Math.random() < 0.5 ? 1 : -1, hit: false };
  e.dazed = 0; e.st = 'fin'; e.atk = 0; e.warn = 0; e.air = false; e.vel.set(0, 0, 0);
  P.punch = P.slash = null; P.combo = 0; P.face = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
  body.classList.add('cine'); Snd.play('whoosh', 0.9, 0.6); Snd.play('grunt1', 0.6, 1.2);
  if (P.stars) { P.model.head.remove(P.stars); P.stars = null; }
}
function finImpact(e, power = 2) {
  shake = 1.6; hitStop = 0.12; buzz(80);
  Snd.play('punch20', 1, 0.7); Snd.play('slam', 0.8, 0.8);
  e.hp = 0; koEnemy(e, { fin: true }); e.finBonus = true;
  const pr = Math.round(e.E.prot * stats().prot); D().protein += pr; D().fins = (D().fins || 0) + 1;
  floatText(FIN_NAME[P.act.type], V(e.pos.x, e.y + e.size * 2 + 0.5, e.pos.z), 'pow', 1.3, 50);
  floatText('+' + pr + ' FINISHER', V(e.pos.x, e.y + e.size * 1.4, e.pos.z), 'food', 1.2, 70);
}
function updAct(dt) {
  const A = P.act; A.t += dt; const k = A.t / A.dur, e = A.e;
  const st = { t: T, move: 0, sword: swordOn() };
  if (A.kind === 'fin') {
    const fx = Math.sin(P.face), fz = Math.cos(P.face);
    const T_ = A.type;
    if (T_ === 'stomp' || T_ === 'crack') {
      if (T_ === 'crack' && k > 0.05) e.flip = true; // flipped on its back
      if (k < 0.4) { const j = k / 0.4; P.pos.lerpVectors(A.from, A.ep, ease(j)); P.y = Math.sin(j * Math.PI * 0.5) * (1.4 + e.size * 0.6) * Math.max(1, P.sz * 0.6); st.pound = true; st.air = true; }
      else if (k < 0.5) { const j = (k - 0.4) / 0.1; P.y = lerp(P.y, e.size * 0.25, j); st.pound = true; }
      else { if (!A.hit) { A.hit = true; if (T_ === 'stomp') e.flat = 0.85; else { burst(V(e.pos.x, e.size * 0.5, e.pos.z), 0x2a9a5a, 10, 6, 0.14 * e.size, 1.0, 1.3, 1, 2); Snd.play('crack', 1, 0.7); Snd.play('clang', 0.5, 0.6); } finImpact(e); }
        P.y = e.size * (T_ === 'stomp' ? 0.12 : 0.3); P.flexT = k > 0.6 ? (k - 0.6) * A.dur : null; }
    } else if (T_ === 'wings') {
      if (k < 0.2) { P.pos.lerpVectors(A.from, V(A.ep.x - fx * 0.7 * P.sz, 0, A.ep.z - fz * 0.7 * P.sz), ease(k / 0.2)); }
      st.hold = k < 0.72;
      if (k > 0.15 && k < 0.72) { e.pos.set(P.pos.x + fx * 0.35 * P.sz, 0, P.pos.z + fz * 0.35 * P.sz); e.y = P.sz * 1.55; e.face = P.face + Math.sin(T * 30) * 0.2; }
      if (k > 0.35 && !A.w1) { A.w1 = 1; e.b.wings.filter(w => w.s > 0).forEach(w => w.p.visible = false); Snd.play('rip', 1, 1.1); burst(V(e.pos.x, e.y + 0.3, e.pos.z), 0xd8f0ff, 8, 4, 0.08 * e.size, 0.9, 1.4, 0.3); }
      if (k > 0.55 && !A.w2) { A.w2 = 1; e.b.wings.forEach(w => w.p.visible = false); Snd.play('rip', 1, 0.95); burst(V(e.pos.x, e.y + 0.3, e.pos.z), 0xd8f0ff, 8, 4, 0.08 * e.size, 0.9, 1.4, 0.3); Snd.play('ins4', 0.8, 1.5); }
      if (k >= 0.72) { st.throwT = Math.max(0.01, 0.3 - (k - 0.72) * A.dur); const j = clamp((k - 0.72) / 0.12, 0, 1); e.pos.set(P.pos.x + fx * (0.3 + j * 0.9) * P.sz, 0, P.pos.z + fz * (0.3 + j * 0.9) * P.sz); e.y = lerp(P.sz * 1.55, 0, j); if (j >= 1 && !A.hit) { A.hit = true; finImpact(e); } }
    } else if (T_ === 'knot') {
      if (k < 0.2) P.pos.lerpVectors(A.from, V(A.ep.x - fx * 0.8 * P.sz, 0, A.ep.z - fz * 0.8 * P.sz), ease(k / 0.2));
      st.hold = k > 0.15 && k < 0.3;
      if (k > 0.3 && k < 0.85) { st.spin = 1; e.knot = clamp((k - 0.3) / 0.5, 0, 1); e.face += dt * 6; if (Math.random() < 0.3) Snd.play('ins' + (Math.random() * 6 | 0), 0.5, 1.4); }
      if (k > 0.3) e.knot = Math.max(e.knot || 0, clamp((k - 0.3) / 0.5, 0, 1));
      if (k >= 0.88 && !A.hit) { A.hit = true; Snd.play('rip', 0.7, 0.6); finImpact(e); }
    } else if (T_ === 'spin') {
      if (k < 0.18) { P.pos.lerpVectors(A.from, V(A.ep.x - fx * 0.9 * P.sz, 0, A.ep.z - fz * 0.9 * P.sz), ease(k / 0.18)); st.hold = true; }
      else if (k < 0.8) { st.spin = 1; const a = (k - 0.18) * 26; e.pos.set(P.pos.x + Math.sin(a) * 1.4 * P.sz, 0, P.pos.z + Math.cos(a) * 1.4 * P.sz); e.y = 0.6 * P.sz; e.face = a + Math.PI / 2; if (Math.random() < 0.15) Snd.play('whoosh', 0.6, 1.2); }
      else { st.throwT = 0.15; const j = clamp((k - 0.8) / 0.08, 0, 1); e.y = lerp(0.6 * P.sz, 0, j); if (j >= 1 && !A.hit) { A.hit = true; finImpact(e); } }
    } else if (T_ === 'tail') {
      if (k < 0.25) P.pos.lerpVectors(A.from, V(A.ep.x - Math.sin(e.face) * 1.6 * e.size, 0, A.ep.z - Math.cos(e.face) * 1.6 * e.size), ease(k / 0.25));
      if (k >= 0.25) P.face = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
      st.hold = k > 0.25 && k < 0.45;
      if (k > 0.42 && !A.rip) { A.rip = 1; e.b.tail[0].visible = false; Snd.play('rip', 1, 0.8); Snd.play('crack', 0.8, 1); burst(V(e.pos.x, e.size * 0.6, e.pos.z), D().gore === 'real' ? e.E.gut : 0xffffff, 10, 4, 0.08 * e.size, 0.8, 1.2, 1, 1); }
      if (k > 0.5) { st.slash = { t: clamp((k - 0.5) / 0.4, 0, 1) * 0.46, dur: 0.46, kind: 'stab' }; }
      if (k > 0.75 && !A.hit) { A.hit = true; Snd.play('blade2', 1, 0.7); finImpact(e); }
    }
    // camera: side shot, a bit low
    const mx = (P.pos.x + e.pos.x) / 2, mz = (P.pos.z + e.pos.z) / 2;
    const d = 2.4 + 2.2 * Math.max(P.sz, e.size * 0.8);
    if (!A.camPicked) { // film from whichever side has more room (no walls in the way)
      A.camPicked = true; let best = -1; const c0 = V(mx, P.sz, mz);
      for (const sd of [A.side, -A.side]) { const w = camClip(c0, V(mx + Math.cos(P.face) * sd * d, 0.7 * P.sz + 0.8, mz - Math.sin(P.face) * sd * d), 0.6); const L = w.distanceTo(c0); if (L > best + 0.5) { best = L; A.side = sd; } }
    }
    const want = V(mx + Math.cos(P.face) * A.side * d, 0.7 * P.sz + 0.8 + P.y * 0.5, mz - Math.sin(P.face) * A.side * d);
    camClip(V(mx, P.sz, mz), want, 0.6);
    camera.position.lerp(want, 1 - Math.exp(-7 * dt)); Cam.look.lerp(V(mx, 0.6 * P.sz + P.y * 0.6, mz), 1 - Math.exp(-9 * dt)); camera.lookAt(Cam.look);
    e.b.root.position.set(e.pos.x, e.y, e.pos.z); e.b.root.rotation.y = e.face;
    e.b.update(dt, { t: T, move: e.ko || e.flip ? 0 : 1, ko: e.ko || e.flip, hurt: e.hurt, pos: e.pos, face: e.face, sc: e.size, knot: e.knot || 0, flat: e.flat || 0, twitch: 1, dazed: !e.ko });
    if (A.t >= A.dur) endAct();
  } else if (A.kind === 'sword') updSwordPull(A, k, st, dt);
  else if (A.kind === 'pickup') updPickup(A, k, st, dt);
  else if (A.kind === 'nail') updNailPull(A, k, st, dt);
  // the mouse
  const M = P.model;
  M.root.position.set(P.pos.x, P.y, P.pos.z); M.root.rotation.y = P.face; M.root.scale.setScalar(P.szShow);
  if (P.flexT != null) st.flex = P.flexT;
  M.update(dt, st);
}
function endAct() {
  const A = P.act; P.act = null; P.flexT = null; P.y = 0; body.classList.remove('cine'); Input.reset();
  if (A.kind === 'fin') { const e = A.e; e.knot = e.knot || 0; P.pos.y = 0; collide(P.pos, P.sz * 0.33); }
  camFollow(0, true);
}

// ---------------------------------------------------------------- eating
function gain(value, pos, prot) {
  const s = stats();
  const v = value * s.eatBonus;
  D().mass += v;
  const pr = Math.round((prot != null ? prot : Math.max(1, Math.round(v * 30))) * s.prot);
  D().protein += pr; D().eaten++;
  P.hp = Math.min(s.maxhp, P.hp + s.maxhp * Math.min(0.25, 0.03 + v * 0.1) * s.eatHeal);
  floatText('+' + pr, pos, 'food', 0.9, 70);
}
function tryEat(dt) {
  P.chompCd -= dt;
  if (P.chompCd > 0 || P.ko || P.punch) return;
  const s = stats(), r0 = P.sz * 0.42;
  // knocked-out bugs
  for (const e of EN) {
    if (!e.ko || e.held || e.thrown) continue;
    const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
    if (d < r0 + e.r + 0.25) {
      chomp(V(e.pos.x, e.size * 0.4, e.pos.z), e.pos);
      e.bites -= s.bite; e.b.root.scale.setScalar(e.size * Math.max(0.35, 0.35 + 0.65 * Math.max(0, e.bites) / (e.bites0 || 1)));
      if (D().gore === 'real' && Math.random() < 0.5) burst(V(e.pos.x, e.size * 0.3, e.pos.z), e.E.gut, 3, 2, 0.04 * e.size, 0.4, 0.8, 1, 1);
      if (e.bites <= 0) {
        gain(e.E.value, V(e.pos.x, e.size, e.pos.z), (e.E.prot + Math.round(e.E.value * 20)) * (e.finBonus ? 2 : 1));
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
  const mag = has('magnet') && state === 'play' && !P.ko, MR = 4 + P.sz * 2.5;
  if (mag) for (const e of EN) if (e.ko && !e.held && !e.thrown && e.size < P.sz * 1.2) { const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz); if (d < MR && d > P.sz * 0.5) { e.pos.x += dx / d * 6 * P.sz * dt; e.pos.z += dz / d * 6 * P.sz * dt; } }
  for (const f of W.foods) {
    if (f.alive) {
      if (f.lockT != null) f.lockT -= dt;
      if (mag && f.F.need <= P.sz && f.F.value < 1 && f.mesh.visible) { const dx = P.pos.x - f.mesh.position.x, dz = P.pos.z - f.mesh.position.z, d = Math.hypot(dx, dz); if (d < MR && d > P.sz * 0.4) { f.mesh.position.x += dx / d * 7 * Math.sqrt(P.sz) * dt; f.mesh.position.z += dz / d * 7 * Math.sqrt(P.sz) * dt; } }
      continue;
    }
    if (!f.home) continue;
    f.timer -= dt;
    if (f.timer <= 0 && Math.hypot(f.x - P.pos.x, f.z - P.pos.z) > 8 + P.sz * 2) { f.alive = true; f.bites = f.F.bites; f.mesh.visible = true; f.mesh.position.set(f.x, 0, f.z); setFoodBites(f); }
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
  'House cleared! The <b>VENT</b> in the living room broke open. Go through it!',
];
function stepText() {
  const d = D(), n = Math.min(d.step, STEPS.length - 1);
  if (d.tierDone && P.pos.x > 200) return nextStepText();
  if (n >= 9 && d.next.seen) return d.next.done ? 'The neighbor is gone. Explore, eat, get swole. Go back through the <b>VENT</b> any time' : "Go back through the <b>VENT</b> to the neighbor's house";
  if (n >= 8) {
    if (!d.sword) return d.up.arms >= 4 ? 'Rip the <b>NEEDLE SWORD</b> out of the web in the bathroom' : 'A needle is stuck in the bathroom web. Get <b>ARMS LV 4</b> to rip it out';
    if (!d.nest) return 'Destroy the <b>WASP NEST</b> under the kitchen table';
    if (n === 8) return STEPS[8];
  }
  return STEPS[n];
}
let objTxt = '';
function setStep(n) { if (D().step >= n) return; D().step = n; Snd.play('bell', 0.4, 1.2); Save.save(); }
function checkSteps() {
  const d = D();
  if (d.step === 3 && d.firstGym) setStep(4);
  if (d.step === 4 && P.sz >= 1.5) setStep(5);
  if (d.step === 5 && P.sz >= 2 && zoneAt(P.pos.x, P.pos.z).id === 'living') setStep(6);
  if (d.step === 6 && d.door) setStep(7);
  if (d.step === 7 && d.queen) setStep(8);
  if (d.step >= 8 && d.queen && P.sz >= TIER_GOAL && !d.tierDone && state === 'play') tierUp();
  if (d.step < 3 && d.protein >= 12 && !d.firstGym && d.step >= 2) setStep(3);
  $('gymBtn').classList.toggle('pulse', (!d.firstGym && d.protein >= 12) || spFree() > 0);
  const t = stepText(); if (t !== objTxt) { if (objTxt) Snd.play('bell', 0.4, 1.2); objTxt = t; $('obj').innerHTML = t; }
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
  const nx = D().tierDone, goal = nx ? NEXT_GOAL : TIER_GOAL, from = nx ? TIER_GOAL : 1, k = clamp((P.sz - from) / (goal - from), 0, 1);
  $('growBar').querySelector('i').style.width = (k * 100) + '%';
  $('growTxt').textContent = !nx ? 'TO SIZE ' + goal : D().next.done ? "NEIGHBOR'S HOUSE CLEARED" : P.sz < NEXT_GOAL ? 'TO SIZE ' + goal : 'FIND THE WAY OUT';
  $('protN').textContent = D().protein;
  const z = zoneAt(P.pos.x, P.pos.z);
  if (z.id !== lastZone) {
    if (lastZone) banner(z.name);
    lastZone = z.id;
    if (z.id === 'bath' && !D().queen && !Q.on) startBoss();
  }
  updMusic(z.id);
}
// music: boss > nest > swarm (3+ bugs on you) > the room's own song
let musicNow = '', swarmT = 0;
function updMusic(zone) {
  if (Q.on) return;
  let want;
  const chasing = EN.filter(e => e.st === 'chase' && !e.ko && !e.E.passive && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 22).length;
  if (chasing >= 3) swarmT = 4; else swarmT -= 1 / 60;
  if (isNextZone(zone) && nextMusic(zone) === 'm_hboss') want = 'm_hboss';
  else if (NEST.awake && !NEST.dead) want = 'm_nest';
  else if (swarmT > 0) want = 'm_swarm';
  else if (isNextZone(zone)) want = nextMusic(zone);
  else want = zone === 'kitchen' ? 'm_explore' : zone === 'bath' ? 'm_bath' : 'm_explore2';
  if (want !== musicNow) { musicNow = want; Snd.playMusic(want); }
}

// wing buzz: the closest flying bug buzzes louder as it gets near
function updWings() {
  let best = 99;
  for (const e of EN) if (e.E.fly && !e.ko && e.alive) { const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) / Math.max(1, e.size); if (d < best) best = d; }
  const v = best < 14 ? (1 - best / 14) * 0.35 : 0;
  Snd.buzz(state === 'play' ? v : 0, best < 5 ? 190 : 150);
}

// ---------------------------------------------------------------- the gym
function flexFx(txt, col = 0xffe86b) {
  P.flexT = 0; Snd.play('ooh', 0.9, 1.5); Snd.play('boing', 0.6, 0.9);
  setTimeout(() => Snd.play('sq05', 0.6, 1.8), 300);
  floatText(txt, V(P.pos.x, P.y + 1.8 * P.sz, P.pos.z), 'pow', 1.2, 50);
  burst(V(P.pos.x, P.sz, P.pos.z), col, 14, 4, 0.06 * P.sz, 0.8, 1, 0.4);
}
const gymApi = {
  click: () => Snd.play('click', 0.6, 1.2, 0),
  buyMuscle(u) {
    const lv = D().up[u.id], c = cost(lv); if (D().protein < c || lv >= MAXLV) return;
    D().protein -= c; D().up[u.id]++; D().firstGym = true; refreshLook(); P.hp = stats().maxhp;
    flexFx('+' + u.name + '!');
    if (u.id === 'arms' && D().up.arms === 3) toast('VEINS!', 1.5); if (u.id === 'chest' && D().up.chest === 4) toast('SIX PACK!', 1.5);
    if (u.id === 'arms' && D().up.arms === 4 && !D().sword) toast('Your arms are strong enough to rip something out of a web now...', 3);
    Save.save(); buildGym();
  },
  unlockSkill(id) {
    if (!canUnlock(id).ok) return; D().sk[id] = true; refreshLook(); P.hp = Math.min(P.hp, stats().maxhp);
    Snd.play('magic', 0.8, 1.1); Snd.play('gem', 0.8, 1); flexFx(nodeInfo(id).n.name.toUpperCase() + '!', 0xffd23b);
    Save.save(); buildGym();
  },
  toggleGear(id) {
    const on = D().gear.on, slot = GEAR[id].slot; on[slot] = on[slot] === id ? null : id;
    refreshLook(); P.hp = Math.min(P.hp, stats().maxhp); Snd.play('equip', 0.9, 1); if (on[slot]) flexFx(GEAR[id].name.toUpperCase() + '!');
    Save.save(); buildGym();
  },
  sharpen() {
    const lv = D().swLv, c = swordCost(lv); if (D().protein < c || lv + 1 >= SWORD_MAXLV) return;
    D().protein -= c; D().swLv++; Snd.play('blade3', 1, 0.9); Snd.play('clang', 0.6, 1.2); flexFx('SHARPER!', 0xdfe5ee);
    Save.save(); buildGym();
  },
  buyEnch(E) {
    const lv = D().ench[E.id], c = enchCost(E.id, lv); if (D().protein < c || lv >= ENCH_MAX) return;
    D().protein -= c; D().ench[E.id]++; if (E.id !== 'steal' && !D().el) D().el = E.id;
    Snd.play('magic', 1, 1); flexFx(E.name + (lv ? ' LV ' + (lv + 1) : '') + '!', parseInt(E.col.slice(1), 16));
    Save.save(); buildGym();
  },
  useEnch(id) { D().el = D().el === id ? null : id; Snd.play('gem', 0.8, 1.2); Save.save(); buildGym(); },
  changed() { refreshLook(); },
};
function refreshLook() {
  const M = P.model, d = D();
  M.setUpgrades(d.up); M.band.visible = (d.up.arms + d.up.chest + d.up.legs + d.up.jaws) > 0;
  const on = {}; for (const [slot, id] of Object.entries(d.gear.on)) if (id && d.gear.own.includes(id)) on[slot] = id;
  M.setGear(on); M.setScars(d.scars);
  M.setBlade(d.sword); M.setSword(d.sword ? (d.wep === 'sword' ? 'hand' : 'back') : null);
  $('bGrab').classList.toggle('show', has('grab')); $('bSwap').classList.toggle('show', !!d.sword);
  $('bPunch').classList.toggle('sword', swordOn());
}
function openGym() {
  if (state !== 'play' || P.ko || P.act) return;
  if (P.held) dropHeld();
  state = 'gym'; $('gym').classList.add('open');
  if (spFree() > 0 && !D().seenTree) { D().seenTree = true; setTab('skills'); }
  buildGym(); Snd.playMusic('m_gym'); Input.reset();
  body.classList.remove('play'); $('gymBtn').classList.remove('pulse');
}
function closeGym() {
  $('gym').classList.remove('open'); state = 'play'; body.classList.add('play'); P.flexT = null;
  lastZone = ''; P.punch = P.slash = null;
}

// ---------------------------------------------------------------- player update
const _mv = V();
let finLbl = '';
function updPlayer(dt) {
  const s = stats();
  P.sz = size();
  P.szShow = damp(P.szShow, P.sz, 3, dt);
  P.hurt = Math.max(0, P.hurt - dt * 3); P.inv -= dt; P.lastHit += dt; P.rollCd -= dt; P.slowT -= dt; P.rollEnd += dt; P.throwT -= dt; P.flipT -= dt; P.landT -= dt; windCd -= dt;
  if (P.chompT > 0) P.chompT -= dt;
  if (P.flexT != null) { P.flexT += dt; if (P.flexT > 1.6) P.flexT = null; }
  if (P.pois > 0 && !P.ko) { P.pois -= dt; P.poisTick = (P.poisTick || 0) - dt; if (P.poisTick <= 0) { P.poisTick = 0.5; P.hp -= s.maxhp * 0.012; floatText('-' + Math.round(s.maxhp * 0.012), V(P.pos.x, P.y + 1.4 * P.sz, P.pos.z), 'pois', 0.6); if (P.hp <= 0) faint(); } }
  // skill points
  const got = awardPoints(P.sz);
  if (got && state === 'play') { toast(`+${got} SKILL POINT${got > 1 ? 'S' : ''}! <b>GYM</b> &gt; SKILLS`, 2.4); Snd.play('gem', 0.8, 1); $('gymBtn').classList.add('pulse'); Save.save(); }
  if (P.ko) {
    P.koT += dt;
    if (!P.stars) { P.stars = makeStars(); P.stars.position.set(0, 0.5, 0); P.stars.scale.setScalar(1.4); P.model.head.add(P.stars); }
    P.stars.spin(T);
    if (P.koT > 2.4) {
      P.ko = false; P.pos.copy(W.hole); P.pos.x += 4 + P.sz * 2; P.vel.set(0, 0, 0); P.hp = s.maxhp; P.face = Math.PI / 2; Cam.yaw = -Math.PI / 2; camFollow(0, true); P.pois = 0;
      P.model.head.remove(P.stars); P.stars = null;
      const rp = nextRespawn(); if (rp) { P.pos.copy(rp.pos); P.face = rp.face; Cam.yaw = rp.face + Math.PI; camFollow(0, true); }
      if (Q.on) { Q.on = false; $('boss').style.display = 'none'; Q.pos.copy(W.queenHome); Q.st = 'idle'; Q.hp = Q.max; lastZone = ''; for (const e of [...EN]) if (e.kind === 'baby') removeEnemy(e); }
      if (NEST.awake) { NEST.hp = NEST.max; sleepNest(); }
    }
  } else {
    if (P.lastHit > s.regenDelay && P.hp < s.maxhp) P.hp = Math.min(s.maxhp, P.hp + s.maxhp * 0.07 * s.regen * dt);
    const m = Input.readMove();
    const fx = -Math.sin(Cam.yaw), fz = -Math.cos(Cam.yaw), rx = Math.cos(Cam.yaw), rz = -Math.sin(Cam.yaw);
    _mv.set(rx * m.x - fx * m.y, 0, rz * m.x - fz * m.y);
    let spd = s.speed * (P.slowT > 0 ? 0.45 : 1) * (P.punch ? 0.35 : 1) * (P.slash ? 0.3 : 1) * (P.chompT > 0 ? 0.6 : 1) * (P.held ? 0.8 : 1) * (P.spinT > 0 ? 0.7 : 1) * (P.pois > 0 ? 0.85 : 1);
    if (P.flexT != null) spd = 0;
    const prevFace = P.face;
    if (m.d > 0.08 && spd > 0) {
      const want = Math.atan2(_mv.x, _mv.z);
      if (!P.punch && !P.slash) P.face += angDiff(P.face, want) * Math.min(1, dt * 14);
      P.pos.x += _mv.x * spd * dt; P.pos.z += _mv.z * spd * dt;
      if (Input.camId === null) Cam.yaw += angDiff(Cam.yaw, Math.atan2(-_mv.x, -_mv.z)) * Math.min(1, dt * 1.1 * Math.abs(m.x));
    }
    P.move = damp(P.move, m.d * (spd > 0 ? 1 : 0), 10, dt);
    P.lean = damp(P.lean, clamp(angDiff(prevFace, P.face) / Math.max(dt, 1e-3) * 0.05, -0.32, 0.32) * P.move, 8, dt);
    // roll (tail whip if unlocked)
    if (Input.dash && P.rollCd <= 0 && !P.punch && !P.slash && !P.held && P.spinT <= 0) {
      P.rollT = 0.32; P.rollCd = s.dashCd; P.inv = 0.35; P.whipSet = new Set(); Snd.play('whoosh', 0.7, 0.8); if (m.d > 0.1) P.face = Math.atan2(_mv.x, _mv.z);
      if (has('whip')) Snd.play('swat', 0.4, 1.6);
    }
    if (P.rollT > 0) { P.rollT -= dt; P.pos.x += Math.sin(P.face) * s.speed * 1.9 * dt; P.pos.z += Math.cos(P.face) * s.speed * 1.9 * dt; updWhip(); if (P.rollT <= 0) P.rollEnd = 0; }
    // jump + double jump
    if (Input.jump && !P.held) {
      const jv = Math.sqrt(2 * 30 * Math.pow(P.sz, 0.6) * 1.1 * P.sz);
      if (P.onGround) { P.vy = jv; P.onGround = false; P.jumps = 1; Snd.play('jump', 0.6, 1.3); }
      else if (has('djump') && P.jumps < 2 && !P.pound) { P.vy = jv * 0.85; P.jumps = 2; P.flipT = 0.4; Snd.play('jump', 0.6, 1.6); Snd.play('whoosh', 0.5, 1.4); burst(V(P.pos.x, P.y, P.pos.z), 0xffffff, 8, 3, 0.06 * P.sz, 0.35, 0.2, 0.2); }
    }
    if (Input.punch) tryPunch();
    if (Input.grab) tryGrab();
    if (Input.swap && D().sword) P.swapQ = true;
    if (P.swapQ && !P.punch && !P.slash && !P.held && P.spinT <= 0 && !P.pound) {
      P.swapQ = false;
      D().wep = D().wep === 'sword' ? 'fist' : 'sword'; refreshLook(); P.combo = 0;
      Snd.play(D().wep === 'sword' ? 'unsheathe' : 'equip', 0.7, 1.2); hint(D().wep === 'sword' ? 'SWORD OUT' : 'FISTS UP', 0.7);
    }
    if (P.punch) {
      P.punch.t += dt;
      if (!P.punch.hit && P.punch.t >= P.punch.hitAt) { P.punch.hit = true; fistHit(P.punch.kind); }
      if (P.punch.t >= P.punch.dur) { P.punch = null; if (P.queued) { P.queued = false; tryPunch(); } }
    }
    if (P.slash) {
      const S = P.slash; S.t += dt; const f = S.t / S.dur;
      while (S.hi < S.hits.length && f >= S.hits[S.hi]) { swordHit(S.kind, S.hi); S.hi++; }
      if (S.kind === 'stab' && f > 0.4 && f < 0.6) { P.pos.x += Math.sin(P.face) * 10 * Math.sqrt(P.sz) * dt; P.pos.z += Math.cos(P.face) * 10 * Math.sqrt(P.sz) * dt; }
      if (S.t >= S.dur) { P.slash = null; if (P.queued) { P.queued = false; tryPunch(); } }
    }
    if (P.spinT > 0) updSpin(dt);
    P.comboT -= dt; if (P.comboT <= 0 && !P.punch && !P.slash) P.combo = 0;
    if (!P.held) tryEat(dt);
    // idle moves
    if (m.d < 0.05 && !P.punch && !P.slash && P.onGround && !P.held && P.flexT == null && P.spinT <= 0 && P.rollT <= 0) {
      P.idleT += dt; if (!P.idle && P.idleT > 4.5) P.idle = { kind: pick(['look', 'scratch', 'pecs', 'stretch', 'look']), t: 0, dur: rand(1.6, 2.4) };
    } else { P.idleT = 0; P.idle = null; }
    if (P.idle) { P.idle.t += dt; if (P.idle.t > P.idle.dur) { P.idle = null; P.idleT = rand(0, 2.5); } }
    // sweat (running a long time, low health, flexing)
    if (P.move > 0.7) P.runT += dt; else P.runT = Math.max(0, P.runT - dt * 2);
    if ((P.runT > 2.5 || P.hp < s.maxhp * 0.4 || P.flexT != null) && Math.random() < dt * 5) burst(V(P.pos.x + rand(-0.25, 0.25) * P.sz, P.y + P.sz * 1.25, P.pos.z + rand(-0.25, 0.25) * P.sz), 0xbfe8ff, 1, 1.8, 0.04 * P.sz, 0.5, 1, 1, 1);
  }
  // the big button changes: PUNCH / SLASH / FINISH / THROW
  P.finE = P.ko ? null : finTarget();
  const lbl = P.finE ? 'FINISH' : P.held ? 'THROW' : swordOn() ? 'SLASH' : 'PUNCH';
  if (lbl !== finLbl) { finLbl = lbl; $('bPunch').textContent = lbl; $('bPunch').classList.toggle('fin', lbl === 'FINISH'); }
  // held bug sits on top of the mouse's fists
  if (P.held) { const e = P.held; e.pos.set(P.pos.x, 0, P.pos.z); e.y = P.y + 1.55 * P.sz; e.face = P.face + Math.PI / 2 + Math.sin(T * 20) * (e.ko ? 0 : 0.3); }
  // physics
  P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; P.vel.multiplyScalar(Math.exp(-7 * dt));
  if (!P.onGround) {
    P.vy -= 30 * Math.pow(P.sz, 0.6) * dt; P.y += P.vy * dt;
    if (P.y <= 0) {
      P.y = 0; P.vy = 0; P.onGround = true; P.jumps = 0; P.landT = 0.15;
      if (P.pound) { P.pound = false; poundHit(); }
      else { burst(V(P.pos.x, 0.05, P.pos.z), 0xe0d6c8, 5, 2, 0.05 * P.sz, 0.35, 0.4); Snd.play('plop', 0.4, 1.1); }
    }
  }
  collide(P.pos, P.sz * 0.33);
  const M = P.model;
  M.root.position.set(P.pos.x, P.y, P.pos.z); M.root.rotation.y = P.face;
  const sq = P.onGround ? 1 : 1 + clamp(P.vy * 0.02, -0.15, 0.2), lk = P.landT > 0 ? P.landT / 0.15 : 0;
  M.root.scale.set(P.szShow / Math.sqrt(sq) * (1 + 0.14 * lk), P.szShow * sq * (1 - 0.22 * lk), P.szShow / Math.sqrt(sq) * (1 + 0.14 * lk));
  M.shadow.position.y = 0.02 - P.y / P.szShow;
  M.update(dt, { t: T, move: P.move, punch: P.punch, flex: P.flexT, chomp: P.chompT, hurt: P.hurt, ko: P.ko, roll: P.spinT > 0 ? 0 : P.rollT, air: !P.onGround,
    sword: swordOn() && !P.held, slash: P.slash, pound: P.pound, hold: !!P.held, throwT: P.throwT, idle: P.idle, lean: P.lean, flip: P.flipT > 0 ? P.flipT / 0.4 : 0,
    whip: P.rollT > 0 && has('whip') ? 1 : 0, rage: s.rage, spin: P.spinT });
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
  P.pos.copy(W.hole); P.pos.x += 4 + size() * 2; P.face = Math.PI / 2; P.y = 0;
  const rp = nextRespawn(); if (rp) { P.pos.copy(rp.pos); P.face = rp.face; } P.vel.set(0, 0, 0); P.ko = false; P.punch = null; P.flexT = null;
  P.sz = P.szShow = size(); P.hp = stats().maxhp; refreshLook(); P.act = null; P.held = null; P.slash = null; P.spinT = 0; P.pois = 0;
  P.model.root.visible = true; musicNow = '';
  for (const e of EN) e.b.root.visible = true;
  Cam.yaw = P.face + Math.PI; Cam.pitch = 0.36; camFollow(0, true);
  objTxt = stepText(); $('obj').innerHTML = objTxt;
  lastZone = ''; Input.reset();
  $('fade').style.transition = 'opacity .6s'; $('fade').style.opacity = 0;
  $('joyHint').textContent = D().eaten < 3 ? 'Drag here to move. Swipe right side to look.' : '';
  if (D().tierDone) $('growTxt').textContent = 'HOUSE CLEARED';
}
function goTitle() {
  state = 'title'; body.className = 'title'; Snd.playMusic('m_menu');
  nextVis(false);
  setNight(true);
  P.pos.set(-35.2, 0, 0.3); P.face = Math.PI / 2 + 0.25; P.y = 0; P.sz = P.szShow = size(); P.ko = false; P.punch = null; P.flexT = null; P.model.root.visible = true;
  refreshLook(); musicNow = '';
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
  state = 'zoom'; D().tierDone = true; setStep(9); setVent(true);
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
  $('quitBtn').onclick = () => { click(); $('pause').classList.remove('open'); nextOnFaint(); Save.save(); Q.on = false; if (NEST.awake) sleepNest(); if (P.act) endAct(); $('boss').style.display = 'none'; goTitle(); };
  $('skip').onclick = () => { click(); if (state === 'opening') endOpening(); };
  $('nOk').onclick = () => { click(); nextCardOk(); objTxt = ''; };
  $('tierOk').onclick = () => { click(); $('tier').classList.remove('open'); body.classList.remove('cine'); state = 'play'; camFollow(0, true); objTxt = ''; lastZone = ''; };
  $('sMus').oninput = e => { D().mus = +e.target.value; Snd.setMus(D().mus); };
  $('sSfx').oninput = e => { D().sfx = +e.target.value; Snd.setSfx(D().sfx); };
  $('vOn').onclick = () => { D().vib = true; syncSet(); buzz(30); }; $('vOff').onclick = () => { D().vib = false; syncSet(); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { D().q = b.dataset.q; applyQuality(); syncSet(); });
  document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { click(); D().gore = b.dataset.g; syncSet(); });
  $('bSwap').addEventListener('pointerdown', e => e.stopPropagation());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { Save.save(); if (state === 'play') { state = 'pause'; $('pause').classList.add('open'); } } });
}
function syncSet() {
  $('sMus').value = D().mus; $('sSfx').value = D().sfx;
  $('vOn').classList.toggle('on', D().vib); $('vOff').classList.toggle('on', !D().vib);
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === D().q));
  document.querySelectorAll('[data-g]').forEach(b => b.classList.toggle('on', b.dataset.g === D().gore));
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
    if (P.act) {
      const A = P.act;
      updAct(dt);
      for (let i = EN.length - 1; i >= 0; i--) if (EN[i] && EN[i] !== A.e) updEnemy(EN[i], dt);
      updQueen(0); updNest(dt); updFoods(dt); updPickups(dt); updHUD();
      sunFollow(P.pos.x, P.pos.z, P.szShow);
    } else if (!cineUpd(dt)) {
      D().playTime += dt;
      FX.grav = Math.max(0.6, P.szShow * 0.5);
      updPlayer(dt);
      for (let i = EN.length - 1; i >= 0; i--) if (EN[i] && Math.abs(EN[i].pos.x - P.pos.x) < 190) updEnemy(EN[i], dt); // the other house sleeps
      sepEnemies(); updQueen(dt); updNest(dt); updSwordWeb(dt); updPickups(dt); updShots(dt); updFoods(dt); fillSpawns(dt); updWings(); updNext(dt);
      camFollow(dt); camShake(); fadeBlockers(dt, V(P.pos.x, P.y + 0.6 * P.szShow, P.pos.z)); updHUD(); checkSteps(); autoQuality(dt);
      sunFollow(P.pos.x, P.pos.z, P.szShow);
      if ($('joyHint').textContent && (Input.joyId !== null || D().eaten > 2)) $('joyHint').textContent = '';
      saveT += dt; if (saveT > 6) { saveT = 0; Save.save(); }
      if (++cullN % 8 === 0) { // far tiny stuff is hidden (saves phone power)
        const fr = 34 + P.szShow * 6;
        for (const f of W.foods) if (f.alive) f.mesh.visible = Math.abs(f.mesh.position.x - P.pos.x) < 170 && (f.F.value > 0.5 || Math.hypot(f.mesh.position.x - P.pos.x, f.mesh.position.z - P.pos.z) < fr);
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
  updFX(dt); updFloat(dt);
  if (state !== 'play' && state !== 'gym') Snd.buzz(0);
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
  makeQueen(); makeCatEyes(); makeNestObj(); makeSwordWeb(); placePickups();
  initNext({ P, EN, Cam, camFollow, stats, hurtPlayer, banner, toast, hint, floatText, dot, dealDamage, refreshLook, endAct,
    shake: v => { shake = Math.max(shake, v); }, hitStop: v => { hitStop = v; }, setState: s => { state = s; }, zoneReset: () => { lastZone = ''; objTxt = ''; },
    camLook: (pos, look, dt) => { camera.position.lerp(pos, 1 - Math.exp(-5 * dt)); Cam.look.lerp(look, 1 - Math.exp(-7 * dt)); camera.lookAt(Cam.look); },
    startNailPull: () => { if (P.held) dropHeld(); P.act = { kind: 'nail', t: 0, dur: 3.6, from: P.pos.clone() }; P.punch = P.slash = null; body.classList.add('cine'); Input.reset(); } });
  initGym(gymApi);
  fillSpawns(0); state = 'title';
  for (const e of EN) e.b.root.visible = false;
  Input.init(); wireUI(); syncSet();
  if (D().queen && !D().tierDone) spawnFood('cake', 90, -50, false);
  goTitle();
  // first frames compile shaders; hide that behind the fade
  renderer.compile(scene, camera);
  requestAnimationFrame(frame);
  window.__cam = camera; window.__rinfo = renderer.info; window.__MR = { OP, P, EN, Q, W, D, hurtPlayer, NEST, SWW, PICK, spawnEnemy, refreshLook, startFinisher, has, stats, setState: s => state = s, get state() { return state; }, Cam, Input, Snd, NX, N, camFollow, tierUp, zoneAt };
}
// the door swings open once busted
setInterval(() => { if (W.door && W.door.open && W.door.mesh.rotation.y > -1.6) W.door.mesh.rotation.y = Math.max(-1.6, W.door.mesh.rotation.y - 0.12); }, 16);
boot().catch(e => { document.body.innerHTML = '<div style="padding:20px;font-size:18px;color:#fff">Something broke while loading: ' + e.message + '</div>'; console.error(e); });
