// ================= COOK BURGERS: ADMIN BOOK (owner only) - everything in the game, page by page, real page flips =================
// Built from the game's own lists every time it opens, so new burgers / pets / quests show up by themselves.
const AB = {i:0, pages:null, busy:false};
function abZone(b){ return b.ing.length ? Math.max(...b.ing.map(i => (ING[i] || {z:0}).z)) : -1; }
function abPct(w, all){ return (w/all*100).toFixed(w/all < .01 ? 2 : 1) + '%'; }
function abRow(a, b, c){ return `<div class="abr"><b>${a}</b><span>${b}</span>${c !== undefined ? `<i>${c}</i>` : ''}</div>`; }
function abPages(){
  const P = [], pg = (t, h, k) => P.push({t, h, k});
  const rarW = Object.values(RAR).reduce((a, r) => a + r.w, 0);
  // ---- secrets first (the stuff that's easy to forget) ----
  pg('SECRETS', `<div class="abnote">Things nobody is told about. Only you know these.</div>` +
    abRow('MOONWALK', 'Run, jump, then pull back the other way while in the air. You moonwalk for 5 seconds when you land (also works in duels).') +
    abRow('SPIN GLITCH', 'Stand on top of the dice table when the dice lands. You get launched and spin.') +
    abRow('LONG NECK', 'Every time you go through a zone portal: 3% chance your neck stretches for 45 seconds.') +
    abRow('GIANT BURGER', 'Every time a burger lands on your shelf: 2% chance it blows up huge, then pops back. Does nothing else.') +
    abRow('ETERNAL CORE', 'Only on SATURDAYS (eclipse) in Glitch World: 4% chance a glowing core runs around. Catch it.') +
    abRow('OWNER BURGER', 'Only the owner can make or gift it. Nobody can trade it, win it or roll it.'), 'sec');
  pg('SECRET BURGERS', `<div class="abnote"><span class="abtag" style="background:${RAR.S.col}">Secret</span> ${fmt(RAR.S.inc)} coins a second. Merge only: put these two burgers together (any level).</div>` + SECRETS.map(s => abRow(s.n, s.look.secret.map(id => (BID[id] ? BID[id].n : (ING[id] ? ING[id].n : id))).join(' + '))).join(''), 'sec');
  pg('ETERNAL STACK', `<div class="abnote">The best burger in the game.</div>` + abRow('YOU NEED', ETERNAL_NEEDS.map(id => BID[id].n + ' (level ' + MAXLV + ')').join(', ')) + abRow('PLUS', '1 Eternal Core + the Rainbow Pot') + abRow('GIVES', fmt(RAR.X.inc) + ' coins a second, more with every layer'), 'sec');
  // ---- burgers ----
  const order = ['C','R','E','L','M','A','X','O'];  // Secret ones have their own page up top
  for (const r of order){ const list = B.filter(b => b.r === r); for (let i = 0; i < list.length; i += 9)
    pg(RAR[r].name.toUpperCase() + ' BURGERS' + (list.length > 9 ? ' ' + (i/9 + 1) : ''), `<div class="abnote"><span class="abtag" style="background:${RAR[r].col}">${RAR[r].name}</span> ${fmt(RAR[r].inc)} coins a second at level 1 (x2.5 every level)${RAR[r].w ? ' · roll chance ' + abPct(RAR[r].w, rarW) : ''}</div>` +
      list.slice(i, i + 9).map(b => abRow(b.n + (b.look.ev ? ' (EVENT)' : ''), b.ing.length ? b.ing.map(x => ING[x] ? ING[x].n : x).join(', ') : (b.look.secret ? 'merge only' : 'special'), abZone(b) >= 0 ? ZONES[abZone(b)].n : '')).join(''), 'bur'); }
  // ---- mutations + weather ----
  const ww = WEATHER.reduce((a, w) => a + w.w, 0);
  pg('MUTATIONS', MUTS.map(m => abRow(`<span style="color:${m.col}">${m.n}</span>`, 'x' + m.x + ' coins', m.w ? 'weather: ' + (WEATHER.find(w => w.id === m.w) || {n:m.w}).n : '')).join(''), 'mut');
  pg('WEATHER', `<div class="abnote">Weather lasts 60 seconds. Burgers cooked in it can get its mutation.</div>` + WEATHER.map(w => abRow(w.n, 'gives ' + ((MUTS.find(m => m.id === w.mut) || {}).n || '-'), abPct(w.w, ww))).join(''), 'mut');
  pg('POTS + DICE', POTS.map(p => abRow(p.n, p.info, fmt(p.price))).join('') + '<div class="abgap"></div>' + DICE.map(d => abRow(d.n, d.cd + 's wait, x' + d.boost + ' luck', fmt(d.price))).join(''), 'mut');
  // ---- zones + ingredients ----
  pg('ZONES', ZONES.map((z, i) => abRow(z.n, Object.keys(ING).filter(k => ING[k].z === i && k !== 'core').map(k => ING[k].n).join(', ') || '-', z.rebirth ? 'REBIRTH' : fmt(z.price))).join(''), 'zon');
  // ---- luck ----
  pg('CRATES', `<div class="abnote">Cost = your luck base x the number. Luck base = your coins a second x 60 (at least 100).</div>` + CRATES.map(c => abRow(c.n + ' (x' + c.k + ')', Object.entries(c.w).map(([r, w]) => RAR[r].name + ' ' + w + '%').join(', '), c.mut ? 'mutation ' + c.mut*100 + '%' : '')).join(''), 'luk');
  const sw = SLOT.reduce((a, s) => a + s.w, 0);
  pg('SLOTS + WHEEL', `<div class="abnote">Slots: 3 the same = the win below. Only the first 2 the same = x1.5. Pays back about 97.5% (the game wins a tiny bit).</div>` + SLOT.map(s => abRow(RAR[s.r].name, 'x' + s.x, abPct(s.w, sw))).join('') +
    '<div class="abgap"></div><div class="abnote">Wheel: 1 free spin a day, then 8x luck base.</div>' + (() => { const g = wheelSegs(), t = g.reduce((a, s) => a + s.w, 0); return g.map(s => abRow(s.n, s.crate ? 'crate' : s.ginger ? 'gingerbread burger' : s.jack ? '100x luck base' : 'coins', abPct(s.w, t))).join(''); })(), 'luk');
  // ---- daily ----
  pg('DAILY + QUESTS', DAILY.map((d, i) => abRow('DAY ' + (i + 1), d.n + (d.k ? ' (x' + d.k + ' luck base)' : ''))).join('') + '<div class="abgap"></div><div class="abnote">3 quests a day (same for everyone that day). All 3 = a free GOLDEN CRATE.</div>' +
    QUESTS.map(q => abRow(q.n.replace('{n}', q.ns.join(' / ')), 'x' + q.k + ' luck base')).join(''), 'day');
  pg('PETS', `<div class="abnote">Pets follow you and copy your emotes.</div>` + PETS.filter(p => p.id !== 'none').map(p => abRow(p.n, p.ev ? 'EVENT (free while it is on)' : p.how || 'shop', p.price ? fmt(p.price) : 'free')).join(''), 'day');
  // ---- looks ----
  for (const slot of ['hat','face','back']) pg('LOCKER: ' + slot.toUpperCase() + 'S', COS[slot].filter(x => x.id !== 'none').map(x => abRow(x.n, x.ev ? 'EVENT' : x.price ? 'shop' : 'free', x.price ? fmt(x.price) : '')).join(''), 'loo');
  pg('EMOTES + AFK', EMOTES.map(e => abRow(e.n, e.price ? 'shop' : 'free', e.price ? fmt(e.price) : '')).join('') + '<div class="abgap"></div>' + AFKS.map(a => abRow('AFK: ' + a.n, a.price ? 'shop' : 'free', a.price ? fmt(a.price) : '')).join(''), 'loo');
  pg('TITLES', TITLES.map(t => abRow(t.id, t.how)).join(''), 'loo');
  // ---- owner stuff ----
  pg('PARTY EVENTS', `<div class="abnote">Only during ADMIN ABUSE (or press one in the admin panel SERVER tab while abuse is on).</div>` + PARTIES.map(p => abRow(p.n, p.info)).join(''), 'own');
  pg('ADMIN COMMANDS', `<div class="abnote">Type these in the COMMANDS tab.</div>` + [
    ['/give name burger [mutation] [level] [count]', 'gift a burger'], ['/coins name 1000', 'gift coins'], ['/giveall burger', 'everyone online gets it'], ['/warn name message', 'warning pop up'],
    ['/kick name', 'kick from the server'], ['/ban name', 'ban forever'], ['/tempban name minutes', 'ban for a while'], ['/unban name', 'take a ban back'], ['/abuse wait minutes', 'start admin abuse (wait 0 = now)'],
    ['/notice minutes', 'tell everyone the game restarts soon'], ['/shutdown room', 'close a server'], ['/role name admin|mod|none', 'make someone admin or mod'], ['/list', 'everyone online']].map(([a, b]) => abRow(a, b)).join(''), 'own');
  pg('RULES THE GAME DOES BY ITSELF', abRow('AFK KICK', 'Not moving for 20 minutes = kicked from the server (a warning comes first).') + abRow('BAD WORDS', 'Bad names and display names are blocked when you make an account.') +
    abRow('LEFT A DUEL', 'Closing the app or no internet for 30 seconds in a fight = you lose your bet burger.') + abRow('CLOUD SAVE', 'Every 45 seconds and when you leave the app. On a new phone the save with more play time wins.') +
    abRow('BURGER OF THE DAY', 'One burger a day gives x3 coins.') + abRow('TEST MENU', 'Bots, every animation, every cutscene. Only you. Your save goes back after every test.'), 'own');
  return P; }
const AB_TABS = [['sec','SECRETS'],['bur','BURGERS'],['mut','MUTATIONS'],['zon','ZONES'],['luk','LUCK'],['day','DAILY'],['loo','LOOKS'],['own','OWNER']];
function openBook(){ if (!isOwner()) return; closePanel(); AB.pages = abPages(); AB.i = 0; AB.busy = false;
  const e = document.createElement('div'); e.id = 'abook'; e.innerHTML = `<div class="abwrap"><div class="abcover" id="abcover"><div class="abc1">${icon('abook')}</div><div class="o abc2">ADMIN BOOK</div><div class="abc3">COOK BURGERS · ONLY ${String(S.name).replace(/[<>&"]/g, '').toUpperCase()}</div><div class="abc4">tap to open</div></div>
    <div class="abpage" id="abpage"></div></div><div class="abtabs">${AB_TABS.map(([k, n]) => `<button data-abt="${k}">${n}</button>`).join('')}</div>
    <div class="abnav"><button id="abprev" class="o">&lt;</button><span id="abnum" class="o"></span><button id="abnext" class="o">&gt;</button></div><button id="abx" class="o">X</button>`;
  document.body.appendChild(e); sfx('paper', .8);
  const cover = $('#abcover'); cover.onclick = () => { if (cover.classList.contains('open')) return; cover.classList.add('open'); sfx('paper', .9, .8); abDraw(); setTimeout(() => cover.style.display = 'none', 900); };
  $('#abx').onclick = () => { sfx('paper', .6); e.classList.add('out'); setTimeout(() => e.remove(), 350); };
  $('#abprev').onclick = () => abFlip(-1); $('#abnext').onclick = () => abFlip(1);
  e.querySelectorAll('[data-abt]').forEach(x => x.onclick = () => { const i = AB.pages.findIndex(p => p.k === x.dataset.abt); if (i >= 0 && i !== AB.i){ cover.click(); abFlip(i - AB.i); } });
  let sx = null; e.addEventListener('touchstart', ev => { sx = ev.touches[0].clientX; }, {passive:true});
  e.addEventListener('touchend', ev => { if (sx === null) return; const dx = ev.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50 && cover.classList.contains('open')) abFlip(dx < 0 ? 1 : -1); }, {passive:true});
  abDraw(); }
function abHtml(i){ const p = AB.pages[i]; return `<div class="abh o">${p.t}</div><div class="abb">${p.h}</div><div class="abfoot">${i + 1} / ${AB.pages.length}</div>`; }
function abDraw(){ const pg = $('#abpage'); if (!pg) return; pg.innerHTML = abHtml(AB.i); pg.scrollTop = 0; $('#abnum').textContent = (AB.i + 1) + ' / ' + AB.pages.length;
  const k = AB.pages[AB.i].k; document.querySelectorAll('[data-abt]').forEach(x => x.classList.toggle('on', x.dataset.abt === k)); }
// page flip: the old page turns over like paper on top of the new one
function abFlip(d){ const to = Math.max(0, Math.min(AB.pages.length - 1, AB.i + d)); if (to === AB.i || AB.busy) return; AB.busy = true; const pg = $('#abpage'), old = AB.i;
  const leaf = document.createElement('div'); leaf.className = 'abpage ableaf ' + (d > 0 ? 'fwd' : 'back');
  leaf.innerHTML = abHtml(d > 0 ? old : to); pg.parentNode.appendChild(leaf); sfx('paper', .7, .9 + Math.random()*.25);
  if (d > 0){ AB.i = to; abDraw(); } else leaf.style.transform = 'rotateY(-178deg)';
  requestAnimationFrame(() => requestAnimationFrame(() => { leaf.classList.add('go'); }));
  let done = false; const end = () => { if (done) return; done = true; if (d < 0){ AB.i = to; abDraw(); } leaf.remove(); AB.busy = false; };
  leaf.addEventListener('transitionend', e => { if (e.propertyName === 'transform') end(); }); setTimeout(end, 2500); }  // waits for the page to really finish turning
