// ================= COOK BURGERS: daily rewards (7-day streak), daily quests (3 new every day), burger pets =================
function dayKey(off=0){ const d = new Date(Date.now() + off*864e5); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
const DAILY = [{k:5, n:'COINS'}, {k:10, n:'COINS'}, {crate:'basic', n:'BURGER CRATE'}, {k:20, n:'COINS'}, {crate:'gold', n:'GOLDEN CRATE'}, {k:40, n:'COINS'}, {crate:'galaxy', n:'GALAXY CRATE', pet:1}];
function dailyState(){ const d = S.daily || (S.daily = {last:'', streak:0}); if (d.last && d.last !== dayKey() && d.last !== dayKey(-1)) d.streak = 0; return d; }
function dailyReady(){ return dailyState().last !== dayKey(); }
function claimDaily(){ const d = dailyState(); if (!dailyReady()) return; const day = d.streak % 7, r = DAILY[day]; d.streak++; d.last = dayKey(); save();
  if (r.k){ const v = luckBase()*r.k; S.coins += v; coinTick(); sfx('bell2', .8); bigWin('DAY ' + (day + 1), '+' + fmt(v) + ' coins'); }
  if (r.pet){ const left = PETS.filter(p => p.price && !(S.cos && S.cos['pet:' + p.id])); if (left.length){ const p = left[Math.floor(Math.random()*left.length)]; (S.cos = S.cos || {})['pet:' + p.id] = 1; setTimeout(() => toast('BONUS: you got the ' + p.n + ' pet! (LOOK > PETS)', '#7aff9a', 5), 7500); } }
  if (r.crate) openCrate(CRATES.find(c => c.id === r.crate), true); else if (UI.panel === 'daily') PANELS.daily($('#pbody'), $('#ptitle'));
  updateDailyDot(); }
// ---- quests: same 3 for everyone each day (picked from the date) ----
const QUESTS = [
  {id:'catch', n:'Catch {n} ingredients', ns:[15, 30, 60], k:6}, {id:'cook', n:'Cook {n} burgers', ns:[2, 4, 8], k:8}, {id:'roll', n:'Roll the dice {n} times', ns:[3, 6, 10], k:5},
  {id:'sell', n:'Sell {n} burgers', ns:[1, 3, 5], k:5}, {id:'emote', n:'Do {n} emotes', ns:[3, 6, 10], k:3}, {id:'play', n:'Play for {n} minutes', ns:[10, 20, 40], k:6, min:1},
  {id:'luck', n:'Try your LUCK {n} times', ns:[2, 4, 8], k:5}, {id:'duel', n:'Win {n} duel', ns:[1, 1, 2], k:12}];
function todayQuests(){ const key = dayKey(); if (S.quests && S.quests.day === key) return S.quests.list;
  let h = 0; for (const c of key) h = (h*31 + c.charCodeAt(0)) >>> 0; const rnd = () => (h = (h*1103515245 + 12345) >>> 0) / 4294967296;
  const pool = QUESTS.slice(), list = []; for (let i = 0; i < 3; i++){ const q = pool.splice(Math.floor(rnd()*pool.length), 1)[0], lv = i; list.push({id:q.id, need:q.ns[lv], have:0, done:0, lv}); }
  S.quests = {day:key, list}; return list; }
function questAdd(kind, n){ if (!S || !S.v) return; const list = todayQuests(); for (const q of list){ if (q.id !== kind || q.done) continue; const Q = QUESTS.find(x => x.id === kind); const before = Math.floor(q.have);
    q.have = Math.min(q.need*(Q.min ? 60 : 1), q.have + n); if (q.have >= q.need*(Q.min ? 60 : 1) && !q.ready){ q.ready = 1; toast('QUEST DONE: ' + Q.n.replace('{n}', q.need) + '! Claim it in DAILY', '#7aff9a', 4); sfx('bell3', .7); updateDailyDot(); } else if (Math.floor(q.have) !== before && !Q.min && UI.panel === 'daily') PANELS.daily($('#pbody'), $('#ptitle'), 'quests'); } }
function claimQuest(i){ const q = todayQuests()[i]; if (!q || !q.ready || q.done) return; q.done = 1; const Q = QUESTS.find(x => x.id === q.id), v = luckBase()*Q.k*(1 + q.lv); S.coins += v; coinTick(); sfx('ui_levelup', .9); toast('+' + fmt(v) + ' coins', '#ffe23b', 3);
  if (todayQuests().every(x => x.done)){ setTimeout(() => { toast('ALL 3 QUESTS DONE! Bonus crate!', '#ff6af0', 4); openCrate(CRATES[1], true); }, 600); }
  save(); updateDailyDot(); if (UI.panel === 'daily') PANELS.daily($('#pbody'), $('#ptitle'), 'quests'); }
function updateDailyDot(){ const btn = document.querySelector('#menu [data-p="daily"]'); if (!btn) return; const on = dailyReady() || todayQuests().some(q => q.ready && !q.done); btn.classList.toggle('dot', on); }
PANELS.daily = (b, t, tab='rewards') => { t.textContent = 'DAILY';
  let h = `<div class="tabs">${[['rewards','REWARDS'],['quests','QUESTS']].map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-dt="${k}">${n}</button>`).join('')}</div>`;
  if (tab === 'rewards'){ const d = dailyState(), ready = dailyReady(), cur = d.streak % 7;
    h += `<div class="sub">Come back every day. Miss a day and the streak starts over. Day 7 = Galaxy Crate + a free pet!</div><div class="days">${DAILY.map((r, i) => { const got = ready ? i < cur : i < (cur === 0 && d.streak ? 7 : cur), now = ready && i === cur;
      return `<div class="dd ${got ? 'got' : ''} ${now ? 'now' : ''}"><b class="o">DAY ${i + 1}</b>${r.crate ? `<div class="crate3d mini" style="--c:${CRATES.find(c => c.id === r.crate).col}"><i></i></div>` : `<div class="dcoin"></div>`}<small>${r.k ? fmt(luckBase()*r.k) : r.n}</small></div>`; }).join('')}</div>
      <div class="center">${ready ? '<button class="btn o go wide" id="dclaim">CLAIM!</button>' : '<div class="sub">Come back tomorrow for DAY ' + (cur + 1) + '</div>'}</div><div class="sub center">Streak: ${d.streak} day${d.streak === 1 ? '' : 's'}</div>`; }
  if (tab === 'quests'){ const list = todayQuests(); h += `<div class="sub">3 new quests every day. Finish all 3 for a bonus Golden Crate.</div>` + list.map((q, i) => { const Q = QUESTS.find(x => x.id === q.id), full = q.need*(Q.min ? 60 : 1), have = Math.floor(Q.min ? q.have/60 : q.have);
    return `<div class="row qrow"><div class="rt"><b>${Q.n.replace('{n}', q.need)}</b><div class="qbar"><i style="width:${Math.min(100, q.have/full*100)}%"></i></div><small>${Math.min(have, q.need)} / ${q.need}</small></div>${q.done ? '<button class="btn o" disabled>DONE</button>' : q.ready ? `<button class="btn o go" data-qc="${i}">${fmt(luckBase()*Q.k*(1 + q.lv))}</button>` : `<button class="btn o" disabled>${fmt(luckBase()*Q.k*(1 + q.lv))}</button>`}</div>`; }).join(''); }
  b.innerHTML = h;
  b.querySelectorAll('[data-dt]').forEach(x => x.onclick = () => { sfx('click', .5); PANELS.daily(b, t, x.dataset.dt); });
  if ($('#dclaim')) $('#dclaim').onclick = () => { closePanel(); claimDaily(); };
  b.querySelectorAll('[data-qc]').forEach(x => x.onclick = () => claimQuest(+x.dataset.qc)); };
// ---- burger pets: a little burger buddy that follows you (everyone online sees it) and copies your emotes ----
const PETS = [{id:'none', n:'No Pet', price:0}, {id:'pup', n:'Classic Pup', burger:'classic', price:25000}, {id:'cheese', n:'Cheesy', burger:'cheese', price:120000}, {id:'bacon', n:'Bacon Bro', burger:'bacon', price:600000},
  {id:'ginger', n:'Ginger Bud', burger:'gingerb', price:0, ev:'xmas2026'}, {id:'santa', n:'Lil Santa', burger:'santab', price:2500000, ev:'xmas2026'}, {id:'galaxy', n:'Cosmo', burger:'classic', mut:'galaxy', price:12e6}, {id:'gold', n:'Goldie', burger:'classic', mut:'gold', price:5e6}];
function petBurgerId(p){ return BID[p.burger] ? p.burger : 'classic'; }
function buildPet(id){ const P = PETS.find(p => p.id === id); if (!P || id === 'none') return null; const g = new THREE.Group(), body = buildBurger(petBurgerId(P), {mini:1, noExtras:1, mut:P.mut}); body.scale.setScalar(.42); g.add(body);
  const white = new THREE.MeshStandardMaterial({color:0xffffff, roughness:.3}), black = new THREE.MeshStandardMaterial({color:0x111111, roughness:.2}), foot = new THREE.MeshStandardMaterial({color:0x5a3a20, roughness:.7});
  for (const sx of [-1, 1]){ const e = new THREE.Mesh(new THREE.SphereGeometry(.09, 14, 10), white); e.position.set(sx*.12, .3, .3); g.add(e); const pu = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), black); pu.position.set(sx*.12, .3, .38); g.add(pu);
    const f = new THREE.Mesh(new THREE.SphereGeometry(.08, 10, 8), foot); f.scale.set(1, .6, 1.4); f.position.set(sx*.14, -.02, .04); f.userData.foot = sx; g.add(f); }
  g.userData.pet = P; return g; }
function animPet(g, t, dt){ const u = g.userData, pet = u.petObj; if (!pet) return; const em = u.emote && !/^afk/.test(u.emote), mv = u.base === 'Run' || u.base === 'Walk' || u.base === 'Run_Carry' || u.base === 'Walk_Carry';
  pet.position.set(1.2, 0, -.4);
  if (em){ const k = (u.emoteT || 0); pet.position.y = Math.abs(Math.sin(k*8))*.45; pet.rotation.y = Math.sin(k*4)*.3; pet.rotation.z = Math.sin(k*8)*.25; } // copies your emote: dances along
  else if (mv){ pet.position.y = Math.abs(Math.sin(t*14))*.18; pet.rotation.set(0, 0, Math.sin(t*14)*.12); }
  else { pet.position.y = Math.abs(Math.sin(t*2.2))*.05; pet.rotation.set(0, Math.sin(t*.7)*.2, 0); }
  pet.children.forEach(c => { if (c.userData.foot) c.position.z = .04 + (mv || em ? Math.sin(t*14 + c.userData.foot*1.6)*.07 : 0); }); }
