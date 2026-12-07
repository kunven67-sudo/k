// ================= COOK BURGERS: online (game server, friends, requests, trades, admin) =================
const NET = {on:false, hub:null, hubOK:false, counts:null, board:null, rank:null, abuse:null, notice:null, status:{}, live:[], retry:0, queue:[]};
// where the game server is: the web game uses its own address, the Android app gets it from the app
NET.base = () => /[?&]local=1/.test(location.search) && /^https?:/.test(location.protocol) ? location.origin : window.CB_SERVER || (/^https?:/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) || /[?&]local=1/.test(location.search) ? location.origin : null);
NET.ws = path => NET.base().replace(/^http/, 'ws') + path;
NET.api = (path, body) => fetch(NET.base() + path, body ? {method:'POST', body:JSON.stringify(body)} : {}).then(r => r.json());
NET.init = () => {
  if (!NET.base()) return;
  NET.connectHub();
  NET.loadCounts(); setInterval(() => NET.report(), 60000);
  setInterval(() => { if (NET.hub && NET.hub.readyState === 1) NET.hub.send('ping'); }, 20000);
};
// ---------- the hub: one connection for the whole game (friends, requests, gifts, admin) ----------
NET.connectHub = () => {
  if (!S.name || !acctOn() || NET.noRetry || NET.hub && NET.hub.readyState <= 1) return;
  let ws; try { ws = new WebSocket(NET.ws('/ws/hub')); } catch(e){ return; }
  NET.hub = ws;
  ws.onopen = () => { NET.retry = 0; ws.send(JSON.stringify(Object.assign({t:'hello', name:S.name, token:S.token, devCode:S.devCode}, NET.prefs()))); };
  ws.onmessage = e => { if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch(er){ return; } NET.onHub(m); };
  ws.onclose = () => { NET.hubOK = false; if (NET.noRetry) return; NET.retry = Math.min(60, (NET.retry || 3) * 1.6); setTimeout(NET.connectHub, NET.retry*1000); };
};
NET.prefs = () => ({reqD:S.settings.reqD !== false, reqT:S.settings.reqT !== false, blocked:S.blocked || [], friends:(S.friends || []).map(f => f.toLowerCase()), title:S.title || ''});
NET.hubSend = o => { if (NET.hub && NET.hub.readyState === 1 && NET.hubOK) NET.hub.send(JSON.stringify(o)); else if (o.t !== 'where') toast("Can't reach the game server right now", '#ff8a8a'); };
NET.setPrefs = () => NET.hubSend(Object.assign({t:'set'}, NET.prefs()));
NET.where = () => { if (NET.hubOK) NET.hub.send(JSON.stringify({t:'where', room: W.mode === 'plaza' ? PZ.room : null, duel: W.mode === 'duel' ? DUO.id : null})); };
NET.onHub = m => {
  switch (m.t){
    case 'welcome': NET.hubOK = true; S.isOwner = m.owner; S.ownerName = m.ownerName || ''; NET.rank = m.rank; S.warns = m.warns; NET.abuse = m.abuse; NET.notice = m.notice;
      if (m.owner) giveOwnerBurger(); else if (S.shelf.some(x => x.id === 'ownerb')){ S.shelf = S.shelf.filter(x => x.id !== 'ownerb'); refreshShelf(); }
      (m.gifts || []).forEach(g => applyGift(g)); save(); buildPlayer(); NET.where(); updateAdminBtn(); return;
    case 'nope': NET.hubOK = false; NET.noRetry = true; if (m.banned){ showBig('BANNED', m.err); } else if (m.signin){ if (acctOn()) showBig('SIGN IN AGAIN', m.err, '#ff8a8a', () => signOut()); } else showNameProblem(m.err); return;
    case 'req': { if ((S.blocked || []).includes(m.from.toLowerCase())) return; addRecent(m.from); showRequest(m); return; }
    case 'reqSent': toast((m.k === 'friend' ? 'Friend request' : m.k === 'duel' ? 'Duel request' : 'Trade request') + ' sent to ' + m.to, '#5aff6a'); return;
    case 'reqFail': toast(m.err, '#ff8a8a', 3); sfx('bonk2', .5); return;
    case 'reqNo': toast(m.from + ' said NO to your ' + m.k, '#ff8a8a', 3); return;
    case 'friendYes': if (!(S.friends || []).some(f => f.toLowerCase() === m.name.toLowerCase())){ (S.friends = S.friends || []).push(m.name); save(); NET.setPrefs(); } toast('You and ' + m.name + ' are friends now!', '#5aff6a', 3); sfx('bell2', .6); return;
    case 'friendOn': if (UI.panel === 'players') NET.hubSend({t:'status', names:S.friends}); toast(m.name + ' is online!', '#7afff0'); return;
    case 'status': NET.status = m.map; if (UI.panel === 'players') PANELS.players($('#pbody'), $('#ptitle'), UI.plTab); return;
    case 'live': NET.live = m.duels; if (UI.panel === 'servers' || UI.panel === 'live') openPanel(UI.panel); return;
    case 'duelGo': addRecent(m.opp); closeReq(); joinDuel(m.id, m.opp); return;
    case 'tradeState': openTrade(m); return;
    case 'tradeDone': finishTrade(m); return;
    case 'tradeCancel': if (UI.panel === 'trade') closePanel(); toast('Trade cancelled: ' + m.why, '#ff8a8a'); return;
    case 'shout': banner(m.text); return;
    case 'gift': applyGift(m); save(); return;
    case 'warn': S.warns = m.count; save(); showWarn(m); return;
    case 'kicked': NET.noRetry = !!m.ban; kickedOut(m.why); return;
    case 'rank': NET.rank = m.rank; updateAdminBtn(); toast(m.rank ? 'You are now ' + m.rank.toUpperCase() + '!' : 'Your admin rank was removed', '#ffe23b', 3); return;
    case 'abuse': NET.abuse = m.abuse; if (m.abuse && !m.abuse.secret) banner('ADMIN ABUSE in ' + Math.max(0, Math.round((m.abuse.start - Date.now())/1000)) + 's! Double money + rare weather!'); if (m.abuse && m.abuse.secret) setTimeout(() => { if (abuseOn()) banner('SURPRISE! SECRET ADMIN ABUSE! Double money!'); }, Math.max(0, m.abuse.start - Date.now()) + 50); if (!m.abuse) toast('Admin abuse is over', '#ff6af0', 3); return;
    case 'say': showSay(m); return;
    case 'party': if (abuseOn()) partyStart(m.party, m.secs || 60); return;
    case 'notice': NET.notice = m.notice; if (m.notice) showBig('UPDATE COMING', m.notice.text); return;
    case 'adminRes': toast(m.msg, m.ok ? '#5aff6a' : '#ff8a8a', 3.5); if ($('#adlog')) $('#adlog').textContent = m.msg; return;
  }
};
function abuseOn(){ const a = NET.abuse; return !!a && Date.now() >= a.start && Date.now() < a.end; }
// ---------- stats for the leaderboard + Index counts ----------
NET.report = () => { if (!NET.base() || !NET.hubOK) return; NET.api('/api/report', {token:S.token, time:S.played, rich:S.best, dw:S.dwins, et:S.eternals, title:S.title, shelf:S.shelf.map(x => [x.id, x.mut])}).catch(() => {}); };
NET.reportSoon = () => { clearTimeout(NET.rT); NET.rT = setTimeout(NET.report, 15000); };
NET.loadCounts = () => { if (!NET.base()) return; NET.api('/api/index').then(c => { NET.counts = c; }).catch(() => {}); };
NET.loadBoard = cb => { if (!NET.base()) return; NET.api('/api/board').then(b => { NET.board = b; cb && cb(); }).catch(() => {}); };
NET.shout = text => NET.hubOK && NET.hub.send(JSON.stringify({t:'shout', text}));
// something crazy = everybody online hears about it
function crazy(it, how){ const b = BID[it.id]; if (!b || !S.name) return; const ri = RORDER.indexOf(b.r), M = it.mut && mutOf(it.mut);
  if (ri >= 4 || ['rainbow','glitch','galaxy','frosted'].includes(it.mut) || (it.lv >= MAXLV && ri >= 3)){ const t = `${S.name} just ${how || 'made'} a ${M ? M.n.toUpperCase() + ' ' : ''}${b.n}${it.lv > 1 ? ' Lv' + it.lv : ''}!`; NET.shout(t); } }
// ---------- the OWNER burger (only yours, 1 of 1, never leaves your shelf) ----------
function giveOwnerBurger(){ if (!S.shelf.some(x => x.id === 'ownerb')){ const it = {id:'ownerb', lv:1, mut:null, k:S.nextK++}; S.shelf.push(it); S.book.ownerb = 1; refreshShelf(it.k); setTimeout(() => popCard(it, true, 'OWNER BURGER!'), 800); save(); } }
// ---------- gifts from admins ----------
function applyGift(g){
  const items = (g.items || []).filter(x => BID[x.id] && x.id !== 'ownerb'); let got = 0, sold = 0;
  for (const x of items){ const it = {id:x.id, lv:Math.min(MAXLV, x.lv || 1), mut:x.mut && MUTX[x.mut] ? x.mut : null, k:S.nextK++}; if (S.shelf.length < shelfCap()){ S.shelf.push(it); S.book[it.id] = 1; got++; } else { S.coins += burgerInc(it)*rbMult()*30; sold++; } }
  if (g.coins) S.coins += g.coins;
  if (got) refreshShelf(); updateHud();
  const who = g.by ? g.by : 'an admin'; const what = [items.length ? items.length + ' burger' + (items.length > 1 ? 's' : '') : '', g.coins ? fmt(g.coins) + ' coins' : ''].filter(Boolean).join(' + ');
  if (items.length === 1 && got) popCard(S.shelf[S.shelf.length - 1], true, 'GIFT FROM ' + who.toUpperCase() + '!'); else showBig('GIFT!', 'You got ' + what + ' from ' + who + (g.all ? ' (everyone got it!)' : '') + (sold ? '. Shelf full: ' + sold + ' sold for coins' : ''), '#5aff6a');
  sfx('bell3', .9); sfx('boom', .4);
}
// ---------- popups ----------
function showBig(title, txt, col='#ffe23b', okFn){ const e = document.createElement('div'); e.className = 'bigpop'; e.innerHTML = `<div class="pc"><div class="pt o" style="color:${col}">${esc(title)}</div><div class="sub">${esc(txt)}</div><button class="btn o go wide">OK</button></div>`; document.body.appendChild(e); e.querySelector('button').onclick = () => { e.remove(); sfx('click', .5); okFn && okFn(); }; return e; }
function showWarn(m){ const e = document.createElement('div'); e.className = 'bigpop warnpop'; e.innerHTML = `<div class="pc"><div class="pt o">WARNING ${m.count}/3</div><div class="sub" style="color:#fff">${esc(m.msg)}</div><div class="sub" style="color:#ffd0d0">From ${esc(m.by || 'an admin')}. 3 warnings = kicked.</div><button class="btn o wide">OK</button></div>`; document.body.appendChild(e); sfx('slam', .7); e.querySelector('button').onclick = () => { e.remove(); }; }
function kickedOut(why){ leaveOnline(); if (W.mode !== 'home') goHome(); showBig('KICKED', why || 'You got kicked from the server', '#ff5a5a'); }
function showNameProblem(err){ showBig('PICK ANOTHER NAME', err + ' (MORE > SETTINGS > DISPLAY NAME)', '#ff8a8a'); }
// requests: duel = their name + duel wins only (no burger). 15 seconds to answer
function showRequest(m){
  const e = $('#chal'); const title = m.k === 'duel' ? 'WANTS TO DUEL!' : m.k === 'trade' ? 'WANTS TO TRADE!' : 'WANTS TO BE FRIENDS!';
  e.innerHTML = `<div class="pc"><div class="pt o">${esc(m.from)}</div>${m.title ? `<div class="ttl">${esc(m.title)}</div>` : ''}<div class="pn o" style="color:${m.k === 'duel' ? '#ff5a6a' : '#7afff0'}">${title}</div>${m.k === 'duel' ? `<div class="sub">${icon('top', 'sm')} Duel wins: <b>${m.dw}</b></div>` : ''}<button class="btn o go" id="cy">ACCEPT</button> <button class="btn o red" id="cn">DECLINE</button><div class="rq"><button class="tskip" id="cb">BLOCK</button></div></div>`;
  e.className = 'on'; sfx('bell2', .7);
  const done = ok => { e.className = ''; clearTimeout(UI.reqT); NET.hubSend({t:'ans', k:m.k, to:m.user || m.from, ok}); };  // answer by USERNAME (display names can be different)
  $('#cy').onclick = () => done(true); $('#cn').onclick = () => done(false);
  $('#cb').onclick = () => { done(false); blockName(m.from); };
  clearTimeout(UI.reqT); UI.reqT = setTimeout(() => { if (e.className === 'on') done(false); }, 15000);
}
function closeReq(){ $('#chal').className = ''; }
// ---------- friends / recent / blocked ----------
function addRecent(n){ if (!n || n === S.name) return; S.recent = (S.recent || []).filter(x => x.toLowerCase() !== n.toLowerCase()); S.recent.unshift(n); S.recent.length = Math.min(S.recent.length, 20); save(); }
function blockName(n){ S.blocked = S.blocked || []; if (!S.blocked.includes(n.toLowerCase())) S.blocked.push(n.toLowerCase()); S.friends = (S.friends || []).filter(f => f.toLowerCase() !== n.toLowerCase()); save(); NET.setPrefs(); toast(n + ' is blocked', '#ff8a8a'); }
PANELS.players = (b, t, tab='friends') => {
  t.textContent = 'PLAYERS'; UI.plTab = tab;
  if (!NET.base()){ b.innerHTML = `<div class="empty">Players needs the game server.</div>`; return; }
  let h = `<div class="tabs">${[['friends','FRIENDS'],['recent','RECENT'],['blocked','BLOCKED'],['find','FIND']].map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-pt="${k}">${n}</button>`).join('')}</div>`;
  const row = (n, extra) => { const st = NET.status[n.toLowerCase()] || {}; return `<div class="row"><div class="dotst ${st.on ? 'on' : ''}"></div><div class="rt"><b>${esc(n)}</b><small>${st.on ? (st.duel ? 'In a duel' : st.room ? 'In plaza server ' + st.room : 'Online, single player') : 'Offline'}</small></div>${extra(st)}</div>`; };
  const acts = n => st => `<div class="pbtns">${st.on && st.room ? `<button class="btn o go sm" data-join="${st.room}">JOIN</button>` : ''}${st.on && st.duel ? `<button class="btn o sm" data-watch="${st.duel}">${icon('eye', 'sm')}</button>` : ''}<button class="btn o sm" data-duel="${esc(n)}">${icon('duel', 'sm')}</button><button class="btn o sm" data-trade="${esc(n)}">${icon('trade', 'sm')}</button></div>`;
  if (tab === 'friends'){ const F = S.friends || []; h += F.length ? F.map(n => row(n, acts(n))).join('') : `<div class="empty">No friends yet. Tap a player in the plaza or use FIND!</div>`; }
  if (tab === 'recent'){ const R = S.recent || []; h += R.length ? R.map(n => row(n, st => `<div class="pbtns"><button class="btn o go sm" data-addf="${esc(n)}">+ FRIEND</button><button class="btn o red sm" data-block="${esc(n)}">BLOCK</button></div>`)).join('') : `<div class="empty">People you play with show up here.</div>`; }
  if (tab === 'blocked'){ const L = S.blocked || []; h += L.length ? L.map(n => `<div class="row"><div class="rt"><b>${esc(n)}</b></div><button class="btn o sm" data-unblock="${esc(n)}">UNBLOCK</button></div>`).join('') : `<div class="empty">Nobody blocked.</div>`; }
  if (tab === 'find') h += `<div class="sub">Type a username. Works from any server!</div><div class="srow"><input id="fname" maxlength="16" placeholder="Username"></div><div class="center"><button class="btn o red" id="fduel">DUEL</button> <button class="btn o buy" id="ftrade">TRADE</button> <button class="btn o go" id="ffriend">+ FRIEND</button></div>
    <h3 class="o">REQUESTS</h3><div class="srow"><b>DUELS</b><div><button class="hb ${S.settings.reqD !== false ? 'on' : ''}" data-rq="reqD">${S.settings.reqD !== false ? 'ON' : 'OFF'}</button></div></div><div class="srow"><b>TRADES</b><div><button class="hb ${S.settings.reqT !== false ? 'on' : ''}" data-rq="reqT">${S.settings.reqT !== false ? 'ON' : 'OFF'}</button></div></div><div class="srow"><b>WATCH MY DUELS</b><div><button class="hb ${S.settings.watch !== false ? 'on' : ''}" data-rq="watch">${S.settings.watch !== false ? 'ON' : 'OFF'}</button></div></div>`;
  b.innerHTML = h; const re = () => PANELS.players(b, t, tab);
  b.querySelectorAll('[data-pt]').forEach(x => x.onclick = () => { sfx('click', .5); PANELS.players(b, t, x.dataset.pt); });
  b.querySelectorAll('[data-join]').forEach(x => x.onclick = () => joinPlaza(x.dataset.join));
  b.querySelectorAll('[data-watch]').forEach(x => x.onclick = () => watchDuel(x.dataset.watch));
  b.querySelectorAll('[data-duel]').forEach(x => x.onclick = () => NET.hubSend({t:'req', k:'duel', to:x.dataset.duel}));
  b.querySelectorAll('[data-trade]').forEach(x => x.onclick = () => NET.hubSend({t:'req', k:'trade', to:x.dataset.trade}));
  b.querySelectorAll('[data-addf]').forEach(x => x.onclick = () => NET.hubSend({t:'req', k:'friend', to:x.dataset.addf}));
  b.querySelectorAll('[data-block]').forEach(x => x.onclick = () => { blockName(x.dataset.block); re(); });
  b.querySelectorAll('[data-unblock]').forEach(x => x.onclick = () => { S.blocked = S.blocked.filter(n => n !== x.dataset.unblock); save(); NET.setPrefs(); re(); });
  b.querySelectorAll('[data-rq]').forEach(x => x.onclick = () => { const k = x.dataset.rq; S.settings[k] = S.settings[k] === false; save(); NET.setPrefs(); re(); });
  const fn = () => cleanName($('#fname').value);
  if ($('#fduel')){ $('#fduel').onclick = () => fn() && NET.hubSend({t:'req', k:'duel', to:fn()}); $('#ftrade').onclick = () => fn() && NET.hubSend({t:'req', k:'trade', to:fn()}); $('#ffriend').onclick = () => fn() && NET.hubSend({t:'req', k:'friend', to:fn()}); }
  if (tab === 'friends' || tab === 'recent') { const names = tab === 'friends' ? (S.friends || []) : (S.recent || []); if (names.length && !UI.stReq){ UI.stReq = 1; NET.hubSend({t:'status', names}); setTimeout(() => UI.stReq = 0, 1500); } }
};
// ---------- server list ----------
PANELS.servers = (b, t) => {
  t.textContent = 'PLAY ONLINE';
  if (!NET.base()){ b.innerHTML = `<div class="center"><h3 class="o" style="color:#b08aff">NO SERVER YET</h3><div class="sub">The online servers are not turned on in this version.</div><button class="btn o go wide" id="sp">BACK TO SINGLE PLAYER</button></div>`; $('#sp').onclick = closePanel; return; }
  if (!acctOn()){ b.innerHTML = `<div class="center"><h3 class="o" style="color:#b08aff">MAKE AN ACCOUNT FIRST</h3><div class="sub">Online you need an account (username + password) so nobody can take your name, and your stuff is saved on our server.</div><button class="btn o go wide" id="mk">MAKE AN ACCOUNT</button></div>`; $('#mk').onclick = () => { save(); S.acct = null; location.reload(); }; return; }
  if (!tutAllow('online')){ closePanel(); return; }
  b.innerHTML = `<div class="empty">Finding servers...</div>`;
  NET.api('/api/servers').then(r => {
    if (UI.panel !== 'servers') return; NET.live = r.live || [];
    const best = r.servers.filter(s => s.n < r.max).sort((a, c) => c.n - a.n)[0];
    let h = `<div class="sub">Trading plaza servers. Max ${r.max} players each so nobody lags.</div><button class="btn o go wide" id="qj">QUICK JOIN</button>`;
    h += r.servers.map(s => { const full = s.n >= r.max; return `<div class="row"><div class="sw srv">${icon('online')}</div><div class="rt"><b>SERVER ${s.id}</b><small>${s.n}/${r.max} players${full ? ' . FULL' : ''}</small><div class="pbar"><i style="width:${s.n/r.max*100}%"></i></div></div><button class="btn o ${full ? 'off' : 'go'}" data-srv="${s.id}">${full ? 'FULL' : 'JOIN'}</button></div>`; }).join('');
    if (NET.live.length) h += `<h3 class="o">LIVE DUELS</h3>` + NET.live.map(d => `<div class="row"><div class="sw srv red">${icon('duel')}</div><div class="rt"><b>${esc(d.a)} vs ${esc(d.b)}</b><small>${icon('eye', 'sm')} ${d.w} watching</small></div><button class="btn o ${d.watch ? 'buy' : 'off'}" data-watch="${d.id}">${d.watch ? 'SPECTATE' : 'PRIVATE'}</button></div>`).join('');
    h += `<button class="btn o wide" id="sp">BACK TO SINGLE PLAYER</button>`;
    b.innerHTML = h;
    $('#qj').onclick = () => best && joinPlaza(best.id);
    b.querySelectorAll('[data-srv]').forEach(x => x.onclick = () => { if (x.classList.contains('off')){ sfx('bonk2', .4); toast('That server is full'); return; } joinPlaza(x.dataset.srv); });
    b.querySelectorAll('[data-watch]').forEach(x => x.onclick = () => { if (x.classList.contains('off')) return toast('They turned watching OFF'); watchDuel(x.dataset.watch); });
    $('#sp').onclick = closePanel;
  }).catch(() => { if (UI.panel === 'servers') b.innerHTML = `<div class="empty">Can't reach the game server. Check your internet!</div><button class="btn o go wide" id="rt">TRY AGAIN</button><button class="btn o wide" id="sp">BACK TO SINGLE PLAYER</button>`; if ($('#rt')){ $('#rt').onclick = () => PANELS.servers(b, t); $('#sp').onclick = closePanel; } });
};
// ---------- trades (any server) ----------
function openTrade(m){
  UI.trade = m; if (UI.panel !== 'trade') openPanel('trade'); else PANELS.trade($('#pbody'), $('#ptitle'));
  clearInterval(UI.tradeT); if (m.wait > 0){ const until = Date.now() + m.wait; UI.tradeT = setInterval(() => { const b2 = $('#tacc'); if (!b2){ clearInterval(UI.tradeT); return; } const left = Math.ceil((until - Date.now())/1000); if (left <= 0){ clearInterval(UI.tradeT); b2.classList.remove('off'); b2.textContent = 'ACCEPT'; } else { b2.classList.add('off'); b2.textContent = 'WAIT ' + left; } }, 100); }
}
PANELS.trade = (b, t) => {
  const m = UI.trade; if (!m) return; t.textContent = 'TRADE: ' + m.with; showTip('trade', 'Pick up to 4 burgers to give (+ coins if you want). When one of you presses ACCEPT, the other has to wait 2 seconds before they can. Look closely before you accept!');
  UI.onClose = () => { if (UI.trade) NET.hubSend({t:'trade', k:'cancel'}); UI.trade = null; };
  const cell = (it, attr) => { const bb = BID[it.id]; if (!bb) return ''; const M = it.mut && mutOf(it.mut); return `<div class="cell" ${attr || ''} style="border-color:${RAR[bb.r].col}">${thumb('b', it.id, it.mut)}<b>${esc(bb.n)}</b><small>Lv ${it.lv}${M ? ` <i style="color:${M.col}">${M.n}</i>` : ''}</small><em>+${fmt(burgerInc(it))}/s</em></div>`; };
  const mineK = new Set((m.mine || []).map(x => x.k));
  let h = `<div class="tcols"><div><h3 class="o">YOU GIVE</h3><div class="grid g2">${(m.mine || []).map(it => cell(it, `data-rm="${it.k}"`)).join('') || '<div class="empty sm">Tap your burgers below</div>'}</div><div class="tcoin">${icon('coins', 'sm')} <input id="tcoins" type="number" min="0" value="${m.myCoins || 0}"></div>${m.acc.me ? '<div class="accd">ACCEPTED</div>' : ''}</div>
    <div><h3 class="o">YOU GET</h3><div class="grid g2">${(m.theirs || []).map(it => cell(it)).join('') || '<div class="empty sm">Nothing yet</div>'}</div><div class="tcoin">${icon('coins', 'sm')} ${fmt(m.theirCoins || 0)}</div>${m.acc.them ? '<div class="accd">ACCEPTED</div>' : ''}</div></div>`;
  h += `<div class="bar"><button class="btn o red" id="tcan">CANCEL</button><button class="btn o go ${m.wait > 0 ? 'off' : ''}" id="tacc">${m.acc.me ? 'WAITING...' : m.wait > 0 ? 'WAIT' : 'ACCEPT'}</button></div><h3 class="o">YOUR SHELF</h3><div class="grid">${S.shelf.filter(x => x.id !== 'ownerb' && !mineK.has(x.k)).map(it => cell(it, `data-add="${it.k}"`)).join('')}</div>`;
  b.innerHTML = h;
  const send = items => NET.hubSend({t:'trade', k:'offer', items, coins:Math.min(S.coins, Math.max(0, +$('#tcoins').value || 0))});
  b.querySelectorAll('[data-add]').forEach(x => x.onclick = () => { if ((m.mine || []).length >= 4) return toast('4 burgers max'); const it = S.shelf.find(q => q.k === +x.dataset.add); sfx('click', .5); send([...(m.mine || []), it]); });
  b.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { sfx('click', .5); send((m.mine || []).filter(q => q.k !== +x.dataset.rm)); });
  $('#tcoins').onchange = () => send(m.mine || []);
  $('#tcan').onclick = () => { NET.hubSend({t:'trade', k:'cancel'}); UI.trade = null; closePanel(); };
  $('#tacc').onclick = () => { if ($('#tacc').classList.contains('off') || m.acc.me) return; sfx('bell1', .6); NET.hubSend({t:'trade', k:'accept'}); };
};
function finishTrade(m){
  UI.trade = null; if (UI.panel === 'trade'){ UI.onClose = null; closePanel(); }
  // give: only what you really still have
  for (const g of m.give){ const i = S.shelf.findIndex(x => x.k === g.k && x.id === g.id); if (i >= 0) S.shelf.splice(i, 1); }
  S.coins = Math.max(0, S.coins - (m.giveCoins || 0)) + (m.getCoins || 0);
  for (const g of m.get){ if (!BID[g.id] || g.id === 'ownerb') continue; const it = {id:g.id, lv:g.lv || 1, mut:g.mut || null, k:S.nextK++}; if (g.layers) it.layers = g.layers; if (g.stage) it.stage = g.stage; S.shelf.push(it); S.book[g.id] = 1; }
  S.stats.trades = (S.stats.trades || 0) + 1; addRecent(m.with);
  refreshShelf(); save(); NET.reportSoon(); NET.sendLook && NET.sendLook(); sfx('bell3', .9); showBig('TRADE DONE!', 'You traded with ' + m.with + '!', '#5aff6a');
}
// ---------- admin panel (owner / admin / mod) ----------
function updateAdminBtn(){ const e = $('#adminBtn'); if (e) e.style.display = NET.rank && (W.mode !== 'duel' || S.settings.adminDuels) ? '' : 'none'; }
function adminCmd(line){
  // typed commands: /give name burger [mutation] [level] [count], /coins name 1000, /giveall burger, /warn name msg, /kick, /ban, /tempban name mins, /unban, /abuse wait mins, /notice mins, /shutdown room, /role name admin|mod|none, /list
  const p = line.trim().replace(/^\//, '').split(/\s+/), cmd = (p.shift() || '').toLowerCase(), hidden = !!S.settings.adminHide;
  const burger = (id, mut, lv, n) => { const b = B.find(x => x.id === id || x.n.toLowerCase().replace(/ /g, '') === String(id).toLowerCase()); if (!b) return null; return Array.from({length:Math.min(50, +n || 1)}, () => ({id:b.id, mut:MUTX[mut] ? mut : null, lv:Math.min(MAXLV, +lv || 1)})); };
  const send = o => NET.hubSend(Object.assign({t:'admin', hidden}, o));
  if (cmd === 'give'){ const items = burger(p[1], p[2], p[3], p[4]); if (!items) return toast('No burger called ' + p[1]); send({cmd:'give', to:p[0], items}); }
  else if (cmd === 'giveall'){ if (/^\d+$/.test(p[0])) send({cmd:'giveall', coins:+p[0]}); else { const items = burger(p[0], p[1], p[2], p[3]); if (!items) return toast('No burger called ' + p[0]); send({cmd:'giveall', items}); } }
  else if (cmd === 'coins') send({cmd:'coins', to:p[0], coins:+p[1] || 0});
  else if (['warn','kick'].includes(cmd)) send({cmd, to:p[0], msg:p.slice(1).join(' ')});
  else if (cmd === 'ban' || cmd === 'unban') send({cmd, to:p[0]});
  else if (cmd === 'tempban') send({cmd, to:p[0], mins:+p[1] || 60});
  else if (cmd === 'abuse') send(p[0] === 'stop' ? {cmd, stop:1} : {cmd, wait:+p[0] || 60, mins:+p[1] || 10});
  else if (cmd === 'notice') send(p[0] === 'stop' ? {cmd, stop:1} : {cmd, mins:+p[0] || 5});
  else if (cmd === 'shutdown') send({cmd, room:p[0]});
  else if (cmd === 'role') send({cmd, to:p[0], role:p[1]});
  else if (cmd === 'list') send({cmd});
  else toast('Unknown command. Try /give /coins /giveall /warn /kick /ban /tempban /unban /abuse /notice /shutdown /role /list');
}
PANELS.admin = (b, t, tab='give') => {
  t.textContent = (NET.rank || '').toUpperCase() + ' PANEL'; UI.adTab = tab;
  const lv = {owner:3, admin:2, mod:1}[NET.rank] || 0;
  let h = `<div class="tabs">${[['give','GIFT'],['say','SAY'],['mod','WARN / KICK'],['server','SERVER'],['reports','REPORTS'],['cmd','COMMANDS']].map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-at="${k}">${n}</button>`).join('')}</div>`;
  if (isOwner()) h += `<div class="center abown"><button class="btn o go" id="aBook">${icon('abook')} ADMIN BOOK</button> <button class="btn o go" id="aTest">${icon('test')} TEST (ONLY YOU)</button></div>`;
  h += `<div class="srow"><b>SHOW MY NAME</b><div><button class="hb ${S.settings.adminHide ? '' : 'on'}" id="ahide">${S.settings.adminHide ? 'HIDDEN' : 'SHOWN'}</button></div></div>`;
  if (tab === 'give'){ h += `<div class="sub">Gift any burger, mutation, level or coins. To one player or everyone.</div>
    <div class="srow"><b>TO</b><input id="ato" placeholder="username (or leave empty = EVERYONE)" maxlength="16"></div>
    <div class="srow"><b>BURGER</b><select id="abg"><option value="">(no burger)</option>${B.filter(x => x.id !== 'ownerb').map(x => `<option value="${x.id}">${esc(x.n)} (${RAR[x.r].name})</option>`).join('')}</select></div>
    <div class="srow"><b>MUTATION</b><select id="amut"><option value="">none</option>${MUTS.map(m => `<option value="${m.id}">${m.n}</option>`).join('')}</select></div>
    <div class="srow"><b>LEVEL</b><select id="alv">${[1,2,3,4,5].map(l => `<option>${l}</option>`).join('')}</select><b>HOW MANY</b><input id="acnt" type="number" value="1" min="1" max="50" style="width:70px;flex:none"></div>
    <div class="srow"><b>COINS</b><input id="acoin" type="number" value="0" min="0"></div><button class="btn o go wide" id="agive">SEND GIFT</button>`; }
  if (tab === 'mod') h += `<div class="srow"><b>PLAYER</b><input id="amp" maxlength="16" placeholder="username"></div><div class="srow"><b>REASON</b><input id="amr" maxlength="140" placeholder="Be cool to people!"></div>
    <div class="center"><button class="btn o buy" data-mc="warn">WARN</button> <button class="btn o red" data-mc="kick">KICK</button> <button class="btn o red" data-mc="tempban">TEMP BAN</button> <input id="amm" type="number" value="60" style="width:70px"> min ${lv >= 2 ? '<br><br><button class="btn o red" data-mc="ban">BAN FOREVER</button> <button class="btn o go" data-mc="unban">UNBAN</button>' : ''}</div>`;
  if (tab === 'server') h += lv >= 3 ? `<h3 class="o">ADMIN ABUSE</h3><div class="sub">Countdown, then DOUBLE MONEY + rare weather for everyone online.</div><div class="srow"><b>START IN</b><input id="aaw" type="number" value="60" style="width:80px;flex:none"> sec <b>LASTS</b><input id="aal" type="number" value="10" style="width:70px;flex:none"> min</div><div class="center"><button class="btn o go" id="aab">START ADMIN ABUSE</button> <button class="btn o red" id="aas">STOP</button></div>` : '';
  if (tab === 'server') h += `<h3 class="o">UPDATE WARNING</h3><div class="center"><button class="btn o buy" id="anot">"Servers restarting in 5 min, your stuff is saved"</button></div><h3 class="o">SHUT DOWN A BUGGED SERVER</h3><div class="srow"><b>SERVER #</b><input id="asd" type="number" value="1" style="width:80px;flex:none"><button class="btn o red" id="asdb">SHUT DOWN</button></div>` + (lv >= 3 ? `<h3 class="o">ADMINS</h3><div class="srow"><input id="arn" placeholder="username" maxlength="16"><select id="arr"><option value="admin">ADMIN</option><option value="mod">MOD</option><option value="none">REMOVE</option></select><button class="btn o go" id="arb">SET</button></div><div class="srow"><b>POWERS IN DUELS</b><div><button class="hb ${S.settings.adminDuels ? 'on' : ''}" id="aduel">${S.settings.adminDuels ? 'ON' : 'OFF'}</button></div></div>` : '') + `<button class="btn o wide" id="alist">WHO IS ONLINE</button>`;
  if (tab === 'cmd') h += `<div class="sub">Type a command and press GO. Examples:<br>/give Bob gojo rainbow 5 1<br>/coins Bob 1000000<br>/giveall santab frosted<br>/warn Bob stop spamming<br>/tempban Bob 30<br>/abuse 60 10<br>/notice 5<br>/shutdown 2<br>/role Bob mod</div><div class="srow"><input id="acmd" placeholder="/give ..." maxlength="200"><button class="btn o go" id="acgo">GO</button></div>`;
  if (tab === 'say') h += `<div class="sub">Shows a big message on everyone's screen (every server). Hidden name = it says MESSAGE FROM THE GAME.</div><textarea id="asay" maxlength="200" rows="3" placeholder="Admin abuse in 10 minutes!"></textarea><button class="btn o go wide" id="asayb">SEND TO EVERYONE</button>`;
  if (tab === 'server' && lv >= 3) h += `<h3 class="o">SECRET ADMIN ABUSE</h3><div class="sub">No countdown. It just starts and everyone gets surprised.</div><div class="srow"><b>LASTS</b><input id="asl" type="number" value="10" style="width:80px;flex:none"> min <b>PARTY</b><select id="asp"><option value="">none</option>${PARTIES.map(p => `<option value="${p.id}">${p.n}</option>`).join('')}</select></div><button class="btn o red wide" id="asb">START SECRET ABUSE NOW</button>
    <h3 class="o">PARTY EVENTS</h3><div class="sub">Only work during admin abuse. ${abuseOn() ? '<b style="color:#7aff9a">Admin abuse is ON now.</b>' : '<b style="color:#ff8a8a">Admin abuse is off.</b>'}</div><div class="lgrid">${PARTIES.map(p => `<button class="lc" data-party="${p.id}"><b>${p.n}</b><small>${esc(p.info)}</small></button>`).join('')}</div>`;
  if (tab === 'reports') h += `<div id="arep" class="sub">Loading reports...</div>`;
  h += `<div class="sub" id="adlog"></div>`;
  b.innerHTML = h; const re = () => PANELS.admin(b, t, tab);
  b.querySelectorAll('[data-at]').forEach(x => x.onclick = () => { sfx('click', .5); PANELS.admin(b, t, x.dataset.at); });
  if ($('#aBook')){ $('#aBook').onclick = () => openBook(); $('#aTest').onclick = () => openPanel('test'); }
  $('#ahide').onclick = () => { S.settings.adminHide = !S.settings.adminHide; save(); re(); };
  const A = o => NET.hubSend(Object.assign({t:'admin', hidden:!!S.settings.adminHide}, o));
  if ($('#agive')) $('#agive').onclick = () => { const to = cleanName($('#ato').value), id = $('#abg').value, n = Math.max(1, Math.min(50, +$('#acnt').value || 1)), coins = Math.max(0, +$('#acoin').value || 0);
    const items = id ? Array.from({length:n}, () => ({id, mut:$('#amut').value || null, lv:+$('#alv').value})) : []; if (!items.length && !coins) return toast('Pick a burger or coins');
    A(to ? {cmd:'give', to, items, coins} : {cmd:'giveall', items, coins}); };
  b.querySelectorAll('[data-mc]').forEach(x => x.onclick = () => { const to = cleanName($('#amp').value); if (!to) return toast('Type a username'); A({cmd:x.dataset.mc, to, msg:$('#amr').value, mins:+$('#amm').value || 60}); });
  if ($('#aab')){ $('#aab').onclick = () => A({cmd:'abuse', wait:+$('#aaw').value, mins:+$('#aal').value}); $('#aas').onclick = () => A({cmd:'abuse', stop:1}); }
  if ($('#anot')) $('#anot').onclick = () => A({cmd:'notice', mins:5});
  if ($('#asdb')) $('#asdb').onclick = () => A({cmd:'shutdown', room:$('#asd').value});
  if ($('#arb')) $('#arb').onclick = () => A({cmd:'role', to:cleanName($('#arn').value), role:$('#arr').value});
  if ($('#aduel')) $('#aduel').onclick = () => { S.settings.adminDuels = !S.settings.adminDuels; save(); re(); };
  if ($('#alist')) $('#alist').onclick = () => A({cmd:'list'});
  if ($('#asayb')) $('#asayb').onclick = () => { const m = $('#asay').value.trim(); if (!m) return toast('Type a message'); A({cmd:'say', msg:m}); $('#asay').value = ''; };
  if ($('#asb')) $('#asb').onclick = () => A({cmd:'abuse', wait:0, mins:+$('#asl').value || 10, secret:1, party:$('#asp').value});
  b.querySelectorAll('[data-party]').forEach(x => x.onclick = () => { if (!abuseOn()) return toast('Start admin abuse first', '#ff8a8a'); A({cmd:'party', party:x.dataset.party, secs:90}); });
  if (tab === 'reports'){ const show = r => { const e = $('#arep'); if (!e) return; if (!r.ok) return e.textContent = "Can't load reports"; if (!r.bugs.length) return e.innerHTML = '<div class="empty">No bug reports. Nice!</div>';
      e.innerHTML = r.bugs.map((x, i) => `<div class="rep"><b>${esc(x.by)}</b> <small>v${esc(x.v || '?')} ${new Date(x.at).toLocaleString()}</small><div>${esc(x.t)}</div><button class="hb" data-rd="${i}">DONE</button></div>`).join('');
      e.querySelectorAll('[data-rd]').forEach(y => y.onclick = () => NET.api('/api/bugs', {token:S.token, clear:+y.dataset.rd}).then(show)); };
    NET.api('/api/bugs', {token:S.token}).then(show).catch(() => show({ok:false})); }
  if ($('#acgo')){ const go = () => { adminCmd($('#acmd').value); $('#acmd').value = ''; }; $('#acgo').onclick = go; $('#acmd').onkeydown = e => { if (e.key === 'Enter') go(); }; }
};
