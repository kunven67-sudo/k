// ================= COOK BURGERS: duels at the bases (Burger Bat + Freeze) =================
const DU = {on:false, proj:[], center:new THREE.Vector3()};
const DUEL_R = 6.8, DUEL_TIME = 90;
function initDuel(){
  const ring = new THREE.Mesh(new THREE.RingGeometry(DUEL_R - .25, DUEL_R + .15, 64).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0xff3a6a, transparent:true, opacity:.85}));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(DUEL_R, 64).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0xff3a6a, transparent:true, opacity:.12, depthWrite:false}));
  DU.arena = new THREE.Group(); DU.arena.add(ring, fill); ring.position.y = .06; fill.position.y = .05; DU.arena.visible = false; W.scene.add(DU.arena);
  DU.ballGeo = new THREE.IcosahedronGeometry(.32, 1);
}
function iceBlock(){ const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 1.5), new THREE.MeshToonMaterial({color:0xbff0ff, gradientMap:GM, transparent:true, opacity:.6, emissive:0x2a5a7a})); m.position.y = 1.1; const o = new THREE.Mesh(m.geometry, OLM); o.scale.setScalar(1.04); m.add(o); m.visible = false; return m; }
function fighter(mesh, isBot){ const f = {mesh, isBot, hp:3, face:0, swingT:0, swingTot:.3, swingCd:0, freezeCd:0, frozen:0, stun:0, inv:0, kb:new THREE.Vector3(), hitAt:-1, think:0, react:-1, goal:new THREE.Vector3(), vel:new THREE.Vector3()};
  f.ice = iceBlock(); mesh.add(f.ice); return f; }
// pick: botI, their burger key, my burger key, mode 'bf' (bat + freeze) or 'b' (bat only), where: 'bot' or 'me'
function startDuel(botI, theirK, myK, mode, where){
  closePanel();
  const bt = W.bots[botI], theirs = S.bots[botI].shelf.find(x => x.k === theirK), mine = S.shelf.find(x => x.k === myK);
  if (!theirs || !mine) return;
  const base = where === 'me' ? W.bases[0] : W.bases[botI + 1];
  fade(() => {
    DU.on = true; W.mode = 'duel'; DU.botI = botI; DU.mode = mode; DU.theirs = theirs; DU.mine = mine; DU.t = DUEL_TIME; DU.count = 3.2; DU.over = 0; DU.proj = [];
    DU.center.set(base.x, 0, base.z + 3.2);
    DU.arena.position.copy(DU.center); DU.arena.visible = true;
    W.pl.pos.set(DU.center.x, 0, DU.center.z + 3.5); W.pl.vel.set(0,0,0); W.pl.face = Math.PI;
    bt.p.position.set(DU.center.x, 0, DU.center.z - 3.5); bt.face = 0;
    DU.me = fighter(W.player, false); DU.me.face = Math.PI;
    if (!DU.botF || DU.botF.mesh !== bt.p){ if (DU.botF) DU.botF.mesh.remove(DU.botF.ice); }
    DU.bot = fighter(bt.p, true); DU.bot.bt = bt; DU.bot.pos = bt.p.position;
    DU.bot.skill = Math.min(.8, BOTS[botI].skill + RORDER.indexOf(BID[theirs.id].r)*.02); DU.bot.back = 0;
    DU.me.pos = W.pl.pos;
    bt.p.userData.bat.visible = true;
    playMusic('music_duel'); showDuelHud(true);
  });
}
function arenaBounds(v){ homeBounds(v); const dx = v.x - DU.center.x, dz = v.z - DU.center.z, d = Math.hypot(dx, dz); if (d > DUEL_R - .6){ v.x = DU.center.x + dx/d*(DUEL_R - .6); v.z = DU.center.z + dz/d*(DUEL_R - .6); } }
function duelSwing(f){
  if (!DU.on || DU.count > 0 || DU.over || f.swingCd > 0 || f.frozen > 0 || f.stun > 0) return;
  const o = f === DU.me ? DU.bot : DU.me;
  const dx = o.pos.x - f.pos.x, dz = o.pos.z - f.pos.z; if (Math.hypot(dx, dz) < 3.5) f.face = Math.atan2(dx, dz);
  f.swingCd = f.isBot ? .6 : .45; f.swingT = f.swingTot = .3; f.hitAt = .1;
  if (!f.isBot){ const dd = Math.hypot(dx, dz); if (dd < 3.5 && dd > 1.2) f.kb.set(dx/dd*5, 0, dz/dd*5); } // little lunge
  if (f === DU.me){ W.pl.swingT = .3; W.pl.swingTot = .3; W.pl.face = f.face; }
  sfx('paper', .45, 1.8);
}
function duelHitCheck(f){
  const o = f === DU.me ? DU.bot : DU.me;
  const dx = o.pos.x - f.pos.x, dz = o.pos.z - f.pos.z, d = Math.hypot(dx, dz);
  const dot = d > 0 ? (dx*Math.sin(f.face) + dz*Math.cos(f.face))/d : 1;
  if (d < (f.isBot ? 2.2 : 2.6) && dot > .1 && o.inv <= 0){
    if (f.isBot) f.back = .7;
    o.hp--; o.inv = .5; o.stun = .4; o.kb.set(dx/d*11, 0, dz/d*11);
    if (o.frozen > 0){ o.frozen = 0; sfx('glass2', .8); }
    sfx(Math.random() < .5 ? 'bonk' : 'bonk2', 1, 1, true); sfx('hit', .5);
    W.shake = .3; floatText('BONK!', o.pos.clone().setY(2.6), '#ffe23b', 1);
    if (navigator.vibrate) try { navigator.vibrate(f === DU.me ? 30 : 60); } catch(e){}
    if (o.hp <= 0) endDuel(o === DU.bot ? 'win' : 'lose');
    updateDuelHud();
  }
}
function duelFreeze(f){
  if (!DU.on || DU.mode !== 'bf' || DU.count > 0 || DU.over || f.freezeCd > 0 || f.frozen > 0 || f.stun > 0) return;
  const o = f === DU.me ? DU.bot : DU.me;
  let ang = f.face; const dx = o.pos.x - f.pos.x, dz = o.pos.z - f.pos.z; const toO = Math.atan2(dx, dz);
  let diff = toO - ang; while (diff > Math.PI) diff -= Math.PI*2; while (diff < -Math.PI) diff += Math.PI*2;
  if (Math.abs(diff) < 1.1) ang = toO; // aim help
  f.face = ang; if (f === DU.me) W.pl.face = ang;
  f.freezeCd = 5;
  const ball = ms(DU.ballGeo, tm(0xbff6ff, {emissive:0x3a8aaa}), 1.12); ball.position.set(f.pos.x + Math.sin(ang)*.8, 1.2, f.pos.z + Math.cos(ang)*.8); W.scene.add(ball);
  const trail = []; for (let i=0;i<6;i++){ const s = sprite(SOFT, 0xbff6ff, 1, .7 - i*.1); s.scale.setScalar(.6 - i*.07); W.scene.add(s); trail.push(s); }
  DU.proj.push({mesh:ball, trail, owner:f, dir:new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), life:1.1, hist:[]});
  sfx('glass', .6, 1.4);
  if (f === DU.me){ W.pl.swingT = .2; W.pl.swingTot = .2; }
}
function updateDuel(dt){
  const me = DU.me, bot = DU.bot;
  if (DU.count > 0){ const before = Math.ceil(DU.count); DU.count -= dt; const now = Math.ceil(DU.count); if (now !== before || !DU.cshow){ DU.cshow = 1; bigText(now > 0 ? String(now) : 'BONK!'); now > 0 ? tone(660, .15, 'square', .06) : sfx('slam', .7); } faceEachOther(); animPerson(bot.mesh, T, false); bot.mesh.rotation.y = bot.bt.face; return; }
  if (DU.over){ DU.over -= dt; animPerson(bot.mesh, T, false); if (DU.over <= 0) exitDuel(); return; }
  DU.t -= dt; if (DU.t <= 0){ endDuel('draw'); return; }
  for (const f of [me, bot]){
    f.swingCd -= dt; f.freezeCd -= dt; f.frozen -= dt; f.stun -= dt; f.inv -= dt;
    if (f.hitAt > 0){ f.hitAt -= dt; if (f.hitAt <= 0) duelHitCheck(f); }
    f.pos.x += f.kb.x*dt; f.pos.z += f.kb.z*dt; f.kb.multiplyScalar(Math.max(0, 1 - dt*7));
    f.ice.visible = f.frozen > 0; if (f.ice.visible) f.ice.scale.setScalar(1 + Math.max(0, f.frozen - 1.2)*1.5);
    // flash while hurt
    f.mesh.visible = !(f.inv > 0 && Math.floor(f.inv*20) % 2);
  }
  W.pl.frozen = me.frozen; W.pl.stun = me.stun;
  movePlayer(dt, arenaBounds); me.face = W.pl.face;
  botAI(dt);
  arenaBounds(bot.pos);
  // projectiles
  for (let i = DU.proj.length - 1; i >= 0; i--){ const p = DU.proj[i]; p.life -= dt; p.mesh.position.addScaledVector(p.dir, 14*dt); p.mesh.rotation.x += dt*10;
    p.hist.unshift(p.mesh.position.clone()); p.hist.length = 12; p.trail.forEach((s, k) => { const h = p.hist[k*2] || p.mesh.position; s.position.copy(h); });
    const o = p.owner === me ? bot : me; let hit = false;
    if (o.pos.distanceTo(new THREE.Vector3(p.mesh.position.x, 0, p.mesh.position.z)) < 1){ hit = true; o.frozen = 1.6; o.kb.set(0,0,0); sfx('glass', 1, .8, true); floatText('FROZEN!', o.pos.clone().setY(2.8), '#bff6ff', 1); W.shake = .15; }
    if (hit || p.life <= 0){ W.scene.remove(p.mesh); p.trail.forEach(s => W.scene.remove(s)); DU.proj.splice(i, 1); }
  }
  // bot visuals
  const bm = bot.mesh, u = bm.userData; bm.rotation.y = bot.face;
  const mv = bot.vel.length() > .5 && bot.frozen <= 0 && bot.stun <= 0; animPerson(bm, T, mv, 1.05);
  if (bot.swingT > 0){ bot.swingT -= dt; const k = 1 - Math.max(0, bot.swingT)/bot.swingTot; u.arms[1].rotation.x = k < .35 ? -k/.35*2.6 : -2.6 + (k - .35)/.65*3.6; } else u.arms[1].rotation.x += (-.2 - u.arms[1].rotation.x)*Math.min(1, dt*10);
  updateDuelHud();
}
function faceEachOther(){ const me = DU.me, bot = DU.bot; bot.face = Math.atan2(me.pos.x - bot.pos.x, me.pos.z - bot.pos.z); bot.bt.face = bot.face; W.pl.face = Math.atan2(bot.pos.x - me.pos.x, bot.pos.z - me.pos.z); }
function botAI(dt){
  const b = DU.bot, m = DU.me, sk = b.skill;
  if (b.frozen > 0 || b.stun > 0){ b.vel.set(0,0,0); return; }
  const dx = m.pos.x - b.pos.x, dz = m.pos.z - b.pos.z, d = Math.hypot(dx, dz);
  b.think -= dt; b.back -= dt;
  if (b.think <= 0){
    b.think = .5 - sk*.25 + Math.random()*.2;
    const incoming = DU.proj.find(p => p.owner === m && p.mesh.position.distanceTo(b.pos) < 6);
    if (incoming && Math.random() < sk*.7){ const side = Math.random() < .5 ? 1 : -1; b.goal.set(b.pos.x + incoming.dir.z*side*3, 0, b.pos.z - incoming.dir.x*side*3); b.think = .35; }
    else if (b.back > 0) b.goal.set(b.pos.x - dx/d*3, 0, b.pos.z - dz/d*3); // back off after a hit
    else if (m.frozen > 0) b.goal.set(m.pos.x - dx/d*1.2, 0, m.pos.z - dz/d*1.2); // rush a frozen player
    else if (d > 1.8){ const s = Math.sin(T*1.7)*(1 - sk*.5); b.goal.set(m.pos.x - dz/d*s*2, 0, m.pos.z + dx/d*s*2); }
    else { const s = Math.random() < .5 ? 1 : -1; b.goal.set(b.pos.x - dz/d*s*1.5 - dx/d*.6, 0, b.pos.z + dx/d*s*1.5 - dz/d*.6); }
    if (DU.mode === 'bf' && b.freezeCd <= 0 && d > 3 && d < 9 && Math.random() < .2 + sk*.35) duelFreeze(b);
  }
  const gx = b.goal.x - b.pos.x, gz = b.goal.z - b.pos.z, gd = Math.hypot(gx, gz);
  const spd = 5.2*(.85 + sk*.25);
  if (gd > .2){ b.vel.set(gx/gd*spd, 0, gz/gd*spd); } else b.vel.multiplyScalar(.8);
  b.pos.x += b.vel.x*dt; b.pos.z += b.vel.z*dt;
  b.face = lerpAng(b.face, Math.atan2(dx, dz), Math.min(1, dt*10));
  // swing when close (reaction time depends on skill)
  if (d < 2.0 && b.swingCd <= 0 && m.inv <= 0 && b.back <= 0){ if (b.react < 0) b.react = .5 - sk*.3 + Math.random()*.2; b.react -= dt; if (b.react <= 0){ b.react = -1; duelSwing(b); } } else b.react = -1;
}
function endDuel(res){
  if (DU.over) return;
  DU.over = 3.2; const nm = BOTS[DU.botI].name;
  const bs = S.bots[DU.botI].shelf;
  if (res === 'win'){
    const i = bs.indexOf(DU.theirs); if (i >= 0) bs.splice(i, 1);
    const it = {...DU.theirs, k:S.nextK++}; S.shelf.push(it); S.book[it.id] = 1; S.wins++;
    if (S.shelf.length > 18){ S.shelf.sort((a,b) => burgerInc(b) - burgerInc(a)); const sold = S.shelf.pop(); S.coins += burgerInc(sold)*30; }
    bigText('YOU WIN!', '#5aff6a'); setTimeout(() => toast('You took ' + BID[it.id].n + ' from ' + nm + '!', '#5aff6a'), 600);
    sfx('bell3', 1); setTimeout(() => sfx('bell2', 1), 250); setTimeout(() => sfx('boom', .4), 500);
    refreshBotShelf(DU.botI); refreshShelf(it.k);
  } else if (res === 'lose'){
    const i = S.shelf.indexOf(DU.mine); if (i >= 0) S.shelf.splice(i, 1);
    bs.push({...DU.mine, k:9000 + Math.floor(Math.random()*1e6)}); S.losses++;
    bigText('YOU LOST', '#ff5a5a'); setTimeout(() => toast(nm + ' took your ' + BID[DU.mine.id].n, '#ff8a8a'), 600);
    sfx('slam', .8); refreshBotShelf(DU.botI); refreshShelf();
  } else { bigText("TIME'S UP", '#fff'); setTimeout(() => toast('Draw! Nobody loses a burger'), 600); sfx('bonk2', .6); }
  save();
}
function exitDuel(){
  DU.on = false; DU.arena.visible = false; W.mode = 'home';
  for (const f of [DU.me, DU.bot]){ f.mesh.remove(f.ice); f.mesh.visible = true; }
  DU.proj.forEach(p => { W.scene.remove(p.mesh); p.trail.forEach(s => W.scene.remove(s)); }); DU.proj = [];
  DU.bot.bt.p.userData.bat.visible = false; DU.bot.bt.t = 0; W.pl.frozen = 0; W.pl.stun = 0;
  showDuelHud(false); playMusic('music_home'); updateHud();
}
// a bot walks up and wants your burger
function botChallenge(){
  const i = Math.floor(Math.random()*BOTS.length); const bs = S.bots[i].shelf; if (!bs.length) return;
  const mine = [...S.shelf].filter(x => x.id !== 'eternal').sort((a,b) => burgerInc(b) - burgerInc(a))[0]; if (!mine) return;
  const v = burgerInc(mine); const theirs = [...bs].sort((a,b) => Math.abs(Math.log(burgerInc(a)/v)) - Math.abs(Math.log(burgerInc(b)/v)))[0];
  const mode = Math.random() < .5 ? 'bf' : 'b';
  showChallenge(i, theirs, mine, mode);
}
