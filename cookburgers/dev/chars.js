// ================= COOK BURGERS: real 3D characters (Quaternius CC0 pack, real animations) =================
// bodies you can pick in LOOK. All share one skeleton so every animation works on every body.
const BODIES = [
  {id:'casual', n:'Classic', file:'Casual_Male'},
  {id:'spiky', n:'Spiky Hair', file:'Casual2_Male'},
  {id:'long', n:'Long Hair', file:'Casual_Female'},
  {id:'chef', n:'Chef', file:'Chef_Male'},
];
const CH = {src:{}, clips:{}, scale:1, ready:false};
function b64buf(s){ const b = atob(s), u = new Uint8Array(b.length); for (let i=0;i<b.length;i++) u[i] = b.charCodeAt(i); return u.buffer; }
function loadChars(){
  return Promise.all(BODIES.map(B2 => new Promise((res, rej) => {
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(b64buf(window.GLB[B2.file]), '', g => {
      CH.src[B2.id] = g.scene; g.animations.forEach(a => CH.clips[a.name] = a);
      if (B2.id === 'casual'){ g.scene.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g.scene, true); CH.scale = 2.25 / (bb.max.y - bb.min.y); CH.h = bb.max.y - bb.min.y; }
      res();
    }, rej);
  }))).then(() => { CH.ready = true; });
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _Y = new THREE.Vector3(0,1,0);
// ---------- build one person ----------
function makeChar(look, opt={}){
  const body = CH.src[look.body] ? look.body : 'casual';
  const g = new THREE.Group();
  const model = SkeletonUtils.clone(CH.src[body]); model.scale.setScalar(CH.scale); g.add(model);
  const mats = {};
  model.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const n = o.material.name; o.material = o.material.clone(); o.material.roughness = .6; o.material.metalness = 0; mats[n] = o.material; } });
  const bones = {}, bind = {}; model.traverse(o => { if (o.isBone){ bones[o.name.replace('.', '')] = o; bind[o.name.replace('.', '')] = o.quaternion.clone(); } });
  const mixer = new THREE.AnimationMixer(model), acts = {};
  for (const k in CH.clips){ const a = mixer.clipAction(CH.clips[k]); acts[k] = a; }
  ['Punch','SwordSlash','Shoot_OneHanded','RecieveHit','PickUp','Jump','Victory','Defeat'].forEach(k => { if (acts[k] && k !== 'Victory'){ acts[k].setLoop(THREE.LoopOnce, 1); acts[k].clampWhenFinished = true; } });
  // feet in this model are pinned to the floor (not children of the legs): remember how each foot sits on its shin so posed legs carry their feet
  model.updateMatrixWorld(true); const foot = {};
  for (const s of ['L', 'R']){ const lo = bones['LowerLeg' + s], ft = bones['Foot' + s]; if (!lo || !ft) continue; const lp = lo.getWorldPosition(new THREE.Vector3()), fp = ft.getWorldPosition(new THREE.Vector3()), lq = lo.getWorldQuaternion(new THREE.Quaternion()), fq = ft.getWorldQuaternion(new THREE.Quaternion());
    foot[s] = {off: fp.clone().sub(lp).applyQuaternion(lq.clone().invert()), rel: lq.clone().invert().multiply(fq)}; }
  const u = {model, mats, bones, bind, foot, mixer, acts, base:null, shot:null, shotT:0, emote:null, emoteT:0, squash:0, look, body};
  g.userData = u;
  playBase(g, 'Idle', 0);
  // hand holder (net / bat / mustard ride on the right fist)
  const hand = new THREE.Group(); bones.FistR.add(hand); u.hand = hand;
  const head = new THREE.Group(); bones.Head.add(head); u.headAnchor = head;
  applyLook(g, look);
  return g;
}
const SKINS = [0xffd2a8,0xf0b888,0xd89a6a,0xa86a42,0x7a4a2a,0x4a2a1a];
const HAIRS = [0x1a1210,0x4a2a1a,0x8a5a2a,0xe8c060,0xd8481a,0xf4f4f8,0xff6af0,0x3a8aff];
const COLS = [0xe0263f,0xff8a1a,0xffd21f,0x3ac06a,0x2a6ad0,0x7a3aff,0xff6af0,0xffffff,0x2a2a30,0x8a5a3a,0x3affff,0xff5a8a];
function applyLook(g, look){
  const u = g.userData, M = u.mats, c = (k, v) => { if (M[k]) M[k].color.setHex(v); };
  c('Skin', look.skin ?? 0xffd2a8); c('Hair', look.hair ?? 0x4a2a1a);
  c('Shirt', look.shirt ?? 0x2a6ad0); c('Pants', look.pants ?? 0x3a2a5a);
  if (u.body === 'chef'){ c('Clothes', look.shirt === 0x2a6ad0 || look.shirt === undefined ? 0xffffff : look.shirt); c('DarkClothes', look.pants ?? 0xf4f4f4); c('Band', look.hat ?? 0xd8261a); }
  c('Belt', 0x3a2416);
  if (M.Face){ const white = look.eyes === 'white'; M.Face.color.setHex(white ? 0xffffff : 0x1c1410); M.Face.emissive = new THREE.Color(white ? 0x222222 : 0); M.Face.roughness = white ? .6 : .35; } // eyes: dark (default) or white, picked in the Locker
  // hat
  if (u.hat){ u.headAnchor.remove(u.hat); u.hat = null; }
  const ht = look.hatType || 'none';
  if (ht !== 'none' && !(u.body === 'chef' && ht === 'chef')){ u.hat = buildHat(ht, look.hat ?? 0xe8c020); u.headAnchor.add(u.hat); }
  if (u.faceObj){ u.headAnchor.remove(u.faceObj); u.faceObj = null; } if (look.face && look.face !== 'none'){ u.faceObj = buildFace(look.face); u.headAnchor.add(u.faceObj); }
  if (u.petObj){ g.remove(u.petObj); u.petObj = null; } if (look.pet && look.pet !== 'none' && typeof buildPet === 'function'){ u.petObj = buildPet(look.pet); if (u.petObj) g.add(u.petObj); }
  if (u.backObj){ u.bones.Torso.remove(u.backObj); u.backObj = null; } if (look.back && look.back !== 'none'){ u.backObj = buildBack(look.back); u.bones.Torso.add(u.backObj); }
}
// ---------- animation ----------
function playBase(g, name, fade=.18){ const u = g.userData; if (u.base === name) return; const a = u.acts[name]; if (!a) return; const old = u.base && u.acts[u.base];
  a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play(); if (old && fade) a.crossFadeFrom(old, fade, false); else if (old) old.stop(); u.base = name; }
function playShot(g, name, speed=1, fade=.08){ const u = g.userData, a = u.acts[name]; if (!a) return; if (u.shot && u.shot !== name) u.acts[u.shot].stop();
  a.reset(); a.timeScale = speed; a.setEffectiveWeight(1); a.play(); a.fadeIn(fade); u.shot = name; u.shotT = CH.clips[name].duration / speed; }
// state = {moving, run, air, carry}
function animChar(g, dt, st){
  const u = g.userData;
  let want = st.air ? 'Jump' : st.moving ? (st.carry ? (st.run ? 'Run_Carry' : 'Walk_Carry') : (st.run ? 'Run' : 'Walk')) : (st.carry ? 'Walk_Carry' : 'Idle');
  if (st.air && u.base !== 'Jump'){ playBase(g, 'Jump', .1); }
  else if (!st.air) playBase(g, want, .15);
  if (u.base === 'Walk_Carry' && !st.moving) u.acts.Walk_Carry.timeScale = 0; else if (u.acts.Walk_Carry) u.acts.Walk_Carry.timeScale = 1;
  if (u.emote && st.moving && u.emote !== 'spinglitch'){ stopEmote(g); }
  if (u.shot){ u.shotT -= dt; if (u.shotT <= 0){ u.acts[u.shot].fadeOut(.12); u.shot = null; } }
  u.mixer.update(dt * (st.moonwalk ? -1 : 1) * (st.moving ? (st.speedK || 1) : 1));
  if (u.emote){ u.legs = 0; emotePose(g, dt); if (u.legs) fixFeet(g); }
  animCos(g, T);
  // jiggle: squash when landing / jumping
  if (u.squash > 0){ u.squash -= dt; const k = Math.max(0, u.squash)/.25; u.model.scale.set(CH.scale*(1 + k*.18), CH.scale*(1 - k*.22), CH.scale*(1 + k*.18)); }
  else u.model.scale.setScalar(CH.scale);
}
// ---------- arm / leg posing (simple 2-bone IK in world space) ----------
function aimBone(bone, worldDir){
  bone.parent.getWorldQuaternion(_q1); const want = _q2.setFromUnitVectors(_Y, worldDir.clone().normalize());
  bone.quaternion.copy(_q1.invert().multiply(want)); bone.updateMatrixWorld(true);
}
function ik2(up, low, end, target, pole){
  const a = up.getWorldPosition(new THREE.Vector3()), l1 = a.distanceTo(low.getWorldPosition(_v1)), l2 = end ? low.getWorldPosition(_v1).distanceTo(end.getWorldPosition(_v2)) : l1;
  const d = target.clone().sub(a); let dist = Math.min(d.length(), (l1 + l2)*.999); d.normalize();
  const cosA = (l1*l1 + dist*dist - l2*l2) / (2*l1*dist), ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const side = pole.clone().sub(d.clone().multiplyScalar(pole.dot(d))).normalize();
  const elbowDir = d.clone().multiplyScalar(Math.cos(ang)).add(side.multiplyScalar(Math.sin(ang)));
  aimBone(up, elbowDir); const elbow = a.clone().add(elbowDir.multiplyScalar(l1));
  aimBone(low, target.clone().sub(elbow));
}
// ---------- real joint bending (no twisting, no stretching) ----------
// turn a bone from its rest pose around axes in the character's own space (x = their left, y = up, z = forward), in order
function poseBone(g, name, rots){ const u = g.userData, b = u.bones[name]; if (!b) return; if (/Leg/.test(name)) u.legs = 1; u.model.updateMatrixWorld(true);
  const pw = b.parent.getWorldQuaternion(new THREE.Quaternion()), cw = g.getWorldQuaternion(new THREE.Quaternion());
  const toLocal = pw.clone().invert().multiply(cw); // character space -> parent space
  let q = u.bind[name].clone();
  for (const [ax, ang] of rots){ const a = new THREE.Vector3(...ax).applyQuaternion(toLocal).normalize(); q = new THREE.Quaternion().setFromAxisAngle(a, ang).multiply(q); }
  b.quaternion.copy(q); b.updateMatrixWorld(true); }
// put the pinned foot back on the end of the shin (no stretched legs)
function fixFeet(g){ const u = g.userData; u.model.updateMatrixWorld(true);
  for (const s of ['L', 'R']){ const F = u.foot[s], lo = u.bones['LowerLeg' + s], ft = u.bones['Foot' + s]; if (!F) continue;
    const lq = lo.getWorldQuaternion(new THREE.Quaternion()), p = lo.getWorldPosition(new THREE.Vector3()).add(F.off.clone().applyQuaternion(lq));
    ft.position.copy(ft.parent.worldToLocal(p)); ft.quaternion.copy(ft.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(lq.multiply(F.rel))); ft.updateMatrixWorld(true); } }
// knee / elbow: bend around the bone's OWN hinge (keeps the joint natural)
function bendBone(g, name, axis, ang){ const u = g.userData, b = u.bones[name]; if (!b) return; if (/Leg/.test(name)) u.legs = 1; b.quaternion.copy(u.bind[name]).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis), ang)); b.updateMatrixWorld(true); }
// leg reach: foot goes to [x,y,z] (his own space, model units before scale), knee points toward pole. Works with the floor-pinned feet (fixFeet puts them on the shin after)
const _aq = new THREE.Quaternion();
function aimVec(bone, lv, wdir){ bone.parent.getWorldQuaternion(_aq).invert(); bone.quaternion.copy(_aq.multiply(new THREE.Quaternion().setFromUnitVectors(lv.clone().normalize(), wdir.clone().normalize()))); bone.updateMatrixWorld(true); }
function legIK(g, s, f, p, ground){ const u = g.userData, b = u.bones, up = b['UpperLeg' + s], lo = b['LowerLeg' + s], F = u.foot[s]; if (!F) return; u.legs = 1; u.model.updateMatrixWorld(true);
  const MP = ground ? (x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z)) : (x, y, z) => u.model.localToWorld(new THREE.Vector3(x, y, z).divideScalar(CH.scale)), o = MP(0, 0, 0);
  const kl = lo.position.clone(), a = up.getWorldPosition(new THREE.Vector3()), l1 = kl.length()*up.getWorldScale(new THREE.Vector3()).x, l2 = F.off.length();
  const tgt = MP(...f), d = tgt.clone().sub(a), dist = Math.min(d.length(), (l1 + l2)*.999); d.normalize();
  const ang = Math.acos(Math.max(-1, Math.min(1, (l1*l1 + dist*dist - l2*l2)/(2*l1*dist)))), pole = MP(...p).sub(o).normalize();
  const side = pole.sub(d.clone().multiplyScalar(pole.dot(d))).normalize(), kd = d.clone().multiplyScalar(Math.cos(ang)).add(side.multiplyScalar(Math.sin(ang)));
  aimVec(up, kl, kd); const knee = a.clone().add(kd.multiplyScalar(l1)); aimVec(lo, F.off, tgt.sub(knee)); }
// Take the L legs (copied from the real emote: tuck hop -> knee up + shin flicked out flat -> tuck hop -> other side)
const TAKEL_P = (() => { const P = {
  T: {y:.17, rz:0, L:[[.13, .25, -.02], [0, .3, 1]], R:[[-.13, .22, -.02], [0, .3, 1]]},
  KL:{y:0, rz:.06, L:[[.82, .66, 0], [1, .8, .4]], R:[[-.14, 0, .02], [0, 0, 1]]},
  KR:{y:0, rz:-.06, L:[[.14, 0, .02], [0, 0, 1]], R:[[-.82, .66, 0], [-1, .8, .4]]}};
  P.KL2 = JSON.parse(JSON.stringify(P.KL)); P.KL2.L[0][1] -= .08; P.KL2.L[0][0] -= .05; P.KR2 = JSON.parse(JSON.stringify(P.KR)); P.KR2.R[0][1] -= .08; P.KR2.R[0][0] += .05; return P; })();
// turn a fist so the knuckles point straight up and the thumb points to their left (used by the L)
function fistUp(g, side, roll=0){ const u = g.userData, f = u.bones['Fist' + side]; u.model.updateMatrixWorld(true);
  const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1)))
    .premultiply(u.model.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  f.quaternion.copy(f.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want)); f.updateMatrixWorld(true); }
// local point in the character's own space (x left, y up, z forward; feet = 0) -> world
function cpt(g, x, y, z){ return g.localToWorld(new THREE.Vector3(x, y, z)); }
function cdir(g, x, y, z){ return new THREE.Vector3(x, y, z).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())).normalize(); }
function armTo(g, side, x, y, z, px=0, py=-1, pz=-.3){ const b = g.userData.bones, S2 = side === 'R' ? 'R' : 'L';
  g.userData.model.updateMatrixWorld(true); ik2(b['UpperArm' + S2], b['LowerArm' + S2], b['Fist' + S2], cpt(g, x, y, z), cdir(g, px, py, pz)); }
function legTo(g, side, x, y, z){ g.userData.legs = 1; const b = g.userData.bones; g.userData.model.updateMatrixWorld(true); ik2(b['UpperLeg' + side], b['LowerLeg' + side], null, cpt(g, x, y, z), cdir(g, 0, 0, 1)); }
// ---------- emotes ----------
const EMOTES = [
  {id:'wave', n:'Wave', price:0, snd:'ej_bing'},
  {id:'cheer', n:'Cheer', price:0, snd:'ui_levelup'},
  {id:'default', n:'Default Dance', price:2000, music:'em_default', loop:1},
  {id:'dance', n:'Burger Dance', price:5000, music:'em_burger'},
  {id:'floss', n:'Floss', price:8000, music:'em_floss', loop:1},
  {id:'electro', n:'Electro Shuffle', price:12000, music:'em_electro'},
  {id:'flex', n:'Flex', price:15000, snd:'ui_learn'},
  {id:'spin', n:'Spin', price:3000, snd:'ui_whoosh'},
  {id:'takel', n:'Take the L', price:50000, music:'takel'},
  {id:'snowball', n:'Snowball', price:0, ev:'xmas2026'},
];
// how long each emote plays (music emotes stop when the music does)
const EMOTE_LEN = {debug:1e9, afk_sit:1e9, afk_sleep:1e9, afk_phone:1e9, afk_juggle:1e9, afk_meditate:1e9, wave:3, cheer:2.6, default:7.2, dance:16, floss:9, electro:16, flex:3, spin:1.6, takel:12.5, spinglitch:3, snowball:1.1};
function startEmote(g, id){ const u = g.userData; stopEmote(g); u.emote = id; u.emoteT = 0; if (typeof W !== 'undefined' && g === W.player && !/^afk|debug/.test(id)) questAdd('emote', 1); if (id === 'cheer') playShot(g, 'Victory'); if (id === 'takel') addLHand(g); }
function stopEmote(g){ const u = g.userData; if (!u.emote) return; if (u.emote === 'cheer' && u.shot === 'Victory'){ u.acts.Victory.fadeOut(.2); u.shot = null; } u.emote = null; u.model.position.set(0,0,0); u.model.rotation.set(0,0,0); u.bones.UpperArmR.scale.setScalar(1); u.bones.FistR.scale.setScalar(1); if (u.lhand){ u.lhand.visible = false; } if (u.phone) u.phone.visible = false; if (u.jug) u.jug.forEach(x => x.visible = false); if (u.onEmoteEnd) u.onEmoteEnd(); }
// the L: index finger up + thumb out, on the right fist (only shows during Take the L)
function addLHand(g){ const u = g.userData; if (!u.lhand){ const k = 1/CH.scale, m = u.mats.Skin, h = new THREE.Group(); const idx = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .3, 4, 10), m); idx.position.set(0, .24, .05); h.add(idx); const th = new THREE.Mesh(new THREE.CapsuleGeometry(.056, .2, 4, 10), m); th.rotation.z = Math.PI/2; th.position.set(-.17, .05, .05); h.add(th); h.scale.setScalar(k); u.bones.FistR.add(h); u.lhand = h; } u.lhand.visible = true; }
const ss = t => t*t*(3 - 2*t);
// keys: [time 0..1, {y, x, rz, ry, R:[hand x,y,z, elbow x,y,z], L:[...], LL:[foot x,y,z, knee x,y,z], LR:[...]}]. Feet are on the real floor (stay planted when the body moves)
const EMO_FT = {L:[.15, 0, .03, 0, 0, 1], R:[-.15, 0, .03, 0, 0, 1]};
function playKeys(g, keys, ph){ const u = g.userData, m = u.model; let i = 0; while (i < keys.length - 2 && ph > keys[i + 1][0]) i++;
  const [t0, A] = keys[i], [t1, B] = keys[i + 1], q = ss(Math.min(1, Math.max(0, (ph - t0)/(t1 - t0)))), L = (a, b) => (a ?? 0) + ((b ?? 0) - (a ?? 0))*q, LV = (a, b, d) => (a || d).map((x, n) => x + ((b || d)[n] - x)*q);
  m.position.y = L(A.y, B.y); m.position.x = L(A.x, B.x); m.rotation.z = L(A.rz, B.rz); m.rotation.y = L(A.ry, B.ry);
  if (A.R || B.R){ const v = LV(A.R, B.R, A.R || B.R); armTo(g, 'R', v[0], v[1] + m.position.y, v[2], v[3], v[4], v[5]); }
  if (A.L || B.L){ const v = LV(A.L, B.L, A.L || B.L); armTo(g, 'L', v[0], v[1] + m.position.y, v[2], v[3], v[4], v[5]); }
  for (const [s, k] of [['L', 'LL'], ['R', 'LR']]){ const v = LV(A[k], B[k], EMO_FT[s]); legIK(g, s, v.slice(0, 3), v.slice(3), true); } }
// the moves (copied from the real emotes, frame by frame)
const MOVES = {
  // floss: straight arms swing side to side at the chest, one in front + one behind, hips go the other way, feet planted, knees soft. 0.48s
  floss: (() => { const side = (s, rFront) => ({x:-s*.09, y:-.05, rz:s*.05, R:[s*.55, .98, rFront ? .32 : -.3, 0, -1, 0], L:[s*.55, .98, rFront ? -.3 : .32, 0, -1, 0], LL:[.17, 0, .02, 0, .2, 1], LR:[-.17, 0, .02, 0, .2, 1]});
    return [[0, side(1, true)], [.5, side(-1, false)], [1, side(1, true)]]; })(),
  // default dance: fists swing across the chest + knee lifts (little hop), then arms swing low + side steps out and back. 1.6s
  default: (() => { const chest = (s) => ({y:-.03, ry:s*.12, R:[s*.25, 1.12, .5, 0, -1, -.4], L:[s*.25, 1.02, .46, 0, -1, -.4]});
    const knee = (s) => s > 0 ? {y:.06, LL:[.13, .34, .2, 0, .4, 1], LR:[-.15, 0, .03, 0, .2, 1]} : {y:.06, LR:[-.13, .34, .2, 0, .4, 1], LL:[.15, 0, .03, 0, .2, 1]};
    const dn = {LL:[.15, 0, .03, 0, .2, 1], LR:[-.15, 0, .03, 0, .2, 1]};
    const step = (s) => ({x:s*.1, y:-.04, rz:-s*.05, R:s > 0 ? [-.32, .85, .22, 0, -1, -.3] : [-.3, .82, -.12, 0, -1, -.3], L:s > 0 ? [.3, .82, -.12, 0, -1, -.3] : [.32, .85, .22, 0, -1, -.3],
      LL:s > 0 ? [.36, .05, .02, 1, .3, .6] : [.17, 0, .03, 0, .2, 1], LR:s > 0 ? [-.17, 0, .03, 0, .2, 1] : [-.36, .05, .02, -1, .3, .6]});
    return [[0, Object.assign(chest(1), dn)], [.12, Object.assign(chest(-1), knee(1))], [.25, Object.assign(chest(1), dn)], [.37, Object.assign(chest(-1), knee(-1))], [.5, Object.assign(chest(1), dn)],
      [.62, step(1)], [.75, step(-1)], [.87, step(1)], [1, Object.assign(chest(1), dn)]]; })(),
  // electro shuffle: arms thrown up in a wide V waving + knee pops, then arms pump low + feet slide out and in. 2s
  electro: (() => { const up = (s) => ({y:-.03, R:[-.72 + s*.05, 1.74 + s*.06, .14, -1, 0, -.2], L:[.72 + s*.05, 1.74 - s*.06, .14, 1, 0, -.2]});
    const pop = (s) => s > 0 ? {LL:[.15, .1, .1, 0, .2, 1], LR:[-.15, 0, .03, 0, .2, 1]} : {LL:[.15, 0, .03, 0, .2, 1], LR:[-.15, .1, .1, 0, .2, 1]};
    const low = (s) => ({y:-.07, R:[-.32, .92 + s*.12, .22, 0, -1, -.5], L:[.32, .92 - s*.12, .22, 0, -1, -.5]});
    const slide = (o) => o ? {LL:[.34, 0, .06, 1, .2, .8], LR:[-.34, 0, .06, -1, .2, .8]} : {LL:[.1, 0, .03, 0, .2, 1], LR:[-.1, 0, .03, 0, .2, 1]};
    return [[0, Object.assign(up(1), pop(1))], [.1, Object.assign(up(-1), pop(-1))], [.2, Object.assign(up(1), pop(1))], [.3, Object.assign(up(-1), pop(-1))], [.4, Object.assign(up(1), pop(1))],
      [.5, Object.assign(low(1), slide(true))], [.6, Object.assign(low(-1), slide(false))], [.7, Object.assign(low(1), slide(true))], [.8, Object.assign(low(-1), slide(false))], [.9, Object.assign(low(1), slide(true))], [1, Object.assign(up(1), pop(1))]]; })(),
};
const MOVE_LEN = {floss:.48, default:1.6, electro:2};
function emotePose(g, dt){
  const u = g.userData; if (window.__emoT !== undefined) u.emoteT = window.__emoT; const t = (u.emoteT += dt), m = u.model, b = u.bones, end = EMOTE_LEN[u.emote] || 4;
  switch (u.emote){
    case 'wave': armTo(g, 'R', -.78, 2.3, .15, -1, -.3, 0); b.LowerArmR.rotateZ(Math.sin(t*9)*.45); break;
    case 'cheer': break;
    case 'debug': if (window.__pose) window.__pose(g, t, m, b); break;
    case 'default': case 'floss': case 'electro': playKeys(g, MOVES[u.emote], (t % MOVE_LEN[u.emote]) / MOVE_LEN[u.emote]); break;
    case 'dance': { const k = Math.sin(t*7.5); m.position.x = k*.12; m.rotation.z = -k*.08; m.position.y = Math.abs(Math.cos(t*7.5))*.12;
      armTo(g, 'R', -.5, 1.55 + k*.45, .35, 0, -1, -1); armTo(g, 'L', .5, 1.55 - k*.45, .35, 0, -1, -1); break; }
    case 'flex': { const k = Math.min(1, t*4); armTo(g, 'R', -.6, 1.95*k + 1.1*(1-k), .12, -1, -.25, 0); armTo(g, 'L', .6, 1.95*k + 1.1*(1-k), .12, 1, -.25, 0); m.position.y = Math.sin(t*10)*.02; break; }
    case 'spin': m.rotation.y = t*14; m.position.y = Math.sin(Math.min(1, t/1.6)*Math.PI)*.6; break;
    case 'spinglitch': m.rotation.y = t*30; m.position.y = Math.abs(Math.sin(t*3))*1.4; break;
    case 'takel': { // copied pose by pose from the real emote: tuck hop -> side kick (their left) -> tuck hop -> side kick (their right). 0.79s per cycle
      const ph = (t % .79) / .79, MP = (x, y, z) => u.model.localToWorld(new THREE.Vector3(x, y, z).divideScalar(CH.scale));
      // each pose = where each foot goes (his own space) + which way the knee points; y = hop, rz = lean away from the kick
      const P = TAKEL_P, K = [[0, 'T'], [.14, 'KL'], [.36, 'KL2'], [.5, 'T'], [.64, 'KR'], [.86, 'KR2'], [1, 'T']];
      let i = 0; while (i < K.length - 2 && ph > K[i + 1][0]) i++; const A = P[K[i][1]], B2 = P[K[i + 1][1]], q = ss(Math.min(1, Math.max(0, (ph - K[i][0])/(K[i + 1][0] - K[i][0]))));
      const lerp = (x, y) => x + (y - x)*q, LV = (x, y) => x.map((n, k) => lerp(n, y[k]));
      m.position.y = lerp(A.y, B2.y); m.rotation.z = lerp(A.rz, B2.rz);
      for (const s of ['L', 'R']) legIK(g, s, LV(A[s][0], B2[s][0]), LV(A[s][1], B2[s][1]));
      // the L: his arm stretches a little while the emote plays (big head, short arms) so the hand reaches the side of the forehead,
      // finger straight up past the cap, thumb across the forehead, elbow out wide. Grows in 0.15s, shrinks back at the end.
      const grow = Math.max(0, Math.min(1, t/.15, (end - t)/.15)), AK = 1 + .3*grow;
      b.UpperArmR.scale.setScalar(AK); b.FistR.scale.setScalar(1/AK);
      poseBone(g, 'Head', [[[1, 0, 0], .12*grow], [[0, 0, 1], .08*grow]]);
      u.model.updateMatrixWorld(true);
      const gw = ss(grow); ik2(b.UpperArmR, b.LowerArmR, b.FistR, MP(-.42 - .2*(1 - gw), 1.8 - .8*(1 - gw), .44 - .3*(1 - gw)), MP(-1, 1.4, -.2).sub(MP(0, 1.2, 0)).normalize());
      if (gw > .5) fistUp(g, 'R', .15*grow); if (u.lhand) u.lhand.visible = gw > .6;
      armTo(g, 'L', .42, 1.04, -.04, 1, 0, -.35); break; }
    case 'afk_sit': m.position.y = -.6; for (const s of ['L', 'R']){ const k = s === 'L' ? 1 : -1; poseBone(g, 'UpperLeg' + s, [[[0, 0, 1], k*.18], [[1, 0, 0], -1.45]]); bendBone(g, 'LowerLeg' + s, [1, 0, 0], .25); } armTo(g, 'R', -.46, .08, -.38, -1, .2, 0); armTo(g, 'L', .46, .08, -.38, 1, .2, 0); b.Head.rotateY(Math.sin(t*.5)*.25); break;
    case 'afk_sleep': { const k = Math.min(1, t*1.5); m.rotation.x = -k*Math.PI/2; m.position.y = k*.32; m.position.z = -k*1.05; armTo(g, 'R', -.55, 1.3, .3, -1, 0, 0); armTo(g, 'L', .55, 1.3, .3, 1, 0, 0); if ((u.zzT = (u.zzT || 0) - dt) <= 0){ u.zzT = 3; showEmoji(g, 'zzz'); } break; }
    case 'afk_phone': { if (!u.phone){ const ph = new THREE.Mesh(new THREE.BoxGeometry(.2, .36, .04), new THREE.MeshStandardMaterial({color:0x1a1a22, emissive:0x3a6aff, emissiveIntensity:.8})); ph.scale.setScalar(1/CH.scale); ph.position.set(0, .1/CH.scale, .05/CH.scale); u.bones.FistR.add(ph); u.phone = ph; } u.phone.visible = true; armTo(g, 'R', -.1, 1.18, .48, -1, -.6, 0); armTo(g, 'L', .14, 1.12, .44, 1, -.6, 0); b.Neck.rotateX(.42); break; }
    case 'afk_juggle': { if (!u.jug){ u.jug = [0, 1, 2].map(() => { const mb = buildBurger('classic', {mini:1, noExtras:1}); mb.scale.setScalar(.32); g.add(mb); return mb; }); } u.jug.forEach((mb, i) => { mb.visible = true; const a = t*5 + i*2.09; mb.position.set(Math.cos(a)*.42, 2.55 + Math.sin(a)*.4, .55); mb.rotation.y += dt*6; }); const k = Math.sin(t*10); armTo(g, 'R', -.32, 1.55 + k*.18, .5, -1, -.5, 0); armTo(g, 'L', .32, 1.55 - k*.18, .5, 1, -.5, 0); break; }
    case 'afk_meditate': { m.position.y = .1 + Math.sin(t*2)*.08; for (const s of ['L', 'R']){ const k = s === 'L' ? 1 : -1; poseBone(g, 'UpperLeg' + s, [[[0, 1, 0], -k*.9], [[0, 0, 1], k*.9], [[1, 0, 0], -.9]]); bendBone(g, 'LowerLeg' + s, [1, 0, 0], k*1.9); }
      armTo(g, 'R', -.5, .55 + m.position.y, .3, -1, 0, 0); armTo(g, 'L', .5, .55 + m.position.y, .3, 1, 0, 0); if ((u.mgT = (u.mgT || 0) - dt) <= 0){ u.mgT = .15; const s = sprite(SOFT, 0x9ad8ff, 1, .6); s.scale.setScalar(.4); s.position.set((Math.random()-.5)*1.2, .3, (Math.random()-.5)*1.2); g.add(s); setTimeout(() => g.remove(s), 900); } break; }
    case 'snowball': { if (t < .5) armTo(g, 'R', -.4, 1.2 + t*1.6, -.5, 0, -1, -1); else if (t < .75) armTo(g, 'R', -.3, 1.9, .7, 0, -1, 0); if (t >= .5 && !u.threw){ u.threw = 1; throwSnowball(g); } if (t > 1.1) u.threw = 0; break; }
  }
  if (t > end) stopEmote(g);
}
// ---------- emoji bubble over the head (our own drawn ones) ----------
const EMOJI_TEX = {};
function emojiTex(id){ if (EMOJI_TEX[id]) return EMOJI_TEX[id]; const t = new THREE.CanvasTexture(EMOJI_IMG[id]); t.colorSpace = THREE.SRGBColorSpace; EMOJI_TEX[id] = t; return t; }
function showEmoji(g, id){ const u = g.userData; if (u.emoji){ g.remove(u.emoji.s); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:emojiTex(id), depthWrite:false, transparent:true})); s.position.y = 3.7; s.renderOrder = 8; g.add(s); u.emoji = {s, t:0}; }
function animEmoji(g, dt){ const u = g.userData, e = u.emoji; if (!e) return; e.t += dt; const k = e.t < .25 ? e.t/.25 : 1, pop = k < 1 ? 1 + Math.sin(k*Math.PI)*.35 : 1; e.s.scale.setScalar(1.15*Math.min(1, k*1.3)*pop); e.s.position.y = 3.7 + Math.sin(e.t*3)*.05; if (e.t > 2.6){ e.s.material.opacity = Math.max(0, 1 - (e.t - 2.6)*4); } if (e.t > 2.85){ g.remove(e.s); u.emoji = null; } }
// ---------- name tags ----------
function nameTag(text, opt={}){ const t = canvasTex(512, 128, (x,W2,H) => { x.font = '64px LO, Arial Black, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#1a0b2b'; x.strokeText(text, W2/2, H/2);
    if (opt.owner){ const gr = x.createLinearGradient(60, 0, 452, 0); ['#ff4a4a','#ffa03a','#ffe23b','#5aff6a','#3ad6ff','#b06aff'].forEach((c,i,a) => gr.addColorStop(i/(a.length-1), c)); x.fillStyle = gr; } else x.fillStyle = opt.col || '#fff'; x.fillText(text, W2/2, H/2); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:t, depthWrite:false, transparent:true})); s.scale.set(3, .75, 1); s.renderOrder = 7; return s; }
// the owner (game maker) is set on the server, never written in the game code
// owner look: golden crown with glowing jewels, rainbow name, gold sparkles circling + OWNER badge
function addOwnerFx(g){ const u = g.userData; if (u.ownerFx) return; const parts = [];
  for (let i=0;i<14;i++){ const s = sprite(STARTEX, 0xffd86a, 1, .9); s.userData.o = i/14; g.add(s); parts.push(s); }
  const badge = nameTag('OWNER', {col:'#ffe23b'}); badge.scale.set(1.6, .4, 1); badge.position.y = 3.25; g.add(badge);
  u.ownerFx = {parts, badge}; }
function animOwnerFx(g, t){ const f = g.userData.ownerFx; if (!f) return; f.parts.forEach((s, i) => { const a = t*2 + s.userData.o*6.28, u2 = (t*.5 + s.userData.o)%1; s.position.set(Math.cos(a)*.9, .2 + u2*2.4, Math.sin(a)*.9); s.scale.setScalar(.22*Math.sin(u2*Math.PI)); s.material.color.setHSL((t*.2 + s.userData.o)%1, .9, .7); }); }
