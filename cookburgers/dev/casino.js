// ================= COOK BURGERS: LUCK (burger crates, slot machine, lucky wheel) =================
// prices scale with how much you make, so it stays fair at every point in the game. One "base" = about 1 minute of your money.
function luckBase(){ return Math.max(100, Math.round(ips()*60)); }
const CRATES = [
  {id:'basic', n:'BURGER CRATE', col:'#ff9a3a', k:3, w:{C:55, R:30, E:11, L:3.5, M:.5}, mut:0},
  {id:'gold', n:'GOLDEN CRATE', col:'#ffd21f', k:15, w:{R:40, E:35, L:18, M:6, A:1}, mut:.15},
  {id:'galaxy', n:'GALAXY CRATE', col:'#b06aff', k:80, w:{E:30, L:40, M:22, A:8}, mut:.35}];
function crateCost(c){ return luckBase()*c.k; }
function luckPool(r){ return B.filter(b => b.r === r && !b.look.secret && !b.look.eternal && !b.look.ev && b.id !== 'ownerb'); }
function pickW(w){ let tot = 0; for (const k in w) tot += w[k]; let x = Math.random()*tot; for (const k in w){ x -= w[k]; if (x <= 0) return k; } return Object.keys(w)[0]; }
function crateRoll(c){ const r = pickW(c.w), pool = luckPool(r).length ? luckPool(r) : luckPool('C'), b = pool[Math.floor(Math.random()*pool.length)];
  const mpool = MUTS.filter(m => !m.ev && m.x <= 8); const mut = Math.random() < c.mut ? mpool[Math.floor(Math.random()*mpool.length)].id : null; return {id:b.id, mut}; }
// give a prize burger: shelf if there's room, otherwise sold right away
function giveLuckBurger(p, why){ const it = {id:p.id, lv:1, mut:p.mut, k:S.nextK++}; const isNew = !S.book[p.id]; S.book[p.id] = 1;
  if (S.shelf.length < shelfCap()){ S.shelf.push(it); refreshShelf(it.k); } else { const v = burgerInc(it)*rbMult()*30; S.coins += v; toast('Shelf full: sold it for ' + fmt(v), '#ffe23b', 3); }
  if (RORDER.indexOf(BID[p.id].r) >= 2 || p.mut || isNew) rareReveal(it, isNew ? 'NEW BURGER!' : why); else { sfx('bell2', .7); toast('You got ' + BID[p.id].n + '!', RAR[BID[p.id].r].col, 3); }
  typeof questAdd === 'function' && questAdd('luck', 1); save(); }
function pay(cost){ if (S.coins < cost){ sfx('bonk2', .4); toast('Need ' + fmt(cost) + ' coins', '#ff8a8a'); return false; } S.coins -= cost; coinTick(); return true; }
// ---- crate opening: a strip of cards flies by and slows down on your prize ----
function openCrate(c, free){ if (UI.luckBusy) return; if (!free && !pay(crateCost(c))) return; UI.luckBusy = true; closePanel();
  const prize = crateRoll(c), N = 42, WIN = 36, cards = Array.from({length:N}, (_, i) => i === WIN ? prize : crateRoll(c));
  const e = document.createElement('div'); e.className = 'crateo'; e.style.setProperty('--c', c.col);
  e.innerHTML = `<div class="ct o">${c.n}</div><div class="strip"><div class="mark"></div><div class="cards">${cards.map(p => `<div class="cc" style="--r:${RAR[BID[p.id].r].col}">${thumb('b', p.id, p.mut)}<b class="o">${RAR[BID[p.id].r].name}</b></div>`).join('')}</div></div>`;
  document.body.appendChild(e); sfx('ui_whoosh', .8);
  const strip = e.querySelector('.cards'), CW = 112, jitter = (Math.random() - .5)*70, endX = -(WIN*CW + CW/2) + jitter;
  requestAnimationFrame(() => { strip.style.transform = `translateX(calc(50% + ${endX}px))`; });
  let last = 0; const t0 = performance.now(), tick = () => { const m = new DOMMatrix(getComputedStyle(strip).transform), i = Math.floor(-m.m41/CW); if (i !== last){ last = i; tone(900 + Math.random()*80, .03, 'square', .03); } if (performance.now() - t0 < 5600) requestAnimationFrame(tick); }; tick();
  setTimeout(() => { e.querySelectorAll('.cc')[WIN].classList.add('win'); sfx('bell3', .8); }, 5700);
  setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 400); UI.luckBusy = false; giveLuckBurger(prize, c.n); }, 6700); }
// ---- slot machine ----
const SLOT = [{r:'C', w:30, x:5}, {r:'R', w:22, x:10}, {r:'E', w:16, x:25}, {r:'L', w:10, x:60}, {r:'M', w:6, x:200}, {r:'A', w:3, x:1000}];
function slotSym(){ let x = Math.random()*87; for (const s of SLOT){ x -= s.w; if (x <= 0) return s; } return SLOT[0]; }
function slotFace(s){ const b = luckPool(s.r)[0] || B[0]; return `<div class="sym" style="--r:${RAR[s.r].col}">${thumb('b', b.id)}</div>`; }
function spinSlots(bet){ if (UI.luckBusy) return; if (!pay(bet)) return; UI.luckBusy = true; const res = [slotSym(), slotSym(), slotSym()]; sfx('ui_whoosh', .6);
  document.querySelectorAll('.reel').forEach((rl, i) => { const strip = Array.from({length:18 + i*6}, () => slotSym()); strip.push(res[i]); rl.innerHTML = `<div class="rs">${strip.map(slotFace).join('')}</div>`; const rs = rl.firstChild;
    rs.style.transition = 'none'; rs.style.transform = 'translateY(0)'; requestAnimationFrame(() => requestAnimationFrame(() => { rs.style.transition = `transform ${1.6 + i*.6}s cubic-bezier(.15,.85,.25,1.04)`; rs.style.transform = `translateY(-${(strip.length - 1)*80}px)`; }));
    setTimeout(() => { tone(520 + i*120, .08, 'square', .05); rl.classList.add('stop'); setTimeout(() => rl.classList.remove('stop'), 300); }, (1.6 + i*.6)*1000); });
  setTimeout(() => { UI.luckBusy = false; let win = 0, msg = '';
    if (res[0].r === res[1].r && res[1].r === res[2].r){ win = bet*res[0].x; msg = '3 ' + RAR[res[0].r].name.toUpperCase() + '! x' + res[0].x; }
    else if (res[0].r === res[1].r){ win = Math.round(bet*1.5); msg = 'First 2 match! x1.5'; }
    const out = $('#slotMsg'); if (win){ S.coins += win; coinTick(); if (out){ out.textContent = msg + '  +' + fmt(win); out.className = 'o big ' + (res[0].x >= 25 && res[0].r === res[2].r ? 'jack' : ''); }
      if (win >= bet*25){ sfx('boom', .6); sfx('ui_levelup', 1); W.shake = .5; bigWin('JACKPOT!', '+' + fmt(win) + ' coins'); } else sfx('bell2', .8); }
    else { sfx('bonk2', .3); if (out){ out.textContent = 'No match. Try again!'; out.className = 'o'; } }
    typeof questAdd === 'function' && questAdd('luck', 1); save(); }, 3000); }
function bigWin(t, s){ const e = document.createElement('div'); e.className = 'partyin bigwin'; e.innerHTML = `<div class="o">${t}</div><small class="o">${esc(s)}</small>`; document.body.appendChild(e); setTimeout(() => e.remove(), 3200); }
// ---- lucky wheel: 1 free spin every day ----
function wheelSegs(){ const b = luckBase(); const segs = [
  {n:fmt(b*2), c:'#ff9a3a', coins:b*2, w:20}, {n:'BURGER CRATE', c:'#ffb84a', crate:'basic', w:14}, {n:fmt(b*5), c:'#3ac06a', coins:b*5, w:16}, {n:fmt(b*3), c:'#3a9aff', coins:b*3, w:18},
  {n:'GOLDEN CRATE', c:'#ffd21f', crate:'gold', w:7}, {n:fmt(b*10), c:'#b05aff', coins:b*10, w:10}, {n:fmt(b*25), c:'#ff4a8a', coins:b*25, w:5}, {n:'JACKPOT', c:'#1a0b2b', coins:b*100, w:1.2, jack:1}];
  if (typeof XMAS === 'function' && XMAS()) segs[1] = {n:'GINGERBREAD', c:'#c8743a', ginger:1, w:10};
  return segs; }
function today(){ const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function spinWheel(free){ if (UI.luckBusy) return; const cost = luckBase()*8; if (!free && !pay(cost)) return; if (free) S.wheelDay = today(); UI.luckBusy = true; save();
  const segs = wheelSegs(); let tot = 0; segs.forEach(s => tot += s.w); let x = Math.random()*tot, win = 0; for (let i = 0; i < segs.length; i++){ x -= segs[i].w; if (x <= 0){ win = i; break; } }
  const n = segs.length, slice = 360/n, wh = $('#wheel'); if (!wh){ UI.luckBusy = false; return; }
  const turns = 6*360 + (360 - (win*slice + slice/2)) + (Math.random() - .5)*slice*.7; UI.wheelA = (UI.wheelA || 0) - ((UI.wheelA || 0) % 360) + turns;
  wh.style.transition = 'transform 5s cubic-bezier(.12,.8,.2,1)'; wh.style.transform = `rotate(${UI.wheelA}deg)`; sfx('ui_whoosh', .7);
  let lastSeg = -1; const t0 = performance.now(), tk = () => { const m = new DOMMatrix(getComputedStyle(wh).transform), a = ((Math.atan2(m.b, m.a)*180/Math.PI) + 360) % 360, sg = Math.floor(a/slice); if (sg !== lastSeg){ lastSeg = sg; tone(1100, .025, 'square', .035); } if (performance.now() - t0 < 5000) requestAnimationFrame(tk); }; tk();
  setTimeout(() => { UI.luckBusy = false; const s = segs[win];
    if (s.coins){ S.coins += s.coins; coinTick(); if (s.w <= 5){ sfx('boom', .6); W.shake = .4; bigWin(s.jack ? 'JACKPOT!' : 'BIG WIN!', '+' + fmt(s.coins) + ' coins'); } else { sfx('bell2', .8); toast('+' + fmt(s.coins) + ' coins!', '#ffe23b', 3); } }
    else if (s.crate){ openCrate(CRATES.find(c => c.id === s.crate), true); return; }
    else if (s.ginger){ const g = BID.gingerb || B.find(b => b.look.ev); if (g) giveLuckBurger({id:g.id, mut:null}, 'LUCKY WHEEL'); }
    typeof questAdd === 'function' && questAdd('luck', 1); save(); if (UI.panel === 'casino') PANELS.casino($('#pbody'), $('#ptitle'), 'wheel'); }, 5200); }
function wheelSvg(){ const segs = wheelSegs(), n = segs.length, r = 140; let h = '';
  segs.forEach((s, i) => { const a0 = (i/n)*Math.PI*2 - Math.PI/2, a1 = ((i + 1)/n)*Math.PI*2 - Math.PI/2, mid = (a0 + a1)/2;
    h += `<path d="M150 150 L${150 + r*Math.cos(a0)} ${150 + r*Math.sin(a0)} A${r} ${r} 0 0 1 ${150 + r*Math.cos(a1)} ${150 + r*Math.sin(a1)}Z" fill="${s.c}" stroke="#1a0b2b" stroke-width="4"/>`;
    h += `<text x="${150 + 88*Math.cos(mid)}" y="${150 + 88*Math.sin(mid)}" transform="rotate(${mid*180/Math.PI + (Math.cos(mid) < 0 ? 180 : 0)} ${150 + 88*Math.cos(mid)} ${150 + 88*Math.sin(mid)})" text-anchor="middle" dominant-baseline="middle" class="wt">${esc(s.n)}</text>`; });
  return `<svg viewBox="0 0 300 300" id="wheel" style="transform:rotate(${UI.wheelA || 0}deg)">${h}<circle cx="150" cy="150" r="26" fill="#ffe23b" stroke="#1a0b2b" stroke-width="5"/></svg>`; }
// ---- the LUCK panel ----
PANELS.casino = (b, t, tab='crates') => { t.textContent = 'LUCK'; UI.luckTab = tab;
  let h = `<div class="tabs">${[['crates','CRATES'],['slots','SLOTS'],['wheel','WHEEL']].map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-lk="${k}">${n}</button>`).join('')}</div>`;
  if (tab === 'crates') h += `<div class="sub">Open a crate, get a burger. Better crates = rarer burgers + mutations. Shelf full? It sells for you.</div>` + CRATES.map(c => `<div class="row crow" style="--c:${c.col}"><div class="crate3d"><i></i></div><div class="rt"><b>${c.n}</b><small>${Object.keys(c.w).map(r => `<span style="color:${RAR[r].col}">${RAR[r].name} ${Math.round(c.w[r]/Object.values(c.w).reduce((a, x) => a + x, 0)*1000)/10}%</span>`).join(' ')}${c.mut ? ` <span style="color:#ff6af0">+${c.mut*100}% mutation</span>` : ''}</small></div><button class="btn o buy" data-crate="${c.id}">${fmt(crateCost(c))}</button></div>`).join('');
  if (tab === 'slots'){ const bb = luckBase(); h += `<div class="slotm"><div class="reels"><div class="reel"><div class="rs">${slotFace(SLOT[3])}</div></div><div class="reel"><div class="rs">${slotFace(SLOT[3])}</div></div><div class="reel"><div class="rs">${slotFace(SLOT[3])}</div></div></div><div id="slotMsg" class="o">Match 3 to win!</div></div>
    <div class="center">${[1, 5, 20].map(k => `<button class="btn o go" data-bet="${bb*k}">BET ${fmt(bb*k)}</button>`).join(' ')}</div>
    <div class="sub">${SLOT.map(s => `<span style="color:${RAR[s.r].col}">3 ${RAR[s.r].name} x${s.x}</span>`).join(' ')} <span>First 2 match x1.5</span></div>`; }
  if (tab === 'wheel'){ const free = S.wheelDay !== today(); h += `<div class="wheelbox"><div class="pin"></div>${wheelSvg()}</div><div class="center">${free ? '<button class="btn o go wide" id="wfree">FREE SPIN!</button>' : `<button class="btn o buy wide" id="wpay">SPIN ${fmt(luckBase()*8)}</button><div class="sub">Next free spin tomorrow</div>`}</div>`; }
  b.innerHTML = h;
  b.querySelectorAll('[data-lk]').forEach(x => x.onclick = () => { if (UI.luckBusy) return; sfx('click', .5); PANELS.casino(b, t, x.dataset.lk); });
  b.querySelectorAll('[data-crate]').forEach(x => x.onclick = () => openCrate(CRATES.find(c => c.id === x.dataset.crate)));
  b.querySelectorAll('[data-bet]').forEach(x => x.onclick = () => spinSlots(+x.dataset.bet));
  if ($('#wfree')) $('#wfree').onclick = () => { $('#wfree').disabled = true; spinWheel(true); };
  if ($('#wpay')) $('#wpay').onclick = () => spinWheel(false);
};
