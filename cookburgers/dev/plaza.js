// ================= COOK BURGERS: trading plaza (everyone's tiny bases, trade, duel requests, jetpack, presents) =================
const PZ = {ws:null, room:null, you:0, slot:0, others:new Map(), presents:new Map(), sendT:0, last:'', bases:[]};
const PZ_R = 23, PZ_MAX = 34;
function slotPos(i){ const a = i/10*Math.PI*2 + Math.PI/2; return {x:PLAZA_POS.x + Math.cos(a)*PZ_R, z:PLAZA_POS.z + Math.sin(a)*PZ_R, a}; }
function myBaseData(){ return {col:S.baseCol, decor:S.decorOn}; }
function topShelf(){ return [...S.shelf].filter(x => x.id !== 'ownerb' || isOwner()).sort((a, b) => burgerInc(b) - burgerInc(a)).slice(0, 6).map(x => ({id:x.id, lv:x.lv, mut:x.mut, k:x.k})); }
function rulesFirst(then){ if (S.rulesOK){ then(); return; } showRules(then); }
// ---------- join / leave ----------
function joinPlaza(id){
  if (!NET.base()) return; if (!S.name) return;
  rulesFirst(() => {
    closePanel(); toast('Joining server ' + id + '...', '#b08aff');
    if (PZ.ws){ try { PZ.ws.onclose = null; PZ.ws.close(); } catch(e){} }
    const ws = new WebSocket(NET.ws('/ws/plaza?room=' + id)); PZ.ws = ws; PZ.joining = id;
    ws.onopen = () => ws.send(JSON.stringify({t:'join', name:S.name, token:S.token, devCode:S.devCode, look:S.look, base:myBaseData(), shelf:topShelf(), dw:S.dwins, title:S.title || ''}));
    ws.onmessage = e => { if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch(er){ return; } pzMsg(m); };
    ws.onclose = ev => { if (PZ.ws !== ws) return; PZ.ws = null; if (W.mode === 'plaza'){ toast(ev.code === 4003 ? 'This server was shut down by an admin' : 'Lost connection to the server', '#ff8a8a', 3.5); goHome(); } };
  });
}
function plazaLeave(){ if (PZ.ws){ const w = PZ.ws; PZ.ws = null; try { w.close(); } catch(e){} } for (const o of PZ.others.values()) W.scene.remove(o.mesh); PZ.others.clear(); for (const g of PZ.presents.values()) W.scene.remove(g); PZ.presents.clear(); if (W.plaza) W.plaza.visible = false; W.pl.jet = false; W.pl.fuel = undefined; PZ.room = null; }
function pzSend(o){ if (PZ.ws && PZ.ws.readyState === 1) PZ.ws.send(JSON.stringify(o)); }
function pzMsg(m){
  switch (m.t){
    case 'full': toast('That server is full! Pick another one', '#ff8a8a'); openPanel('servers'); return;
    case 'err': toast(m.err, '#ff8a8a', 4); showNameProblem(m.err); return;
    case 'welcome': PZ.you = m.you; PZ.slot = m.slot; PZ.room = m.room;
      fade(() => {
        leaveDuelQuiet(); W.mode = 'plaza'; W.home.visible = false; if (W.zone) W.zone.visible = false; clearRunners();
        buildPlaza(); W.plaza.visible = true; setSky(-1);
        for (const o of PZ.others.values()) W.scene.remove(o.mesh); PZ.others.clear();
        m.players.forEach(addOther); m.presents.forEach(addPresent); setMyBase();
        const s = slotPos(PZ.slot); W.pl.pos.set(s.x - Math.cos(s.a)*5, 0, s.z - Math.sin(s.a)*5); W.pl.y = 0; W.pl.vel.set(0,0,0); W.pl.face = Math.atan2(-Math.cos(s.a), -Math.sin(s.a));
        W.pl.jet = !!S.jetpack; W.pl.fuel = W.pl.fuelMax = 4;
        playMusic('music_plaza'); buildPlayer(); NET.where(); portalGlitch();
        toast('SERVER ' + m.room + '  (' + (m.players.length + 1) + '/' + m.max + ')', '#b08aff');
        showTip('plaza', 'This is the TRADING PLAZA! Everyone has a tiny base here. Walk up to a player and press PLAYER to TRADE or DUEL. ' + (S.jetpack ? 'Hold FLY to use your jetpack!' : 'Buy a JETPACK in SHOP > GEAR to fly!'));
      }); return;
    case 'add': addOther(m.p); addRecent(m.p.name); toast(m.p.name + ' joined', '#7afff0', 1.6); return;
    case 'del': { const o = PZ.others.get(m.id); if (o){ W.scene.remove(o.mesh); if (o.base) setOtherBase(o, true); PZ.others.delete(m.id); } return; }
    case 'p': { const o = PZ.others.get(m.id); if (!o) return; o.tx = m.x; o.tz = m.z; o.ty = m.y || 0; o.tf = m.f; o.a = m.a; return; }
    case 'act': { const o = PZ.others.get(m.id); if (!o) return;
      if (m.k === 'emote'){ if (m.v === 'stop'){ stopEmote(o.mesh); return; } startEmote(o.mesh, m.v); emoteSound(EMOTES.find(e => e.id === m.v), false, o.mesh.position); }
      if (m.k === 'emoji'){ showEmoji(o.mesh, m.v); if (o.mesh.position.distanceTo(W.pl.pos) < 16) emojiSound(m.v, .5); } if (m.k === 'jump') o.mesh.userData.squash = .15; return; }
    case 'look': { const o = PZ.others.get(m.p.id); if (!o) return; const pos = o.mesh.position.clone(); W.scene.remove(o.mesh); Object.assign(o.data, m.p); o.mesh = otherMesh(o.data); o.mesh.position.copy(pos); W.scene.add(o.mesh); setOtherBase(o); return; }
    case 'present': addPresent(m.g); return;
    case 'giftGone': { const g = PZ.presents.get(m.id); if (g){ W.scene.remove(g); PZ.presents.delete(m.id); } return; }
    case 'giftGot': { const g = PZ.presents.get(m.id); if (g){ W.scene.remove(g); PZ.presents.delete(m.id); } plazaGift(m.reward); return; }
    case 'shutdown': toast('This server was shut down by an admin', '#ff8a8a', 3.5); return;
  }
}
// ---------- the plaza ----------
function buildPlaza(){
  if (W.plaza) return;
  const g = new THREE.Group(); g.position.copy(PLAZA_POS); W.plaza = g; W.scene.add(g); const xmas = XMAS();
  g.add(groundPlane(130, 130, realMat('grass_ground', xmas ? 0x8ad870 : 0x6fd04a, 18, {roughness:1})));
  const stone = new THREE.Mesh(new THREE.CircleGeometry(PZ_MAX + 1, 64), realMat('cobblestone_floor_08', 0xd8ccc0, 12, {roughness:.9})); stone.rotation.x = -Math.PI/2; stone.position.y = .02; stone.receiveShadow = true; g.add(stone);
  g.add(staticGroup(s => {
    const rim = tm(0xc8bfb0, {roughness:.8}); for (let i=0;i<64;i++){ const a = i/64*6.28; const b = ms(G.box, rim); b.scale.set(1.9, .3, .6); b.position.set(Math.cos(a)*(PZ_MAX + 1), .15, Math.sin(a)*(PZ_MAX + 1)); b.rotation.y = -a + Math.PI/2; s.add(b); }
    // fountain in the middle
    const fs = realMat('rock_face', 0xd8d0c4, 2); const ring = ms(new THREE.TorusGeometry(4, .45, 10, 40), fs); ring.rotation.x = Math.PI/2; ring.position.y = .45; s.add(ring);
    const bowl = ms(new THREE.CylinderGeometry(4, 4, .3, 40), fs); bowl.position.y = .15; s.add(bowl);
    const col = ms(new THREE.CylinderGeometry(.5, .7, 2.6, 16), fs); col.position.y = 1.3; s.add(col);
    const top = ms(new THREE.CylinderGeometry(1.6, .6, .5, 24), fs); top.position.y = 2.7; s.add(top);
    const bg = ms(G.sph, tm(0xffb84a, {roughness:.4})); bg.scale.set(.9, .5, .9); bg.position.y = 3.3; s.add(bg);
    // lamps around
    for (let i=0;i<10;i++){ const a = i/10*6.28 + Math.PI/10; const x = Math.cos(a)*14, z = Math.sin(a)*14; const p = ms(new THREE.CylinderGeometry(.09, .12, 3.6, 8), tm(0x2a2a34, {metalness:.7, roughness:.4})); p.position.set(x, 1.8, z); s.add(p); }
    for (let i=0;i<8;i++){ const a = i/8*6.28 + .2; const r2 = 9.5; const bn = ms(G.box, realMat('wood_planks_dirt', 0xc8884a, 1)); bn.scale.set(2.2, .15, .6); bn.position.set(Math.cos(a)*r2, .55, Math.sin(a)*r2); bn.rotation.y = -a + Math.PI/2; s.add(bn); }
    for (let i=0;i<30;i++){ const a = Math.random()*6.28, r2 = PZ_MAX + 5 + Math.random()*16; tree(s, Math.cos(a)*r2, Math.sin(a)*r2, Math.random() < .3 ? 1 : 0); }
  }));
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.6, 40), new THREE.MeshStandardMaterial({color:0x3ab0ff, roughness:.05, metalness:.2, emissive:0x0a3a6a, transparent:true, opacity:.85})); water.rotation.x = -Math.PI/2; water.position.y = .42; g.add(water); PZ.water = water;
  for (let i=0;i<10;i++){ const a = i/10*6.28 + Math.PI/10; const l = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({color:new THREE.Color(2.2, 1.9, 1.2)})); l.scale.setScalar(.28); l.position.set(Math.cos(a)*14, 3.7, Math.sin(a)*14); g.add(l); }
  PZ.spray = []; for (let i=0;i<30;i++){ const s = sprite(SOFT, 0xbfe8ff, 0, .8); s.scale.setScalar(.3); s.userData.o = Math.random(); g.add(s); PZ.spray.push(s); }
  // LIVE DUELS board
  const board = woodSign('LIVE DUELS', '#ff5a6a', 4.4); board.position.set(0, 2.2, -8); g.add(board); PZ.board = new THREE.Vector3(PLAZA_POS.x, 0, PLAZA_POS.z - 7);
  if (xmas){ const tg = new THREE.Group(); tg.position.set(7, 0, 6); g.add(tg); tg.add(staticGroup(s => { for (let i=0;i<4;i++){ const c = ms(G.cone, tm(0x1a7a3a)); c.scale.set(2.2 - i*.45, 1.7, 2.2 - i*.45); c.position.y = 1.6 + i*1.05; s.add(c); const sn = ms(G.cone, tm(0xffffff)); sn.scale.set(1.2 - i*.25, .6, 1.2 - i*.25); sn.position.y = 2.1 + i*1.05; s.add(sn); } }));
    const pts = []; for (let i=0;i<40;i++){ const h = i/40, a = h*6.28*4; const r = (1 - h)*2 + .2; pts.push([Math.cos(a)*r, 1.2 + h*4.4, Math.sin(a)*r]); } xmasLights(tg, pts, 40, 0, true);
    xmasLights(g, [[-14, 3.4, 0], [14, 3.4, 0]], 40, 1); xmasLights(g, [[0, 3.4, -14], [0, 3.4, 14]], 40, 1); }
  // 10 tiny base spots
  PZ.bases = []; for (let i=0;i<10;i++){ const s = slotPos(i); const bg2 = new THREE.Group(); bg2.position.set(s.x - PLAZA_POS.x, 0, s.z - PLAZA_POS.z); bg2.rotation.y = -s.a - Math.PI/2; g.add(bg2); PZ.bases.push({g:bg2, items:[], used:false}); emptyLot(PZ.bases[i]); }
  shadowify(g);
}
function emptyLot(b){ while (b.g.children.length) b.g.remove(b.g.children[0]); const lot = new THREE.Mesh(new THREE.BoxGeometry(7.4, .12, 6), tm(0xb8b0a4, {roughness:.9})); lot.position.y = .06; lot.receiveShadow = true; b.g.add(lot); const sg = woodSign('EMPTY', '#ddd', 2.2); sg.position.set(0, 1.2, -2.2); sg.scale.setScalar(.7); b.g.add(sg); b.items = []; b.used = false; }
// a tiny base: deck, small shelf with your 6 best burgers, awning, name, decorations
function tinyBase(b, data){
  while (b.g.children.length) b.g.remove(b.g.children[0]); b.items = []; b.used = true;
  const C = BASE_COLS.find(c => c.id === (data.base && data.base.col)) || BASE_COLS[0];
  const g = b.g, deck = new THREE.Mesh(new THREE.BoxGeometry(7.4, .3, 6), realMat('brown_planks_05', C.deck, 1.4, {roughness:.8})); deck.position.y = .12; deck.receiveShadow = deck.castShadow = true; g.add(deck);
  g.add(staticGroup(s => { const dark = tm(new THREE.Color(C.deck).multiplyScalar(.6).getHex()); const shelf = ms(G.box, dark); shelf.scale.set(6.6, .9, 1.2); shelf.position.set(0, .7, -2.1); s.add(shelf);
    const tr = ms(G.box, tm(C.aw)); tr.scale.set(6.7, .1, 1.25); tr.position.set(0, 1.18, -2.1); s.add(tr);
    for (let i=0;i<6;i++){ const pl = ms(new THREE.CylinderGeometry(.45, .38, .06, 20), tm(0xffffff, {roughness:.3})); pl.position.set(-2.75 + i*1.1, 1.26, -2.1); s.add(pl); }
    for (const sx of [-3.4, 3.4]){ const p = ms(new THREE.CylinderGeometry(.1, .12, 3.2, 8), dark); p.position.set(sx, 1.6, -2.7); s.add(p); }
    const aw = new THREE.Mesh(new THREE.BoxGeometry(7.2, .08, 1.8), new THREE.MeshStandardMaterial({map:stripeTex(hex(C.aw), '#ffffff', 12), roughness:.85})); aw.position.set(0, 3.2, -2.4); aw.rotation.x = .3; s.add(aw); }));
  const sg = woodSign(data.name, data.owner ? '#ffe23b' : '#fff', 4, false); sg.position.set(0, 3.8, -2.2); sg.rotation.x = -.2; sg.scale.setScalar(.8); g.add(sg);
  (data.shelf || []).slice(0, 6).forEach((it, i) => { if (!BID[it.id]) return; const m = makeShelfBurger(it); m.scale.setScalar(.8); m.position.set(-2.75 + i*1.1, 1.3, -2.1); g.add(m); b.items.push(m); });
  for (const [i, d] of (data.base && data.base.decor || []).slice(0, 3).entries()) { const o = decorMesh(d); if (o){ o.position.set([-2.9, 2.9, 0][i], .27, [1.8, 1.8, 2.4][i]); g.add(o); } }
  shadowify(g);
}
function decorMesh(id){ const g = new THREE.Group();
  if (id === 'flowers'){ for (let i=0;i<3;i++){ const p = ms(new THREE.CylinderGeometry(.22, .16, .35, 12), tm(0xc8603a)); p.position.set((i-1)*.5, .17, 0); g.add(p); const f = ms(G.sph, tm([0xff5a8a,0xffd21f,0xb06aff][i])); f.scale.setScalar(.2); f.position.set((i-1)*.5, .5, 0); g.add(f); } }
  else if (id === 'lamp'){ const p = ms(new THREE.CylinderGeometry(.06, .08, 2, 8), tm(0x2a2a34, {metalness:.6})); p.position.y = 1; g.add(p); const l = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({color:new THREE.Color(2.2, 1.9, 1.1)})); l.scale.setScalar(.22); l.position.y = 2.1; g.add(l); }
  else if (id === 'flag'){ const p = ms(new THREE.CylinderGeometry(.04, .05, 2.6, 8), tm(0xdddddd, {metalness:.6})); p.position.y = 1.3; g.add(p); const f = ms(G.box, tm(0xe0263f)); f.scale.set(.9, .55, .03); f.position.set(.47, 2.3, 0); g.add(f); }
  else if (id === 'gnome'){ const b = ms(new THREE.ConeGeometry(.3, .6, 12), tm(0x2a6ad0)); b.position.y = .3; g.add(b); const h = ms(G.sph, tm(0xffd2a8)); h.scale.setScalar(.18); h.position.y = .65; g.add(h); const bd = ms(G.sph, tm(0xffffff)); bd.scale.set(.17, .14, .1); bd.position.set(0, .58, .1); g.add(bd); const hat = ms(new THREE.ConeGeometry(.2, .5, 12), tm(0xd8261a)); hat.position.y = .95; g.add(hat); const bun = buildBurger('classic', {mini:1}); bun.scale.setScalar(.25); bun.position.set(.25, .4, .2); g.add(bun); }
  else if (id === 'fountain'){ const s2 = realMat('rock_face', 0xd8d0c4, 1); const b = ms(new THREE.CylinderGeometry(.7, .8, .4, 20), s2); b.position.y = .2; g.add(b); const c = ms(new THREE.CylinderGeometry(.12, .15, .7, 10), s2); c.position.y = .6; g.add(c); const w = new THREE.Mesh(new THREE.CircleGeometry(.6, 20), tm(0x3ab0ff, {roughness:.05, emissive:0x0a3a6a})); w.rotation.x = -Math.PI/2; w.position.y = .41; g.add(w); }
  else if (id === 'neon'){ const t = canvasTex(256, 96, (x,w,h) => { x.fillStyle = '#100820'; x.fillRect(0,0,w,h); x.font = '52px LO, Arial Black'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff3af0'; x.shadowBlur = 18; x.fillStyle = '#ff9af8'; x.fillText('BURGERS', w/2, h/2); }); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .68), new THREE.MeshBasicMaterial({map:t, color:new THREE.Color(1.6,1.6,1.6)})); p.position.y = 1.3; g.add(p); const st = ms(new THREE.CylinderGeometry(.04, .04, 1, 6), tm(0x2a2a34)); st.position.y = .5; g.add(st); }
  else if (id === 'statue'){ const gold = tm(0xffc81f, {metalness:.9, roughness:.25, emissive:0x2a1a00}); const ped = ms(G.box, tm(0xe8e0d8)); ped.scale.set(.8, .6, .8); ped.position.y = .3; g.add(ped); const bb = buildBurger('goldking', {mini:1}); bb.traverse(o => { if (o.isMesh) o.material = gold; }); bb.scale.setScalar(.9); bb.position.y = .62; g.add(bb); }
  else if (id === 'xtree'){ for (let i=0;i<3;i++){ const c = ms(G.cone, tm(0x1a7a3a)); c.scale.set(.7 - i*.18, .6, .7 - i*.18); c.position.y = .5 + i*.4; g.add(c); } const st = new THREE.Mesh(new THREE.OctahedronGeometry(.13), new THREE.MeshBasicMaterial({color:new THREE.Color(2.4, 2, .4)})); st.position.y = 1.6; g.add(st); }
  else return null;
  return g; }
function setMyBase(){ const b = PZ.bases[PZ.slot]; if (b) tinyBase(b, {name:S.name, owner:isOwner(), base:myBaseData(), shelf:topShelf()}); }
function setOtherBase(o, remove){ const b = PZ.bases[o.data.slot]; if (!b) return; if (remove) emptyLot(b); else tinyBase(b, o.data); }
// ---------- other players ----------
function otherMesh(d){ const m = makeChar(d.look || {}); const tag = nameTag(d.name, {owner:d.owner, col: d.rank === 'admin' ? '#ff8a3a' : d.rank === 'mod' ? '#7afff0' : '#fff'}); tag.position.y = 2.75; m.add(tag); m.userData.tag = tag;
  if (d.title){ const tt = nameTag(d.title, {col:'#ffe23b'}); tt.scale.set(2, .5, 1); tt.position.y = 2.42; m.add(tt); m.userData.ttag = tt; }
  if (d.owner) addOwnerFx(m);
  const k = 1/CH.scale; const jet = buildJetpack(); jet.visible = false; m.userData.bones.Torso.add(jet); jet.scale.setScalar(k); m.userData.jet = jet;
  return m; }
function addOther(d){ if (PZ.others.has(d.id)) return; const mesh = otherMesh(d); mesh.position.set(d.x || PLAZA_POS.x, 0, d.z || PLAZA_POS.z); W.scene.add(mesh); const o = {data:d, mesh, tx:mesh.position.x, tz:mesh.position.z, ty:0, tf:d.f || 0, a:0}; PZ.others.set(d.id, o); setOtherBase(o); }
function buildJetpack(){ const g = new THREE.Group(); const m = tm(0xb8c4d0, {metalness:.7, roughness:.3}); for (const s of [-1,1]){ const t = ms(new THREE.CylinderGeometry(.16, .16, .7, 12), m); t.position.set(s*.2, 0, 0); g.add(t); const c = ms(new THREE.ConeGeometry(.16, .2, 12), tm(0xe0263f)); c.position.set(s*.2, .45, 0); g.add(c); const f = new THREE.Mesh(G.cone, new THREE.MeshBasicMaterial({color:new THREE.Color(2.5, 1.2, .3)})); f.scale.set(.14, .5, .14); f.rotation.x = Math.PI; f.position.set(s*.2, -.6, 0); f.name = 'flame'; g.add(f); } g.position.set(0, .1, -.38); g.rotation.x = Math.PI; return g; }
// ---------- presents (Christmas) ----------
function addPresent(gd){ if (PZ.presents.has(gd.id)) return; const g = new THREE.Group(); const box = ms(G.box, tm([0xe0263f, 0x2a6ad0, 0x3ac06a][gd.id % 3], {roughness:.4})); box.scale.set(.8, .7, .8); box.position.y = .35; g.add(box); const rb = ms(G.box, tm(0xffd21f)); rb.scale.set(.82, .72, .16); rb.position.y = .35; g.add(rb); const rb2 = rb.clone(); rb2.rotation.y = Math.PI/2; g.add(rb2);
  const glow = sprite(SOFT, 0xffe23b, 1, .7); glow.scale.setScalar(2); glow.position.y = .5; g.add(glow); g.position.set(PLAZA_POS.x + gd.x, 0, PLAZA_POS.z + gd.z); g.userData.id = gd.id; shadowify(g); W.scene.add(g); PZ.presents.set(gd.id, g); }
function plazaGift(r){ sfx('bell3', .9); sfx('boom', .35);
  if (r.k === 'coins'){ const c = Math.max(1000, ips()*60*r.mins); S.coins += c; showBig('PRESENT!', 'You got ' + fmt(c) + ' coins!', '#ffe23b'); }
  else if (r.k === 'ing'){ const xi = Object.keys(ING).filter(k => ING[k].ev === 'xmas2026'); const i = xi[Math.floor(Math.random()*xi.length)]; S.bag[i] = (S.bag[i] || 0) + r.n; showBig('PRESENT!', 'You got ' + r.n + ' ' + ING[i].n + '!', '#ff4a5a'); }
  else { const lim = B.filter(b => b.look.ev === 'xmas2026' && RORDER.indexOf(b.r) <= 3); const pick = lim[Math.floor(Math.random()*lim.length)]; const it = {id:pick.id, lv:1, mut:null, k:S.nextK++}; if (S.shelf.length < shelfCap()){ S.shelf.push(it); S.book[pick.id] = 1; refreshShelf(); popCard(it, true, 'PRESENT!'); crazy(it, 'got'); } else { S.coins += 20000; showBig('PRESENT!', 'Shelf full, 20K coins instead'); } }
  save(); updateHud(); }
// ---------- every frame ----------
function plazaBounds(v){ const dx = v.x - PLAZA_POS.x, dz = v.z - PLAZA_POS.z, d = Math.hypot(dx, dz); if (d > PZ_MAX){ v.x = PLAZA_POS.x + dx/d*PZ_MAX; v.z = PLAZA_POS.z + dz/d*PZ_MAX; } if (d < 4.6 && W.pl.y < 1.5){ v.x = PLAZA_POS.x + dx/(d || 1)*4.6; v.z = PLAZA_POS.z + dz/(d || 1)*4.6; } }
function plazaGround(v, p){ return 0; }
function myFlags(){ const p = W.pl; return (Math.hypot(p.vel.x, p.vel.z) > .6 ? 1 : 0) | (Math.hypot(p.vel.x, p.vel.z) > 3.5 ? 2 : 0) | (p.y > p.ground + .25 ? 4 : 0) | (p.carry ? 8 : 0) | (p.moon > 0 ? 16 : 0) | (p.neck > 0 ? 32 : 0) | (W.jetOn ? 64 : 0) | (p.mustardOut > 0 ? 128 : 0) | (p.stunned ? 256 : 0); }
function updatePlaza(dt){
  movePlayer(dt, plazaBounds, plazaGround);
  PZ.sendT -= dt; if (PZ.sendT <= 0){ PZ.sendT = .15; const p = W.pl, s = [p.pos.x - PLAZA_POS.x, p.pos.z - PLAZA_POS.z, p.y, p.face, myFlags()].map(v => Math.round(v*100)/100).join(','); if (s !== PZ.last){ PZ.last = s; pzSend({t:'p', x:p.pos.x - PLAZA_POS.x, z:p.pos.z - PLAZA_POS.z, y:p.y, f:p.face, a:myFlags()}); } }
  for (const o of PZ.others.values()) animOther(o, dt, PLAZA_POS);
  for (const g of PZ.presents.values()){ g.rotation.y += dt; g.children[0].position.y = .35 + Math.abs(Math.sin(T*4))*.08; if (W.pl.pos.distanceTo(g.position) < 1.6 && !g.userData.asked){ g.userData.asked = 1; pzSend({t:'gift', id:g.userData.id}); setTimeout(() => g.userData.asked = 0, 2000); } }
  if (PZ.spray) PZ.spray.forEach((s, i) => { const u = (s.userData.o + T*.6)%1, a = i*2.4; s.position.set(Math.cos(a)*u*2.4, 3.4 + Math.sin(u*Math.PI)*1.6 - u*2.6, Math.sin(a)*u*2.4); s.material.opacity = .8*(1 - u); });
  if (W.player.userData.jet) W.player.userData.jet.visible = !!W.pl.jet;
  if (W.player.userData.jet) W.player.userData.jet.children.forEach(c => { if (c.name === 'flame') c.visible = !!W.jetOn; });
}
function animOther(o, dt, origin){ const m = o.mesh, k = Math.min(1, dt*10);
  m.position.x += (origin.x + o.tx - m.position.x)*k; m.position.z += (origin.z + o.tz - m.position.z)*k; m.position.y += (o.ty - m.position.y)*k; m.rotation.y = lerpAng(m.rotation.y, o.tf, k);
  const a = o.a || 0; animChar(m, dt, {moving:!!(a & 1), run:!!(a & 2), air:!!(a & 4), carry:!!(a & 8), moonwalk:!!(a & 16) && !!(a & 1)});
  const u = m.userData; if (a & 32){ u.bones.Neck.scale.set(1, 5, 1); u.bones.Head.scale.set(1, .2, 1); }
  if (u.jet){ u.jet.visible = !!(a & 64); u.jet.children.forEach(c => { if (c.name === 'flame') c.visible = !!(a & 64); }); }
  animEmoji(m, dt); animOwnerFx(m, T); }
// press PLAYER near someone, or tap them
function plazaContext(){ let best = null, bd = 3.2; for (const o of PZ.others.values()){ const d = o.mesh.position.distanceTo(W.pl.pos); if (d < bd){ bd = d; best = o; } } if (best) return {k:'player', label:'PLAYER', fn:() => openProfile(best.data)};
  if (PZ.board && W.pl.pos.distanceTo(PZ.board) < 3.5) return {k:'live', label:'DUELS', fn:() => openPanel('live')}; return null; }
function plazaTap(x, y){ if (W.mode !== 'plaza' || UI.panel) return false; const v = new THREE.Vector3(); for (const o of PZ.others.values()){ v.copy(o.mesh.position).setY(1.4).project(W.cam); const sx = (v.x*.5+.5)*innerWidth, sy = (-v.y*.5+.5)*innerHeight; if (Math.hypot(sx - x, sy - y) < 44){ openProfile(o.data); return true; } } return false; }
function plazaBallHit(b){ for (const o of PZ.others.values()) if (b.s.position.distanceTo(o.mesh.position.clone().setY(1.3)) < .9){ showEmoji(o.mesh, 'flake'); return true; } return false; }
function openProfile(d){ openPanel('profile', d); }
PANELS.profile = (b, t, d) => {
  t.textContent = 'PLAYER'; const fr = (S.friends || []).some(f => f.toLowerCase() === d.name.toLowerCase());
  b.innerHTML = `<div class="center"><h3 class="o" style="font-size:28px;${d.owner ? 'color:#ffe23b' : ''}">${esc(d.name)}</h3>${d.owner ? '<div class="badge own">OWNER</div>' : d.rank ? `<div class="badge">${d.rank.toUpperCase()}</div>` : ''}${d.title ? `<div class="ttl">${esc(d.title)}</div>` : ''}<div class="sub">${icon('top', 'sm')} Duel wins: <b>${d.dw || 0}</b></div>
    <div class="pgrid"><button class="btn o red" id="pduel">${icon('duel')} DUEL</button><button class="btn o buy" id="ptrade">${icon('trade')} TRADE</button><button class="btn o go" id="pfr">${icon('players')} ${fr ? 'FRIENDS' : '+ FRIEND'}</button><button class="btn o" id="pblock">${icon('ban')} BLOCK</button></div></div>`;
  $('#pduel').onclick = () => { NET.hubSend({t:'req', k:'duel', to:d.name}); closePanel(); };
  $('#ptrade').onclick = () => { NET.hubSend({t:'req', k:'trade', to:d.name}); closePanel(); };
  $('#pfr').onclick = () => { if (!fr) NET.hubSend({t:'req', k:'friend', to:d.name}); closePanel(); };
  $('#pblock').onclick = () => { blockName(d.name); closePanel(); };
};
PANELS.live = (b, t) => { t.textContent = 'LIVE DUELS'; NET.hubSend({t:'live'}); const L = NET.live || [];
  b.innerHTML = (L.length ? L.map(d => `<div class="row"><div class="sw srv red">${icon('duel')}</div><div class="rt"><b>${esc(d.a)} vs ${esc(d.b)}</b><small>${icon('eye', 'sm')} ${d.w}/20 watching</small></div><button class="btn o ${d.watch ? 'buy' : 'off'}" data-w="${d.id}">${d.watch ? 'SPECTATE' : 'PRIVATE'}</button></div>`).join('') : '<div class="empty">No duels right now. Start one!</div>');
  b.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { if (x.classList.contains('off')) return toast('They turned watching OFF'); watchDuel(x.dataset.w); }); };
NET.act = (k, v) => { if (k === 'shout') return NET.shout(v); if (W.mode === 'plaza') pzSend({t:'act', k, v}); else if (W.mode === 'duel' && typeof duelAct === 'function') duelAct(k, v); };
NET.sendLook = () => { if (W.mode === 'plaza'){ pzSend({t:'look', look:S.look, base:myBaseData(), shelf:topShelf(), title:S.title || '', dw:S.dwins}); setMyBase(); } NET.setPrefs && NET.hubOK && NET.setPrefs(); };
// ---------- rules (first time you go online) ----------
function showRules(then){
  const e = document.createElement('div'); e.className = 'bigpop'; e.innerHTML = `<div class="pc rules"><div class="pt o">${icon('rules')} RULES</div><ol class="help"><li><b>No hacking or cheats</b></li><li><b>No fake [DEV] or admin names</b></li><li><b>Be cool to people</b></li></ol><div class="sub" style="color:#e0263f">Warned 3 times = kicked</div><button class="btn o go wide">I AGREE</button></div>`;
  document.body.appendChild(e); e.querySelector('button').onclick = () => { S.rulesOK = 1; save(); e.remove(); sfx('bell2', .6); then && then(); };
}
