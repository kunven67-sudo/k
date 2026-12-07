// ================= COOK BURGERS: online duels (steal their burger from their base, first to 3 points) =================
const DUO = {ws:null, id:null, side:0, opp:'', phase:'', mode:'b', bets:[null, null], score:[0, 0], carry:[-1, -1], watch:false, metas:[null, null], left:0, live:false, watchers:0, reconnectUntil:0, sendT:0, proj:[]};
const DX = 14;                          // bases at x -14 (side 0) and +14 (side 1)
const COVER = [[0, 0, 1.6], [-6, 4.5, 1.1], [6, -4.5, 1.1], [-6, -4.5, 1.1], [6, 4.5, 1.1], [0, 6.5, 1], [0, -6.5, 1]]; // crates / hedges
setInterval(() => { if (DUO.ws && DUO.ws.readyState === 1) DUO.ws.send('ping'); }, 20000);
function duelUrl(extra){ return NET.ws('/ws/duel?id=' + DUO.id + '&tok=' + S.token + '&name=' + encodeURIComponent(S.name) + '&allow=' + (S.settings.watch === false ? 0 : 1) + (extra || '')); }
function joinDuel(id, opp){
  closePanel(); Object.assign(DUO, {id, opp, watch:false, phase:'wait', score:[0, 0], carry:[-1, -1], bets:[null, null], watchers:0, over:false, names:null});
  fade(() => { plazaLeave(); duelClear(); enterArena(); duelConnect(); toast('Duel with ' + opp + '!', '#ff5a6a'); });
}
function watchDuel(id){
  closePanel(); Object.assign(DUO, {id, opp:'', watch:true, phase:'watch', score:[0, 0], carry:[-1, -1], bets:[null, null], over:false, names:null});
  fade(() => { plazaLeave(); duelClear(); enterArena(); duelConnect('&watch=1'); });
}
function duelConnect(extra){
  if (DUO.ws){ try { DUO.ws.onclose = null; DUO.ws.close(); } catch(e){} }
  const ws = new WebSocket(duelUrl(extra)); DUO.ws = ws;
  ws.onopen = () => { if (!DUO.watch) ws.send(JSON.stringify({t:'look', look:S.look, title:S.title || ''})); };
  ws.onmessage = e => { if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch(er){ return; } duelMsg(m); };
  ws.onclose = () => { if (DUO.ws !== ws) return; DUO.ws = null;
    // internet off during the fight: 30 seconds to come back (auto rejoin)
    if (!DUO.watch && DUO.phase === 'play' && !DUO.over){ if (!DUO.reconnectUntil) DUO.reconnectUntil = Date.now() + 30000; if (Date.now() < DUO.reconnectUntil){ showReconnect(); setTimeout(() => { if (!DUO.ws && W.mode === 'duel') duelConnect(); }, 2000); return; } loseLeftDuel(); duelLeave(); goHome(); return; }
    if (W.mode === 'duel' && !DUO.over){ toast('Duel closed', '#ff8a8a'); duelLeave(); goHome(); } };
}
function dSend(o){ if (DUO.ws && DUO.ws.readyState === 1) DUO.ws.send(JSON.stringify(o)); }
function duelClear(){ DUO.metas.forEach(m => m && W.scene.remove(m)); DUO.metas = [null, null]; DUO.proj.forEach(p => p.parts.forEach(s => W.scene.remove(s))); DUO.proj = []; if (W.player && W.player.userData.carried){ W.player.remove(W.player.userData.carried); W.player.userData.carried = null; } }
function duelLeave(){ if (DUO.ws){ const w = DUO.ws; DUO.ws = null; try { w.close(); } catch(e){} } duelClear(); if (W.arena) W.arena.visible = false; showDuelHud(false); hideReconnect(); W.pl.carry = false; W.pl.frozen = 0; W.pl.stun = 0; DUO.phase = ''; if (W.player) W.player.visible = true; const o = $('#duelover'); if (o) o.remove(); }
function leaveDuelQuiet(){ if (W.mode === 'duel') duelLeave(); }
function duelAct(k, v){ if (DUO.watch) return; dSend({t:'act', k, v}); }
// you closed the app or lost internet for too long in a fight = you lose your bet
function loseLeftDuel(){ const b = S.duelBet; if (!b) return; const i = S.shelf.findIndex(x => x.k === b.k); if (i >= 0){ S.shelf.splice(i, 1); refreshShelf(); } S.dlosses++; S.duelBet = null; save(); showBig('YOU LEFT THE DUEL', 'You lost your bet burger', '#ff5a5a'); }
// ---------- messages ----------
function duelMsg(m){
  switch (m.t){
    case 'hello': DUO.side = m.side; hideReconnect(); return;
    case 'end': if (DUO.over) return; toast(m.why, '#ff8a8a', 3.5); duelLeave(); goHome(); return;
    case 'setup': DUO.phase = 'setup'; DUO.mode = m.mode; DUO.setup = m; DUO.opp = m.opp || DUO.opp; { const o = $('#duelover'); if (o) o.remove(); } DUO.over = false; openPanel('dsetup');
      showTip('duel', 'DUEL: pick the mode and put up 1 burger, then both press ACCEPT. In the fight: run to their base, GRAB their burger and bring it to YOUR base = 1 point. Hit them with the bat and they drop it. First to 3 wins their burger!'); return;
    case 'look': if (m.side !== DUO.side || DUO.watch) makeDuelist(m.side, m.look, m.name, m.title); return;
    case 'start': case 'resume': case 'watchStart':
      DUO.phase = 'play'; DUO.mode = m.mode; DUO.bets = m.bets; DUO.names = m.names; DUO.score = m.score || [0, 0]; DUO.carry = m.carry || [-1, -1]; DUO.reconnectUntil = 0; hideReconnect();
      if (UI.panel === 'dsetup'){ UI.onClose = null; closePanel(); }
      if (!DUO.watch){ S.duelBet = {k:DUO.bets[DUO.side].k, id:DUO.id}; save(); DUO.opp = m.names[1 - DUO.side] || DUO.opp; }
      if (m.looks) m.looks.forEach((lk, i) => { if (lk && (i !== DUO.side || DUO.watch)) makeDuelist(i, lk, m.names[i], (m.titles || [])[i]); });
      [0, 1].forEach(i => { if ((i !== DUO.side || DUO.watch) && !DUO.metas[i]) makeDuelist(i, {}, m.names[i]); });
      if (m.pos) m.pos.forEach((p, i) => { if (p && DUO.metas[i]){ const n = DUO.metas[i].userData.net; n.tx = p.x; n.tz = p.z; } });
      setPedestals(); showDuelHud(true); playMusic('music_duel');
      if (m.t === 'start'){ placeForRound(); bigText('FIGHT!', '#ff5a6a'); }
      if (m.t === 'watchStart'){ DUO.left = m.left; DUO.live = true; toast('Watching ' + m.names.join(' vs '), '#7afff0'); }
      if (m.t === 'resume'){ DUO.live = !!m.live; toast('Back in the duel!', '#5aff6a'); }
      return;
    case 'round': DUO.live = false; DUO.score = m.score; DUO.carry = [-1, -1]; setPedestals(); if (!m.resume) placeForRound(); DUO.left = m.time; DUO.count = m.face ? 6.9 : 3.4; if (m.face) duelFaceoff(() => { if (DUO.phase === 'play' && !DUO.live){ bigText('ROUND 1', '#fff'); sfx('bell2', .6); } }); else { bigText(m.resume ? 'BACK!' : 'ROUND ' + m.n, '#fff'); sfx('bell2', .6); } updateDuelHud(); return;
    case 'go': DUO.live = true; DUO.left = m.time; DUO.count = 0; bigText('GO!', '#5aff6a'); sfx('slam', .6); return;
    case 'pause': DUO.live = false; return;
    case 'p': { const side = m.side !== undefined ? m.side : 1 - DUO.side, o = DUO.metas[side]; if (!o) return; const n = o.userData.net; n.tx = m.x; n.tz = m.z; n.ty = m.y || 0; n.tf = m.f; n.a = m.a; return; }
    case 'carry': DUO.carry = m.carry; setPedestals(); sfx(m.who === DUO.side ? 'bell1' : 'bonk2', .7); if (!DUO.watch) toast(m.who === DUO.side ? 'GOT IT! Run to YOUR base!' : (DUO.opp || 'They') + ' took your burger! Stop them!', m.who === DUO.side ? '#5aff6a' : '#ff8a8a'); return;
    case 'swing': { const g = m.side === DUO.side && !DUO.watch ? null : DUO.metas[m.side]; if (g) playShot(g, 'SwordSlash', 1.7); sfx('paper', .4, 1.8); if (m.side === DUO.side && !DUO.watch) playShot(W.player, 'SwordSlash', 1.7); return; }
    case 'hit': { DUO.carry = m.carry; setPedestals(); const g = m.to === DUO.side && !DUO.watch ? W.player : DUO.metas[m.to]; if (g){ playShot(g, 'RecieveHit', 1.3); floatText('BONK!', g.position.clone().setY(2.7), '#ffe23b', 1); }
      sfx(Math.random() < .5 ? 'bonk' : 'bonk2', 1, 1, true); sfx('hit', .5); W.shake = .25;
      if (m.to === DUO.side && !DUO.watch){ W.pl.stun = .5; W.pl.vel.set(m.kx*12, 0, m.kz*12); if (navigator.vibrate) try { navigator.vibrate(60); } catch(e){} if (m.drop !== undefined) toast('You dropped it!', '#ff8a8a'); } return; }
    case 'squirt': spawnMustard(m); return;
    case 'mustard': { DUO.carry = m.carry; setPedestals(); const g = m.to === DUO.side && !DUO.watch ? W.player : DUO.metas[m.to]; if (g){ goo(g, m.dur); floatText('MUSTARD!', g.position.clone().setY(2.8), '#ffd21f', 1); } sfx('splash', 1); if (m.to === DUO.side && !DUO.watch) W.pl.frozen = m.dur; return; }
    case 'point': { DUO.score = m.score; DUO.live = false; DUO.carry = [-1, -1]; setPedestals(); updateDuelHud(); const mine = m.who === DUO.side && !DUO.watch; bigText(DUO.watch ? ((DUO.names || [])[m.who] + ' SCORES!') : mine ? 'POINT!' : 'THEY SCORED', mine ? '#5aff6a' : '#ff8a8a'); sfx(mine ? 'bell3' : 'slam', .9); return; }
    case 'timeup': bigText("TIME'S UP", '#fff'); sfx('bonk2', .6); return;
    case 'watchers': DUO.watchers = m.n; updateDuelHud(); return;
    case 'oppAway': toast((DUO.opp || 'They') + ' lost internet. ' + m.secs + 's to come back or they lose!', '#ffe23b', 5); return;
    case 'oppBack': toast((DUO.opp || 'They') + ' is back!', '#7afff0'); return;
    case 'over': duelOver(m); return;
    case 'remAsk': { toast(m.name + ' wants a REMATCH!', '#5aff6a', 3); const rb = $('#drem'); if (rb) rb.classList.add('pulse'); return; }
    case 'remNo': toast(m.why, '#ff8a8a'); return;
  }
}
function duelOver(m){
  DUO.over = true; DUO.phase = 'over'; DUO.live = false; W.pl.carry = false;
  if (DUO.watch){ bigText(((DUO.names || [])[m.winner] || '?') + ' WINS!', '#ffe23b'); setTimeout(() => { duelLeave(); goHome(); }, 3500); return; }
  const won = m.winner === DUO.side, mine = m.bets[DUO.side], theirs = m.bets[1 - DUO.side];
  if (won){ questAdd('duel', 1); const it = {id:theirs.id, lv:theirs.lv || 1, mut:theirs.mut || null, k:S.nextK++}; if (BID[it.id] && it.id !== 'ownerb'){ S.shelf.push(it); S.book[it.id] = 1; } S.dwins++; crazy(it, 'won');
    sfx('bell3', 1); setTimeout(() => sfx('boom', .5), 300); }
  else { const i = S.shelf.findIndex(x => x.k === mine.k); if (i >= 0) S.shelf.splice(i, 1); S.dlosses++; sfx('slam', .8); }
  S.duelBet = null; refreshShelf(); save(); NET.reportSoon(); addRecent(DUO.opp);
  const show = won ? theirs : mine, left = m.why === 'gave up' || m.why === 'left';
  const e = document.createElement('div'); e.id = 'duelover'; e.className = 'bigpop';
  e.innerHTML = `<div class="pc"><div class="pt o" style="color:${won ? '#5aff6a' : '#ff5a5a'}">${won ? 'YOU WIN!' : 'YOU LOST'}</div><div class="sub">${left ? (won ? esc(DUO.opp) + ' left the duel' : 'You left the duel') : m.score[DUO.side] + ' - ' + m.score[1 - DUO.side]}</div>${thumb('b', show.id, show.mut, 'bigth')}<div class="sub">${won ? 'You took their ' + esc(BID[theirs.id].n) + '!' : esc(DUO.opp) + ' took your ' + esc(BID[mine.id].n)}</div>
    ${won && S.emotes.takel ? '<button class="btn o go" id="dl">TAKE THE L</button> ' : ''}${left ? '' : '<button class="btn o buy" id="drem">REMATCH</button> '}<button class="btn o" id="dhome">BACK TO SINGLE PLAYER</button></div>`;
  e.style.display = 'none'; document.body.appendChild(e); duelEndCut(won, () => { if (e.isConnected) e.style.display = ''; });  // winner pose / loser slump first
  if ($('#dl')) $('#dl').onclick = () => { e.style.display = 'none'; doEmote('takel'); setTimeout(() => e.style.display = '', 4500); };
  if ($('#drem')) $('#drem').onclick = () => { dSend({t:'rematch'}); $('#drem').textContent = 'WAITING...'; $('#drem').classList.add('off'); };
  $('#dhome').onclick = () => { e.remove(); duelLeave(); goHome(); };
}
// ---------- setup screen (mode + bets + ACCEPT with the 2 second rule) ----------
PANELS.dsetup = (b, t) => {
  const m = DUO.setup; if (!m) return; t.textContent = 'DUEL VS ' + String(m.opp || DUO.opp).toUpperCase();
  UI.onClose = () => { if (DUO.phase === 'setup') dSend({t:'decline'}); };
  const mineOK = S.shelf.filter(x => x.id !== 'ownerb' && x.id !== 'eternal');
  const cell = (it, attr, sel) => { const bb = BID[it.id]; if (!bb) return ''; const M = it.mut && mutOf(it.mut); return `<div class="cell ${sel ? 'sel' : ''}" ${attr || ''} style="border-color:${RAR[bb.r].col}">${thumb('b', it.id, it.mut)}<b>${esc(bb.n)}</b><small>Lv ${it.lv}${M ? ` <i style="color:${M.col}">${M.n}</i>` : ''}</small></div>`; };
  b.innerHTML = `<div class="sub">Private 2 player server. Both pick, both ACCEPT. DECLINE = both go back to single player.</div><div class="modes"><button class="${m.mode === 'b' ? 'on' : ''}" data-m="b"><b>BAT ONLY</b><small>Just the Burger Bat</small></button><button class="${m.mode === 'bm' ? 'on' : ''}" data-m="bm"><b>BAT + MUSTARD</b><small>Mustard bottle: hit = can't move for a few seconds</small></button></div>
    <div class="vs">${m.myBet ? thumb('b', m.myBet.id, m.myBet.mut, 'bigth') : '<div class="qth o">?</div>'}<b class="o">VS</b>${m.theirBet ? thumb('b', m.theirBet.id, m.theirBet.mut, 'bigth') : '<div class="qth o">?</div>'}</div>
    <div class="sub center">${m.acc.me ? '<b style="color:#2ac04a">YOU ACCEPTED</b> ' : ''}${m.acc.them ? '<b style="color:#2ac04a">THEY ACCEPTED</b>' : ''}</div>
    <div class="bar"><button class="btn o red" id="ddec">DECLINE</button><button class="btn o go ${m.wait > 0 || !m.myBet || m.acc.me ? 'off' : ''}" id="dacc">${m.acc.me ? 'WAITING...' : !m.myBet ? 'PICK A BURGER' : m.wait > 0 ? 'WAIT' : 'ACCEPT'}</button></div>
    <h3 class="o">PUT UP 1 BURGER</h3><div class="grid">${mineOK.map(it => cell(it, `data-bet="${it.k}"`, m.myBet && m.myBet.k === it.k)).join('') || '<div class="empty">You need a burger first!</div>'}</div>`;
  b.querySelectorAll('[data-m]').forEach(x => x.onclick = () => { sfx('click', .5); dSend({t:'mode', m:x.dataset.m}); });
  b.querySelectorAll('[data-bet]').forEach(x => x.onclick = () => { const it = S.shelf.find(q => q.k === +x.dataset.bet); sfx('click', .5); dSend({t:'bet', item:{id:it.id, lv:it.lv, mut:it.mut, k:it.k}}); });
  $('#ddec').onclick = () => { UI.onClose = null; dSend({t:'decline'}); closePanel(); };
  $('#dacc').onclick = () => { if ($('#dacc').classList.contains('off')) return; sfx('bell1', .6); dSend({t:'accept'}); };
  clearInterval(UI.dsT); if (m.wait > 0){ const until = Date.now() + m.wait; UI.dsT = setInterval(() => { const x = $('#dacc'); if (!x){ clearInterval(UI.dsT); return; } const left = Math.ceil((until - Date.now())/1000); if (left <= 0){ clearInterval(UI.dsT); if (m.myBet && !m.acc.me){ x.classList.remove('off'); x.textContent = 'ACCEPT'; } } else x.textContent = 'WAIT ' + left; }, 100); }
};
// ---------- the arena ----------
function enterArena(){ W.mode = 'duel'; W.home.visible = false; if (W.zone) W.zone.visible = false; if (W.plaza) W.plaza.visible = false; clearRunners(); buildArena(); W.arena.visible = true; setSky(-1); buildPlayer(); placeForRound(); NET.where(); updateAdminBtn(); }
function buildArena(){
  if (W.arena) return; const g = new THREE.Group(); g.position.copy(DUEL_POS); W.arena = g; W.scene.add(g);
  g.add(groundPlane(90, 60, realMat('leafy_grass', 0x7ad850, 12, {roughness:1})));
  const field = new THREE.Mesh(new THREE.PlaneGeometry(38, 22), realMat('grass_ground', 0x5ac83a, 6, {roughness:1})); field.rotation.x = -Math.PI/2; field.position.y = .02; field.receiveShadow = true; g.add(field);
  const line = (w, d, x, z) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.8})); l.rotation.x = -Math.PI/2; l.position.set(x, .03, z); g.add(l); };
  line(38, .2, 0, -11); line(38, .2, 0, 11); line(.2, 22, -19, 0); line(.2, 22, 19, 0); line(.2, 22, 0, 0);
  const mid = new THREE.Mesh(new THREE.RingGeometry(2.8, 3, 40).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.8})); mid.position.y = .03; g.add(mid);
  g.add(staticGroup(s => {
    for (const [x, z, r] of COVER){ if (r > 1.4){ for (let i=0;i<2;i++) for (let j=0;j<2;j++){ const c = ms(G.box, realMat('wood_planks_dirt', 0xc8904a, 1)); c.scale.setScalar(1.15); c.position.set(x - .6 + i*1.2, .58, z - .6 + j*1.2); s.add(c); } const c2 = ms(G.box, realMat('wood_planks_dirt', 0xc8904a, 1)); c2.scale.setScalar(1.1); c2.position.set(x, 1.7, z); c2.rotation.y = .4; s.add(c2); }
      else { for (let i=0;i<4;i++){ const b = ms(new THREE.IcosahedronGeometry(1, 1), tm(0x3aa83a, {roughness:.85, flatShading:true})); b.scale.setScalar(.65); b.position.set(x + Math.cos(i*1.57)*.45, .55, z + Math.sin(i*1.57)*.45); s.add(b); } } }
    const fw = tm(0xfff6e6, {roughness:.7}); for (let x = -20; x <= 20; x += 2.5) for (const z of [-12, 12]){ const p = ms(G.box, fw); p.scale.set(.22, 1.1, .22); p.position.set(x, .55, z); s.add(p); }
    for (let z = -12; z <= 12; z += 2.5) for (const x of [-20, 20]){ const p = ms(G.box, fw); p.scale.set(.22, 1.1, .22); p.position.set(x, .55, z); s.add(p); }
    for (const z of [-12, 12]){ const r = ms(G.box, fw); r.scale.set(40, .12, .1); r.position.set(0, .8, z); s.add(r); } for (const x of [-20, 20]){ const r = ms(G.box, fw); r.scale.set(.1, .12, 24); r.position.set(x, .8, 0); s.add(r); }
    for (let k=0;k<3;k++){ const b = ms(G.box, realMat('wood_planks_dirt', 0x9a6a3a, 2)); b.scale.set(30, .5, 1.4); b.position.set(0, .25 + k*.5, -14 - k*1.4); s.add(b); }
    for (let i=0;i<20;i++) tree(s, (Math.random()-.5)*80, Math.random() < .5 ? -22 - Math.random()*8 : 18 + Math.random()*8, 0);
  }));
  DUO.peds = [0, 1].map(side => { const pg = new THREE.Group(); pg.position.set(side ? DX : -DX, 0, 0); g.add(pg); const col = side ? 0xe0263f : 0x2a6ad0;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.5, .2, 40), tm(col, {roughness:.5})); pad.position.y = .1; pad.receiveShadow = true; pg.add(pad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.45, 48).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(2.2)})); ring.position.y = .22; pg.add(ring);
    const ped = ms(new THREE.CylinderGeometry(.6, .8, 1.1, 20), realMat('rock_face', 0xd8d0c4, 1)); ped.position.y = .75; pg.add(ped);
    const fl = new THREE.Group(); fl.position.set(0, 0, -1.8); pg.add(fl); const pole = ms(new THREE.CylinderGeometry(.06, .06, 3.4, 8), tm(0xdddddd, {metalness:.6})); pole.position.y = 1.7; fl.add(pole); const flag = ms(G.box, tm(col)); flag.scale.set(1.1, .7, .04); flag.position.set(.58, 3, 0); fl.add(flag);
    const holder = new THREE.Group(); holder.position.y = 1.55; pg.add(holder); shadowify(pg); return {g:pg, holder, item:null}; });
  shadowify(g);
}
function setPedestals(){ if (!DUO.peds) return;
  [0, 1].forEach(side => { const P = DUO.peds[side], bet = DUO.bets[side]; while (P.holder.children.length) P.holder.remove(P.holder.children[0]); P.item = null; if (bet && BID[bet.id] && DUO.carry[side] < 0){ const m = buildBurger(bet.id, {mut:bet.mut, level:bet.lv}); P.holder.add(m); P.item = m; } });
  // burgers being carried ride on the carrier's head
  [W.player, ...DUO.metas].forEach(c => { if (c && c.userData.carried){ c.remove(c.userData.carried); c.userData.carried = null; } });
  [0, 1].forEach(side => { const who = DUO.carry[side]; if (who < 0 || !DUO.bets[side]) return; const g = who === DUO.side && !DUO.watch ? W.player : DUO.metas[who]; if (!g) return; const m = buildBurger(DUO.bets[side].id, {mut:DUO.bets[side].mut}); m.scale.setScalar(.8); m.position.y = 2.55; g.add(m); g.userData.carried = m; });
  W.pl.carry = !DUO.watch && DUO.carry[1 - DUO.side] === DUO.side;
}
function makeDuelist(side, look, name, title){ if (DUO.metas[side]) W.scene.remove(DUO.metas[side]); const m = otherMesh({name: name || '?', look: look || {}, title}); m.userData.net = {tx:side ? DX - 3 : -DX + 3, tz:0, ty:0, tf:side ? -Math.PI/2 : Math.PI/2, a:0, mesh:m}; m.position.set(DUEL_POS.x + m.userData.net.tx, 0, DUEL_POS.z);
  const k = 1/CH.scale, bat = buildBat(); bat.scale.setScalar(k); bat.rotation.set(Math.PI/2, 0, 0); m.userData.hand.add(bat); W.scene.add(m); DUO.metas[side] = m; setPedestals(); }
function placeForRound(){ const s = DUO.watch ? 0 : DUO.side; W.pl.pos.set(DUEL_POS.x + (s ? DX - 3 : -DX + 3), 0, DUEL_POS.z); W.pl.vel.set(0, 0, 0); W.pl.y = 0; W.pl.face = s ? -Math.PI/2 : Math.PI/2; W.pl.frozen = 0; W.pl.stun = 0; }
function arenaBounds(v, p){ const lx = v.x - DUEL_POS.x, lz = v.z - DUEL_POS.z; v.x = DUEL_POS.x + Math.max(-19.3, Math.min(19.3, lx)); v.z = DUEL_POS.z + Math.max(-11.3, Math.min(11.3, lz));
  for (const [cx, cz, r] of COVER){ const dx = v.x - DUEL_POS.x - cx, dz = v.z - DUEL_POS.z - cz, d = Math.hypot(dx, dz), R = r + .55; if (d < R && d > 0 && (!p || p.y < (r > 1.4 ? 2.2 : 1.1))){ v.x = DUEL_POS.x + cx + dx/d*R; v.z = DUEL_POS.z + cz + dz/d*R; } } }
function duelGround(v, p){ for (const [cx, cz, r] of COVER){ if (r > 1.4 && Math.hypot(v.x - DUEL_POS.x - cx, v.z - DUEL_POS.z - cz) < r + .3 && p.y > 1.6) return 2.25; } return 0; }
// ---------- controls ----------
function duelContext(){ if (DUO.watch || DUO.phase !== 'play') return null; const p = W.pl.pos, enemy = 1 - DUO.side, bx = DUEL_POS.x + (enemy ? DX : -DX);
  if (DUO.live && DUO.carry[enemy] < 0 && Math.hypot(p.x - bx, p.z - DUEL_POS.z) < 2.6) return {k:'grab', label:'GRAB', fn:() => { dSend({t:'p', x:p.x - DUEL_POS.x, z:p.z - DUEL_POS.z, y:W.pl.y, f:W.pl.face, a:myFlags()}); dSend({t:'grab'}); playShot(W.player, 'PickUp', 2); }};
  return {k:'bat', label:'BONK', fn:duelSwing}; }
function duelSwing(){ if (!DUO.live || W.pl.stun > 0 || W.pl.frozen > 0 || W.pl.swingT > 0) return; W.pl.swingT = .42; const o = DUO.metas[1 - DUO.side];
  if (o){ const dx = o.position.x - W.pl.pos.x, dz = o.position.z - W.pl.pos.z; if (Math.hypot(dx, dz) < 3.5) W.pl.face = Math.atan2(dx, dz); }
  dSend({t:'p', x:W.pl.pos.x - DUEL_POS.x, z:W.pl.pos.z - DUEL_POS.z, y:W.pl.y, f:W.pl.face, a:myFlags()}); dSend({t:'swing'}); }
function duelSecond(){ if (DUO.mode !== 'bm' || !DUO.live || W.pl.stun > 0 || W.pl.frozen > 0) return; if ((DUO.sqCd || 0) > T){ toast('Mustard refilling...', '#ffd21f', 1); return; } DUO.sqCd = T + 3.5;
  const o = DUO.metas[1 - DUO.side]; if (o){ const dx = o.position.x - W.pl.pos.x, dz = o.position.z - W.pl.pos.z, want = Math.atan2(dx, dz); let d = want - W.pl.face; while (d > Math.PI) d -= Math.PI*2; while (d < -Math.PI) d += Math.PI*2; if (Math.abs(d) < 1.1) W.pl.face = want; }
  W.pl.mustardOut = .6; dSend({t:'p', x:W.pl.pos.x - DUEL_POS.x, z:W.pl.pos.z - DUEL_POS.z, y:W.pl.y, f:W.pl.face, a:myFlags()}); dSend({t:'squirt', d:W.pl.face}); }
function spawnMustard(m){ const start = new THREE.Vector3(DUEL_POS.x + m.x + Math.sin(m.d)*.8, 1.3, DUEL_POS.z + m.z + Math.cos(m.d)*.8); const parts = [];
  for (let i=0;i<10;i++){ const s = new THREE.Mesh(G.sph, tm(0xffd21f, {roughness:.2, emissive:0x5a4400})); s.scale.setScalar(.2 - i*.012); s.position.copy(start); W.scene.add(s); parts.push(s); }
  DUO.proj.push({parts, pos:start.clone(), dir:new THREE.Vector3(Math.sin(m.d), 0, Math.cos(m.d)), life:1.1, hist:[]}); sfx('splash', .7, 1.5);
  const g = m.by === DUO.side && !DUO.watch ? W.player : DUO.metas[m.by]; if (g) playShot(g, 'Shoot_OneHanded', 1.6); }
function goo(g, dur){ const blob = new THREE.Mesh(new THREE.SphereGeometry(.75, 16, 10), new THREE.MeshStandardMaterial({color:0xffd21f, roughness:.15, transparent:true, opacity:.8})); blob.scale.set(1, 1.7, 1); blob.position.y = 1.1; g.add(blob); setTimeout(() => g.remove(blob), dur*1000); }
// ---------- every frame ----------
function updateOnlineDuel(dt){
  if (!DUO.watch && DUO.phase === 'play'){ if (!DUO.live){ IN.x = 0; IN.z = 0; } movePlayer(dt, arenaBounds, duelGround); }
  if (W.pl.stun > 0) W.pl.stun -= dt; if (W.pl.mustardOut > 0) W.pl.mustardOut -= dt;
  if (DUO.count > 0) DUO.count -= dt; if (DUO.live && DUO.left > 0) DUO.left -= dt;
  DUO.sendT -= dt; if (!DUO.watch && DUO.phase === 'play' && DUO.sendT <= 0){ DUO.sendT = .1; dSend({t:'p', x:W.pl.pos.x - DUEL_POS.x, z:W.pl.pos.z - DUEL_POS.z, y:W.pl.y, f:W.pl.face, a:myFlags()}); }
  for (const m of DUO.metas) if (m) animOther(m.userData.net, dt, DUEL_POS);
  if (DUO.watch){ const a = DUO.metas[0], b = DUO.metas[1]; if (a && b) W.pl.pos.copy(a.position).add(b.position).multiplyScalar(.5).setY(0); W.player.visible = false; } else W.player.visible = true;
  for (let i = DUO.proj.length - 1; i >= 0; i--){ const p = DUO.proj[i]; p.life -= dt; p.pos.addScaledVector(p.dir, 14*dt); p.hist.unshift(p.pos.clone()); p.hist.length = 20; p.parts.forEach((s, k) => s.position.copy(p.hist[k*2] || p.pos)); if (p.life <= 0){ p.parts.forEach(s => W.scene.remove(s)); DUO.proj.splice(i, 1); } }
  if (DUO.peds) DUO.peds.forEach(P => { if (P.item){ P.item.rotation.y += dt; animBurger(P.item, T); } });
  if ((DUO.hudT = (DUO.hudT || 0) - dt) <= 0){ DUO.hudT = .25; updateDuelHud(); }
  if (DUO.reconnectUntil){ const e = $('#recon'); if (e) e.querySelector('b').textContent = Math.max(0, Math.ceil((DUO.reconnectUntil - Date.now())/1000)) + 's'; }
}
// ---------- duel HUD ----------
function showDuelHud(on){ const h = $('#duelhud'); h.style.display = on ? '' : 'none'; if (on && !$('#dme')) h.innerHTML = `<div id="dtop"><div id="dme"></div><div id="dmid"><div id="dtime" class="o">3:00</div><div id="dwatch" class="o"></div></div><div id="dthem"></div></div><button id="dleave" class="btn o red">${icon('leave', 'sm')} LEAVE</button>`;
  if (on) $('#dleave').onclick = () => { if (DUO.watch){ duelLeave(); goHome(); return; } if ($('#dleave').dataset.sure){ dSend({t:'leave'}); } else { $('#dleave').dataset.sure = 1; $('#dleave').innerHTML = 'TAP AGAIN = YOU LOSE YOUR BET'; setTimeout(() => { if ($('#dleave')){ delete $('#dleave').dataset.sure; $('#dleave').innerHTML = icon('leave', 'sm') + ' LEAVE'; } }, 3000); } };
  updateDuelHud(); }
function updateDuelHud(){ if (!$('#dme')) return; const me = DUO.watch ? 0 : DUO.side, them = 1 - me, n = DUO.names || [];
  const pts = s => '<i class="pt3 on"></i>'.repeat(DUO.score[s]) + '<i class="pt3"></i>'.repeat(Math.max(0, 3 - DUO.score[s]));
  $('#dme').innerHTML = `<b class="o">${esc(DUO.watch ? n[0] || '' : S.name)}</b><div>${pts(me)}</div>`; $('#dthem').innerHTML = `<b class="o">${esc(n[them] || DUO.opp || '')}</b><div>${pts(them)}</div>`;
  const s = Math.max(0, Math.ceil(DUO.left || 0)); $('#dtime').textContent = Math.floor(s/60) + ':' + String(s%60).padStart(2, '0');
  $('#dwatch').innerHTML = DUO.watchers ? icon('eye', 'sm') + ' ' + DUO.watchers : ''; }
function showReconnect(){ if ($('#recon')) return; const e = document.createElement('div'); e.id = 'recon'; e.className = 'bigpop'; e.innerHTML = `<div class="pc"><div class="pt o">RECONNECTING...</div><div class="sub">Your internet dropped. Coming back in <b>30s</b> or you lose the duel.</div></div>`; document.body.appendChild(e); }
function hideReconnect(){ const e = $('#recon'); if (e) e.remove(); }
