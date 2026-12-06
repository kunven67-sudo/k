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
  const bones = {}; model.traverse(o => { if (o.isBone) bones[o.name.replace('.', '')] = o; });
  const mixer = new THREE.AnimationMixer(model), acts = {};
  for (const k in CH.clips){ const a = mixer.clipAction(CH.clips[k]); acts[k] = a; }
  ['Punch','SwordSlash','Shoot_OneHanded','RecieveHit','PickUp','Jump','Victory','Defeat'].forEach(k => { if (acts[k] && k !== 'Victory'){ acts[k].setLoop(THREE.LoopOnce, 1); acts[k].clampWhenFinished = true; } });
  const u = {model, mats, bones, mixer, acts, base:null, shot:null, shotT:0, emote:null, emoteT:0, squash:0, look, body};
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
const HATS = ['none','cap','beanie','chef','crown','headband','santa'];
function applyLook(g, look){
  const u = g.userData, M = u.mats, c = (k, v) => { if (M[k]) M[k].color.setHex(v); };
  c('Skin', look.skin ?? 0xffd2a8); c('Hair', look.hair ?? 0x4a2a1a);
  c('Shirt', look.shirt ?? 0x2a6ad0); c('Pants', look.pants ?? 0x3a2a5a);
  if (u.body === 'chef'){ c('Clothes', look.shirt === 0x2a6ad0 || look.shirt === undefined ? 0xffffff : look.shirt); c('DarkClothes', look.pants ?? 0xf4f4f4); c('Band', look.hat ?? 0xd8261a); }
  c('Belt', 0x3a2416);
  if (M.Face){ M.Face.color.setHex(0xffffff); M.Face.emissive = new THREE.Color(0x222222); }
  // hat
  if (u.hat){ u.headAnchor.remove(u.hat); u.hat = null; }
  const ht = look.hatType || 'none';
  if (ht !== 'none' && !(u.body === 'chef' && ht === 'chef')){ u.hat = buildHat(ht, look.hat ?? 0xe8c020); u.headAnchor.add(u.hat); }
}
// hats sit on the Head bone (bone space is in model units, so scale back up)
function buildHat(type, col){
  const g = new THREE.Group(), m = tm(col), white = tm(0xffffff), s = 1/CH.scale;
  const H = new THREE.Group(); H.scale.setScalar(s*.92); H.position.set(0, .5*s, .03*s); g.add(H);
  if (type === 'cap'){ const cap = ms(new THREE.SphereGeometry(.52,24,12,0,6.3,0,1.45), m); H.add(cap); const bill = ms(new THREE.CylinderGeometry(.4,.4,.05,20,1,false,-Math.PI/2,Math.PI), m); bill.position.set(0,.04,.3); bill.rotation.x = .1; H.add(bill); const b = ms(G.sph, m); b.scale.setScalar(.06); b.position.y = .52; H.add(b); }
  if (type === 'beanie'){ const b = ms(new THREE.SphereGeometry(.54,24,12,0,6.3,0,1.6), m); H.add(b); const rim = ms(new THREE.TorusGeometry(.52,.08,8,24), m); rim.rotation.x = Math.PI/2; rim.position.y = .04; H.add(rim); const p = ms(G.sph, white); p.scale.setScalar(.15); p.position.y = .58; H.add(p); }
  if (type === 'chef'){ const band = ms(new THREE.CylinderGeometry(.46,.44,.24,20), white); band.position.y = .2; H.add(band); for (let i=0;i<6;i++){ const puff = ms(G.sph, white); puff.scale.setScalar(.27); const a = i*1.05; puff.position.set(Math.cos(a)*.22,.48,Math.sin(a)*.22); H.add(puff); } const top = ms(G.sph, white); top.scale.setScalar(.3); top.position.y = .58; H.add(top); }
  if (type === 'crown' || type === 'owner'){ const gold = tm(0xffc81f, {metalness:.85, roughness:.25, emissive:0x3a2600}); const cr = ms(new THREE.CylinderGeometry(.38,.34,.26,8,1,true), gold); cr.material.side = THREE.DoubleSide; cr.position.y = .22; H.add(cr);
    for (let i=0;i<8;i++){ const a = i/8*6.28; const p = ms(G.cone, gold); p.scale.set(.07,.18,.07); p.position.set(Math.cos(a)*.36,.43,Math.sin(a)*.36); H.add(p); const j = ms(G.sph, tm(i%2 ? 0xe0263f : 0x3a8aff, {roughness:.1, emissive: type === 'owner' ? (i%2 ? 0x8a0010 : 0x0a2a8a) : 0})); j.scale.setScalar(.05); j.position.set(Math.cos(a)*.37,.22,Math.sin(a)*.37); H.add(j); } }
  if (type === 'headband'){ const b3 = ms(new THREE.CylinderGeometry(.5,.5,.12,24,1,true), m); b3.position.y = .02; H.add(b3); for (const sx of [-1,1]){ const t2 = ms(G.box, m); t2.scale.set(.06,.32,.03); t2.position.set(sx*.08,-.1,-.5); t2.rotation.z = sx*.4; H.add(t2); } }
  if (type === 'santa'){ const red = tm(0xd8101a); const c = ms(new THREE.ConeGeometry(.46,.8,20), red); c.position.set(0,.42,-.05); c.rotation.x = -.35; H.add(c); const rim = ms(new THREE.TorusGeometry(.46,.1,8,24), white); rim.rotation.x = Math.PI/2; rim.position.y = .04; H.add(rim); const p = ms(G.sph, white); p.scale.setScalar(.12); p.position.set(0,.74,-.34); H.add(p); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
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
  if (u.emote) emotePose(g, dt);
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
// local point in the character's own space (x left, y up, z forward; feet = 0) -> world
function cpt(g, x, y, z){ return g.localToWorld(new THREE.Vector3(x, y, z)); }
function cdir(g, x, y, z){ return new THREE.Vector3(x, y, z).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())).normalize(); }
function armTo(g, side, x, y, z, px=0, py=-1, pz=-.3){ const b = g.userData.bones, S2 = side === 'R' ? 'R' : 'L';
  g.userData.model.updateMatrixWorld(true); ik2(b['UpperArm' + S2], b['LowerArm' + S2], b['Fist' + S2], cpt(g, x, y, z), cdir(g, px, py, pz)); }
function legTo(g, side, x, y, z){ const b = g.userData.bones; g.userData.model.updateMatrixWorld(true); ik2(b['UpperLeg' + side], b['LowerLeg' + side], null, cpt(g, x, y, z), cdir(g, 0, 0, 1)); }
// ---------- emotes ----------
const EMOTES = [
  {id:'wave', n:'Wave', price:0},
  {id:'cheer', n:'Cheer', price:0},
  {id:'dance', n:'Burger Dance', price:5000},
  {id:'flex', n:'Flex', price:15000},
  {id:'spin', n:'Spin', price:3000},
  {id:'takel', n:'Take the L', price:50000, music:'takel'},
  {id:'snowball', n:'Snowball', price:0, ev:'xmas2026'},
];
function startEmote(g, id){ const u = g.userData; stopEmote(g); u.emote = id; u.emoteT = 0; if (id === 'cheer') playShot(g, 'Victory'); }
function stopEmote(g){ const u = g.userData; if (!u.emote) return; if (u.emote === 'cheer' && u.shot === 'Victory'){ u.acts.Victory.fadeOut(.2); u.shot = null; } u.emote = null; u.model.position.set(0,0,0); u.model.rotation.set(0,0,0); if (u.onEmoteEnd) u.onEmoteEnd(); }
function emotePose(g, dt){
  const u = g.userData, t = (u.emoteT += dt), m = u.model, b = u.bones;
  switch (u.emote){
    case 'wave': armTo(g, 'R', -.78, 2.3, .15, -1, -.3, 0); b.LowerArmR.rotateZ(Math.sin(t*9)*.45); if (t > 3) stopEmote(g); break;
    case 'cheer': if (t > CH.clips.Victory.duration) stopEmote(g); break;
    case 'dance': { const k = Math.sin(t*7.5); m.position.x = k*.12; m.rotation.z = -k*.08; m.position.y = Math.abs(Math.cos(t*7.5))*.12;
      armTo(g, 'R', -.5, 1.55 + k*.45, .35, 0, -1, -1); armTo(g, 'L', .5, 1.55 - k*.45, .35, 0, -1, -1); if (t > 6) stopEmote(g); break; }
    case 'flex': { const k = Math.min(1, t*4); armTo(g, 'R', -.6, 1.95*k + 1.1*(1-k), .12, -1, -.25, 0); armTo(g, 'L', .6, 1.95*k + 1.1*(1-k), .12, 1, -.25, 0); m.position.y = Math.sin(t*10)*.02; if (t > 3) stopEmote(g); break; }
    case 'spin': m.rotation.y = t*14; m.position.y = Math.sin(Math.min(1, t/1.6)*Math.PI)*.6; if (t > 1.6) stopEmote(g); break;
    case 'spinglitch': m.rotation.y = t*30; m.position.y = Math.abs(Math.sin(t*3))*1.4; if (t > 3) stopEmote(g); break;
    case 'takel': { // R hand makes the L on the forehead, L hand on the hip, hop + side kicks (one cycle = 0.79s like the real one)
      const c = (t % .79) / .79, hop = Math.abs(Math.sin(c*Math.PI*2)); m.position.y = hop*.16;
      const kick = Math.sin(c*Math.PI*2); m.rotation.z = kick*.07;
      armTo(g, 'R', -.12, 2.02, .38, -1, .2, .2); armTo(g, 'L', .44, 1.02, .02, 1, -.9, -.2);
      legTo(g, kick > 0 ? 'L' : 'R', (kick > 0 ? .55 : -.55)*Math.abs(kick) + (kick > 0 ? .2 : -.2), .1 + Math.abs(kick)*.35, .05);
      if (t > 12.5) stopEmote(g); break; }
    case 'snowball': { if (t < .5) armTo(g, 'R', -.4, 1.2 + t*1.6, -.5, 0, -1, -1); else if (t < .75) armTo(g, 'R', -.3, 1.9, .7, 0, -1, 0); if (t >= .5 && !u.threw){ u.threw = 1; throwSnowball(g); } if (t > 1.1){ u.threw = 0; stopEmote(g); } break; }
  }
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
