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
  const jz = $('#joyzone'), jb = $('#joy'), jk = $('#joyk'); let jid = null, jx = 0, jy = 0;
  jz.addEventListener('pointerdown', e => { audioInit(); jid = e.pointerId; jx = e.clientX; jy = e.clientY; jb.style.left = jx + 'px'; jb.style.top = jy + 'px'; jb.classList.add('on'); IN.joy = {x:0, y:0}; jz.setPointerCapture(jid); });
  jz.addEventListener('pointermove', e => { if (e.pointerId !== jid) return; let dx = e.clientX - jx, dy = e.clientY - jy; const l = Math.hypot(dx, dy), R = 55; if (l > R){ dx *= R/l; dy *= R/l; } jk.style.transform = `translate(${dx}px,${dy}px)`; IN.joy = {x:dx/R, y:dy/R}; });
  const up = e => { if (e.pointerId !== jid) return; jid = null; IN.joy = null; jb.classList.remove('on'); jk.style.transform = ''; };
  jz.addEventListener('pointerup', up); jz.addEventListener('pointercancel', up);
  const tap = (sel, fn) => $(sel).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); fn(); });
  tap('#act', actionPress); tap('#jump', secondPress);
  tap('#emo', () => { if (!tutAllow('menu')) return; UI.emoT = performance.now(); openEmotes(); });
  const fly = $('#fly'); fly.addEventListener('pointerdown', e => { e.preventDefault(); IN.fly = 1; }); fly.addEventListener('pointerup', () => IN.fly = 0); fly.addEventListener('pointercancel', () => IN.fly = 0); fly.addEventListener('pointerleave', () => IN.fly = 0);
  document.querySelectorAll('#menu [data-p]').forEach(b => b.addEventListener('click', () => { audioInit(); if (!tutAllow('menu')) return; sfx('click', .6); openPanel(b.dataset.p); }));
  $('#bag').addEventListener('click', () => { audioInit(); if (!tutAllow('menu')) return; sfx('click', .6); openPanel('bag'); });
  $('#pclose').addEventListener('click', () => { sfx('click', .5); closePanel(); });
  $('#panelbg').addEventListener('click', e => { if (e.target.id === 'panelbg') closePanel(); });
  $('#recipes').addEventListener('click', e => { const c = e.target.closest('[data-r]'); if (c && tutAllow('menu')) openPanel('recipe', c.dataset.r); });
  $('#emos').addEventListener('click', e => { if (e.target.id === 'emos' && performance.now() - (UI.emoT || 0) > 400) closeEmotes(); }); // the tap that opened it doesn't close it
  // start screen
  if (S.name){ $('#nameIn').value = S.name; }
  let started = false; const goPlay = () => { if (started) return; const n = cleanName($('#nameIn').value); if (n.length < 3){ $('#nameErr').textContent = 'Pick a username (3 to 16 letters or numbers)'; return; } started = true; $('#nameIn').blur(); const first = !S.name; S.name = n; save(); buildPlayer(); audioInit(); playMusic(homeMusic()); sfx('bell2', .7); $('#start').classList.add('gone'); setTimeout(() => { $('#start').remove(); if (W.awayMsg) toast(W.awayMsg, '#ffe23b', 5); if (S.tut === 0) tutStart(); else tutShow(); const ev = activeEvent(); if (ev) setTimeout(() => banner(ev.n + '!  Limited burgers, snow + presents'), 1500); }, 500); };
  $('#play').addEventListener('pointerdown', e => { e.preventDefault(); goPlay(); }); $('#play').addEventListener('click', goPlay);
  $('#nameIn').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); $('#nameIn').blur(); goPlay(); } });
  $('#ver').textContent = 'v' + VERSION;
  if (XMAS()) $('#start').classList.add('xmas');
  updateHud();
}
function cleanName(v){ return String(v).trim().replace(/[^A-Za-z0-9_ \[\]\-.]/g, '').slice(0, 16); }
function updateHud(){
  $('#coins').textContent = fmt(S.coins); $('#ips').textContent = '+' + fmt(ips()) + '/s';
  const bf = bagCount() >= bagCap(); $('#bag').innerHTML = `<b>BAG</b> ${bagCount()}/${bagCap()}`; $('#bag').classList.toggle('full', bf);
  const c = context(); const a = $('#act'); a.style.display = c ? '' : 'none'; if (c){ a.textContent = c.label; a.className = 'btn big o k-' + c.k; }
  const online = W.mode === 'plaza' || W.mode === 'duel';
  $('#jump').style.display = W.mode === 'duel' && typeof DUO !== 'undefined' && DUO.mode === 'bm' ? '' : W.mode === 'duel' ? 'none' : ''; $('#jump').textContent = W.mode === 'duel' ? 'SQUIRT' : 'JUMP';
  $('#fly').style.display = W.mode === 'plaza' && S.jetpack ? '' : 'none'; if (W.pl.fuelMax) $('#fly').style.setProperty('--f', Math.max(0, W.pl.fuel/W.pl.fuelMax));
  $('#emo').style.display = W.mode === 'cut' || W.mode === 'duel' && typeof DUO !== 'undefined' && DUO.phase === 'play' ? 'none' : '';
  const wp = $('#weather'); if (W.weather && !online){ const w = WEATHER.find(x => x.id === W.weather.id), M = MUTS.find(m => m.id === w.mut); wp.style.display = ''; wp.innerHTML = `<b style="color:${M.col}">${w.n}</b> ${M.n} x${M.x} chance up  ${Math.ceil(W.weather.t)}s`; } else wp.style.display = 'none';
  const ev = activeEvent(), ep = $('#event'); document.body.classList.toggle('evon', !!ev && !online); if (ev && !online && W.mode !== 'duel'){ const left = (ev.end - Date.now())/1000; ep.style.display = ''; ep.innerHTML = `<b style="color:${ev.col}">${ev.n}</b> ends in ${fmtTime(left).replace(/ 0m$/, '')}`; } else ep.style.display = 'none';
  const rk = S.recipes.join(',') + '|' + JSON.stringify(S.bag);
  if (UI.rk !== rk){ UI.rk = rk; $('#recipes').innerHTML = S.recipes.map(id => { const b = BID[id]; const need = {}; b.ing.forEach(i => need[i] = (need[i]||0) + 1); const ok = canCook(id);
    return `<div class="rc ${ok ? 'ok' : ''}" data-r="${id}" style="border-left-color:${RAR[b.r].col}">${thumb('b', id)}<div class="ri">${Object.keys(need).map(i => `<span class="${(S.bag[i]||0) >= need[i] ? 'got' : ''}">${thumb('i', i)}<i>${Math.min(S.bag[i]||0, need[i])}/${need[i]}</i></span>`).join('')}</div>${ok ? '<div class="rok o">COOK!</div>' : ''}</div>`; }).join(''); }
  $('#recipes').style.display = online ? 'none' : '';
  const sn = $('#sniff'); sn.style.display = W.mode === 'zone' ? '' : 'none'; $('#sniffbar').style.width = Math.round(UI.sniff*100) + '%';
  $('#hint').textContent = tutOn() ? '' : hintText();
  $('#hud').style.display = (W.mode === 'cut') ? 'none' : '';
  $('#menu').style.display = W.mode === 'duel' ? 'none' : '';
}
function hintText(){
  if (W.mode === 'duel' || W.mode === 'cut') return '';
  if (W.mode === 'plaza') return '';
  if (W.mode === 'zone'){ const n = neededIngs(); if (!S.recipes.length) return 'Go home and roll the dice for a recipe'; if (!n.length) return 'You have everything! Go back to the HOME portal and boil it'; if (bagCount() >= bagCap()) return 'Bag full! Tap BAG (top) to drop or sell stuff'; return 'Follow the yellow arrow, swing your NET at the glowing runners'; }
  if (!S.recipes.length && S.shelf.length < 3) return 'Walk to the DICE (right) and press ROLL for a recipe';
  const ready = S.recipes.some(canCook); if (ready) return 'Walk to the POT (left) and BOIL your burger';
  if (S.recipes.length && S.shelf.length < 4) return 'Step on the ZONES portal to catch ingredients';
  if (W.gift && W.gift.visible) return 'A present is waiting under your Christmas tree!';
  return '';
}
function toast(msg, col='#fff', dur=2.6){ const e = document.createElement('div'); e.className = 'toast o'; e.style.color = col; e.textContent = msg; $('#toasts').appendChild(e); setTimeout(() => e.classList.add('out'), dur*1000); setTimeout(() => e.remove(), dur*1000 + 400); }
function banner(msg){ const e = $('#banner'); e.textContent = msg; e.className = 'o on'; sfx('bell3', .8); setTimeout(() => e.className = 'o', 5000); }
function bigText(t, col='#fff'){ const e = $('#big'); e.textContent = t; e.style.color = col; e.className = 'o'; void e.offsetWidth; e.className = 'o on'; }
function fade(fn){ const f = $('#fade'); f.className = 'on'; setTimeout(() => { fn(); setTimeout(() => f.className = '', 80); }, 330); }
function mutOf(id){ return MUTS.find(m => m.id === id); }
function popCard(it, isNew, title){
  const b = BID[it.id]; const e = $('#pop'); const M = it.mut && mutOf(it.mut);
  e.innerHTML = `<div class="pc" style="border-color:${RAR[b.r].col}"><div class="pt o">${title || (isNew ? 'NEW BURGER!' : 'BURGER COOKED!')}</div>${thumb('b', it.id, it.mut, 'bigth')}<div class="pn o" style="color:${RAR[b.r].col}">${esc(b.n)}</div><div class="pr">${RAR[b.r].name}${b.look.ev ? ' <b style="color:#ff4a5a">LIMITED</b>' : ''}${M ? ` <b style="color:${M.col}">${M.n}</b>` : ''}${it.lv > 1 ? ' Level ' + it.lv : ''}</div><div class="pm o">+${fmt(burgerInc(it)*rbMult())}/s forever</div></div>`;
  e.className = 'on'; clearTimeout(UI.popT); UI.popT = setTimeout(() => e.className = '', 2600); e.onclick = () => e.className = '';
}
// ---------- emote + emoji wheel ----------
function openEmotes(tab){ tab = tab || UI.emoTab || 'emote'; UI.emoTab = tab; const e = $('#emos'); e.className = 'on';
  const list = tab === 'emote' ? EMOTES : EMOJIS;
  const vis = list.filter(x => !x.ev || eventOn(x.ev) || (tab === 'emote' ? S.emotes[x.id] : S.emojis[x.id]));
  e.innerHTML = `<div class="emobox"><div class="tabs"><button class="${tab === 'emote' ? 'on' : ''}" data-et="emote">EMOTES</button><button class="${tab === 'emoji' ? 'on' : ''}" data-et="emoji">EMOJIS</button></div><div class="emogrid">` +
    vis.map(x => { const own = tab === 'emote' ? S.emotes[x.id] || (x.ev && eventOn(x.ev)) : S.emojis[x.id] || (x.ev && eventOn(x.ev)); const pic = tab === 'emoji' ? `<img src="${EMOJI_URL[x.id]}">` : `<div class="emi">${EMOTE_ICON[x.id] || ''}</div>`;
      return `<button class="emc ${own ? '' : 'lock'}" data-e="${x.id}">${pic}<b>${x.n}</b>${own ? '' : `<small>${fmt(x.price)}</small>`}${x.ev ? '<i class="lim">LIMITED</i>' : ''}</button>`; }).join('') + `</div></div>`;
  e.querySelectorAll('[data-et]').forEach(b => b.onclick = ev => { ev.stopPropagation(); sfx('click', .5); openEmotes(b.dataset.et); });
  e.querySelectorAll('[data-e]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const id = b.dataset.e, x = list.find(q => q.id === id); const own = tab === 'emote' ? S.emotes[id] || (x.ev && eventOn(x.ev)) : S.emojis[id] || (x.ev && eventOn(x.ev));
    if (!own){ if (S.coins < x.price){ sfx('bonk2', .5); toast('Need ' + fmt(x.price) + ' coins'); return; } S.coins -= x.price; (tab === 'emote' ? S.emotes : S.emojis)[id] = 1; sfx('bell2', .8); coinTick(); save(); toast('Unlocked ' + x.n + '!', '#5aff6a'); openEmotes(tab); return; }
    closeEmotes(); if (tab === 'emote') doEmote(id); else doEmoji(id); });
}
function closeEmotes(){ $('#emos').className = ''; }
const EMOTE_ICON = {
  default:'<svg viewBox="0 0 40 40"><circle cx="20" cy="8" r="5" fill="#ffd2a8" stroke="#1a0b2b" stroke-width="2.5"/><path d="M20 13v12M20 25l-7 10M20 25l7 10M20 17l-9 6M20 17l9-6" stroke="#1a0b2b" stroke-width="3.5" stroke-linecap="round"/></svg>',
  floss:'<svg viewBox="0 0 40 40"><path d="M8 14l24 12M8 26l24-12" stroke="#ff6af0" stroke-width="5" stroke-linecap="round"/></svg>',
  electro:'<svg viewBox="0 0 40 40"><path d="M22 3L8 23h11l-3 14 16-22H21z" fill="#ffe23b" stroke="#1a0b2b" stroke-width="2.5" stroke-linejoin="round"/></svg>',
  scenario:'<svg viewBox="0 0 40 40"><path d="M4 26c6-12 10-12 16 0s10 12 16 0" fill="none" stroke="#3ad6ff" stroke-width="5" stroke-linecap="round"/></svg>',
  boneless:'<svg viewBox="0 0 40 40"><path d="M4 32h32" stroke="#1a0b2b" stroke-width="3"/><ellipse cx="20" cy="27" rx="14" ry="4" fill="#ffd2a8" stroke="#1a0b2b" stroke-width="2.5"/><circle cx="30" cy="25" r="4" fill="#ffd2a8" stroke="#1a0b2b" stroke-width="2.5"/></svg>',
  wave:'<svg viewBox="0 0 40 40"><path d="M14 30V12c0-3 4-3 4 0v8-12c0-3 4-3 4 0v12-10c0-3 4-3 4 0v12-7c0-3 4-3 4 0v12c0 6-4 10-10 10s-8-3-10-6l-4-8c-1-3 2-4 4-2z" fill="#ffd2a8" stroke="#1a0b2b" stroke-width="2.5" stroke-linejoin="round"/></svg>',
  cheer:'<svg viewBox="0 0 40 40"><circle cx="20" cy="12" r="6" fill="#ffd2a8" stroke="#1a0b2b" stroke-width="2.5"/><path d="M20 18v12M20 30l-6 8M20 30l6 8M20 21L9 8M20 21l11-13" stroke="#1a0b2b" stroke-width="3.5" stroke-linecap="round"/></svg>',
  dance:'<svg viewBox="0 0 40 40"><path d="M14 6v20a5 4 0 1 1-3-4V10l16-4v16a5 4 0 1 1-3-4V9z" fill="#ff6af0" stroke="#1a0b2b" stroke-width="2.5" stroke-linejoin="round"/></svg>',
  flex:'<svg viewBox="0 0 40 40"><path d="M6 30c2-8 6-14 10-16l2-6c1-3 6-2 6 1l-2 6c6 0 12 4 12 10 0 5-4 9-10 9H10c-3 0-5-2-4-4z" fill="#ffd2a8" stroke="#1a0b2b" stroke-width="2.5" stroke-linejoin="round"/></svg>',
  spin:'<svg viewBox="0 0 40 40"><path d="M32 20a12 12 0 1 1-4-9M28 4v8h8" fill="none" stroke="#3ad6ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  takel:'<svg viewBox="0 0 40 40"><path d="M10 4h8v24h14v8H10z" fill="#5aff6a" stroke="#1a0b2b" stroke-width="3" stroke-linejoin="round"/></svg>',
  snowball:'<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="#fff" stroke="#1a0b2b" stroke-width="3"/><circle cx="15" cy="16" r="3" fill="#d8eaff"/><circle cx="24" cy="24" r="2" fill="#d8eaff"/></svg>',
};
// ---------- panels ----------
function closePanel(){ UI.panel = null; $('#panelbg').className = ''; UI.sel = []; if (UI.onClose){ const f = UI.onClose; UI.onClose = null; f(); } }
function openPanel(name, arg){
  UI.onClose = null; UI.panel = name; UI.arg = arg; const body = $('#pbody'), title = $('#ptitle'); $('#panelbg').className = 'on' + (name === 'style' ? ' low' : '');
  const fn = PANELS[name]; if (fn) fn(body, title, arg);
}
PANELS.pot = (b, t) => {
  t.textContent = 'THE POT'; const P = POTS.find(p => p.id === S.pot);
  let h = `<div class="sub">${P.n}: ${P.info}. Boil time ${boilTime().toFixed(1)}s${XMAS() ? '<br><b style="color:#5ab8ff">CHRISTMAS: every pot has 5% FROSTED chance (x5)</b>' : ''}</div>`;
  if (!S.recipes.length) h += `<div class="empty">No recipes yet. Roll the dice first!</div>`;
  h += S.recipes.map(id => { const bb = BID[id], ok = canCook(id); return `<div class="row">${thumb('b', id)}<div class="rt"><b style="color:${RAR[bb.r].col}">${esc(bb.n)}${bb.look.ev ? ' <i class="lim">LIMITED</i>' : ''}</b><small>${RAR[bb.r].name}  +${fmt(RAR[bb.r].inc*rbMult())}/s</small><div class="ings">${ingList(bb)}</div></div><button class="btn o ${ok ? 'go' : 'off'}" data-cook="${id}">${ok ? 'BOIL' : 'NEED MORE'}</button></div>`; }).join('');
  const e = eternalReady();
  if (S.book.gojo || S.book.cursed || e.have || S.cores){
    h += `<div class="row eternal">${thumb('b', 'eternal')}<div class="rt"><b style="color:#d8a010">ETERNAL STACK</b><small>${ETERNAL_NEEDS.map(id => `<span class="${S.shelf.some(x => x.id === id && x.lv >= MAXLV) ? 'got' : ''}">${BID[id].n} Lv${MAXLV}</span>`).join(' ')}<br><span class="${e.core ? 'got' : ''}">Eternal Core (Eclipse, Saturdays in Glitch World)</span> <span class="${e.pot ? 'got' : ''}">Rainbow Pot</span></small></div><button class="btn o ${e.ok ? 'go' : 'off'}" data-cook="eternal">${e.ok ? 'BOIL' : 'LOCKED'}</button></div>`;
  }
  b.innerHTML = h;
  b.querySelectorAll('[data-cook]').forEach(x => x.onclick = () => { if (!tutAllow('cook')) return; if (x.classList.contains('go')) startBoil(x.dataset.cook); else { sfx('bonk2', .4); toast(x.dataset.cook === 'eternal' ? 'Not ready yet' : 'Catch the missing ingredients in the zones'); } });
};
function ingList(bb){ const need = {}; bb.ing.forEach(i => need[i] = (need[i]||0) + 1); return Object.keys(need).map(i => `<span class="${(S.bag[i]||0) >= need[i] ? 'got' : ''}">${thumb('i', i)}${ING[i].n} ${Math.min(S.bag[i]||0, need[i])}/${need[i]} <small>(${ING[i].ev ? 'any zone' : ZONES[ING[i].z].n})</small></span>`).join(''); }
PANELS.recipe = (b, t, id) => { const bb = BID[id]; t.textContent = 'RECIPE'; b.innerHTML = `<div class="center">${thumb('b', id, null, 'bigth')}<h3 style="color:${RAR[bb.r].col}" class="o">${esc(bb.n)}</h3><div class="sub">${RAR[bb.r].name}  makes +${fmt(RAR[bb.r].inc*rbMult())}/s</div><div class="ings col">${ingList(bb)}</div><button class="btn o red" id="toss">THROW AWAY RECIPE</button></div>`; $('#toss').onclick = () => { S.recipes.splice(S.recipes.indexOf(id), 1); sfx('paper', .6); closePanel(); updateHud(); save(); }; };
PANELS.bag = (b, t) => {
  t.textContent = 'BAG ' + bagCount() + '/' + bagCap(); const nd = new Set(neededIngs());
  const keys = Object.keys(S.bag).sort((a, c) => (nd.has(a) ? 0 : 1) - (nd.has(c) ? 0 : 1) || ING[a].z - ING[c].z);
  let h = `<div class="sub">Full bag? Drop what you don't need, or sell it for coins. Green = a recipe needs it.</div>`;
  if (!keys.length) h += `<div class="empty">Your bag is empty. Catch runners in the zones!</div>`;
  h += keys.map(i => `<div class="row ${nd.has(i) ? 'need' : ''}">${thumb('i', i)}<div class="rt"><b>${ING[i].n} <span class="cnt">x${S.bag[i]}</span></b><small>${nd.has(i) ? 'A recipe needs this! ' : ''}Sells for ${fmt(ingValue(i))} each</small></div><div class="bbtns"><button class="btn o red sm" data-d1="${i}">DROP 1</button><button class="btn o red sm" data-da="${i}">DROP ALL</button><button class="btn o buy sm" data-s1="${i}">SELL 1</button><button class="btn o buy sm" data-sa="${i}">SELL ALL ${fmt(ingValue(i)*S.bag[i])}</button></div></div>`).join('');
  if (keys.length) h += `<div class="bar"><button class="btn o red" id="dropextra">DROP ALL NOT NEEDED</button><button class="btn o buy" id="sellextra">SELL ALL NOT NEEDED</button></div>`;
  b.innerHTML = h; const re = () => PANELS.bag(b, t);
  b.querySelectorAll('[data-d1]').forEach(x => x.onclick = () => { dropIng(x.dataset.d1, 1); re(); });
  b.querySelectorAll('[data-da]').forEach(x => x.onclick = () => { dropIng(x.dataset.da, 1e9); re(); });
  b.querySelectorAll('[data-s1]').forEach(x => x.onclick = () => { sellIng(x.dataset.s1, 1); re(); });
  b.querySelectorAll('[data-sa]').forEach(x => x.onclick = () => { sellIng(x.dataset.sa, 1e9); re(); });
  // "not needed" = more than every recipe together needs
  const extra = () => { const need = {}; for (const id of S.recipes) BID[id].ing.forEach(i => need[i] = (need[i]||0) + 1); const out = {}; for (const k in S.bag){ const e2 = S.bag[k] - (need[k]||0); if (e2 > 0) out[k] = e2; } return out; };
  if ($('#dropextra')) $('#dropextra').onclick = () => { const ex = extra(); for (const k in ex) dropIng(k, ex[k]); re(); };
  if ($('#sellextra')) $('#sellextra').onclick = () => { const ex = extra(); let tot = 0; for (const k in ex){ tot += ingValue(k)*ex[k]; S.bag[k] -= ex[k]; if (!S.bag[k]) delete S.bag[k]; } if (tot){ S.coins += tot; sfx('bell1', .6); coinTick(); toast('Sold extras for ' + fmt(tot)); save(); updateHud(); } re(); };
};
PANELS.shelf = (b, t) => {
  t.textContent = 'YOUR SHELF ' + S.shelf.length + '/' + shelfCap();
  const sel = UI.sel;
  let h = `<div class="sub">Tap 2 burgers to merge them. Same burger + same level = level up. Some special pairs make SECRET burgers!</div><div class="grid">`;
  h += [...S.shelf].sort((a,b) => burgerInc(b) - burgerInc(a)).map(it => { const bb = BID[it.id], M = it.mut && mutOf(it.mut);
    return `<div class="cell ${sel.includes(it.k) ? 'sel' : ''}" data-k="${it.k}" data-id="${it.id}" style="border-color:${RAR[bb.r].col}">${thumb('b', it.id, it.mut)}<b>${esc(bb.n)}</b><small>${it.id === 'eternal' ? ['Eternal','Ascended','Infinite'][it.stage] + ' ' + it.layers + '/10' : 'Lv ' + it.lv}${M ? ` <i style="color:${M.col}">${M.n}</i>` : ''}</small><em>+${fmt(burgerInc(it)*rbMult())}/s</em></div>`; }).join('');
  h += `</div><div class="bar">`;
  if (sel.length === 2) h += `<button class="btn o go" id="merge">MERGE</button>`;
  if (sel.length === 1){ const it = S.shelf.find(x => x.k === sel[0]); if (it){ if (it.id === 'eternal'){ const c = eternalUpCost(it); h += `<button class="btn o go" id="eup">${it.layers < 10 ? 'ADD LAYER' : it.stage < 2 ? 'ASCEND' : 'MAXED'} ${it.layers < 10 || it.stage < 2 ? fmt(c) : ''}</button>`; } else h += `<button class="btn o red" id="sell">SELL ${fmt(burgerInc(it)*rbMult()*30)}</button>`; } }
  h += `</div>`;
  b.innerHTML = h;
  b.querySelectorAll('.cell').forEach(c => c.onclick = () => { if (!tutAllow('shelfcell')) return; const k = +c.dataset.k; const i = sel.indexOf(k); if (i >= 0) sel.splice(i, 1); else { sel.push(k); if (sel.length > 2) sel.shift(); } sfx('click', .5); PANELS.shelf(b, t); });
  if ($('#merge')) $('#merge').onclick = () => { const [a, c] = sel; UI.sel = []; doMerge(a, c); };
  if ($('#sell')) $('#sell').onclick = () => { if (!tutAllow('sell')) return; const k = sel[0]; UI.sel = []; sellBurger(k); PANELS.shelf(b, t); };
  if ($('#eup')) $('#eup').onclick = () => eternalUp(sel[0]);
};
PANELS.shop = (b, t, tab='dice') => {
  t.textContent = 'SHOP'; UI.shopTab = tab;
  const tabs = [['dice','DICE'],['pots','POTS'],['nets','GEAR'],['upg','UPGRADES'],['base','MY BASE'],['rebirth','REBIRTH']];
  let h = `<div class="tabs">${tabs.map(([k,n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
  const item = (id, name, info, price, owned, eq, col) => `<div class="row"><div class="sw" style="background:${col}"></div><div class="rt"><b>${name}</b><small>${info}</small></div><button class="btn o ${eq ? 'off' : owned ? 'go' : S.coins >= price ? 'buy' : 'off'}" data-buy="${id}">${eq ? 'EQUIPPED' : owned ? 'EQUIP' : fmt(price)}</button></div>`;
  if (tab === 'dice') h += DICE.map(d => item(d.id, d.n, `Roll every ${d.cd}s  Luck x${d.boost}`, d.price, S.owned[d.id], S.dice === d.id, d.col)).join('');
  if (tab === 'pots') h += POTS.map(p => item(p.id, p.n, p.info, p.price, S.owned[p.id], S.pot === p.id, hex(p.col))).join('');
  if (tab === 'nets'){ h += NETS.map(n => item(n.id, n.n, `Reach ${n.range}  Catches ${n.power} at once${n.slow ? '  Slows runners' : ''}`, n.price, S.owned[n.id], S.net === n.id, '#ffc81f')).join('');
    h += `<div class="row"><div class="sw" style="background:#ff6a3a"></div><div class="rt"><b>JETPACK</b><small>Fly over the bases in the trading plaza (hold FLY)</small></div><button class="btn o ${S.jetpack ? 'off' : S.coins >= JETPACK_PRICE ? 'buy' : 'off'}" id="jet">${S.jetpack ? 'OWNED' : fmt(JETPACK_PRICE)}</button></div>`; }
  if (tab === 'upg') h += UPGS.map(u => { const l = S.upg[u.id], max = l >= u.max; return `<div class="row"><div class="sw" style="background:#7afff0"></div><div class="rt"><b>${u.n} <small>Lv ${l}/${u.max}</small></b><small>${u.info(l)}</small></div><button class="btn o ${max ? 'off' : S.coins >= upgCost(u.id) ? 'buy' : 'off'}" data-up="${u.id}">${max ? 'MAX' : fmt(upgCost(u.id))}</button></div>`; }).join('');
  if (tab === 'base'){ h += `<div class="sub">How your tiny base looks in the TRADING PLAZA. Everybody sees it!</div><h3 class="o">COLORS</h3>`;
    h += BASE_COLS.filter(c => !c.ev || eventOn(c.ev) || S.decor['col_' + c.id]).map(c => { const own = !c.price || S.decor['col_' + c.id] || (c.ev && eventOn(c.ev)); return `<div class="row"><div class="sw" style="background:linear-gradient(135deg,${hex(c.deck)} 50%,${hex(c.aw)} 50%)"></div><div class="rt"><b>${c.n}${c.ev ? ' <i class="lim">LIMITED</i>' : ''}</b></div><button class="btn o ${S.baseCol === c.id ? 'off' : own ? 'go' : S.coins >= c.price ? 'buy' : 'off'}" data-bc="${c.id}">${S.baseCol === c.id ? 'USING' : own ? 'USE' : fmt(c.price)}</button></div>`; }).join('');
    h += `<h3 class="o">DECORATIONS <small>(up to 3)</small></h3>` + DECOR.filter(d => !d.ev || eventOn(d.ev) || S.decor[d.id]).map(d => { const own = !d.price || S.decor[d.id] || (d.ev && eventOn(d.ev)), on = S.decorOn.includes(d.id); return `<div class="row"><div class="sw" style="background:#ffd86a"></div><div class="rt"><b>${d.n}${d.ev ? ' <i class="lim">LIMITED</i>' : ''}</b></div><button class="btn o ${on ? 'red' : own ? 'go' : S.coins >= d.price ? 'buy' : 'off'}" data-dc="${d.id}">${on ? 'REMOVE' : own ? 'PLACE' : fmt(d.price)}</button></div>`; }).join(''); }
  if (tab === 'rebirth'){ const c = rebirthCost();
    h += `<div class="center"><h3 class="o" style="color:#ff6af0">REBIRTH ${S.rebirths + 1}</h3><div class="sub">Start over with money x${(1 + .5*(S.rebirths + 1)).toFixed(1)} forever and +1 Rebirth Token.<br>You keep: Index, your look, emotes, base looks, ETERNAL STACK, Rebirth Shop perks.${S.rebirths === 0 ? '<br><b>Unlocks GLITCH WORLD!</b>' : ''}</div><button class="btn o ${S.coins >= c ? 'go' : 'off'}" id="rb">REBIRTH ${fmt(c)}</button></div><h3 class="o">REBIRTH SHOP  <span style="color:#ff6af0">${S.tokens} tokens</span></h3>`;
    h += RB_PERKS.map(p => `<div class="row"><div class="sw" style="background:#ff6af0"></div><div class="rt"><b>${p.n}</b><small>${p.info}</small></div><button class="btn o ${S.perks[p.id] ? 'off' : S.tokens >= p.cost ? 'buy' : 'off'}" data-perk="${p.id}">${S.perks[p.id] ? 'OWNED' : p.cost + ' TOKEN' + (p.cost > 1 ? 'S' : '')}</button></div>`).join(''); }
  b.innerHTML = h; const re = () => PANELS.shop(b, t, tab);
  b.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { sfx('click', .5); PANELS.shop(b, t, x.dataset.tab); });
  b.querySelectorAll('[data-buy]').forEach(x => x.onclick = () => buyItem(x.dataset.buy, tab));
  b.querySelectorAll('[data-up]').forEach(x => x.onclick = () => { const id = x.dataset.up, c = upgCost(id), U = UPGS.find(u => u.id === id); if (S.upg[id] >= U.max || S.coins < c) { sfx('bonk2', .4); return; } S.coins -= c; S.upg[id]++; sfx('bell1', .8); coinTick(); save(); re(); updateHud(); });
  b.querySelectorAll('[data-perk]').forEach(x => x.onclick = () => { const p = RB_PERKS.find(q => q.id === x.dataset.perk); if (S.perks[p.id] || S.tokens < p.cost){ sfx('bonk2', .4); return; } S.tokens -= p.cost; S.perks[p.id] = 1; sfx('bell3', .8); save(); re(); });
  b.querySelectorAll('[data-bc]').forEach(x => x.onclick = () => { const c = BASE_COLS.find(q => q.id === x.dataset.bc); const own = !c.price || S.decor['col_' + c.id] || (c.ev && eventOn(c.ev)); if (!own){ if (S.coins < c.price){ sfx('bonk2', .4); toast('Not enough coins'); return; } S.coins -= c.price; S.decor['col_' + c.id] = 1; sfx('bell2', .8); coinTick(); } S.baseCol = c.id; save(); re(); NET.sendLook && NET.sendLook(); });
  b.querySelectorAll('[data-dc]').forEach(x => x.onclick = () => { const d = DECOR.find(q => q.id === x.dataset.dc); const on = S.decorOn.indexOf(d.id); if (on >= 0){ S.decorOn.splice(on, 1); sfx('click', .5); } else { const own = !d.price || S.decor[d.id] || (d.ev && eventOn(d.ev)); if (!own){ if (S.coins < d.price){ sfx('bonk2', .4); toast('Not enough coins'); return; } S.coins -= d.price; S.decor[d.id] = 1; coinTick(); } S.decorOn.push(d.id); if (S.decorOn.length > 3) S.decorOn.shift(); sfx('bell2', .8); } save(); re(); NET.sendLook && NET.sendLook(); });
  if ($('#jet')) $('#jet').onclick = () => { if (S.jetpack) return; if (S.coins < JETPACK_PRICE){ sfx('bonk2', .4); toast('Need ' + fmt(JETPACK_PRICE) + ' coins'); return; } S.coins -= JETPACK_PRICE; S.jetpack = 1; sfx('bell3', .8); coinTick(); save(); toast('JETPACK! Hold FLY in the trading plaza', '#5aff6a', 3.5); re(); };
  if ($('#rb')) $('#rb').onclick = () => { if (S.coins >= rebirthCost()) doRebirth(); else { sfx('bonk2', .4); toast('Need ' + fmt(rebirthCost()) + ' coins'); } };
};
function buyItem(id, tab){
  const list = tab === 'dice' ? DICE : tab === 'pots' ? POTS : NETS, it = list.find(x => x.id === id);
  if (!S.owned[id]){ if (S.coins < it.price){ sfx('bonk2', .4); toast('Not enough coins'); return; } S.coins -= it.price; S.owned[id] = 1; sfx('bell2', .8); coinTick(); }
  else sfx('click', .6);
  if (tab === 'dice'){ S.dice = id; setDice(); } else if (tab === 'pots'){ S.pot = id; setPot(); } else S.net = id;
  save(); PANELS.shop($('#pbody'), $('#ptitle'), tab); updateHud();
}
// ---------- INDEX: every burger, what it makes, how many exist in the whole game ----------
PANELS.index = (b, t, tab='burgers') => {
  const tot = B.length, got = B.filter(x => S.book[x.id]).length; t.textContent = 'INDEX ' + got + '/' + tot;
  const C = NET.counts || null; // {id: {all:n, muts:{mut:n}}}
  let h = `<div class="tabs"><button class="${tab === 'burgers' ? 'on' : ''}" data-it="burgers">BURGERS</button><button class="${tab === 'muts' ? 'on' : ''}" data-it="muts">MUTATIONS</button></div>`;
  h += `<div class="sub">${C ? 'Numbers = how many exist in the WHOLE game right now (all players).' : 'Play online once to see how many of each exist in the whole game.'}</div>`;
  if (tab === 'muts'){ h += MUTS.map(m => `<div class="row"><div class="sw" style="background:${m.col}"></div><div class="rt"><b style="color:${m.col}" class="o">${m.n.toUpperCase()}${m.ev ? ' <i class="lim">LIMITED</i>' : ''}</b><small>Money x${m.x}${m.w ? ' . more likely in ' + WEATHER.find(w => w.id === m.w).n : m.ev ? ' . ' + EVENTS.find(e => e.id === m.ev).tag + ' only' : ''}${C && C._muts ? ' . ' + (C._muts[m.id] || 0) + ' in the game' : ''}</small></div></div>`).join(''); }
  else for (const r of RORDER){ const list = B.filter(x => x.r === r && !x.look.ev); h += idxGroup(RAR[r].name.toUpperCase(), RAR[r].col, list, C, r); }
  if (tab === 'burgers') for (const ev of EVENTS){ const list = B.filter(x => x.look.ev === ev.id); if (list.length) h += idxGroup('LIMITED . ' + ev.tag.toUpperCase(), ev.col, list, C); }
  b.innerHTML = h;
  b.querySelectorAll('[data-it]').forEach(x => x.onclick = () => { sfx('click', .5); PANELS.index(b, t, x.dataset.it); });
  b.querySelectorAll('[data-b]').forEach(c => c.onclick = () => { const x = BID[c.dataset.b]; if (!S.book[x.id]) { toast(x.r === 'S' ? 'Merge the right 2 burgers to find this one' : x.r === 'X' ? 'The best burger in the game. Nobody knows how...' : x.look.ev ? (eventOn(x.look.ev) ? 'Limited! Roll the dice during the event' : 'This one is gone forever') : 'Roll the dice to find this one'); return; } sfx('click', .5); openPanel('burger', x.id); });
};
function idxGroup(title, col, list, C, r){ let h = `<h3 class="o" style="color:${col}">${title}${r ? `  <small>+${fmt(RAR[r].inc)}/s</small>` : ''}</h3><div class="grid">`;
  h += list.map(x => { const n = C && C[x.id] ? C[x.id].all : 0; const badge = C ? (n === 1 ? '<i class="one">1 OF 1</i>' : `<i class="cnt2">${n} exist</i>`) : '';
    return S.book[x.id] ? `<div class="cell" data-b="${x.id}" style="border-color:${col}">${thumb('b', x.id)}<b>${esc(x.n)}</b><small>+${fmt(RAR[x.r].inc)}/s</small>${badge}</div>` : `<div class="cell lock" data-b="${x.id}"><div class="q o">?</div><b>${x.r === 'S' ? 'Secret merge' : '???'}</b>${badge}</div>`; }).join('') + '</div>'; return h; }
PANELS.burger = (b, t, id) => { const x = BID[id], C = NET.counts && NET.counts[id]; t.textContent = 'INDEX';
  let h = `<div class="center">${thumb('b', id, null, 'bigth')}<h3 class="o" style="color:${RAR[x.r].col}">${esc(x.n)}</h3><div class="sub">${RAR[x.r].name}${x.look.ev ? ' . LIMITED ' + EVENTS.find(e => e.id === x.look.ev).tag : ''} . ${x.ing.length ? x.ing.map(i => ING[i].n).join(' + ') : 'secret merge'}${C ? `<br><b>${C.all} in the whole game</b>` : ''}</div></div>`;
  h += `<div class="row"><div class="rt"><b>No mutation</b><small>+${fmt(burgerInc({id, lv:1}))}/s${C ? ' . ' + ((C.muts && C.muts._none) || 0) + ' exist' : ''}</small></div></div>`;
  h += MUTS.map(m => { const n = C && C.muts ? (C.muts[m.id] || 0) : null; return `<div class="row"><div class="sw" style="background:${m.col}"></div><div class="rt"><b style="color:${m.col}" class="o">${m.n}</b><small>+${fmt(burgerInc({id, lv:1, mut:m.id}))}/s${n !== null ? ' . ' + n + ' exist' : ''}</small></div>${n === 1 ? '<i class="one">1 OF 1</i>' : ''}</div>`; }).join('');
  h += `<div class="sub">Each level doubles and a half the money (Lv 5 = x39).</div><button class="btn o wide" id="back">BACK</button>`; b.innerHTML = h; $('#back').onclick = () => openPanel('index'); };
PANELS.map = (b, t) => {
  t.textContent = 'ZONES';
  b.innerHTML = `<div class="sub">Runners carry ingredients. Rare ones only show up after you've seen them in a recipe.${XMAS() ? '<br><b style="color:#ff4a5a">CHRISTMAS: holiday runners in every zone!</b>' : ''}${isEclipse() ? '<br><b style="color:#d8a010">ECLIPSE TODAY! The Eternal Core is running around in Glitch World!</b>' : '<br>Eclipse: every Saturday in Glitch World.'}</div>` +
    ZONES.map((z, i) => { const open = S.zones[i], lockRb = z.rebirth && S.rebirths < 1; const ings = Object.keys(ING).filter(k => ING[k].z === i && !ING[k].eclipse && !ING[k].ev);
      return `<div class="row zone" style="background:linear-gradient(90deg,${hex(z.sky)}55,#fff)"><div class="rt"><b>${z.n.toUpperCase()}</b><div class="ings small">${ings.map(k => S.seen[k] || i === 0 ? thumb('i', k) : '<span class="qi">?</span>').join('')}</div></div><button class="btn o ${open ? 'go' : lockRb ? 'off' : S.coins >= z.price ? 'buy' : 'off'}" data-z="${i}">${open ? 'GO' : lockRb ? 'NEEDS REBIRTH' : fmt(z.price)}</button></div>`; }).join('');
  b.querySelectorAll('[data-z]').forEach(x => x.onclick = () => { const i = +x.dataset.z, z = ZONES[i];
    if (!tutAllow('zone' + i)) return;
    if (S.zones[i]) { sfx('click', .6); goZone(i); return; }
    if (z.rebirth && S.rebirths < 1){ toast('Rebirth once to open Glitch World'); sfx('bonk2', .4); return; }
    if (S.coins < z.price){ toast('Need ' + fmt(z.price) + ' coins'); sfx('bonk2', .4); return; }
    S.coins -= z.price; S.zones[i] = 1; sfx('bell3', .8); toast(z.n.toUpperCase() + ' UNLOCKED!', '#5aff6a'); save(); PANELS.map(b, t); });
};
PANELS.style = (b, t) => {
  t.textContent = 'YOUR LOOK';
  const row = (k, list) => `<div class="srow"><b>${{skin:'SKIN', hair:'HAIR', shirt:'SHIRT', pants:'PANTS', hat:'HAT COLOR'}[k]}</b><div>${list.map(c => `<i class="dot ${S.look[k] === c ? 'on' : ''}" data-k="${k}" data-c="${c}" style="background:${hex(c)}"></i>`).join('')}</div></div>`;
  const hats = HATS.filter(h => h !== 'santa' || XMAS() || S.look.hatType === 'santa');
  b.innerHTML = `<div class="srow"><b>BODY</b><div>${BODIES.map(x => `<button class="hb ${S.look.body === x.id ? 'on' : ''}" data-body="${x.id}">${x.n.toUpperCase()}</button>`).join('')}</div></div>` + row('skin', SKINS) + row('hair', HAIRS) + row('shirt', COLS) + row('pants', COLS) + `<div class="srow"><b>HAT</b><div>${hats.map(h => `<button class="hb ${S.look.hatType === h ? 'on' : ''}" data-h="${h}">${h.toUpperCase()}</button>`).join('')}</div></div>` + row('hat', COLS);
  const re = () => { buildPlayer(); save(); PANELS.style(b, t); NET.sendLook && NET.sendLook(); };
  b.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { S.look[x.dataset.k] = +x.dataset.c; sfx('click', .5); re(); });
  b.querySelectorAll('[data-h]').forEach(x => x.onclick = () => { S.look.hatType = x.dataset.h; sfx('plop', .5); re(); });
  b.querySelectorAll('[data-body]').forEach(x => x.onclick = () => { S.look.body = x.dataset.body; sfx('plop', .5); re(); });
};
PANELS.board = (b, t, tab='time') => {
  t.textContent = 'LEADERBOARD';
  const L = NET.board;
  const tabs = [['time','TIME PLAYED'],['rich','RICHEST'],['duels','DUEL WINS'],['eternal','ETERNAL']];
  let h = `<div class="tabs">${tabs.map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
  if (!L){ h += `<div class="empty">The leaderboard is online. Go through the ONLINE portal once to load it!</div>`; NET.loadBoard && NET.loadBoard(() => { if (UI.panel === 'board') PANELS.board(b, t, tab); }); }
  else { const rows = (L[tab] || []); h += rows.map((r, i) => `<div class="lb ${r.n === S.name ? 'you' : ''}"><span class="o">${i + 1}</span><b>${esc(r.n)}</b><em>${tab === 'time' ? fmtTime(r.v) : tab === 'rich' ? fmt(r.v) : r.v}</em></div>`).join('') || '<div class="empty">Nobody yet!</div>'; }
  b.innerHTML = h;
  b.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => PANELS.board(b, t, x.dataset.tab));
};
PANELS.news = (b, t) => { t.textContent = "WHAT'S NEW"; b.innerHTML = UPDATES.map(u => `<h3 class="o">UPDATE ${u.v} <small>${u.date}</small></h3><ul>${u.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join(''); };
PANELS.settings = (b, t) => {
  t.textContent = 'SETTINGS';
  const g = S.settings.gfx;
  b.innerHTML = `<div class="srow"><b>MUSIC</b><input type="range" min="0" max="1" step=".05" value="${S.settings.music}" id="smus"></div><div class="srow"><b>SOUNDS</b><input type="range" min="0" max="1" step=".05" value="${S.settings.sfx}" id="ssfx"></div>
  <div class="srow"><b>GRAPHICS</b><div>${[['auto','AUTO'],['2','HIGH'],['1','MEDIUM'],['0','LOW']].map(([k, n]) => `<button class="hb ${g === k ? 'on' : ''}" data-g="${k}">${n}</button>`).join('')}</div></div>
  <div class="srow"><b>USERNAME</b><input id="sname" maxlength="16" value="${esc(S.name)}"><button class="btn o go" id="sname2">SAVE</button></div>
  <div class="srow"><b>DEV CODE</b><input id="sdev" maxlength="40" placeholder="owner only" value="${esc(S.devCode || '')}"><button class="btn o go" id="sdev2">SAVE</button></div>
  <div class="sub">Stats: ${S.dwins} duel wins, ${S.dlosses} duel losses, played ${fmtTime(S.played)}, ${S.rebirths} rebirths.</div>
  <button class="btn o" id="help">HOW TO PLAY</button> <button class="btn o" id="rtut">REPLAY TUTORIAL</button> <button class="btn o" id="cred">CREDITS</button><br><br><button class="btn o red" id="reset">RESET SAVE</button><div class="sub">Cook Burgers v${VERSION}</div>`;
  $('#smus').oninput = e => { S.settings.music = +e.target.value; setVolumes(); save(); };
  $('#ssfx').oninput = e => { S.settings.sfx = +e.target.value; setVolumes(); save(); };
  b.querySelectorAll('[data-g]').forEach(x => x.onclick = () => { S.settings.gfx = x.dataset.g; if (x.dataset.g !== 'auto') setGfx(+x.dataset.g); save(); sfx('click', .5); PANELS.settings(b, t); });
  $('#sname2').onclick = () => { const n = cleanName($('#sname').value); if (n.length >= 3){ S.name = n; save(); buildPlayer(); toast('Username saved'); NET.sendLook && NET.sendLook(); } };
  $('#sdev2').onclick = () => { S.devCode = $('#sdev').value.trim(); save(); toast('Saved. It gets checked when you go online'); };
  $('#help').onclick = () => openPanel('help'); $('#cred').onclick = () => openPanel('credits');
  $('#rtut').onclick = () => { closePanel(); if (W.mode !== 'home'){ toast('Go home first'); return; } tutStart(); };
  $('#reset').onclick = () => { if ($('#reset').dataset.sure){ localStorage.removeItem(SAVE_KEY); try { if (window.AndroidSave) AndroidSave.set(''); } catch(e){} location.reload(); } else { $('#reset').dataset.sure = 1; $('#reset').textContent = 'TAP AGAIN TO RESET EVERYTHING'; } };
};
PANELS.credits = (b, t) => { t.textContent = 'CREDITS'; b.innerHTML = `<ul><li>Game: ${esc(S.ownerName || 'the Cook Burgers owner')}</li><li>3D characters + animations: Quaternius (Ultimate Animated Character Pack, CC0)</li><li>Ground, wood, stone, metal textures: Poly Haven (CC0)</li><li>Plaza music: "Bossa Town" (OpenGameArt, CC0)</li><li>Christmas music: "Cheerful Christmas Time" (OpenGameArt, CC0)</li><li>3D engine: three.js (MIT)</li></ul><button class="btn o wide" id="back">BACK</button>`; $('#back').onclick = () => openPanel('settings'); };
PANELS.help = (b, t) => { t.textContent = 'HOW TO PLAY'; b.innerHTML = `<ol class="help"><li><b>ROLL</b> the dice at your base to get a burger recipe.</li><li>Step on the <b>ZONES</b> portal. Burger runners carry the ingredients above their heads. The glowing ones are what you need: follow the yellow arrow and swing your <b>NET</b>.</li><li>Bag full? Tap <b>BAG</b> to drop or sell what you don't need.</li><li>Go home and <b>BOIL</b> it in the pot. The burger jumps on your shelf and makes money forever.</li><li>Pots can give <b>mutations</b> (Gold, Diamond, Rainbow...). Weather makes some mutations more likely.</li><li><b>Merge</b> 2 of the same burger at the same level to level it up. Some pairs make secret burgers.</li><li>Step on the <b>ONLINE</b> portal to join a server: trade with people and DUEL them. Steal their burger from their base, first to 3 points wins it!</li><li>Tap the smiley button for <b>emotes</b> and <b>emojis</b>.</li></ol>`; };

PANELS.servers = (b, t) => { t.textContent = 'PLAY ONLINE'; b.innerHTML = `<div class="center"><h3 class="o" style="color:#b08aff">COMING VERY SOON</h3><div class="sub">The online servers (trading plaza, trades, real duels) are being built right now. This test version is single player.</div><button class="btn o go wide" id="sp">BACK TO SINGLE PLAYER</button></div>`; $('#sp').onclick = closePanel; };
