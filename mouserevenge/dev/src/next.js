// MOUSE REVENGE: THE NEIGHBOR'S HOUSE gameplay. The human (patrol, spot you, stomp, broom, bug spray, traps),
// rat traps, the garage boss (make him trip 3 times), the escape, the vent + stairs travel and the nail sword.
import { THREE, scene, models, Snd, Save, rand, pick, clamp, lerp, damp, angDiff, ease, buzz } from './core.js';
import { burst, ring } from './fx.js';
import { W, collide, zoneAt, spawnFood, camClip } from './world.js';
import { N, buildNeighbor, placeNeighborFoods } from './world2.js';
import { itemMesh } from './chars.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const D = () => Save.d;
let A = null, T = 0;
export const NEXT_GOAL = 4.6;
const NEXT_ZONES = ['laundry', 'bed', 'garage', 'base'];
export const isNextZone = id => NEXT_ZONES.includes(id);
export const NX = { H: null, traps: [], clouds: [], hz: [], busy: false };

// ---------------------------------------------------------------- where the neighbor can walk (nodes + links)
const NODES = {
  L1: [322, -10], L2: [345, -12], L3: [320, 6], L4: [342, 2], LB: [354, 0], LG: [326, 22],
  BD: [370, 0], B1: [386, 0], B2: [404, -18], B3: [424, 8], B4: [404, 16], B5: [386, -24],
  GD: [326, 40], G1: [330, 70], G2: [336, 112], G3: [368, 40], G4: [398, 56], G5: [398, 108],
};
const LINKS = {};
function link(a, b) { (LINKS[a] = LINKS[a] || []).push(b); (LINKS[b] = LINKS[b] || []).push(a); }
for (const g of [['L1', 'L2', 'L3', 'L4', 'LB', 'LG'], ['BD', 'B1', 'B2', 'B3', 'B4', 'B5']]) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) link(g[i], g[j]);
for (const [a, b] of [['LB', 'BD'], ['LG', 'GD'], ['GD', 'G1'], ['GD', 'G3'], ['G1', 'G2'], ['G3', 'G4'], ['G4', 'G5']]) link(a, b);
const nodeZone = k => k[0] === 'L' ? 'laundry' : k[0] === 'B' ? 'bed' : 'garage';
function nearestNode(x, z, zone) {
  let best = null, bd = 1e9;
  for (const [k, p] of Object.entries(NODES)) { if (zone && nodeZone(k) !== zone) continue; const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = k; } }
  return best || nearestNode(x, z);
}
function route(from, to) { // breadth first search on the links
  const prev = { [from]: null }, q = [from];
  while (q.length) { const c = q.shift(); if (c === to) break; for (const n of LINKS[c] || []) if (!(n in prev)) { prev[n] = c; q.push(n); } }
  if (!(to in prev)) return [to];
  const out = []; for (let c = to; c; c = prev[c]) out.unshift(c); return out;
}

// ---------------------------------------------------------------- little helpers
function textSprite(txt, col) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.font = '900 104px Arial Black, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 14; x.strokeStyle = '#1d1018'; x.strokeText(txt, 64, 70); x.fillStyle = col; x.fillText(txt, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.renderOrder = 10; s.scale.setScalar(7); s.visible = false; scene.add(s); return s;
}
let puffTex = null;
function puffMat(col, op) {
  if (!puffTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); puffTex = new THREE.CanvasTexture(c);
  }
  return new THREE.SpriteMaterial({ map: puffTex, color: col, transparent: true, opacity: op, depthWrite: false });
}
const inNext = () => A.P.pos.x > 200;
function hiddenNow() {
  const P = A.P; if (P.y > 1.5) return false;
  for (const h of N.hides) if (P.pos.x > h.x0 && P.pos.x < h.x1 && P.pos.z > h.z0 && P.pos.z < h.z1) return true;
  return false;
}

// ---------------------------------------------------------------- build
export function initNext(api) {
  A = api;
  buildNeighbor(); placeNeighborFoods();
  for (const v of [N.props.vent1, N.props.vent2]) v.g.scale.setScalar(1.6);
  setVent(D().tierDone);
  makeHuman(); makeTraps(); makeHazards(); makeNail();
  const n = D().next; if (n.nstep === 2) n.nstep = 1; // quit in the middle of the boss = start the boss over
  if (n.done || n.nstep >= 3) { openGarage(true); if (NX.H) { NX.H.g.visible = false; NX.H.st = 'gone'; } }
  // everything of the neighbor's house lives in its own group (hidden while you're in the first house, and the other way round)
  const move = W.group.children.slice(N.fromChild).filter(o => o !== N.props.vent1.g);
  for (const o of move) N.group.add(o);
  scene.add(N.group); nextVis(false);
}
let visNow = null;
export function nextVis(here) {
  if (visNow === here) return; visNow = here;
  N.group.visible = here; W.group.visible = !here;
  if (NX.H) { NX.H.g.visible = here && NX.H.st !== 'gone' && !D().next.done; placeTools(); }
  for (const t of NX.traps) if (t.cheese && t.cheese.mesh) t.cheese.mesh.visible = here && t.cheese.alive;
}
export function setVent(open) {
  const v = N.props.vent1; if (!v) return; v.open = open;
  if (open) { v.slats.position.set(0.6, -1.9, 2.4); v.slats.rotation.set(-1.45, 0.3, 0.12); }
}

// ================================================================ THE NEIGHBOR (the human)
function makeHuman() {
  const g = models['m-worker']; if (!g) return;
  g.scale.setScalar(35 / g.userData.size.y);
  g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; } });
  scene.add(g);
  const mixer = new THREE.AnimationMixer(g), acts = {};
  for (const c of (models['anims-m'] && models['anims-m'].userData.anims) || []) acts[c.name] = mixer.clipAction(c);
  let hand = null, head = null; g.traverse(o => { if (o.isBone && /^Wrist\.?R$/.test(o.name)) hand = o; if (o.isBone && o.name === 'Head') head = o; });
  g.updateMatrixWorld(true);
  const H = NX.H = { g, mixer, acts, cur: null, hand, head, pos: V(404, 0, 0), face: -Math.PI / 2, st: 'patrol', t: 0, path: [], wait: 1, goal: null,
    seeT: 0, lost: 0, last: V(), cd: 2, sprayCd: 6, trapCd: 20, ow: 0, owT: 0, tool: null, mark: null, stompAt: V(), hitDone: false, spd: 0, trips: 0, stepT: 0, alert: 0 };
  // tools in his right hand (placed every frame from the hand's spot, so they always point the right way)
  const br = models['plastic_broom'] ? models['plastic_broom'].clone() : null;
  if (br) { br.scale.setScalar(20); br.position.y = -24 * 0.82; const p = new THREE.Group(); p.add(br); scene.add(p); H.broom = p; } // grip 82% up the stick
  const sp = models['lubricant_spray'] ? models['lubricant_spray'].clone() : null;
  if (sp) { sp.scale.setScalar(20); sp.position.y = -1.2; const p = new THREE.Group(); p.add(sp); scene.add(p); H.can = p; p.visible = false; }
  H.q = textSprite('?', '#ffd23b'); H.ex = textSprite('!', '#ff3b3b');
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x300000, transparent: true, opacity: 0.45, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.visible = false; scene.add(sh); H.mark = sh;
  const sr = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.9, depthWrite: false }));
  sr.rotation.x = -Math.PI / 2; sh.add(sr); sr.rotation.x = 0; sr.position.z = 0.01;
  anim('Walk'); H.g.position.copy(H.pos);
}
function anim(name, fade = 0.22, once = false, ts = 1) {
  const H = NX.H, a = H.acts[name]; if (!a) return;
  if (H.cur === a && !once) { a.timeScale = ts; return; }
  a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once; a.timeScale = ts; a.setEffectiveWeight(1);
  a.play(); if (H.cur && H.cur !== a) H.cur.crossFadeTo(a, fade, false); H.cur = a;
}
function setTool(t) { NX.H.tool = t; }
const _hp = new THREE.Vector3(), _tp = new THREE.Vector3(), _dir = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);
function placeTools() {
  const H = NX.H, on = H.g.visible;
  if (H.broom) H.broom.visible = on && H.tool === 'broom';
  if (H.can) H.can.visible = on && H.tool === 'spray';
  if (!on || !H.hand) return;
  H.g.updateMatrixWorld(true); H.hand.getWorldPosition(_hp);
  const fx = Math.sin(H.face), fz = Math.cos(H.face);
  if (H.broom && H.broom.visible) {
    // the bristles touch the floor in front of him; in a swing they sweep across the floor from his right to his left
    if (H.st === 'broom') { const k = clamp((H.t - 0.15) / 0.55, 0, 1), a = H.face + lerp(1.1, -1.1, ease(k)), r = 22; _tp.set(H.pos.x + Math.sin(a) * r, 1.5 + Math.sin(k * Math.PI) * 4, H.pos.z + Math.cos(a) * r); }
    else _tp.set(_hp.x + fx * 7 - fz * 2, 0.4, _hp.z + fz * 7 + fx * 2);
    _dir.subVectors(_hp, _tp).normalize();
    H.broom.position.copy(_hp); H.broom.quaternion.setFromUnitVectors(_UP, _dir);
  }
  if (H.can && H.can.visible) { _dir.set(fx, 0.35, fz).normalize(); H.can.position.copy(_hp); H.can.quaternion.setFromUnitVectors(_UP, _dir); }
}
function goTo(node) { const H = NX.H; const from = nearestNode(H.pos.x, H.pos.z, zoneAt(H.pos.x, H.pos.z).id); H.path = route(from, node).map(k => V(NODES[k][0], 0, NODES[k][1])); H.goal = node; }
const _wb = new THREE.Vector3();
function walk(dt, to, spd) { // returns true when there
  const H = NX.H, dx = to.x - H.pos.x, dz = to.z - H.pos.z, d = Math.hypot(dx, dz);
  if (d < 1.5) return true;
  let want = Math.atan2(dx, dz);
  if (H.side > 0) { H.side -= dt; want += H.sideDir * 1.2; } // stepping around something he bumped into
  H.face += angDiff(H.face, want) * Math.min(1, dt * 7);
  const k = Math.max(0, Math.cos(angDiff(H.face, want))); // turn first, then go
  _wb.copy(H.pos);
  H.pos.x += Math.sin(H.face) * spd * k * dt; H.pos.z += Math.cos(H.face) * spd * k * dt; H.spd = spd * k;
  collide(H.pos, 2.2);
  const moved = _wb.distanceTo(H.pos), meant = spd * k * dt;
  if (meant > 0.05 && moved < meant * 0.3) { H.stuck = (H.stuck || 0) + dt; if (H.stuck > 0.35) { H.stuck = 0; H.side = 0.7; H.sideDir = Math.random() < 0.5 ? -1 : 1; } } else H.stuck = 0;
  return false;
}
function dropCircle(x, z) { const i = W.circles.findIndex(c => Math.abs(c.x - x) < 0.5 && Math.abs(c.z - z) < 0.5); if (i >= 0) W.circles.splice(i, 1); }
function followPath(dt, spd) { const H = NX.H; if (!H.path.length) return true; if (walk(dt, H.path[0], spd)) H.path.shift(); return !H.path.length; }
function sees() {
  const H = NX.H, P = A.P;
  if (P.ko || !inNext() || D().next.done) return false;
  const zp = zoneAt(P.pos.x, P.pos.z).id;
  if (zp === 'base') return false;
  const dx = P.pos.x - H.pos.x, dz = P.pos.z - H.pos.z, d = Math.hypot(dx, dz);
  if (hiddenNow() && d > 6) return false;
  if (d > 85) return false;
  if (zp !== zoneAt(H.pos.x, H.pos.z).id && d > 20) return false;
  if (Math.abs(angDiff(H.face, Math.atan2(dx, dz))) > 1.05 && d > 13 + P.sz) return false; // behind him (unless you're right at his feet)
  return true;
}
function setSt(st) { const H = NX.H; H.st = st; H.t = 0; H.hitDone = false; H.puffT = 0; if (st !== 'stomp' && H.mark) H.mark.visible = false; }
function startChase() {
  const H = NX.H; setSt('chase'); H.lost = 0; H.alert = 1; H.ex.visible = true; H.exT = 1.1; H.q.visible = false;
  Snd.play('hgrunt', 1, 0.95, 0); if (!NX.boss) A.toast('HE SEES YOU! RUN or HIDE under stuff!', 1.8);
}
function pickPatrol() {
  const H = NX.H, P = A.P, keys = Object.keys(NODES);
  let node = pick(keys);
  if (inNext() && Math.random() < 0.45) { const z = zoneAt(P.pos.x, P.pos.z).id; if (z !== 'base') node = nearestNode(P.pos.x + rand(-20, 20), P.pos.z + rand(-20, 20), z); }
  if (NX.boss) node = pick(['G1', 'G2', 'G3', 'G4', 'G5']);
  goTo(node);
}
function updHuman(dt) {
  const H = NX.H; if (!H) return;
  if (H.st === 'gone') { if (H.g.visible) { H.g.visible = false; placeTools(); } return; }
  const P = A.P, s = A.stats();
  H.t += dt; H.cd -= dt; H.musT = (H.musT || 0) - dt; H.sprayCd -= dt; H.trapCd -= dt; H.owT -= dt; if (H.owT <= 0) H.ow = 0;
  const dx = P.pos.x - H.pos.x, dz = P.pos.z - H.pos.z, dist = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
  const see = sees();
  H.spd = 0;
  switch (H.st) {
    case 'patrol': {
      setTool('broom');
      if (H.wait > 0) { H.wait -= dt; anim(H.waitAnim || 'Idle'); if (H.wait <= 0) { if (H.trapCd <= 0 && NX.traps.filter(t => t.placed).length < 5 && !NX.boss) { setSt('trap'); break; } pickPatrol(); } }
      else { anim('Walk', 0.3, false, 1); if (followPath(dt, 8.5)) { H.wait = rand(1.5, 3.5); H.waitAnim = pick(['Idle', 'Idle_Neutral', 'Idle']); } }
      if (see) { setSt('notice'); H.q.visible = true; Snd.play('hgrunt', 0.6, 1.3, 0); }
      else if (H.noise) { H.last.copy(H.noise); H.noise = null; setSt('search'); H.q.visible = true; H.qT = 1.2; }
      break;
    }
    case 'notice': {
      anim('Idle_Neutral'); H.face += angDiff(H.face, toP) * Math.min(1, dt * 5);
      if (see) { H.seeT += dt; H.last.copy(P.pos); } else H.seeT = Math.max(0, H.seeT - dt);
      if (H.seeT > 0.75 || (see && dist < 14)) { H.seeT = 0; startChase(); }
      else if (H.t > 1.6) { H.q.visible = false; H.seeT = 0; setSt('search'); }
      break;
    }
    case 'chase': {
      setTool('broom');
      if (see) { H.lost = 0; H.last.copy(P.pos); } else H.lost += dt;
      if (P.ko) { setSt('patrol'); H.wait = 2; H.waitAnim = 'Wave'; H.alert = 0; break; }
      if (H.lost > (NX.boss ? 99 : 4.5) || (!inNext() && !NX.boss)) { setSt('search'); H.q.visible = true; H.qT = 1.5; break; }
      // attacks
      if (H.cd <= 0 && see) {
        if (dist < 11) { setSt('stomp'); H.stompAt.set(P.pos.x, 0, P.pos.z); anim('Kick_Right', 0.12, true, 0.9); Snd.play('hgrunt', 0.8, 1.1, 0); break; }
        if (dist < 24 && Math.abs(angDiff(H.face, toP)) < 0.7) { setSt('broom'); anim('Sword_Slash', 0.12, true, 1.05); Snd.play('whoosh', 0.9, 0.5, 0); break; }
        if (dist > 16 && dist < 42 && H.sprayCd <= 0) { setSt('spray'); setTool('spray'); anim('Idle_Gun_Pointing', 0.2); break; }
      }
      anim('Run', 0.25, false, 1.05);
      const zp = zoneAt(H.last.x, H.last.z).id, zh = zoneAt(H.pos.x, H.pos.z).id;
      if (zp === zh || Math.hypot(H.last.x - H.pos.x, H.last.z - H.pos.z) < 24) { if (dist > 6) walk(dt, H.last, 19); else H.face += angDiff(H.face, toP) * Math.min(1, dt * 8); H.path = []; }
      else { if (!H.path.length || H.goal !== nearestNode(H.last.x, H.last.z, zp)) goTo(nearestNode(H.last.x, H.last.z, zp)); followPath(dt, 19); }
      break;
    }
    case 'stomp': {
      const k = H.t;
      if (k < 0.42) H.stompAt.lerp(V(P.pos.x, 0, P.pos.z), Math.min(1, dt * 10)); // the shadow follows you, then locks
      H.face += angDiff(H.face, Math.atan2(H.stompAt.x - H.pos.x, H.stompAt.z - H.pos.z)) * Math.min(1, dt * 8);
      const r = 5 + P.sz * 0.6; H.mark.visible = k < 0.62; H.mark.position.set(H.stompAt.x, 0.08, H.stompAt.z); H.mark.scale.setScalar(r * (0.4 + 0.6 * Math.min(1, k / 0.5)));
      if (k > 0.3 && Math.hypot(H.stompAt.x - H.pos.x, H.stompAt.z - H.pos.z) > 8) walk(dt, H.stompAt, 10);
      if (k >= 0.6 && !H.hitDone) {
        H.hitDone = true; H.mark.visible = false;
        Snd.play(pick(['hstep1', 'hstep2']), 1, 0.8, 0); Snd.play('thud', 0.9, 0.7); A.shake(1.6); buzz(60);
        burst(V(H.stompAt.x, 0.3, H.stompAt.z), 0xd8c8b0, 18, 9, 0.16 * P.sz, 0.6, 0.5); ring(V(H.stompAt.x, 0.1, H.stompAt.z), r, 0xffffff, 0.35);
        if (Math.hypot(P.pos.x - H.stompAt.x, P.pos.z - H.stompAt.z) < r && P.y < 3) { A.hurtPlayer(s.maxhp * 0.3, H.stompAt, 16); A.floatText('STOMPED!', V(P.pos.x, P.sz * 2, P.pos.z), 'dmg', 1, 60); }
        for (const e of [...A.EN]) if (!e.ko && e.alive && e.y < 2 && Math.hypot(e.pos.x - H.stompAt.x, e.pos.z - H.stompAt.z) < r) A.dealDamage(e, e.max * 2, { kb: 0 });
      }
      if (k > 1.25) { setSt('chase'); H.cd = rand(1.1, 1.9); }
      break;
    }
    case 'broom': {
      H.face += angDiff(H.face, toP) * Math.min(1, dt * (H.t < 0.3 ? 6 : 1));
      if (H.t > 0.42 && !H.hitDone) {
        H.hitDone = true; Snd.play('swat', 1, 0.6, 0);
        const reach = 27;
        if (dist < reach && Math.abs(angDiff(H.face, toP)) < 1.0 && P.y < 6) { A.hurtPlayer(s.maxhp * 0.2, H.pos, 26); Snd.play('punch20', 1, 0.6); A.floatText('SWEPT!', V(P.pos.x, P.sz * 2, P.pos.z), 'dmg', 1, 60); }
        for (const e of [...A.EN]) if (!e.ko && e.alive && Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z) < reach && Math.abs(angDiff(H.face, Math.atan2(e.pos.x - H.pos.x, e.pos.z - H.pos.z))) < 1) A.dealDamage(e, e.max * 0.6, { kb: 14 });
        burst(V(H.pos.x + Math.sin(H.face) * 14, 1, H.pos.z + Math.cos(H.face) * 14), 0xd8c8b0, 12, 8, 0.14 * P.sz, 0.5, 0.4);
      }
      if (H.t > 1.1) { setSt('chase'); H.cd = rand(1.0, 1.8); }
      break;
    }
    case 'spray': {
      H.face += angDiff(H.face, toP) * Math.min(1, dt * 3);
      if (H.t > 0.55 && H.t < 2.0) { // psssssht
        if (!H.hitDone) { H.hitDone = true; Snd.play('spray', 1, 1, 0); }
        H.puffT = (H.puffT || 0) - dt;
        if (H.puffT <= 0) {
          H.puffT = 0.16; const d = 10 + (H.t - 0.55) * 26, a = H.face + rand(-0.25, 0.25);
          addCloud(V(H.pos.x + Math.sin(a) * d, 0, H.pos.z + Math.cos(a) * d), 6 + (H.t - 0.55) * 2.5);
        }
      }
      if (H.t > 2.4) { setSt('chase'); setTool('broom'); H.sprayCd = rand(9, 14); H.cd = 1; }
      break;
    }
    case 'trap': {
      anim('Interact', 0.2, true);
      if (H.t > 0.8 && !H.hitDone) { H.hitDone = true; const t = NX.traps.find(t => !t.placed && !t.fixed); if (t) { placeTrap(t, H.pos.x + Math.sin(H.face) * 9, H.pos.z + Math.cos(H.face) * 9, H.face); Snd.play('wood', 0.8, 1.1); Snd.play('spring', 0.6, 1.2); } H.trapCd = rand(30, 45); }
      if (H.t > 1.7) { setSt('patrol'); H.wait = 0.3; }
      if (see && H.t < 0.6) { setSt('notice'); H.q.visible = true; }
      break;
    }
    case 'search': {
      setTool('broom');
      if (H.qT > 0) { H.qT -= dt; if (H.qT <= 0) H.q.visible = false; }
      if (see) { setSt('notice'); H.q.visible = true; break; }
      const zl = zoneAt(H.last.x, H.last.z).id;
      if (zl === 'base' || H.last.x < 200) { setSt('patrol'); H.wait = 1.5; H.alert = 0; break; }
      if (H.t < 6 && Math.hypot(H.last.x - H.pos.x, H.last.z - H.pos.z) > 6) { anim('Walk', 0.3, false, 1.3); walk(dt, H.last, 12); }
      else { anim('Idle_Neutral'); H.face += Math.sin(H.t * 1.6) * dt * 1.5; if (H.t > 9) { setSt('patrol'); H.wait = 0.5; H.alert = 0; H.trapCd = Math.min(H.trapCd, 0); } }
      break;
    }
    case 'hurt': {
      if (H.t > 2.4) { setSt('chase'); H.cd = 0.6; H.last.copy(P.pos); H.lost = 0; }
      break;
    }
    case 'trip': {
      if (H.t > 0.25 && !H.hitDone) { H.hitDone = true; Snd.play('crash', 1, 1, 0); Snd.play('thud', 1, 0.6); A.shake(2.4); buzz(120); burst(V(H.pos.x - Math.sin(H.face) * 14, 1, H.pos.z - Math.cos(H.face) * 14), 0xd8c8b0, 26, 10, 0.22 * P.sz, 0.8, 0.6); }
      if (H.t > 3.4 && !H.up) { H.up = true; anim('Death', 0.1, true, -1.2); H.cur.time = H.cur.getClip().duration; H.cur.paused = false; }
      if (H.t > 4.6) { H.up = false; if (H.trips >= 3) { setSt('runaway'); endHumanBoss(true); Snd.play('hscream', 1, 1, 0); A.floatText('AAAAAH!', V(H.pos.x, 40, H.pos.z), 'dmg', 1.6, 40); goTo('BD'); H.path.push(V(410, 0, 0)); } else { setSt('chase'); H.cd = 1.2; H.lost = 0; } }
      break;
    }
    case 'runaway': {
      anim('Run', 0.2, false, 1.3); setTool(null);
      if (Math.random() < dt * 2) Snd.play('hscream', 0.5, 1.1);
      if (followPath(dt, 30) || H.t > 9) { setSt('gone'); H.g.visible = false; placeTools(); }
      break;
    }
  }
  // the "!" pops away after a moment
  if (H.exT > 0) { H.exT -= dt; if (H.exT <= 0) H.ex.visible = false; }
  if (H.st !== 'notice' && H.st !== 'search' && H.st !== 'patrol') H.q.visible = false;
  // footsteps (big thuds that shake the floor when he's close)
  if (H.spd > 1) {
    H.stepT -= dt * H.spd / 9;
    if (H.stepT <= 0) { H.stepT = 1; const near = clamp(1 - dist / 90, 0, 1); if (near > 0.05) { Snd.play(pick(['hstep1', 'hstep2']), 0.25 + near * 0.6, rand(0.9, 1.1)); if (near > 0.6) A.shake(0.3 * near); } }
  }
  // his feet push you away (you can't walk through them)
  const fr = 4.2 + P.sz * 0.3;
  if (dist < fr && H.st !== 'trip' && dist > 0.01) { P.pos.x = H.pos.x + dx / dist * fr; P.pos.z = H.pos.z + dz / dist * fr; collide(P.pos, P.sz * 0.33); }
  H.g.position.copy(H.pos); H.g.rotation.y = H.face;
  H.mixer.update(dt); placeTools();
  if (H.head) { const hp = V(); H.head.getWorldPosition(hp); H.q.position.set(hp.x, hp.y + 9, hp.z); H.ex.position.set(hp.x, hp.y + 9 + Math.abs(Math.sin(T * 9)) * 1.5, hp.z); }
  if (hiddenNow() && inNext() && H.alert) A.hint('HIDING... he can\'t see you', 0.3);
  else if (hiddenNow() && inNext()) A.hint('HIDING', 0.3);
}
// a punch hit his ankle
function hitHuman(dmg) {
  const H = NX.H, P = A.P;
  if (H.st === 'trip' || H.st === 'gone' || H.st === 'runaway') return;
  H.ow++; H.owT = 4; Snd.play('hhurt', 0.9, rand(0.95, 1.1), 0);
  A.floatText(pick(['OW!', 'OUCH!', 'HEY!']), V(H.pos.x, 12, H.pos.z), 'pow', 0.9, 60);
  burst(V(H.pos.x, 3, H.pos.z), 0xffffff, 6, 5, 0.08 * P.sz, 0.3);
  if (H.ow >= 3 && H.st !== 'hurt') { // hopping on one foot
    H.ow = 0; setSt('hurt'); anim('HitRecieve', 0.1, true, 0.7); A.banner('OUCH! HIS ANKLE!', 'He is hopping. Run!'); Snd.play('hhurt', 1, 0.85, 0);
  } else if (H.st === 'patrol' || H.st === 'search' || H.st === 'notice') { H.last.copy(P.pos); startChase(); }
}

// ================================================================ BUG SPRAY clouds
const cloudMat = () => puffMat(0x9aff6a, 0.55);
function addCloud(pos, r) {
  const c = { pos, r, t: 0, life: 6, puffs: [] };
  for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(cloudMat()); s.position.set(pos.x + rand(-1, 1) * r * 0.4, rand(1, 3) + r * 0.3, pos.z + rand(-1, 1) * r * 0.4); s.scale.setScalar(r * 0.3); scene.add(s); c.puffs.push(s); }
  NX.clouds.push(c);
}
function updClouds(dt) {
  const P = A.P;
  let inCloud = false;
  for (let i = NX.clouds.length - 1; i >= 0; i--) {
    const c = NX.clouds[i]; c.t += dt; const k = c.t / c.life;
    for (const s of c.puffs) { s.scale.setScalar(c.r * (0.3 + Math.min(1, c.t * 2) * 1.2)); s.material.opacity = 0.5 * (1 - k); s.position.y += dt * 0.6; }
    if (k >= 1) { for (const s of c.puffs) { scene.remove(s); s.material.dispose(); } NX.clouds.splice(i, 1); continue; }
    if (k > 0.85) continue;
    if (Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z) < c.r) inCloud = true;
    c.tick = (c.tick || 0) - dt;
    if (c.tick <= 0) { c.tick = 0.5; for (const e of [...A.EN]) if (!e.ko && e.alive && Math.hypot(e.pos.x - c.pos.x, e.pos.z - c.pos.z) < c.r + e.r) { e.pois = Math.max(e.pois, 2); e.poisN = Math.max(e.poisN || 0, 1); e.poisDmg = e.max * 0.18; A.dot(e, e.max * 0.18, 'pois'); } }
  }
  if (inCloud && !P.ko) { if (!(P.pois > 0)) { A.toast('BUG SPRAY! GET OUT OF THE CLOUD!', 1.4); Snd.play('cough', 0.8, 1.4); } P.pois = Math.max(P.pois || 0, 2.5); }
}

// ================================================================ RAT TRAPS
function makeTrapMesh() {
  const g = new THREE.Group();
  const m = models['mousetrap'] ? models['mousetrap'].clone() : null;
  if (m) { m.scale.setScalar(110); g.add(m); }
  // the snap bar (our own so it can snap shut): a steel U wire
  const bar = new THREE.Group(); bar.position.set(0, 1.25, 0); g.add(bar);
  const steel = new THREE.MeshStandardMaterial({ color: 0xd0d4da, metalness: 0.85, roughness: 0.3 });
  const curve = new THREE.CatmullRomCurve3([V(-2.2, 0, 0), V(-2.2, 0, 4.6), V(2.2, 0, 4.6), V(2.2, 0, 0)], false, 'catmullrom', 0.05);
  const u = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.16, 6, false), steel); u.castShadow = true; bar.add(u);
  g.userData.bar = bar;
  return g;
}
function makeTraps() {
  for (const [x, z] of N.trapsAt) { const t = newTrap(); t.fixed = true; placeTrap(t, x, z, rand(0, 6.28)); }
  for (let i = 0; i < 5; i++) newTrap();
}
function newTrap() { const t = { g: makeTrapMesh(), pos: V(), face: 0, armed: false, placed: false, snapT: -1, rearm: 0, cheese: null, shut: 0 }; t.g.visible = false; W.group.add(t.g); NX.traps.push(t); return t; }
function placeTrap(t, x, z, face) {
  const p = V(x, 0, z); collide(p, 3); t.pos.copy(p); t.face = face; t.placed = true; t.g.visible = true;
  t.g.position.copy(p); t.g.rotation.y = face; arm(t);
}
function arm(t) {
  t.armed = true; t.snapT = -1; t.shut = 0; t.g.userData.bar.visible = false;
  if (!t.cheese || !t.cheese.alive) { const f = spawnFood('trapcheese', t.pos.x + Math.sin(t.face) * 0.6, t.pos.z + Math.cos(t.face) * 0.6, false); if (f) { f.mesh.position.y = 0.9; t.cheese = f; } }
}
function snap(t, safe) {
  t.armed = false; t.snapT = -1; t.shut = 0.001; t.rearm = 30; t.g.userData.bar.visible = true; t.g.userData.bar.rotation.x = -Math.PI / 2;
  Snd.play('snap', 1, 1, 0); Snd.play('spring', 0.7, 0.9);
  const P = A.P, r = 4.6 + P.sz * 0.2;
  burst(V(t.pos.x, 1.5, t.pos.z), 0xffffff, 8, 6, 0.08 * P.sz, 0.35);
  if (!safe && Math.hypot(P.pos.x - t.pos.x, P.pos.z - t.pos.z) < r && P.y < 2.5 && !P.ko) {
    const s = A.stats(); A.hurtPlayer(s.maxhp * 0.26, null, 0); P.slowT = 2.2; A.shake(1.4); buzz(90);
    A.floatText('SNAP!', V(P.pos.x, P.sz * 2, P.pos.z), 'dmg', 1.1, 60); A.toast('A RAT TRAP! Punch traps to set them off first.', 2.4);
  }
  for (const e of [...A.EN]) if (!e.ko && e.alive && !e.E.fly && Math.hypot(e.pos.x - t.pos.x, e.pos.z - t.pos.z) < r) { A.dealDamage(e, e.max * 1.2, { kb: 0 }); A.floatText('SNAP!', V(e.pos.x, e.size * 2, e.pos.z), 'pow', 0.9, 50); }
}
function updTraps(dt) {
  const P = A.P;
  for (const t of NX.traps) {
    if (!t.placed) continue;
    const bar = t.g.userData.bar;
    if (t.shut > 0 && t.shut < 1) { t.shut = Math.min(1, t.shut + dt * 14); bar.rotation.x = -Math.PI / 2 * (1 - t.shut * t.shut); }
    if (!t.armed) { t.rearm -= dt; if (t.rearm <= 0 && Math.hypot(P.pos.x - t.pos.x, P.pos.z - t.pos.z) > 20) { arm(t); Snd.play('spring', 0.3, 1.3); } continue; }
    if (t.snapT >= 0) { t.snapT += dt; t.g.position.x = t.pos.x + Math.sin(t.snapT * 90) * 0.15; if (t.snapT > 0.33) { t.g.position.x = t.pos.x; snap(t); } continue; }
    const d = Math.hypot(P.pos.x - t.pos.x, P.pos.z - t.pos.z);
    if (d < 3.2 + P.sz * 0.15 && P.y < 1.5 && !P.ko) { t.snapT = 0; Snd.play('click', 1, 0.6, 0); A.floatText('CLICK', V(t.pos.x, 4, t.pos.z), 'dmg', 0.5, 40); }
    for (const e of A.EN) if (!e.ko && e.alive && !e.E.fly && Math.hypot(e.pos.x - t.pos.x, e.pos.z - t.pos.z) < 2.6) { t.snapT = 0.25; break; }
  }
}

// ================================================================ GARAGE BOSS: things to trip him with
function makeHazards() {
  NX.hz = [N.oil, N.marbles, N.skate].filter(Boolean);
  for (const h of NX.hz) h.home = h.pos.clone();
  N.oil.kind = 'oil'; N.marbles.kind = 'marbles'; N.skate.kind = 'skate';
  N.oil.name = 'OIL'; N.marbles.name = 'MARBLES'; N.skate.name = 'SKATEBOARD';
}
function resetHazards() {
  const O = N.oil, M = N.marbles, S = N.skate;
  for (const h of [O, M]) if (!W.circles.some(c => Math.abs(c.x - h.home.x) < 0.5 && Math.abs(c.z - h.home.z) < 0.5)) W.circles.push({ x: h.home.x, z: h.home.z, r: h === O ? 2 : 2.6 });
  O.state = 'stand'; O.o.rotation.set(0, 0.3, 0); O.o.position.set(O.home.x, 0, O.home.z); O.spot.visible = false; O.spot.scale.setScalar(0.01); O.pos.copy(O.home);
  M.state = 'stand'; M.o.rotation.set(0, 0, 0); M.o.position.set(M.home.x, 0, M.home.z); M.pos.copy(M.home);
  for (const b of M.balls) scene.remove(b.m); M.balls = []; M.o.children.forEach((c, i) => { if (i >= 2) c.visible = true; });
  S.state = 'stand'; S.pos.copy(S.home); S.o.position.copy(S.home); S.o.rotation.set(0, S.face, 0); S.vel.set(0, 0, 0);
}
function hitHazard(h) {
  const P = A.P;
  if (!NX.boss || h.state !== 'stand') { Snd.play('clang', 0.6, 1.2); return; }
  const dir = V(h.pos.x - P.pos.x, 0, h.pos.z - P.pos.z).normalize();
  if (h.kind === 'oil') {
    h.state = 'live'; dropCircle(h.home.x, h.home.z); h.o.rotation.set(Math.PI / 2, 0, -Math.atan2(dir.x, dir.z)); h.o.position.y = 2; Snd.play('clang', 1, 0.8); Snd.play('splash', 0.8, 0.7);
    h.pos.set(h.home.x + dir.x * 7, 0, h.home.z + dir.z * 7); h.spot.position.set(h.pos.x, 0.05, h.pos.z); h.spot.visible = true; h.grow = 0;
    A.floatText('OIL SPILL!', V(h.pos.x, 6, h.pos.z), 'pow', 1, 50);
  } else if (h.kind === 'marbles') {
    h.state = 'live'; dropCircle(h.home.x, h.home.z); h.o.rotation.set(Math.PI / 2 * dir.z, 0, -Math.PI / 2 * dir.x); h.o.position.y = 2.2; Snd.play('marbles', 1, 1); Snd.play('clang', 0.7, 1.4);
    h.o.children.forEach((c, i) => { if (i >= 2) c.visible = false; });
    h.pos.set(h.home.x + dir.x * 6, 0, h.home.z + dir.z * 6);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshStandardMaterial({ color: pick([0x3a8aff, 0xff4a4a, 0x4aff7a, 0xffd24a, 0xffffff, 0xa04aff]), roughness: 0.05 }));
      const a = Math.atan2(dir.x, dir.z) + rand(-1.1, 1.1), v = rand(6, 16); m.position.set(h.home.x, 0.55, h.home.z); scene.add(m);
      h.balls.push({ m, vx: Math.sin(a) * v, vz: Math.cos(a) * v });
    }
    A.floatText('MARBLES!', V(h.pos.x, 6, h.pos.z), 'pow', 1, 50);
  } else if (h.kind === 'skate') {
    h.state = 'live'; h.vel.set(dir.x * 34, 0, dir.z * 34); Snd.play('whoosh', 0.9, 0.6); Snd.play('wood', 0.7, 1.3);
    A.floatText('ROLL!', V(h.pos.x, 6, h.pos.z), 'pow', 1, 50);
  }
}
function updHazards(dt) {
  const O = N.oil, M = N.marbles, S = N.skate;
  if (O.state === 'live' || O.state === 'used') { O.grow = Math.min(1, (O.grow || 0) + dt * 0.8); O.spot.scale.setScalar(O.r * ease(O.grow)); }
  for (const b of M.balls) { b.m.position.x += b.vx * dt; b.m.position.z += b.vz * dt; b.vx *= Math.exp(-1.6 * dt); b.vz *= Math.exp(-1.6 * dt); const p = b.m.position; collide(p, 0.55); b.m.rotation.x += b.vz * dt; b.m.rotation.z -= b.vx * dt; }
  if (S.state === 'live' || S.state === 'fly') {
    S.pos.addScaledVector(S.vel, dt); S.vel.multiplyScalar(Math.exp(-(S.state === 'fly' ? 0.4 : 1.2) * dt));
    const before = S.pos.clone(); collide(S.pos, 3); if (before.distanceToSquared(S.pos) > 0.01) { S.vel.multiplyScalar(-0.4); Snd.play('wood', 0.5, 1.1); }
    S.o.position.set(S.pos.x, 0, S.pos.z); if (S.vel.lengthSq() > 1) S.o.rotation.y = Math.atan2(S.vel.x, S.vel.z) + Math.PI / 2;
    if (S.state === 'fly' && S.vel.lengthSq() < 4) S.state = 'used';
  }
}
function tripCheck() {
  const H = NX.H; if (!NX.boss || !H || !['chase', 'patrol', 'search', 'notice'].includes(H.st)) return;
  for (const h of NX.hz) {
    if (h.state !== 'live') continue;
    const r = h.kind === 'oil' ? h.r * Math.max(0.3, h.grow || 0) : h.kind === 'skate' ? 4.5 : h.r;
    if (Math.hypot(H.pos.x - h.pos.x, H.pos.z - h.pos.z) < r + 2) { trip(h); return; }
  }
}
function trip(h) {
  const H = NX.H;
  h.state = 'used'; if (h.kind === 'skate') { h.state = 'fly'; h.vel.set(Math.sin(H.face) * 45, 0, Math.cos(H.face) * 45); }
  H.trips++; setSt('trip'); setTool(null); anim('Death', 0.08, true, 1.25); H.q.visible = H.ex.visible = false;
  Snd.play('hhurt', 1, 0.8, 0); Snd.play(h.kind === 'marbles' ? 'marbles' : h.kind === 'oil' ? 'splash' : 'wood', 1, 0.9);
  A.banner(`HE TRIPPED ON THE ${h.name}!`, H.trips < 3 ? `${H.trips} / 3 trips` : 'THAT\'S 3!');
  A.floatText('TRIP!', V(H.pos.x, 20, H.pos.z), 'pow', 1.4, 60);
  bossBar();
}
function bossBar() { const b = document.getElementById('boss'); b.querySelector('i').style.width = ((3 - NX.H.trips) / 3 * 100) + '%'; }
function startHumanBoss() {
  const H = NX.H; if (!H) return;
  NX.boss = true; D().next.nstep = 2; H.trips = 0; resetHazards();
  if (H.st === 'gone') H.g.visible = true;
  if (zoneAt(H.pos.x, H.pos.z).id !== 'garage') { H.pos.set(326, 0, 26); H.face = 0; }
  H.last.copy(A.P.pos); startChase();
  const b = document.getElementById('boss'); b.style.display = 'block'; document.getElementById('bossName').textContent = 'THE NEIGHBOR'; bossBar();
  A.banner('THE NEIGHBOR', 'Make him TRIP 3 times! Punch the oil, the marbles, the skateboard');
  Snd.play('hscream', 0.4, 0.7, 0);
}
function endHumanBoss(won) {
  NX.boss = false; document.getElementById('boss').style.display = 'none';
  if (won) { D().next.nstep = 3; D().next.trips = 3; openGarage(false); A.banner('THE DOOR IS OPENING!', 'RUN OUT!'); Save.save(); }
  else { D().next.nstep = 1; resetHazards(); const H = NX.H; if (H) { H.trips = 0; H.g.visible = true; setSt('patrol'); H.wait = 2; H.pos.set(404, 0, 0); } }
}
function openGarage(now) {
  const G = N.garageDoor; if (!G) return;
  G.opening = true; if (now) G.open = 1; else Snd.play('garage', 1, 1, 0);
  G.box.off = true; W.camBoxes.forEach(b => { if (b.x0 === 330 && b.x1 === 390 && b.z0 === 142) b.off = true; });
}
function updGarage(dt) {
  const G = N.garageDoor; if (!G || !G.opening) return;
  G.open = Math.min(1, G.open + dt * 0.3);
  G.g.scale.y = 1 - G.open * 0.75; G.g.position.y = G.open * 40;
}

// ================================================================ THE NAIL SWORD (basement beam)
function makeNail() {
  const m = itemMesh('nail'); m.scale.setScalar(5.6); m.rotation.set(-Math.PI / 2 + 0.1, 0, 0); m.position.set(N.nail.pos.x, 6.5, N.nail.pos.z + 1.2); // point stuck in the beam, handle sticking out
  W.group.add(m); N.nail.mesh = m; m.visible = D().sword !== 2;
  const glow = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.4, 36), new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.4, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(N.nail.pos.x, 0.08, N.nail.pos.z + 2); W.group.add(glow); N.nail.glow = glow; glow.visible = D().sword !== 2;
  N.nail.warnT = 0;
}
function updNailSpot(dt) {
  const P = A.P, n = N.nail; if (!n.mesh || D().sword === 2 || P.act) return;
  n.warnT -= dt; n.glow.material.opacity = 0.3 + Math.sin(T * 3) * 0.15;
  if (Math.hypot(P.pos.x - n.pos.x, P.pos.z - (n.pos.z + 2)) > 3 + P.sz * 0.6) return;
  if (D().up.arms < 7) { if (n.warnT <= 0) { n.warnT = 6; A.toast('A giant NAIL stuck in the beam! Too deep... get <b>ARMS LV 7</b> in the GYM', 3); Snd.play('grunt2', 0.6, 1.2); } return; }
  A.startNailPull();
}
export function updNailPull(Ac, k, st, dt) {
  const P = A.P, n = N.nail, at = V(n.pos.x, 0, n.pos.z + 2.2 + P.sz * 0.35);
  if (k < 0.08) { P.pos.lerpVectors(Ac.from, at, ease(k / 0.08)); st.move = 1; }
  P.face = Math.PI;
  if (k >= 0.08 && k < 0.45) {
    st.hold = true; const j = (k - 0.08) / 0.37;
    P.model.root.position.x += Math.sin(T * 50) * 0.03 * P.sz * j; n.mesh.position.z = n.pos.z + 1.2 + j * 1.6; n.mesh.rotation.y = Math.sin(T * 40) * 0.05 * j;
    if (Math.random() < dt * 9) burst(V(P.pos.x, P.sz * 1.3, P.pos.z), 0xbfe8ff, 1, 1.8, 0.05 * P.sz, 0.5, 1, 1, 1);
    if (Math.random() < dt * 6) burst(V(n.pos.x, 6.5, n.pos.z - 1), 0xc8a070, 1, 2, 0.12, 0.5, 0.5, 1);
    if (!Ac.g1 && j > 0.05) { Ac.g1 = 1; Snd.play('grunt1', 1, 0.85); Snd.play('wood', 0.8, 0.6); }
    if (!Ac.g2 && j > 0.55) { Ac.g2 = 1; Snd.play('grunt2', 1, 0.8); Snd.play('wood', 1, 0.5); }
    A.shake(0.3 * j);
  }
  if (k >= 0.45 && !Ac.rip) {
    Ac.rip = 1; n.mesh.visible = false; n.glow.visible = false; A.shake(1.8); buzz(100); A.hitStop(0.12);
    Snd.play('wood', 1, 0.4); Snd.play('clang', 1, 0.7); Snd.play('unsheathe', 1, 0.8);
    burst(V(n.pos.x, 6.5, n.pos.z - 1), 0xc8a070, 26, 7, 0.2, 1.1, 0.8, 0.6, 2);
    D().sword = 2; D().wep = 'sword'; A.refreshLook();
  }
  if (k >= 0.45 && k < 0.64) { st.sword = true; st.slash = { t: (k - 0.45) / 0.19 * 0.5, dur: 0.5, kind: 'spin' }; }
  if (k >= 0.64) {
    st.sword = true; st.hold = false; P.flexT = (k - 0.64) * Ac.dur; st.flex = P.flexT;
    if (!Ac.ff) { Ac.ff = 1; Snd.play('fanfare', 1, 1, 0); Snd.play('magic', 0.9, 1); A.banner('NAIL SWORD!', '+50% damage. Sharpen it in the GYM'); burst(V(P.pos.x, P.sz * 2, P.pos.z), 0xfff4a0, 24, 6, 0.08 * P.sz, 1.1, 1, 0.3); }
  }
  const d = 3 + 2.6 * P.sz, want = V(P.pos.x + d * 0.8, 1.1 * P.sz + 1.5, P.pos.z + d * 0.6);
  camClip(V(P.pos.x, P.sz, P.pos.z), want, 0.6);
  A.camLook(want, V(P.pos.x, 1.0 * P.sz, P.pos.z - 0.4 * P.sz), dt);
  if (Ac.t >= Ac.dur) { A.endAct(); Save.save(); }
}

// ================================================================ travel (vents + stairs)
function travel(to, face, sound) {
  if (NX.busy) return; NX.busy = true;
  const fade = document.getElementById('fade'); fade.style.transition = 'opacity .35s'; fade.style.opacity = 1;
  Snd.play(sound || 'vent', 0.9, 1, 0); A.setState('travel');
  setTimeout(() => {
    const P = A.P; P.pos.copy(to); P.face = face; P.vel.set(0, 0, 0); P.y = 0; P.vy = 0; P.onGround = true;
    A.Cam.yaw = face + Math.PI; A.Cam.pitch = 0.36; A.camFollow(0, true); A.zoneReset();
    for (const c of NX.clouds) for (const s of c.puffs) scene.remove(s); NX.clouds = [];
    setTimeout(() => { fade.style.opacity = 0; A.setState('play'); NX.busy = false; }, 120);
  }, 400);
}
function updTravel() {
  const P = A.P; if (NX.busy || P.ko || P.act) return;
  const v1 = N.props.vent1, r = 3 + P.sz * 0.5;
  if (v1 && v1.open && Math.hypot(P.pos.x - N.vent1.x, P.pos.z - N.vent1.z) < r) {
    const first = !D().next.seen; travel(V(306 + P.sz, 0, 0), Math.PI / 2);
    if (first) setTimeout(() => { D().next.seen = true; Save.save(); A.banner("THE NEIGHBOR'S HOUSE", 'Something BIG lives here...'); Snd.play('hstep1', 0.7, 0.9); }, 700);
    return;
  }
  if (Math.hypot(P.pos.x - N.vent2.x, P.pos.z - N.vent2.z) < r && !NX.boss) { travel(V(124 - P.sz, 0, 24), -Math.PI / 2); return; }
  if (P.pos.x > N.stairsDown.x0 && P.pos.x < N.stairsDown.x1 && P.pos.z < N.stairsDown.z && P.pos.z > -60 && !NX.boss) { travel(V(349, 0, -176 - P.sz), Math.PI, 'wood'); return; }
  if (P.pos.x > N.stairsUp.x0 && P.pos.x < N.stairsUp.x1 && P.pos.z > N.stairsUp.z && P.pos.z < -100) { travel(V(349, 0, -28 + P.sz), 0, 'wood'); return; }
  if (D().next.nstep === 3 && P.pos.z > 150 && P.pos.x > 300) finishHouse();
}
function finishHouse() {
  const n = D().next; n.nstep = 4; n.done = true; Save.save();
  if (NX.H) { NX.H.st = 'gone'; NX.H.g.visible = false; NX.H.q.visible = NX.H.ex.visible = false; placeTools(); }
  A.setState('zoom2'); document.body.classList.add('cine');
  Snd.playMusic(null, 0.3); Snd.play('fanfare', 1, 1, 0); Snd.play('ooh', 1, 1.1, 0);
  setTimeout(() => document.getElementById('ncard').classList.add('open'), 900);
}
export function nextCardOk() { document.getElementById('ncard').classList.remove('open'); document.body.classList.remove('cine'); A.setState('play'); A.camFollow(0, true); A.zoneReset(); }

// ================================================================ hooks the main game calls
export function updNext(dt) {
  T += dt;
  if (!NX.H) return;
  const P = A.P, here = inNext();
  nextVis(here);
  updTravel();
  if (here || NX.boss) {
    const zone = zoneAt(P.pos.x, P.pos.z).id;
    if (!D().next.done) { updHuman(dt); tripCheck(); }
    updTraps(dt); updClouds(dt); updHazards(dt); updGarage(dt); updNailSpot(dt);
    const n = D().next;
    if (n.nstep === 0 && P.sz >= NEXT_GOAL) { n.nstep = 1; Snd.play('bell', 0.5, 1.2); A.toast('You are big enough. Find the way out: THE GARAGE DOOR', 3); Save.save(); }
    if (n.nstep === 1 && zone === 'garage' && !P.ko) startHumanBoss();
    // the basement is dark
    const dark = zone === 'base';
    W.hemi.intensity = damp(W.hemi.intensity, dark ? 0.5 : 1.15, 3, dt); W.sun.intensity = damp(W.sun.intensity, dark ? 0.45 : 2.2, 3, dt);
    D().area = 'next';
  } else {
    if (W.hemi.intensity < 1.1) { W.hemi.intensity = 1.15; W.sun.intensity = 2.2; }
    D().area = 'house';
    if (NX.H && !D().next.done && NX.H.st !== 'gone') { NX.H.mixer.update(0); }
  }
}
// called from the attack code: punches can hit his ankles, set off traps, knock over the boss stuff
export function nextOnAttack(inReach, dmg) {
  if (!inNext()) return 0;
  let n = 0;
  const H = NX.H;
  if (H && H.g.visible && !D().next.done && inReach(H.pos.x, H.pos.z, 3, 0, 9)) { hitHuman(dmg); n++; }
  for (const t of NX.traps) if (t.placed && t.armed && inReach(t.pos.x, t.pos.z, 2.6, 0, 3)) { snap(t, true); A.floatText('SNAPPED!', V(t.pos.x, 5, t.pos.z), 'pow', 0.8, 50); n++; }
  for (const h of NX.hz) if (h.state === 'stand' && inReach(h.pos.x, h.pos.z, 2.4, 0, 6)) { hitHazard(h); n++; }
  return n;
}
export function nextOnFaint() { if (NX.boss) endHumanBoss(false); }
export function nextRespawn() { return D().area === 'next' ? { pos: V(306, 0, 0), face: Math.PI / 2 } : null; }
export function nextMusic(zone) {
  const H = NX.H;
  if (NX.boss) return 'm_hboss';
  if (H && (H.st === 'chase' || H.st === 'stomp' || H.st === 'broom' || H.st === 'spray' || H.st === 'hurt') && !D().next.done) H.musT = 6;
  if (H && H.musT > 0 && !D().next.done) return 'm_hchase';
  return zone === 'garage' ? 'm_garage' : zone === 'base' ? 'm_base' : 'm_next';
}
export function nextStepText() {
  const n = D().next;
  if (n.done) {
    if (D().sword !== 2) return D().up.arms >= 7 ? 'Pull the <b>NAIL SWORD</b> out of the beam in the basement' : 'A giant <b>NAIL</b> is stuck in a beam in the basement. Get <b>ARMS LV 7</b> to pull it out';
    return "Neighbor's house cleared! Next: <b>THE SEWER + THE STREET</b> (next update)";
  }
  if (n.nstep === 0) return `Sneak around and eat to get to <b>SIZE ${NEXT_GOAL}</b>. Don't let <b>THE NEIGHBOR</b> see you! Hide under stuff`;
  if (n.nstep === 1) return 'Find the way out: <b>THE GARAGE DOOR</b>';
  if (n.nstep === 2) return `Make him <b>TRIP</b>: punch the oil, marbles, skateboard (${NX.H ? NX.H.trips : 0}/3)`;
  return 'The garage door is open! <b>RUN OUT!</b>';
}
export const nextBoss = () => NX.boss;
