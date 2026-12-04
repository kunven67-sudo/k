// ================= COOK BURGERS: screens, buttons, panels =================
const UI = {panel:null, sel:[], sniff:0};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// ---------- thumbnails (little 3D pictures of burgers + ingredients) ----------
const TH = {cache:{}, queue:[], busy:{}};
function thumbInit(){
  const r = new THREE.WebGLRenderer({antialias:true, alpha:true, preserveDrawingBuffer:true}); r.setSize(128, 128); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0, 0);
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x9a8a7a, 1.4)); const d = new THREE.DirectionalLight(0xffffff, 1.9); d.position.set(3, 6, 5); sc.add(d);
  TH.r = r; TH.sc = sc; TH.cam = new THREE.PerspectiveCamera(32, 1, .1, 50);
}
function thumbKey(kind, id, mut){ return kind + ':' + id + ':' + (mut || ''); }
function thumb(kind, id, mut, cls=''){
  const k = thumbKey(kind, id, mut);
  if (!TH.cache[k] && !TH.busy[k]){ TH.busy[k] = 1; TH.queue.push([k, kind, id, mut]); }
  return `<img class="th ${cls}" data-th="${k}" src="${TH.cache[k] || 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}">`;
}
function thumbWork(){
  let n = 0;
  while (TH.queue.length && n < 3){ const [k, kind, id, mut] = TH.queue.shift(); n++;
    let o, h;
    if (kind === 'b'){ o = buildBurger(id, {mut, stage:0, layers:1}); animBurger(o, 1.3); h = o.userData.h; o.rotation.y = .5; }
    else { o = new THREE.Group(); const m = ingMesh(id); m.scale.multiplyScalar(2.2); o.add(m); h = .5; o.position.y = .25; }
    TH.sc.add(o);
    const dist = kind === 'b' ? Math.max(h, 1.5)*2.35 : 2.6; TH.cam.position.set(0, h*.55 + dist*.42, dist); TH.cam.lookAt(0, h*.45, 0);
    TH.r.render(TH.sc, TH.cam); TH.cache[k] = TH.r.domElement.toDataURL(); TH.sc.remove(o);
    document.querySelectorAll(`img[data-th="${k}"]`).forEach(e => e.src = TH.cache[k]);
  }
  requestAnimationFrame(thumbWork);
}
// ---------- HUD ----------
function initUI(){
  thumbInit(); thumbWork();
  // joystick: put your thumb anywhere on the left side
  const jz = $('#joyzone'), jb = $('#joy'), jk = $('#joyk'); let jid = null, jx = 0, jy = 0;
  jz.addEventListener('pointerdown', e => { audioInit(); jid = e.pointerId; jx = e.clientX; jy = e.clientY; jb.style.left = jx + 'px'; jb.style.top = jy + 'px'; jb.classList.add('on'); IN.joy = {x:0, y:0}; jz.setPointerCapture(jid); });
  jz.addEventListener('pointermove', e => { if (e.pointerId !== jid) return; let dx = e.clientX - jx, dy = e.clientY - jy; const l = Math.hypot(dx, dy), R = 55; if (l > R){ dx *= R/l; dy *= R/l; } jk.style.transform = `translate(${dx}px,${dy}px)`; IN.joy = {x:dx/R, y:dy/R}; });
  const up = e => { if (e.pointerId !== jid) return; jid = null; IN.joy = null; jb.classList.remove('on'); jk.style.transform = ''; };
  jz.addEventListener('pointerup', up); jz.addEventListener('pointercancel', up);
  const tap = (sel, fn) => $(sel).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); fn(); });
  tap('#act', actionPress); tap('#jump', secondPress); tap('#dbat', () => duelSwing(DU.me)); tap('#dfrz', () => duelFreeze(DU.me));
  document.querySelectorAll('#menu [data-p]').forEach(b => b.addEventListener('click', () => { audioInit(); sfx('click', .6); openPanel(b.dataset.p); }));
  $('#pclose').addEventListener('click', () => { sfx('click', .5); closePanel(); });
  $('#panelbg').addEventListener('click', e => { if (e.target.id === 'panelbg') closePanel(); });
  $('#recipes').addEventListener('click', e => { const c = e.target.closest('[data-r]'); if (c) openPanel('recipe', c.dataset.r); });
  // start screen
  if (S.name){ $('#nameIn').value = S.name; }
  let started = false; const goPlay = () => { if (started) return; const n = $('#nameIn').value.trim().replace(/[^A-Za-z0-9_ \[\]\-.]/g, '').slice(0, 16); if (n.length < 3){ $('#nameErr').textContent = 'Pick a username (3 to 16 letters or numbers)'; return; } started = true; $('#nameIn').blur(); S.name = n; save(); audioInit(); playMusic('music_home'); sfx('bell2', .7); $('#start').classList.add('gone'); setTimeout(() => { $('#start').remove(); if (W.awayMsg) toast(W.awayMsg, '#ffe23b', 5); }, 500); };
  // pointerdown fires before the phone keyboard closes and moves the button, so the tap never misses
  $('#play').addEventListener('pointerdown', e => { e.preventDefault(); goPlay(); }); $('#play').addEventListener('click', goPlay);
  $('#nameIn').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); $('#nameIn').blur(); goPlay(); } });
  $('#ver').textContent = 'v' + VERSION;
  updateHud();
}
function updateHud(){
  $('#coins').textContent = fmt(S.coins); $('#ips').textContent = '+' + fmt(ips()) + '/s';
  $('#bag').textContent = 'BAG ' + bagCount() + '/' + bagCap();
  const c = context(); const a = $('#act'); a.style.display = c ? '' : 'none'; if (c){ a.textContent = c.label; a.className = 'btn big o k-' + c.k; }
  $('#jump').textContent = W.mode === 'duel' ? '' : 'JUMP'; $('#jump').style.display = W.mode === 'duel' ? 'none' : '';
  // weather
  const wp = $('#weather'); if (W.weather){ const w = WEATHER.find(x => x.id === W.weather.id), M = MUTS.find(m => m.id === w.mut); wp.style.display = ''; wp.innerHTML = `<b style="color:${M.col}">${w.n}</b> ${M.n} x${M.x} chance up  ${Math.ceil(W.weather.t)}s`; } else wp.style.display = 'none';
  // recipes strip
  const rk = S.recipes.join(',') + '|' + JSON.stringify(S.bag);
  if (UI.rk !== rk){ UI.rk = rk; $('#recipes').innerHTML = S.recipes.map(id => { const b = BID[id]; const need = {}; b.ing.forEach(i => need[i] = (need[i]||0) + 1); const ok = canCook(id);
    return `<div class="rc ${ok ? 'ok' : ''}" data-r="${id}" style="border-left-color:${RAR[b.r].col}">${thumb('b', id)}<div class="ri">${Object.keys(need).map(i => `<span class="${(S.bag[i]||0) >= need[i] ? 'got' : ''}">${thumb('i', i)}<i>${Math.min(S.bag[i]||0, need[i])}/${need[i]}</i></span>`).join('')}</div>${ok ? '<div class="rok o">COOK!</div>' : ''}</div>`; }).join(''); }
  // sniff meter (zones only)
  const sn = $('#sniff'); sn.style.display = W.mode === 'zone' ? '' : 'none'; $('#sniffbar').style.width = Math.round(UI.sniff*100) + '%';
  // hint
  $('#hint').textContent = hintText();
  $('#hud').style.display = (W.mode === 'cut') ? 'none' : '';
}
function hintText(){
  if (W.mode === 'duel' || W.mode === 'cut') return '';
  if (W.mode === 'zone'){ const n = neededIngs(); if (!S.recipes.length) return 'Go home and roll the dice for a recipe'; if (!n.length) return 'You have everything! Go back to the HOME portal and boil it'; return 'Follow the yellow arrow, swing your NET at the glowing runners'; }
  if (!S.recipes.length && S.shelf.length < 3) return 'Walk to the DICE (right) and press ROLL for a recipe';
  const ready = S.recipes.some(canCook); if (ready) return 'Walk to the POT (left) and BOIL your burger';
  if (S.recipes.length && S.shelf.length < 4) return 'Step on the ZONES portal to catch ingredients';
  return '';
}
function toast(msg, col='#fff', dur=2.6){ const e = document.createElement('div'); e.className = 'toast o'; e.style.color = col; e.textContent = msg; $('#toasts').appendChild(e); setTimeout(() => e.classList.add('out'), dur*1000); setTimeout(() => e.remove(), dur*1000 + 400); }
function banner(msg){ const e = $('#banner'); e.textContent = msg; e.className = 'o on'; sfx('bell3', .8); setTimeout(() => e.className = 'o', 5000); }
function bigText(t, col='#fff'){ const e = $('#big'); e.textContent = t; e.style.color = col; e.className = 'o'; void e.offsetWidth; e.className = 'o on'; }
function fade(fn){ const f = $('#fade'); f.className = 'on'; setTimeout(() => { fn(); setTimeout(() => f.className = '', 80); }, 330); }
function popCard(it, isNew, title){
  const b = BID[it.id]; const e = $('#pop');
  e.innerHTML = `<div class="pc" style="border-color:${RAR[b.r].col}"><div class="pt o">${title || (isNew ? 'NEW BURGER!' : 'BURGER COOKED!')}</div>${thumb('b', it.id, it.mut, 'bigth')}<div class="pn o" style="color:${RAR[b.r].col}">${esc(b.n)}</div><div class="pr">${RAR[b.r].name}${it.mut ? ` <b style="color:${MUTS.find(m => m.id === it.mut).col}">${MUTS.find(m => m.id === it.mut).n}</b>` : ''}${it.lv > 1 ? ' Level ' + it.lv : ''}</div><div class="pm o">+${fmt(burgerInc(it)*rbMult())}/s forever</div></div>`;
  e.className = 'on'; clearTimeout(UI.popT); UI.popT = setTimeout(() => e.className = '', 2600); e.onclick = () => e.className = '';
}
function showDuelHud(on){ $('#duelhud').style.display = on ? '' : 'none'; $('#dfrz').style.display = on && DU.mode === 'bf' ? '' : 'none'; $('#act').style.visibility = on ? 'hidden' : ''; $('#menu').style.display = on ? 'none' : ''; $('#recipes').style.display = on ? 'none' : ''; if (on) updateDuelHud(); }
function updateDuelHud(){
  if (!DU.me) return;
  const h = n => '<i class="hp"></i>'.repeat(Math.max(0, n)) + '<i class="hp no"></i>'.repeat(3 - Math.max(0, n));
  $('#dme').innerHTML = `<b class="o">${esc(S.name || 'You')}</b>${h(DU.me.hp)}`; $('#dbot').innerHTML = `<b class="o">${BOTS[DU.botI].name}</b>${h(DU.bot.hp)}`;
  $('#dtime').textContent = Math.max(0, Math.ceil(DU.t));
  const cd = (el, v, tot) => { el.style.setProperty('--cd', Math.max(0, v/tot)); };
  cd($('#dbat'), DU.me.swingCd, .55); cd($('#dfrz'), DU.me.freezeCd, 5);
}
// ---------- panels ----------
function closePanel(){ UI.panel = null; $('#panelbg').className = ''; UI.sel = []; }
function openPanel(name, arg){
  UI.panel = name; UI.arg = arg; const body = $('#pbody'), title = $('#ptitle'); $('#panelbg').className = 'on' + (name === 'style' ? ' low' : '');
  const fn = PANELS[name]; if (fn) fn(body, title, arg);
}
const PANELS = {};
PANELS.pot = (b, t) => {
  t.textContent = 'THE POT'; const P = POTS.find(p => p.id === S.pot);
  let h = `<div class="sub">${P.n}: ${P.info}. Boil time ${boilTime().toFixed(1)}s</div>`;
  if (!S.recipes.length) h += `<div class="empty">No recipes yet. Roll the dice first!</div>`;
  h += S.recipes.map(id => { const bb = BID[id], ok = canCook(id); return `<div class="row">${thumb('b', id)}<div class="rt"><b style="color:${RAR[bb.r].col}">${esc(bb.n)}</b><small>${RAR[bb.r].name}  +${fmt(RAR[bb.r].inc*rbMult())}/s</small><div class="ings">${ingList(bb)}</div></div><button class="btn o ${ok ? 'go' : 'off'}" data-cook="${id}">${ok ? 'BOIL' : 'NEED MORE'}</button></div>`; }).join('');
  const e = eternalReady();
  if (S.book.gojo || S.book.cursed || e.have || S.cores){
    h += `<div class="row eternal">${thumb('b', 'eternal')}<div class="rt"><b style="color:#fff2a0">ETERNAL STACK</b><small>${ETERNAL_NEEDS.map(id => `<span class="${S.shelf.some(x => x.id === id && x.lv >= MAXLV) ? 'got' : ''}">${BID[id].n} Lv${MAXLV}</span>`).join(' ')}<br><span class="${e.core ? 'got' : ''}">Eternal Core (Eclipse, Saturdays in Glitch World)</span> <span class="${e.pot ? 'got' : ''}">Rainbow Pot</span></small></div><button class="btn o ${e.ok ? 'go' : 'off'}" data-cook="eternal">${e.ok ? 'BOIL' : 'LOCKED'}</button></div>`;
  }
  b.innerHTML = h;
  b.querySelectorAll('[data-cook]').forEach(x => x.onclick = () => { if (x.classList.contains('go')) startBoil(x.dataset.cook); else { sfx('bonk2', .4); toast(x.dataset.cook === 'eternal' ? 'Not ready yet' : 'Catch the missing ingredients in the zones'); } });
};
function ingList(bb){ const need = {}; bb.ing.forEach(i => need[i] = (need[i]||0) + 1); return Object.keys(need).map(i => `<span class="${(S.bag[i]||0) >= need[i] ? 'got' : ''}">${thumb('i', i)}${ING[i].n} ${Math.min(S.bag[i]||0, need[i])}/${need[i]} <small>(${ZONES[ING[i].z].n})</small></span>`).join(''); }
PANELS.recipe = (b, t, id) => { const bb = BID[id]; t.textContent = 'RECIPE'; b.innerHTML = `<div class="center">${thumb('b', id, null, 'bigth')}<h3 style="color:${RAR[bb.r].col}" class="o">${esc(bb.n)}</h3><div class="sub">${RAR[bb.r].name}  makes +${fmt(RAR[bb.r].inc*rbMult())}/s</div><div class="ings col">${ingList(bb)}</div><button class="btn o red" id="toss">THROW AWAY RECIPE</button></div>`; $('#toss').onclick = () => { S.recipes.splice(S.recipes.indexOf(id), 1); sfx('paper', .6); closePanel(); updateHud(); save(); }; };
PANELS.shelf = (b, t) => {
  t.textContent = 'YOUR SHELF ' + S.shelf.length + '/' + shelfCap();
  const sel = UI.sel;
  let h = `<div class="sub">Tap 2 burgers to merge them. Same burger + same level = level up. Some special pairs make SECRET burgers!</div><div class="grid">`;
  h += [...S.shelf].sort((a,b) => burgerInc(b) - burgerInc(a)).map(it => { const bb = BID[it.id], M = it.mut && MUTS.find(m => m.id === it.mut);
    return `<div class="cell ${sel.includes(it.k) ? 'sel' : ''}" data-k="${it.k}" style="border-color:${RAR[bb.r].col}">${thumb('b', it.id, it.mut)}<b>${esc(bb.n)}</b><small>${it.id === 'eternal' ? ['Eternal','Ascended','Infinite'][it.stage] + ' ' + it.layers + '/10' : 'Lv ' + it.lv}${M ? ` <i style="color:${M.col}">${M.n}</i>` : ''}</small><em>+${fmt(burgerInc(it)*rbMult())}/s</em></div>`; }).join('');
  h += `</div><div class="bar">`;
  if (sel.length === 2) h += `<button class="btn o go" id="merge">MERGE</button>`;
  if (sel.length === 1){ const it = S.shelf.find(x => x.k === sel[0]); if (it){ if (it.id === 'eternal'){ const c = eternalUpCost(it); h += `<button class="btn o go" id="eup">${it.layers < 10 ? 'ADD LAYER' : it.stage < 2 ? 'ASCEND' : 'MAXED'} ${it.layers < 10 || it.stage < 2 ? fmt(c) : ''}</button>`; } else h += `<button class="btn o red" id="sell">SELL ${fmt(burgerInc(it)*rbMult()*30)}</button>`; } }
  h += `</div>`;
  b.innerHTML = h;
  b.querySelectorAll('.cell').forEach(c => c.onclick = () => { const k = +c.dataset.k; const i = sel.indexOf(k); if (i >= 0) sel.splice(i, 1); else { sel.push(k); if (sel.length > 2) sel.shift(); } sfx('click', .5); PANELS.shelf(b, t); });
  if ($('#merge')) $('#merge').onclick = () => { const [a, c] = sel; UI.sel = []; doMerge(a, c); };
  if ($('#sell')) $('#sell').onclick = () => { const k = sel[0]; UI.sel = []; sellBurger(k); PANELS.shelf(b, t); };
  if ($('#eup')) $('#eup').onclick = () => eternalUp(sel[0]);
};
PANELS.shop = (b, t, tab='dice') => {
  t.textContent = 'SHOP'; UI.shopTab = tab;
  const tabs = [['dice','DICE'],['pots','POTS'],['nets','NETS'],['upg','UPGRADES'],['rebirth','REBIRTH']];
  let h = `<div class="tabs">${tabs.map(([k,n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
  const item = (id, name, info, price, owned, eq, col) => `<div class="row"><div class="sw" style="background:${col}"></div><div class="rt"><b>${name}</b><small>${info}</small></div><button class="btn o ${eq ? 'off' : owned ? 'go' : S.coins >= price ? 'buy' : 'off'}" data-buy="${id}">${eq ? 'EQUIPPED' : owned ? 'EQUIP' : fmt(price)}</button></div>`;
  if (tab === 'dice') h += DICE.map(d => item(d.id, d.n, `Roll every ${d.cd}s  Luck x${d.boost}`, d.price, S.owned[d.id], S.dice === d.id, d.col)).join('');
  if (tab === 'pots') h += POTS.map(p => item(p.id, p.n, p.info, p.price, S.owned[p.id], S.pot === p.id, hex(p.col))).join('');
  if (tab === 'nets') h += NETS.map(n => item(n.id, n.n, `Reach ${n.range}  Catches ${n.power} at once${n.slow ? '  Slows runners' : ''}`, n.price, S.owned[n.id], S.net === n.id, '#ffc81f')).join('');
  if (tab === 'upg') h += UPGS.map(u => { const l = S.upg[u.id], max = l >= u.max; return `<div class="row"><div class="sw" style="background:#7afff0"></div><div class="rt"><b>${u.n} <small>Lv ${l}/${u.max}</small></b><small>${u.info(l)}</small></div><button class="btn o ${max ? 'off' : S.coins >= upgCost(u.id) ? 'buy' : 'off'}" data-up="${u.id}">${max ? 'MAX' : fmt(upgCost(u.id))}</button></div>`; }).join('');
  if (tab === 'rebirth'){ const c = rebirthCost();
    h += `<div class="center"><h3 class="o" style="color:#ff6af0">REBIRTH ${S.rebirths + 1}</h3><div class="sub">Start over with money x${(1 + .5*(S.rebirths + 1)).toFixed(1)} forever and +1 Rebirth Token.<br>You keep: Burger Book, your look, ETERNAL STACK, Rebirth Shop perks.${S.rebirths === 0 ? '<br><b>Unlocks GLITCH WORLD!</b>' : ''}</div><button class="btn o ${S.coins >= c ? 'go' : 'off'}" id="rb">REBIRTH ${fmt(c)}</button></div><h3 class="o">REBIRTH SHOP  <span style="color:#ff6af0">${S.tokens} tokens</span></h3>`;
    h += RB_PERKS.map(p => `<div class="row"><div class="sw" style="background:#ff6af0"></div><div class="rt"><b>${p.n}</b><small>${p.info}</small></div><button class="btn o ${S.perks[p.id] ? 'off' : S.tokens >= p.cost ? 'buy' : 'off'}" data-perk="${p.id}">${S.perks[p.id] ? 'OWNED' : p.cost + ' TOKEN' + (p.cost > 1 ? 'S' : '')}</button></div>`).join(''); }
  b.innerHTML = h;
  b.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { sfx('click', .5); PANELS.shop(b, t, x.dataset.tab); });
  b.querySelectorAll('[data-buy]').forEach(x => x.onclick = () => buyItem(x.dataset.buy, tab));
  b.querySelectorAll('[data-up]').forEach(x => x.onclick = () => { const id = x.dataset.up, c = upgCost(id), U = UPGS.find(u => u.id === id); if (S.upg[id] >= U.max || S.coins < c) { sfx('bonk2', .4); return; } S.coins -= c; S.upg[id]++; sfx('bell1', .8); coinTick(); save(); PANELS.shop(b, t, tab); updateHud(); });
  b.querySelectorAll('[data-perk]').forEach(x => x.onclick = () => { const p = RB_PERKS.find(q => q.id === x.dataset.perk); if (S.perks[p.id] || S.tokens < p.cost){ sfx('bonk2', .4); return; } S.tokens -= p.cost; S.perks[p.id] = 1; sfx('bell3', .8); save(); PANELS.shop(b, t, tab); });
  if ($('#rb')) $('#rb').onclick = () => { if (S.coins >= rebirthCost()) doRebirth(); else { sfx('bonk2', .4); toast('Need ' + fmt(rebirthCost()) + ' coins'); } };
};
function buyItem(id, tab){
  const list = tab === 'dice' ? DICE : tab === 'pots' ? POTS : NETS, it = list.find(x => x.id === id);
  if (!S.owned[id]){ if (S.coins < it.price){ sfx('bonk2', .4); toast('Not enough coins'); return; } S.coins -= it.price; S.owned[id] = 1; sfx('bell2', .8); coinTick(); }
  else sfx('click', .6);
  if (tab === 'dice'){ S.dice = id; setDice(); } else if (tab === 'pots'){ S.pot = id; setPot(); } else S.net = id;
  save(); PANELS.shop($('#pbody'), $('#ptitle'), tab); updateHud();
}
PANELS.book = (b, t) => {
  const tot = B.length, got = B.filter(x => S.book[x.id]).length; t.textContent = 'BURGER BOOK ' + got + '/' + tot;
  let h = '';
  for (const r of RORDER){ const list = B.filter(x => x.r === r); h += `<h3 class="o" style="color:${RAR[r].col}">${RAR[r].name.toUpperCase()}  <small>+${fmt(RAR[r].inc)}/s</small></h3><div class="grid">`;
    h += list.map(x => S.book[x.id] ? `<div class="cell" data-b="${x.id}" style="border-color:${RAR[r].col}">${thumb('b', x.id)}<b>${esc(x.n)}</b></div>` : `<div class="cell lock" data-b="${x.id}"><div class="q o">?</div><b>${r === 'S' ? 'Secret merge' : r === 'X' ? '???' : '???'}</b></div>`).join('') + '</div>'; }
  b.innerHTML = h;
  b.querySelectorAll('[data-b]').forEach(c => c.onclick = () => { const x = BID[c.dataset.b]; if (!S.book[x.id]) { toast(x.r === 'S' ? 'Merge the right 2 burgers to find this one' : x.r === 'X' ? 'The best burger in the game. Nobody knows how...' : 'Roll the dice to find this one'); return; } toast(x.n + ': ' + (x.ing.length ? x.ing.map(i => ING[i].n).join(' + ') : 'secret merge'), RAR[x.r].col, 3.5); });
};
PANELS.map = (b, t) => {
  t.textContent = 'ZONES';
  b.innerHTML = `<div class="sub">Runners carry ingredients. Rare ones only show up after you've seen them in a recipe.${isEclipse() ? '<br><b style="color:#fff2a0">ECLIPSE TODAY! The Eternal Core is running around in Glitch World!</b>' : '<br>Eclipse: every Saturday in Glitch World.'}</div>` +
    ZONES.map((z, i) => { const open = S.zones[i], lockRb = z.rebirth && S.rebirths < 1; const ings = Object.keys(ING).filter(k => ING[k].z === i && !ING[k].eclipse);
      return `<div class="row zone" style="background:linear-gradient(90deg,${hex(z.sky)}55,transparent)"><div class="rt"><b>${z.n.toUpperCase()}</b><div class="ings small">${ings.map(k => S.seen[k] || i === 0 ? thumb('i', k) : '<span class="qi">?</span>').join('')}</div></div><button class="btn o ${open ? 'go' : lockRb ? 'off' : S.coins >= z.price ? 'buy' : 'off'}" data-z="${i}">${open ? 'GO' : lockRb ? 'NEEDS REBIRTH' : fmt(z.price)}</button></div>`; }).join('');
  b.querySelectorAll('[data-z]').forEach(x => x.onclick = () => { const i = +x.dataset.z, z = ZONES[i];
    if (S.zones[i]) { sfx('click', .6); goZone(i); return; }
    if (z.rebirth && S.rebirths < 1){ toast('Rebirth once to open Glitch World'); sfx('bonk2', .4); return; }
    if (S.coins < z.price){ toast('Need ' + fmt(z.price) + ' coins'); sfx('bonk2', .4); return; }
    S.coins -= z.price; S.zones[i] = 1; sfx('bell3', .8); toast(z.n.toUpperCase() + ' UNLOCKED!', '#5aff6a'); save(); PANELS.map(b, t); });
};
const HAIRS = [0x1a1210,0x4a2a1a,0x8a5a2a,0xe8c060,0xd8481a,0xf4f4f8,0xff6af0,0x3a8aff];
const SKINS = [0xffd2a8,0xf0b888,0xd89a6a,0xa86a42,0x7a4a2a,0x4a2a1a];
const COLS = [0xe0263f,0xff8a1a,0xffd21f,0x3ac06a,0x2a6ad0,0x7a3aff,0xff6af0,0xffffff,0x2a2a30,0x8a5a3a,0x3affff,0xff5a8a];
PANELS.style = (b, t) => {
  t.textContent = 'YOUR LOOK';
  const row = (k, list) => `<div class="srow"><b>${{skin:'SKIN', hair:'HAIR', shirt:'SHIRT', pants:'PANTS', shoes:'SHOES', hat:'HAT COLOR'}[k]}</b><div>${list.map(c => `<i class="dot ${S.look[k] === c ? 'on' : ''}" data-k="${k}" data-c="${c}" style="background:${hex(c)}"></i>`).join('')}</div></div>`;
  if (S.look.hair === undefined) S.look.hair = 0x4a2a1a;
  b.innerHTML = row('skin', SKINS) + row('hair', HAIRS) + row('shirt', COLS) + row('pants', COLS) + row('shoes', COLS) + `<div class="srow"><b>HAT</b><div>${HATS.map(h => `<button class="hb ${S.look.hatType === h ? 'on' : ''}" data-h="${h}">${h.toUpperCase()}</button>`).join('')}</div></div>` + row('hat', COLS);
  b.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { S.look[x.dataset.k] = +x.dataset.c; buildPlayer(); sfx('click', .5); save(); PANELS.style(b, t); });
  b.querySelectorAll('[data-h]').forEach(x => x.onclick = () => { S.look.hatType = x.dataset.h; buildPlayer(); sfx('plop', .5); save(); PANELS.style(b, t); });
};
PANELS.board = (b, t, tab='time') => {
  t.textContent = 'LEADERBOARD';
  const rows = [{n:S.name || 'You', you:1, time:S.played, rich:S.best, et:S.eternals}, ...BOTS.map((x, i) => ({n:x.name, time:S.bots[i].played, rich:S.bots[i].shelf.reduce((a, it) => a + burgerInc(it), 0)*3600, et:0}))];
  const key = {time:'time', rich:'rich', eternal:'et'}[tab]; rows.sort((a, c) => c[key] - a[key]);
  b.innerHTML = `<div class="tabs">${[['time','TIME PLAYED'],['rich','RICHEST'],['eternal','ETERNAL STACK']].map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div><div class="sub">Practice board on this phone. The real online board (everyone's usernames) turns on with the online update.</div>` +
    rows.map((r, i) => `<div class="lb ${r.you ? 'you' : ''}"><span class="o">${i + 1}</span><b>${esc(r.n)}</b><em>${tab === 'time' ? fmtTime(r.time) : tab === 'rich' ? fmt(r.rich) : r.et}</em></div>`).join('');
  b.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => PANELS.board(b, t, x.dataset.tab));
};
PANELS.news = (b, t) => { t.textContent = "WHAT'S NEW"; b.innerHTML = UPDATES.map(u => `<h3 class="o">UPDATE ${u.v} <small>${u.date}</small></h3><ul>${u.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join(''); };
PANELS.settings = (b, t) => {
  t.textContent = 'SETTINGS';
  b.innerHTML = `<div class="srow"><b>MUSIC</b><input type="range" min="0" max="1" step=".05" value="${S.settings.music}" id="smus"></div><div class="srow"><b>SOUNDS</b><input type="range" min="0" max="1" step=".05" value="${S.settings.sfx}" id="ssfx"></div>
  <div class="srow"><b>USERNAME</b><input id="sname" maxlength="16" value="${esc(S.name)}"><button class="btn o go" id="sname2">SAVE</button></div>
  <div class="sub">Stats: ${S.wins} duel wins, ${S.losses} losses, played ${fmtTime(S.played)}, ${S.rebirths} rebirths.</div>
  <button class="btn o" id="help">HOW TO PLAY</button> <button class="btn o red" id="reset">RESET SAVE</button><div class="sub">Cook Burgers v${VERSION}</div>`;
  $('#smus').oninput = e => { S.settings.music = +e.target.value; setVolumes(); save(); };
  $('#ssfx').oninput = e => { S.settings.sfx = +e.target.value; setVolumes(); save(); };
  $('#sname2').onclick = () => { const n = $('#sname').value.trim().replace(/[^A-Za-z0-9_ ]/g, ''); if (n.length >= 3){ S.name = n; save(); toast('Username saved'); } };
  $('#help').onclick = () => openPanel('help');
  $('#reset').onclick = () => { if ($('#reset').dataset.sure){ localStorage.removeItem(SAVE_KEY); location.reload(); } else { $('#reset').dataset.sure = 1; $('#reset').textContent = 'TAP AGAIN TO RESET EVERYTHING'; } };
};
PANELS.help = (b, t) => { t.textContent = 'HOW TO PLAY'; b.innerHTML = `<ol class="help"><li><b>ROLL</b> the dice at your base to get a burger recipe.</li><li>Step on the <b>ZONES</b> portal. Burger runners carry the ingredients above their heads. The glowing ones are what you need: follow the yellow arrow and swing your <b>NET</b>.</li><li>Go home and <b>BOIL</b> it in the pot. The burger jumps on your shelf and makes money forever.</li><li>Pots can give <b>mutations</b> (Gold, Diamond, Rainbow...). Weather makes some mutations more likely.</li><li><b>Merge</b> 2 of the same burger at the same level to level it up. Some pairs make secret burgers.</li><li>Walk to another player's base and press <b>DUEL</b>. Win and you take their burger. Lose and they take yours.</li><li>Buy better dice, pots, nets and new zones. Rebirth for more money.</li></ol>`; };
PANELS.duel = (b, t, botI) => {
  const st = UI.duelSt = UI.duelSt && UI.duelSt.botI === botI ? UI.duelSt : {botI, step:0, theirs:null, mine:null, mode:'bf'};
  const bot = BOTS[botI], bs = S.bots[botI].shelf; t.textContent = 'DUEL ' + bot.name;
  const cellOf = (it, sel) => { const bb = BID[it.id]; return `<div class="cell ${sel ? 'sel' : ''}" data-k="${it.k}" style="border-color:${RAR[bb.r].col}">${thumb('b', it.id, it.mut)}<b>${esc(bb.n)}</b><small>Lv ${it.lv}${it.mut ? ' ' + MUTS.find(m => m.id === it.mut).n : ''}</small><em>+${fmt(burgerInc(it))}/s</em></div>`; };
  let h = '';
  if (st.step === 0){ h += `<div class="sub">1. Pick the burger you want to take from ${bot.name}</div><div class="grid">${bs.map(it => cellOf(it, st.theirs === it.k)).join('')}</div>`; }
  if (st.step === 1){ const mine = S.shelf.filter(x => x.id !== 'eternal'); h += `<div class="sub">2. Pick YOUR burger to bet (they take it if you lose)</div>` + (mine.length ? `<div class="grid">${mine.map(it => cellOf(it, st.mine === it.k)).join('')}</div>` : '<div class="empty">You need a burger on your shelf first</div>'); }
  if (st.step === 2){ const th = bs.find(x => x.k === st.theirs), mi = S.shelf.find(x => x.k === st.mine);
    h += `<div class="vs">${thumb('b', mi.id, mi.mut, 'bigth')}<b class="o">VS</b>${thumb('b', th.id, th.mut, 'bigth')}</div><div class="sub">3. Pick the duel mode. Both players get the same gear.</div><div class="modes"><button class="${st.mode === 'bf' ? 'on' : ''}" data-m="bf"><b>BAT + FREEZE</b><small>Burger Bat + ketchup-ice freeze ball</small></button><button class="${st.mode === 'b' ? 'on' : ''}" data-m="b"><b>BAT ONLY</b><small>Just the Burger Bat</small></button></div><div class="sub">3 hits to win. 90 seconds. If time runs out nobody loses anything.</div><button class="btn o go wide" id="dgo">CHALLENGE!</button>`; }
  b.innerHTML = h;
  b.querySelectorAll('.cell').forEach(c => c.onclick = () => { const k = +c.dataset.k; sfx('click', .5); if (st.step === 0){ st.theirs = k; st.step = 1; } else { st.mine = k; st.step = 2; } PANELS.duel(b, t, botI); });
  b.querySelectorAll('[data-m]').forEach(x => x.onclick = () => { st.mode = x.dataset.m; sfx('click', .5); PANELS.duel(b, t, botI); });
  if ($('#dgo')) $('#dgo').onclick = () => {
    const th = bs.find(x => x.k === st.theirs), mi = S.shelf.find(x => x.k === st.mine);
    if (burgerInc(mi) < burgerInc(th)*.12){ sfx('bonk2', .6); toast(bot.name + ' said NO! Your burger is way too weak for their ' + BID[th.id].n, '#ff8a8a', 3.5); st.step = 1; PANELS.duel(b, t, botI); return; }
    UI.duelSt = null; toast(bot.name + ' said YES!', '#5aff6a'); startDuel(botI, st.theirs, st.mine, st.mode, 'bot');
  };
};
function showChallenge(i, theirs, mine, mode){
  const e = $('#chal'); const bt = BID[theirs.id], mb = BID[mine.id];
  e.innerHTML = `<div class="pc"><div class="pt o">${BOTS[i].name} WANTS TO DUEL!</div><div class="vs">${thumb('b', mine.id, mine.mut, 'bigth')}<b class="o">VS</b>${thumb('b', theirs.id, theirs.mut, 'bigth')}</div><div class="sub">They want your <b>${esc(mb.n)}</b> and bet their <b style="color:${RAR[bt.r].col}">${esc(bt.n)}</b><br>Mode: ${mode === 'bf' ? 'BAT + FREEZE' : 'BAT ONLY'}</div><button class="btn o go" id="cy">FIGHT</button> <button class="btn o red" id="cn">NO THANKS</button></div>`;
  e.className = 'on'; sfx('bell2', .7);
  $('#cy').onclick = () => { e.className = ''; startDuel(i, theirs.k, mine.k, mode, 'me'); };
  $('#cn').onclick = () => { e.className = ''; toast(BOTS[i].name + ' walked away'); };
  setTimeout(() => { if (e.className === 'on' && !DU.on){ e.className = ''; } }, 15000);
}
