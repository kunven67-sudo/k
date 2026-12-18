// ================= COOK BURGERS: owner TEST menu (private) - bots you control, fake duel server, test every animation =================
// Everything here runs only on your phone. Nothing goes to the server, nobody sees it, and your save is put back after every test.
const TB = {mode:'normal', bet:'random', trade:'fair', accept:'fast', snap:null, duel:null};
const TB_NAME = 'TestBot';
// the whole save is copied before a test (also to the phone's storage, so closing the app mid-test still puts it back next time)
function tbSnap(){ if (TB.snap) return; TB.snap = JSON.stringify(S); try { localStorage.setItem('cb_tbsnap', TB.snap); } catch(e){} }
function tbRestore(quiet){ if (!TB.snap) return; const o = JSON.parse(TB.snap); TB.snap = null; try { localStorage.removeItem('cb_tbsnap'); } catch(e){}
  const keep = {played:S.played, look:S.look, settings:S.settings, owned:S.owned, coins:Math.max(0, S.coins - (TB.coinD || 0))}; TB.coinD = 0;  // coins you earned while testing stay, test coins go
  Object.keys(S).forEach(k => { if (!(k in o)) delete S[k]; }); Object.assign(S, o, keep); S.duelBet = null; save(); refreshShelf();
  if (!quiet) toast('TEST OVER: your real stuff is back the way it was', '#9ad8ff', 3.5); }
setTimeout(() => { try { const z = localStorage.getItem('cb_tbsnap'); if (z && !TB.snap){ TB.snap = z; tbRestore(true); } } catch(e){} }, 0);
function tbBurger(){ const pool = B.filter(b => !b.look.secret && !b.look.eternal && b.id !== 'ownerb'); const b = pool[Math.floor(Math.random()*pool.length)]; return {id:b.id, lv:1 + Math.floor(Math.random()*3), mut:Math.random() < .3 ? MUTS[Math.floor(Math.random()*6)].id : null, k:900000 + Math.floor(Math.random()*9999)}; }
// ---- the hub: requests + trades from the bot (handled here, never sent) ----
const _hubSend = NET.hubSend;
NET.hubSend = o => {
  if (o.t === 'ans' && String(o.to).toLowerCase() === 'testbot'){ if (!o.ok) return toast('You said NO to TestBot', '#9ad8ff');
    if (o.k === 'duel') return NET.onHub({t:'duelGo', id:'test' + Date.now(), opp:TB_NAME});
    if (o.k === 'friend') return NET.onHub({t:'friendYes', name:TB_NAME, user:'testbot'});
    if (o.k === 'trade'){ tbSnap(); TB.tr = {mine:[], theirs:TB.trade === 'nothing' ? [] : TB.trade === 'scam' ? [] : [tbBurger()], myC:0, theirC:TB.trade === 'scam' ? 1 : 0, acc:{}}; return tbTradeState(); } }
  if (o.t === 'trade' && TB.tr){ const t = TB.tr;
    if (o.k === 'cancel'){ TB.tr = null; tbRestore(); return; }
    if (o.k === 'offer'){ t.mine = (o.items || []).slice(0, 4); t.myC = Math.max(0, +o.coins || 0); t.acc = {}; if (TB.trade === 'greedy') t.theirs = [tbBurger(), tbBurger()]; tbTradeState(); return; }
    if (o.k === 'accept'){ t.acc.me = 1; tbTradeState(); if (TB.accept === 'never') return setTimeout(() => toast('TestBot will never accept (your test setting)', '#9ad8ff'), 600);
      if (TB.accept === 'cancel') return setTimeout(() => { TB.tr = null; NET.onHub({t:'tradeCancel', why:'TestBot cancelled'}); tbRestore(); }, 1200);
      setTimeout(() => { if (!TB.tr) return; TB.tr = null; TB.coinD = (TB.coinD || 0) + t.theirC - Math.min(S.coins, t.myC); NET.onHub({t:'tradeDone', give:t.mine, get:t.theirs, giveCoins:t.myC, getCoins:t.theirC, with:TB_NAME}); setTimeout(tbRestore, 2500); }, TB.accept === 'slow' ? 4000 : 900); return; } }
  if (o.t === 'trade' && !TB.tr || o.t !== 'trade') return _hubSend(o); };
function tbTradeState(){ const t = TB.tr; NET.onHub({t:'tradeState', with:TB_NAME, mine:t.mine, theirs:t.theirs, myCoins:t.myC, theirCoins:t.theirC, acc:{me:!!t.acc.me, them:false}, wait:0}); }
function tbRequest(k){ closePanel(); NET.onHub({t:'req', k, from:TB_NAME, user:'testbot', dw:7, title:'Test Dummy', rank:null}); }
// ---- fake duel server (same rules as the real one) with the bot on side 1 ----
const _WS = window.WebSocket;
window.WebSocket = function(url, p){ if (/\/ws\/duel\?id=test/.test(url)) return new LocalDuel(); return p ? new _WS(url, p) : new _WS(url); };
Object.assign(window.WebSocket, {CONNECTING:0, OPEN:1, CLOSING:2, CLOSED:3});
const LD_ROUND = 180, LD_WIN = 3, LD_BX = 14;
class LocalDuel {
  constructor(){ this.readyState = 0; tbSnap(); TB.duel = this; this.phase = 'setup'; this.mode = 'b'; this.bet = [null, tbBurger()]; this.acc = [false, false]; this.score = [0, 0]; this.carry = [-1, -1]; this.live = false;
    this.p = [{x:-LD_BX + 3, z:0, f:0, stun:0, mustard:0}, {x:LD_BX - 3, z:0, f:-Math.PI/2, stun:0, mustard:0, lastSwing:0, lastSquirt:0}];
    setTimeout(() => { this.readyState = 1; this.onopen && this.onopen(); this.out({t:'hello', side:0, phase:'setup'}); this.out({t:'look', side:1, look:{body:'casual', skin:0xa86a42, shirt:0xe0263f, pants:0x2a2a30, hatType:'cap', hat:0x2a2a30, hair:0x1a1210}, name:TB_NAME, title:'Test Dummy'}); this.state(); }, 60); }
  out(o){ setTimeout(() => this.onmessage && this.readyState === 1 && this.onmessage({data:JSON.stringify(o)}), 0); }
  close(){ if (this.readyState === 3) return; this.readyState = 3; clearInterval(this.ai); clearTimeout(this.timer); TB.duel = null; setTimeout(tbRestore, 300); }
  state(){ this.out({t:'setup', mode:this.mode, myBet:this.bet[0], theirBet:this.bet[1], acc:{me:this.acc[0], them:this.acc[1]}, wait:0, opp:TB_NAME}); }
  send(d){ if (d === 'ping') return this.out('pong'); let m; try { m = JSON.parse(d); } catch(e){ return; } const now = Date.now(), me = this.p[0], bot = this.p[1];
    if (this.phase === 'setup'){ if (m.t === 'decline'){ this.phase = 'over'; this.out({t:'end', why:'You declined'}); return; }
      if (m.t === 'mode'){ this.mode = m.m; this.acc = [false, false]; this.state(); return; }
      if (m.t === 'bet'){ this.bet[0] = m.item; this.acc = [false, false]; this.state(); return; }
      if (m.t === 'accept' && this.bet[0]){ this.acc[0] = true; this.state(); if (TB.mode === 'decline'){ setTimeout(() => { this.phase = 'over'; this.out({t:'end', why:'TestBot said DECLINE'}); }, 1500); return; }
        setTimeout(() => { if (this.phase !== 'setup') return; this.acc[1] = true; this.phase = 'play'; this.score = [0, 0]; this.out({t:'start', mode:this.mode, bets:this.bet, names:[S.name, TB_NAME]}); setTimeout(() => { S.duelBet = null; }, 50); this.face = true; this.newRound(); this.ai = setInterval(() => this.botTick(), 100); }, 1500); }
      return; }
    if (this.phase === 'over'){ if (m.t === 'rematch'){ this.out({t:'remAsk', name:TB_NAME}); setTimeout(() => { this.phase = 'setup'; this.bet = [null, tbBurger()]; this.acc = [false, false]; this.carry = [-1, -1]; this.state(); }, 1200); } return; }
    if (this.phase !== 'play') return;
    if (m.t === 'leave') return this.finish(1, 'gave up');
    if (m.t === 'p'){ me.x = +m.x || 0; me.z = +m.z || 0; me.f = +m.f || 0; if (this.carry[1] === 0 && this.live && Math.hypot(me.x + LD_BX, me.z) < 2.4) this.point(0); return; }
    if (!this.live) return;
    if (m.t === 'grab'){ if (this.carry[1] < 0 && now > me.stun && now > me.mustard && Math.hypot(me.x - LD_BX, me.z) < 2.6){ this.carry[1] = 0; this.out({t:'carry', who:0, carry:this.carry}); } return; }
    if (m.t === 'swing') return this.swing(0);
    if (m.t === 'squirt' && this.mode === 'bm') return this.squirt(0, +m.d || 0); }
  swing(i){ const now = Date.now(), p = this.p[i], o = this.p[1 - i]; if (now < p.stun || now < p.mustard) return; this.out({t:'swing', side:i});
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), dot = d > 0 ? (dx*Math.sin(p.f) + dz*Math.cos(p.f))/d : 1;
    if (d < 2.8 && dot > 0){ o.stun = now + 500; if (i === 0){ o.x += (d ? dx/d : 0)*2.2; o.z += (d ? dz/d : 0)*2.2; } const hit = {t:'hit', to:1 - i, kx:d ? dx/d : 0, kz:d ? dz/d : 0}; const c = this.carry.indexOf(1 - i); if (c >= 0){ this.carry[c] = -1; hit.drop = c; } hit.carry = this.carry; this.out(hit); } }
  squirt(i, dir){ const p = this.p[i], sx = p.x, sz = p.z; this.out({t:'squirt', by:i, x:sx, z:sz, d:dir}); const vx = Math.sin(dir), vz = Math.cos(dir), o = this.p[1 - i], along = (o.x - sx)*vx + (o.z - sz)*vz;
    if (along > 0 && along < 15.4) setTimeout(() => { if (!this.live) return; const a2 = (o.x - sx)*vx + (o.z - sz)*vz, s2 = Math.abs((o.x - sx)*vz - (o.z - sz)*vx);
      if (a2 > -.5 && a2 < 16 && s2 < 1.1){ o.mustard = Date.now() + 2500; const c = this.carry.indexOf(1 - i); const msg = {t:'mustard', to:1 - i, dur:2.5}; if (c >= 0){ this.carry[c] = -1; msg.drop = c; } msg.carry = this.carry; this.out(msg); } }, along/14*1000); }
  newRound(){ this.live = false; this.carry = [-1, -1]; this.p.forEach(p => { p.stun = 0; p.mustard = 0; }); this.p[1].x = LD_BX - 3; this.p[1].z = 0;
    const face = !!this.face; this.face = false; this.out({t:'round', score:this.score, n:this.score[0] + this.score[1] + 1, time:LD_ROUND, face:face ? 1 : 0}); clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.phase !== 'play') return; this.live = true; this.out({t:'go', time:LD_ROUND}); this.timer = setTimeout(() => { if (this.live){ this.out({t:'timeup', score:this.score}); this.newRound(); } }, LD_ROUND*1000); }, face ? 7000 : 3500); }
  point(i){ this.live = false; this.score[i]++; clearTimeout(this.timer); this.out({t:'point', who:i, score:this.score}); if (this.score[i] >= LD_WIN) setTimeout(() => this.finish(i, 'score'), 2500); else this.timer = setTimeout(() => this.newRound(), 2500); }
  finish(w, why){ if (this.phase === 'over') return; this.phase = 'over'; this.live = false; clearInterval(this.ai); clearTimeout(this.timer); this.out({t:'over', winner:w, why, bets:this.bet, score:this.score}); }
  // the bot's brain (pick how it plays in the TEST menu)
  botTick(){ if (!this.live) return; const now = Date.now(), b = this.p[1], me = this.p[0], dt = .1; if (now < b.stun || now < b.mustard) return this.botSend(0);
    let tx = b.x, tz = b.z, sp = 6.5; const mode = TB.mode, dMe = Math.hypot(me.x - b.x, me.z - b.z);
    if (mode === 'still') return this.botSend(0);
    if (mode === 'lose'){ tx = me.x + 6; tz = me.z + 4; sp = 3; }
    else if (mode === 'runaway'){ tx = b.x + (b.x - me.x); tz = b.z + (b.z - me.z); }
    else if (mode === 'aggressive' || this.carry[1] === 0 && (dMe < 9 || mode === 'win')){ tx = me.x; tz = me.z; }
    else if (this.carry[0] === 1){ tx = LD_BX; tz = 0; }
    else { tx = -LD_BX; tz = 0; }
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d > .4){ const step = Math.min(d, sp*dt*(mode === 'win' ? 1.25 : 1)); b.x += dx/d*step; b.z += dz/d*step; b.f = Math.atan2(dx, dz); }
    b.x = Math.max(-LD_BX - 2, Math.min(LD_BX + 2, b.x)); b.z = Math.max(-9, Math.min(9, b.z));
    for (const [cx, cz, r] of COVER){ const ex = b.x - cx, ez = b.z - cz, e = Math.hypot(ex, ez); if (e < r + .5 && e > 0){ b.x = cx + ex/e*(r + .5); b.z = cz + ez/e*(r + .5); } }  // no walking through the crates
    if (this.carry[0] < 0 && Math.hypot(b.x + LD_BX, b.z) < 2.6 && mode !== 'lose'){ this.carry[0] = 1; this.out({t:'carry', who:1, carry:this.carry}); }
    if (this.carry[0] === 1 && Math.hypot(b.x - LD_BX, b.z) < 2.4) this.point(1);
    if (dMe < 2.6 && now - b.lastSwing > (mode === 'aggressive' ? 450 : 900) && mode !== 'lose'){ b.lastSwing = now; b.f = Math.atan2(me.x - b.x, me.z - b.z); this.swing(1); }
    if (this.mode === 'bm' && (mode === 'squirt' || mode === 'aggressive' || Math.random() < .03) && now - b.lastSquirt > (mode === 'squirt' ? 900 : 3500) && dMe < 14){ b.lastSquirt = now; b.f = Math.atan2(me.x - b.x, me.z - b.z); this.squirt(1, b.f); }
    this.botSend(d > .4 ? 3 : 0); }
  botSend(a){ const b = this.p[1]; this.out({t:'p', side:1, x:b.x, z:b.z, y:0, f:b.f, a:a | (this.carry[0] === 1 ? 8 : 0)}); }
}
// ---- test every animation ----
const TB_ANIMS = [
  ['Rare burger reveal', () => rareReveal({id:luckPool('M')[0].id, lv:1, mut:'rainbow'}, 'TEST')], ['New ingredient catch', () => catchNew && catchNew(Object.keys(ING)[3])],
  ['Burger crate', () => { tbSnap(); openCrate(CRATES[0], true); setTimeout(tbRestore, 11000); }], ['Galaxy crate', () => { tbSnap(); openCrate(CRATES[2], true); setTimeout(tbRestore, 11000); }], ['Jackpot', () => bigWin('JACKPOT!', '+1.00B coins')],
  ['Party: disco', () => partyIntro('disco')], ['Message to everyone', () => showSay({by:S.name, text:'This is a test message'})], ['Warning', () => showWarn({c:1, msg:'Test warning', by:'Owner'})],
  ['Kicked screen', () => showBig('KICKED', 'Test: you got kicked', '#ff5a5a')], ['Banner', () => banner('TEST BANNER: Admin abuse in 60s!')], ['Daily reward', () => bigWin('DAY 7', '+1.00M coins')]];
PANELS.test = (b, t, tab='bots') => { if (!isOwner()){ closePanel(); return; } t.textContent = 'TEST (ONLY YOU)';
  const opt = (k, list) => `<div>${list.map(([v, n]) => `<button class="hb ${TB[k] === v ? 'on' : ''}" data-tk="${k}" data-tv="${v}">${n}</button>`).join('')}</div>`;
  let h = `<div class="tabs">${[['bots','BOTS'],['anims','ANIMATIONS'],['cut','CUTSCENES'],['world','WORLD']].map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-tt="${k}">${n}</button>`).join('')}</div><div class="sub">Only on your phone. Nobody sees it. Your save goes back to normal after every test.</div>`;
  if (tab === 'bots') h += `<h3 class="o">TESTBOT SENDS YOU</h3><div class="center"><button class="btn o go" data-treq="duel">DUEL REQUEST</button> <button class="btn o go" data-treq="trade">TRADE REQUEST</button> <button class="btn o go" data-treq="friend">FRIEND REQUEST</button></div>
    <h3 class="o">IN DUELS THE BOT</h3><div class="srow">${opt('mode', [['normal','PLAYS NORMAL'],['aggressive','ATTACKS YOU'],['squirt','SPAMS MUSTARD'],['runaway','RUNS AWAY'],['still','STANDS STILL'],['lose','LETS YOU WIN'],['win','TRIES TO WIN'],['decline','SAYS DECLINE']])}</div>
    <h3 class="o">IN TRADES THE BOT</h3><div class="srow"><b>OFFERS</b>${opt('trade', [['fair','1 BURGER'],['greedy','2 WHEN YOU OFFER'],['nothing','NOTHING'],['scam','1 COIN (SCAM)']])}</div><div class="srow"><b>ACCEPTS</b>${opt('accept', [['fast','FAST'],['slow','SLOW'],['never','NEVER'],['cancel','CANCELS']])}</div>`;
  if (tab === 'anims') h += `<div class="lgrid">${TB_ANIMS.map(([n], i) => `<button class="lc" data-ta="${i}"><b>${n}</b></button>`).join('')}</div><h3 class="o">EMOTES</h3><div class="lgrid">${EMOTES.map(e => `<button class="lc" data-te="${e.id}"><b>${e.n}</b></button>`).join('')}${AFKS.map(a => `<button class="lc" data-te="afk_${a.id}"><b>AFK ${a.n}</b></button>`).join('')}</div>`;
  if (tab === 'cut') h += typeof CUTS === 'object' ? `<div class="lgrid">${Object.keys(CUTS).map(k => `<button class="lc" data-tc="${k}"><b>${CUTS[k].n}</b></button>`).join('')}</div>` : '<div class="empty">Cutscenes coming</div>';
  if (tab === 'world') h += `<div class="lgrid">${WEATHER.map(w => `<button class="lc" data-tw="${w.id}"><b>${w.n}</b><small>weather</small></button>`).join('')}${PARTIES.map(p => `<button class="lc" data-tp="${p.id}"><b>${p.n}</b><small>party (30s, only you)</small></button>`).join('')}</div>`;
  b.innerHTML = h;
  b.querySelectorAll('[data-tt]').forEach(x => x.onclick = () => { sfx('click', .5); PANELS.test(b, t, x.dataset.tt); });
  b.querySelectorAll('[data-tk]').forEach(x => x.onclick = () => { TB[x.dataset.tk] = x.dataset.tv; sfx('click', .5); PANELS.test(b, t, tab); });
  b.querySelectorAll('[data-treq]').forEach(x => x.onclick = () => tbRequest(x.dataset.treq));
  b.querySelectorAll('[data-ta]').forEach(x => x.onclick = () => { closePanel(); try { TB_ANIMS[+x.dataset.ta][1](); } catch(e){ toast('Test failed: ' + e.message, '#ff8a8a', 5); } });
  b.querySelectorAll('[data-te]').forEach(x => x.onclick = () => { closePanel(); startEmote(W.player, x.dataset.te); });
  b.querySelectorAll('[data-tc]').forEach(x => x.onclick = () => { closePanel(); playCut(x.dataset.tc, true); });
  b.querySelectorAll('[data-tw]').forEach(x => x.onclick = () => { closePanel(); if (typeof startWeather === 'function') startWeather(x.dataset.tw); else toast('No weather starter', '#ff8a8a'); });
  b.querySelectorAll('[data-tp]').forEach(x => x.onclick = () => { closePanel(); const was = NET.abuse; NET.abuse = {start:Date.now() - 1, end:Date.now() + 30000}; partyStart(x.dataset.tp, 30); setTimeout(() => { NET.abuse = was; }, 30500); }); };
