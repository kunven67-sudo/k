// ================= COOK BURGERS: game state + main loop =================
const SAVE_KEY = 'cookburgers_save_1';
const MUTX = {}; MUTS.forEach(m => MUTX[m.id] = m.x);
const RB_PERKS = [
  {id:'luck', n:'Lucky Hands', info:'Dice roll better burgers (x1.6 luck)', cost:1},
  {id:'feet', n:'Quick Feet', info:'Run 15% faster', cost:1},
  {id:'start', n:'Big Start', info:'Start every rebirth with 5,000 coins', cost:1},
  {id:'magnet', n:'Mutation Magnet', info:'+6% mutation chance in every pot that can mutate', cost:2},
  {id:'sniff', n:'Super Sniffer', info:'The arrow points at rare ingredients too, sniff meter reaches twice as far', cost:2},
  {id:'keeppot', n:'Keep Pot', info:'Keep your pots and dice when you rebirth', cost:3},
];
function newSave(){
  return {v:2, name:'', coins:250, rebirths:0, tokens:0, perks:{}, zones:[1,0,0,0,0,0,0], shelf:[{id:'classic', lv:1, mut:null, k:1}], nextK:2,
    bag:{}, recipes:[], seen:{lettuce:1, tomato:1, cheese:1, onion:1, patty:1}, book:{classic:1}, dice:'basic', pot:'rusty', net:'stick',
    owned:{basic:1, rusty:1, stick:1}, upg:{shelf:0, bag:0, boots:0, boil:0}, look:{body:'casual', skin:0xffd2a8, shirt:0x2a6ad0, pants:0x3a2a5a, hat:0xe8c020, hatType:'cap', hair:0x4a2a1a},
    played:0, last:Date.now(), cores:0, dwins:0, dlosses:0, settings:{music:.7, sfx:.9, gfx:'auto'}, best:0, eternals:0,
    tut:0, tips:{}, emotes:{wave:1, cheer:1}, emojis:{happy:1, sad:1, angry:1, gg:1, thumb:1}, baseCol:'wood', decor:{}, decorOn:[], jetpack:0, gift:'', devCode:'', token:'', stats:{}, recent:[], friends:[], blocked:[], track:null};
}
let S;
// the Android app keeps the save outside the web page too (so online + offline share one save)
function readSave(){ try { if (window.AndroidSave){ const a = AndroidSave.get(); if (a) return a; } } catch(e){} return localStorage.getItem(SAVE_KEY); }
function load(){
  try { S = Object.assign(newSave(), JSON.parse(readSave() || '{}')); } catch(e){ S = newSave(); }
  // old saves (0.1.x): bots are gone, new stuff gets defaults
  delete S.bots; delete S.book_; if (S.v < 2){ S.v = 2; if (S.played > 600 || S.shelf.length > 2) S.tut = 99; S.dwins = 0; S.dlosses = 0; delete S.wins; delete S.losses; }
  const d = newSave(); for (const k of ['look','settings','emotes','emojis','tips','decor','stats']) S[k] = Object.assign({}, d[k], S[k] || {});
  if (!BODIES.some(b => b.id === S.look.body)) S.look.body = 'casual';
  if (!S.token){ S.token = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); }
  S.shelf = S.shelf.filter(it => BID[it.id]); S.recipes = S.recipes.filter(id => BID[id]);
}
function save(){ S.last = Date.now(); const s = JSON.stringify(S); try { localStorage.setItem(SAVE_KEY, s); } catch(e){} try { if (window.AndroidSave) AndroidSave.set(s); } catch(e){} }
// ---------- money ----------
function burgerInc(it){ const d = BID[it.id]; let v = RAR[d.r].inc * Math.pow(2.5, (it.lv||1) - 1); if (botdOn(it.id)) v *= 3; if (it.mut) v *= MUTX[it.mut] || 1; if (it.id === 'eternal') v *= (1 + ((it.layers||1) - 1)*.5) * Math.pow(10, it.stage || 0); return v; }
function rbMult(){ return 1 + .5*S.rebirths; }
function ips(){ let t = 0; for (const it of S.shelf) t += burgerInc(it); return t * rbMult() * (abuseOn() ? 2 : 1); }
function fmt(n){ if (n < 1000) return Math.floor(n).toString(); const u = ['K','M','B','T','Qa','Qi','Sx']; let i = -1; while (n >= 1000 && i < u.length-1){ n /= 1000; i++; } return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i]; }
function fmtTime(s){ s = Math.floor(s); const d = Math.floor(s/86400), h = Math.floor(s%86400/3600), m = Math.floor(s%3600/60); return (d ? d + 'd ' : '') + h + 'h ' + m + 'm'; }
function shelfCap(){ return 8 + S.upg.shelf; }
function bagCap(){ return 10 + S.upg.bag*3; }
function bagCount(){ let n = 0; for (const k in S.bag) n += S.bag[k]; return n; }
function boilTime(){ return 6 * Math.pow(.82, S.upg.boil); }
function upgCost(u){ const U = UPGS.find(x => x.id === u); return Math.floor(U.base * Math.pow(U.gr, S.upg[u])); }
function rebirthCost(){ return 1e6 * Math.pow(6, S.rebirths); }
function isEclipse(){ return new Date().getDay() === 6; }
// what one ingredient sells for (better zones = more)
function ingValue(i){ const d = ING[i]; if (d.ev) return 400 * (1 + maxZone()); let v = [4, 30, 300, 2500, 20000, 160000, 1.2e6][d.z]; if (i === 'gold' || i === 'diamond') v *= 3; return v * rbMult(); }
// ---------- dice: roll a recipe ----------
function maxZone(){ let m = 0; S.zones.forEach((z,i) => { if (z) m = i; }); return m; }
function rollRecipe(){
  if (S.tut > 0 && S.tut < 99 && !S.recipes.includes('classic')) return BID.classic;
  const D = DICE.find(d => d.id === S.dice); const boost = D.boost * (S.perks.luck ? 1.6 : 1);
  // holiday burgers (only while the event is on)
  const ev = activeEvent(); if (ev && Math.random() < .18){ const hl = B.filter(b => b.look.ev === ev.id); if (hl.length){ let tot = 0; const ws = hl.map(b => { const w = RAR[b.r].w * Math.pow(boost, RORDER.indexOf(b.r)*.25); tot += w; return w; }); let x = Math.random()*tot, i = 0; while (x > ws[i]) { x -= ws[i]; i++; } return hl[i]; } }
  const mz = maxZone() + 1;
  const pool = B.filter(b => !b.look.secret && !b.look.eternal && !b.look.ev && b.ing.length && b.ing.every(i => ING[i].z <= mz));
  const byR = {}; pool.forEach(b => (byR[b.r] = byR[b.r] || []).push(b));
  let tot = 0; const ws = RORDER.slice(0,6).map((r,k) => { const w = byR[r] ? RAR[r].w * Math.pow(boost, k*.25) : 0; tot += w; return w; });
  let x = Math.random()*tot, ri = 0; while (x > ws[ri]) { x -= ws[ri]; ri++; }
  const list = byR[RORDER[ri]]; return list[Math.floor(Math.random()*list.length)];
}
// ---------- boil ----------
function canCook(id){ const need = {}; BID[id].ing.forEach(i => need[i] = (need[i]||0) + 1); for (const k in need) if ((S.bag[k]||0) < need[k]) return false; return true; }
function eternalReady(){ const have = ETERNAL_NEEDS.every(id => S.shelf.some(it => it.id === id && it.lv >= MAXLV)); return {have, core:S.cores > 0, pot:S.pot === 'rainp', ok: have && S.cores > 0 && S.pot === 'rainp'}; }
function rollMutation(){
  const P = POTS.find(p => p.id === S.pot);
  if (XMAS() && Math.random() < .05) return 'frosted'; // limited: any pot, even the rusty one
  if (!P.base && !P.tag) return null; // rusty pot: never
  const magnet = S.perks.magnet ? .06 : 0;
  if (W.weather && Math.random() < .3 + magnet) return WEATHER.find(w => w.id === W.weather.id).mut;
  if (P.tag && Math.random() < (P.tag === 'rainbow' ? .2 : .25) + magnet) return P.tag;
  if (Math.random() < P.base + magnet){ const l = [['wet',40],['frozen',25],['fire',20],['electric',15]]; let x = Math.random()*100; for (const [m,w] of l){ if ((x -= w) < 0) return m; } }
  return null;
}
function startBoil(id){
  if (W.boil) return;
  if (S.shelf.length >= shelfCap()) { toast('Shelf is full! Sell or merge a burger first'); return; }
  if (id === 'eternal'){
    const e = eternalReady(); if (!e.ok) return;
    ETERNAL_NEEDS.forEach(n => { const k = S.shelf.findIndex(it => it.id === n && it.lv >= MAXLV); S.shelf.splice(k, 1); });
    S.cores--; W.boil = {id, t:0, total:8, mut:null, eternal:1}; sfx('pot', 1); closePanel(); refreshShelf(); return;
  }
  if (!canCook(id)) return;
  BID[id].ing.forEach(i => { S.bag[i]--; if (!S.bag[i]) delete S.bag[i]; });
  S.recipes.splice(S.recipes.indexOf(id), 1);
  W.boil = {id, t:0, total: S.tut > 0 && S.tut < 99 ? 3 : boilTime(), mut: S.tut > 0 && S.tut < 99 ? null : rollMutation()};
  sfx('splash', .8); setTimeout(() => sfx('pot', .7), 300);
  closePanel(); updateHud(); tutEvent('boil');
}
function finishBoil(){
  const b = W.boil; W.boil = null; questAdd('cook', 1);
  const it = {id:b.id, lv:1, mut:b.mut, k:S.nextK++};
  if (b.eternal){ it.stage = 0; it.layers = 1; S.eternals++; }
  S.shelf.push(it); const isNew = !S.book[b.id]; S.book[b.id] = 1;
  const P = W.bases[0].pot.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,1.4,0));
  sfx('spring', .9); setTimeout(() => sfx(RORDER.indexOf(BID[b.id].r) >= 3 ? 'bell3' : 'bell1', .7), 250);
  refreshShelf(it.k, P);
  if (b.eternal) { eternalCutscene(); }
  else if (isRare(it)){ cutRare(it, isNew ? 'NEW BURGER' : 'COOKED'); crazy(it); }
  else popCard(it, isNew);
  save(); NET.reportSoon && NET.reportSoon(); tutEvent('cooked');
}
// ---------- merging ----------
function mergeResult(a, b){
  if (a.id === b.id && a.lv === b.lv && a.lv < MAXLV && a.id !== 'eternal') return {type:'lv', id:a.id};
  const sec = SECRETS.find(s => (s.look.secret[0] === a.id && s.look.secret[1] === b.id) || (s.look.secret[1] === a.id && s.look.secret[0] === b.id));
  if (sec) return {type:'secret', id:sec.id};
  return null;
}
function doMerge(ka, kb){
  const a = S.shelf.find(x => x.k === ka), b = S.shelf.find(x => x.k === kb); if (!a || !b) return;
  const r = mergeResult(a, b);
  if (!r){ toast("These two don't mix. Try other burgers!"); sfx('bonk2', .6); return; }
  const best = [a.mut, b.mut].filter(Boolean).sort((x,y) => MUTX[y] - MUTX[x])[0] || null;
  S.shelf = S.shelf.filter(x => x !== a && x !== b);
  const it = {id:r.id, lv: r.type === 'lv' ? a.lv + 1 : 1, mut:best, k:S.nextK++};
  S.shelf.push(it); const isNew = !S.book[r.id]; S.book[r.id] = 1;
  sfx('bell2', .8); setTimeout(() => sfx('bell3', .8), 180); if (r.type === 'secret') setTimeout(() => sfx('boom', .6), 300);
  refreshShelf(it.k); closePanel(); popCard(it, isNew, r.type === 'secret' ? 'SECRET BURGER!' : 'MERGED! LEVEL ' + it.lv);
  save(); NET.reportSoon && NET.reportSoon(); tutEvent('merged');
}
function sellBurger(k){ questAdd('sell', 1); const i = S.shelf.findIndex(x => x.k === k); if (i < 0) return; const it = S.shelf[i]; const v = burgerInc(it) * rbMult() * 30; S.coins += v; S.shelf.splice(i, 1); sfx('bell1', .7); coinTick(); toast('Sold for ' + fmt(v) + ' coins'); refreshShelf(); save(); NET.reportSoon && NET.reportSoon(); }
function eternalUpCost(it){ return 1e9 * Math.pow(2.2, (it.layers - 1) + (it.stage||0)*10); }
function eternalUp(k){ const it = S.shelf.find(x => x.k === k); if (!it) return; const c = eternalUpCost(it); if (S.coins < c) { toast('Not enough coins'); return; }
  S.coins -= c; if (it.layers < 10) it.layers++; else if (it.stage < 2){ it.stage++; it.layers = 1; eternalCutscene(true); }
  sfx('bell3', .9); refreshShelf(it.k); openPanel('shelf'); save(); }
// ---------- bag: drop or sell ----------
function dropIng(i, n){ n = Math.min(n, S.bag[i] || 0); if (!n) return; S.bag[i] -= n; if (!S.bag[i]) delete S.bag[i]; sfx('plop2', .6, .8); updateHud(); save(); }
function sellIng(i, n){ n = Math.min(n, S.bag[i] || 0); if (!n) return; const v = ingValue(i)*n; S.coins += v; S.bag[i] -= n; if (!S.bag[i]) delete S.bag[i]; sfx('bell1', .6); coinTick(); toast('Sold ' + n + ' ' + ING[i].n + ' for ' + fmt(v)); updateHud(); save(); }
// ---------- input ----------
const IN = {x:0, z:0, keys:{}, joy:null};
addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') return; IN.keys[e.code] = 1; if (e.code === 'KeyJ' || e.code === 'KeyE') actionPress(); if (e.code === 'Space') jumpPress(); if (e.code === 'KeyK') secondPress(); if (e.code === 'KeyF') IN.fly = 1; });
addEventListener('keyup', e => { IN.keys[e.code] = 0; if (e.code === 'KeyF') IN.fly = 0; });
function readInput(){
  let x = 0, z = 0; const k = IN.keys;
  if (k.KeyA || k.ArrowLeft) x -= 1; if (k.KeyD || k.ArrowRight) x += 1; if (k.KeyW || k.ArrowUp) z -= 1; if (k.KeyS || k.ArrowDown) z += 1;
  if (IN.joy){ x = IN.joy.x; z = IN.joy.y; }
  const l = Math.hypot(x, z); if (l > 1){ x /= l; z /= l; }
  IN.x = x; IN.z = z;
}
// ---------- player movement ----------
W.pl = {pos:new THREE.Vector3(0,0,4), vel:new THREE.Vector3(), vy:0, y:0, ground:0, face:Math.PI, swingT:0, frozen:0, stun:0, t:0, moon:0, moonAir:0, neck:0, carry:false};
function playerSpeed(){ return 6.8 * (1 + S.upg.boots*.08) * (S.perks.feet ? 1.15 : 1); }
function movePlayer(dt, bounds, groundAt){
  const p = W.pl, sp = (p.frozen > 0 || p.stun > 0 || W.mode === 'cut') ? 0 : playerSpeed();
  const tx = IN.x*sp, tz = IN.z*sp;
  p.vel.x += (tx - p.vel.x) * Math.min(1, dt*12); p.vel.z += (tz - p.vel.z) * Math.min(1, dt*12);
  p.pos.x += p.vel.x*dt; p.pos.z += p.vel.z*dt;
  const mv = Math.hypot(IN.x, IN.z) > .15 && sp;
  // SECRET: run, jump, then pull back the other way while in the air = MOONWALK when you land
  const air = p.y > p.ground + .05 || p.vy > 0;
  if (air && mv && p.jumpFace !== undefined){ const dot = IN.x*Math.sin(p.jumpFace) + IN.z*Math.cos(p.jumpFace); if (dot < -.4) p.moonAir += dt; }
  if (mv && !(p.moon > 0)){ const want = Math.atan2(IN.x, IN.z); p.face = lerpAng(p.face, want, Math.min(1, dt*14)); }
  if (p.moon > 0){ p.moon -= dt; if (mv){ const want = Math.atan2(IN.x, IN.z) + Math.PI; p.face = lerpAng(p.face, want, Math.min(1, dt*14)); } }
  if (p.jet && IN.fly && p.fuel > 0){ p.vy = Math.min(p.vy + 60*dt, 7); p.fuel -= dt; W.jetOn = 1; } else W.jetOn = 0;
  p.vy -= 30*dt*partyGrav(); p.y += p.vy*dt;
  bounds(p.pos, p);
  p.ground = groundAt ? groundAt(p.pos, p) : 0;
  if (p.y < p.ground){ if (p.vy < -6){ W.player.userData.squash = .25; } if (p.moonAir > .12){ p.moon = 5; p.face = p.jumpFace; sfx('spring', .4, .7); S.stats.moon = 1; } p.moonAir = 0; p.jumpFace = undefined; p.y = p.ground; p.vy = 0; }
  if (p.fuel !== undefined && p.y === p.ground) p.fuel = Math.min(p.fuelMax || 4, p.fuel + dt*.8);
}
function lerpAng(a, b, t){ let d = b - a; while (d > Math.PI) d -= Math.PI*2; while (d < -Math.PI) d += Math.PI*2; return a + d*t; }
function homeBounds(v, p){
  const lim = tutWalls(); v.x = Math.max(lim[0], Math.min(lim[1], v.x)); v.z = Math.max(lim[2], Math.min(lim[3], v.z));
  const b = W.bases[0], lx = v.x - b.x, lz = v.z - b.z;
  if (Math.abs(lx) < 8.4 && lz < -3.7 && lz > -8.6){ v.z = b.z - 3.7; }
  for (const [ox, oz, h] of [[-4.2, 2, 99], [4.2, 2, 1.0]]){ if (p && p.y > h) continue; const dx = lx - ox, dz = lz - oz, d = Math.hypot(dx, dz); if (d < 1.7 && d > 0){ v.x = b.x + ox + dx/d*1.7; v.z = b.z + oz + dz/d*1.7; } }
  pushOut(v, W.homeObs, {x:0, z:0}, .45);
  if (W.xtree){ const dx = v.x - W.xtree.position.x, dz = v.z - W.xtree.position.z, d = Math.hypot(dx, dz); if (d < 2.6 && d > 0){ v.x = W.xtree.position.x + dx/d*2.6; v.z = W.xtree.position.z + dz/d*2.6; } }
}
// standing on the dice table (that's how the spin glitch happens)
function homeGround(v, p){ const b = W.bases[0]; if (Math.hypot(v.x - b.x - 4.2, v.z - b.z - 2) < 1.45 && p.y > 1.0) return 1.24; return 0; }
function zoneBounds(v){ const lx = v.x - ZONE_POS.x, lz = v.z - ZONE_POS.z, d = Math.hypot(lx, lz); if (d > 24){ v.x = ZONE_POS.x + lx/d*24; v.z = ZONE_POS.z + lz/d*24; } pushOut(v, W.zoneObs, ZONE_POS, .45); }
function pushOut(v, list, o, rad){ if (!list) return false; let hit = false; for (const [x, z, r] of list){ const dx = v.x - o.x - x, dz = v.z - o.z - z, d = Math.hypot(dx, dz), R = r + rad; if (d < R && d > 0){ v.x = o.x + x + dx/d*R; v.z = o.z + z + dz/d*R; hit = true; } } return hit; }
function jumpPress(){ if (W.mode === 'cut') return; const p = W.pl; if (p.y <= p.ground + .01 && !(p.frozen > 0) && !(p.stun > 0)){ p.vy = 10; p.jumpFace = p.face; sfx('spring', .35, 1.4); W.player.userData.squash = .15; NET.act && NET.act('jump'); } }
// ---------- what the big button does ----------
function context(){
  if (W.mode === 'duel') return typeof duelContext === 'function' ? duelContext() : null;
  if (W.mode === 'zone') return {k:'net', label:'NET'};
  if (W.mode === 'plaza') return typeof plazaContext === 'function' ? plazaContext() : null;
  if (W.mode !== 'home') return null;
  const p = W.pl.pos, b = W.bases[0];
  if (Math.hypot(p.x - (b.x - 4.2), p.z - (b.z + 2)) < 3) return W.boil ? {k:'wait', label:'BOILING'} : {k:'boil', label:'BOIL'};
  if (Math.hypot(p.x - (b.x + 4.2), p.z - (b.z + 2)) < 3) return {k:'roll', label: W.diceCd > 0 ? Math.ceil(W.diceCd) + 's' : 'ROLL'};
  if (Math.abs(p.x - b.x) < 8.5 && p.z < b.z - 1.5 && p.z > b.z - 9) return {k:'shelf', label:'SHELF'};
  if (W.gift && W.gift.visible && p.distanceTo(W.gift.position) < 2.6) return {k:'gift', label:'OPEN'};
  return null;
}
function actionPress(){
  audioInit();
  const c = context(); if (!c || W.mode === 'cut' || UI.panel) return;
  if (!tutAllow('act:' + c.k)) return;
  if (c.k === 'roll') doRoll();
  else if (c.k === 'boil') openPanel('pot');
  else if (c.k === 'shelf') openPanel('shelf');
  else if (c.k === 'net') swingNet();
  else if (c.k === 'gift') openGift();
  else if (c.fn) c.fn();
}
function secondPress(){ if (W.mode === 'duel' && typeof duelSecond === 'function') duelSecond(); else jumpPress(); }
// ---------- dice ----------
W.diceCd = 0;
function doRoll(){
  if (W.diceCd > 0 || W.diceAnim) return;
  if (S.recipes.length >= 4){ toast('4 recipes max! Cook one or throw one away (tap it)'); return; }
  const D = DICE.find(d => d.id === S.dice); W.diceCd = D.cd; W.diceAnim = {t:0, res:rollRecipe()}; sfx('wood', .8); setTimeout(() => sfx('wood', .6, 1.2), 250); setTimeout(() => sfx('wood', .5, 1.4), 500);
}
function diceDone(res){
  questAdd('roll', 1);
  if (S.recipes.includes(res.id)){ toast('Rolled ' + res.n + ' again. You already have that recipe!', '#ffb8b8', 3); sfx('bonk2', .6); updateHud(); const p0 = W.pl; if (W.mode === 'home' && p0.ground > 1 && p0.y <= p0.ground + .05){ p0.vy = 13; startEmote(W.player, 'spinglitch'); S.stats.spin = 1; } return; }
  S.recipes.push(res.id); res.ing.forEach(i => S.seen[i] = 1);
  sfx(RORDER.indexOf(res.r) >= 3 ? 'bell3' : 'bell1', .7);
  if (isRare({id:res.id})) rareReveal({id:res.id}, 'NEW RECIPE'); else toast('Recipe: ' + res.n + '  (' + RAR[res.r].name + ')', RAR[res.r].col); updateHud(); save();
  // SECRET: standing on the dice table when the dice lands = spin glitch
  const p = W.pl; if (W.mode === 'home' && p.ground > 1 && p.y <= p.ground + .05){ p.vy = 13; startEmote(W.player, 'spinglitch'); sfx('spring', .7, .6); S.stats.spin = 1; }
  tutEvent('rolled');
}
// ---------- zones ----------
function clearRunners(){ (W.runners || []).forEach(r => W.scene.remove(r)); W.runners = []; }
function portalGlitch(){ if (Math.random() < .03){ W.pl.neck = 45; sfx('spring', .6, .5); S.stats.neck = 1; } } // SECRET: long neck
function goZone(zi){
  closePanel(); fade(() => { clearRunners(); W.mode = 'zone'; buildZone(zi); W.pl.pos.set(ZONE_POS.x, 0, ZONE_POS.z + 16); W.pl.vel.set(0,0,0); W.pl.y = 0; W.home.visible = false; W.zone.visible = true; setSky(zi); playMusic('music_zone'); toast(ZONES[zi].n.toUpperCase(), '#fff'); portalGlitch(); tutEvent('zone'); });
}
function goHome(){ fade(() => { leaveOnline(); W.mode = 'home'; if (W.zone) W.zone.visible = false; W.home.visible = true; clearRunners(); W.pl.pos.set(0, 0, 4.5); W.pl.vel.set(0,0,0); W.pl.y = 0; setSky(-1); playMusic(homeMusic()); portalGlitch(); buildPlayer(); tutEvent('home'); }); }
function leaveOnline(){ if (typeof plazaLeave === 'function') plazaLeave(); if (typeof duelLeave === 'function') duelLeave(); }
function homeMusic(){ return XMAS() ? 'music_xmas' : 'music_home'; }
function setSky(zi){ const c = new THREE.Color(zi < 0 ? 0x3a9aff : ZONES[zi].sky); const ecl = zi === 6 && isEclipse(); if (ecl) c.set(0x0a0010); const u = W.sky.material.uniforms; u.top.value.copy(c).multiplyScalar(zi < 0 ? 1 : .8); u.bot.value.copy(c).lerp(new THREE.Color(0xffffff), zi === 5 || zi === 6 ? .15 : .7); u.sunOn.value = zi === 5 || zi === 6 ? 0 : 1; W.scene.fog.color.copy(u.bot.value); W.clouds.visible = zi < 5; W.hemi.intensity = (zi === 5 || ecl) ? .45 : .6; W.baseHemi = W.hemi.intensity; W.scene.environmentIntensity = zi === 5 || zi === 6 ? .25 : .35; }
function zonePool(zi){
  const pool = [];
  Object.keys(ING).forEach(i => { const d = ING[i]; if (d.eclipse || d.ev) return; if (d.z !== zi && !(zi > 0 && d.z === 0 && Math.random() < .15)) return; const first = Object.keys(ING).filter(k => ING[k].z === zi && !ING[k].eclipse && !ING[k].ev).slice(0, 2).includes(i); if (zi === 0 || first || S.seen[i]) pool.push(i); });
  return pool;
}
function neededIngs(){ const need = {}; for (const id of S.recipes) BID[id].ing.forEach(i => need[i] = (need[i]||0) + 1); const out = []; for (const k in need) if ((S.bag[k]||0) < need[k]) out.push(k); return out; }
// every runner is a roll: common ingredients show up a lot, rare ones barely. What you need is only a bit more likely
function zoneChances(zi){
  const list = [], tut = S.tut > 0 && S.tut < 99, need = new Set(neededIngs());
  const own = Object.keys(ING).filter(k => ING[k].z === zi && !ING[k].eclipse && !ING[k].ev);
  own.forEach((i, n) => { if (zi > 0 && n >= 2 && !S.seen[i]) return; let w = n < 2 ? 10 : n < 4 ? 5 : 3; if (i === 'gold' || i === 'diamond') w = 1; list.push({i, w}); });
  if (zi > 0) Object.keys(ING).filter(k => ING[k].z === 0 && !ING[k].ev && !ING[k].eclipse).forEach(i => list.push({i, w:.6}));
  if (XMAS()) Object.keys(ING).filter(k => ING[k].ev === 'xmas2026').forEach(i => list.push({i, w:1.6}));
  list.forEach(o => { if (need.has(o.i)) o.w *= tut ? 12 : 1.8; });
  const tot = list.reduce((a, o) => a + o.w, 0); list.forEach(o => o.p = o.w/tot); return list.sort((a, b) => b.p - a.p);
}
function spawnRunner(){
  const zi = W.zoneI; let ing; const tut = S.tut > 0 && S.tut < 99;
  if (zi === 6 && isEclipse() && !W.runners.some(r => r.userData.ing === 'core') && Math.random() < .04) ing = 'core';
  else { const L = zoneChances(zi); let x = Math.random(); for (const o of L){ if ((x -= o.p) <= 0){ ing = o.i; break; } } if (!ing && L.length) ing = L[0].i; }
  if (!ing) return;
  const r = makeRunner(ing); const a = Math.random()*6.28, d = 8 + Math.random()*12;
  r.position.set(ZONE_POS.x + Math.cos(a)*d, 0, ZONE_POS.z + Math.sin(a)*d);
  if (r.position.distanceTo(W.pl.pos) < 7) r.position.x = ZONE_POS.x - (r.position.x - ZONE_POS.x);
  r.userData.speed = (3.7 + zi*.45) * (ing === 'core' ? 1.5 : 1) * (tut ? .7 : 1) * (ING[ing].z < zi ? .85 : 1); r.scale.setScalar(.01); r.userData.grow = 0;
  W.scene.add(r); W.runners.push(r);
}
function updateRunners(dt){
  if (W.slowmo > 0) W.slowmo -= dt;
  W.zoneSpawnT -= dt; if (W.runners.length < 9 && W.zoneSpawnT <= 0){ spawnRunner(); W.zoneSpawnT = 1.1; }
  const need = new Set(neededIngs()); const P = W.pl.pos; let best = null, bd = 1e9;
  for (let i = W.runners.length - 1; i >= 0; i--){
    const r = W.runners[i], u = r.userData;
    if (u.caught){ if (netCatchFrame(r, u, dt)) W.runners.splice(i, 1); continue; }
    if (W.slowmo > 0) dt *= .25;
    if (u.grow < 1){ u.grow = Math.min(1, u.grow + dt*3); r.scale.setScalar(u.grow); }
    u.t += dt; u.think -= dt; u.slow = Math.max(0, u.slow - dt);
    const dx = r.position.x - P.x, dz = r.position.z - P.z, d = Math.hypot(dx, dz);
    let speed;
    u.tired = Math.max(0, u.tired - dt);
    if (u.tired > 0){ speed = .9; if (u.think <= 0){ u.dir += (Math.random()-.5)*1.5; u.think = .6; } u.stamina = Math.min(1, u.stamina + dt*.3); }
    else if (d < 5.5){ const fa = Math.atan2(dx, dz) + Math.sin(u.t*2.3)*.5; u.dir = lerpAng(u.dir, fa, Math.min(1, dt*6)); speed = u.speed; u.stamina -= dt/3.6; if (u.stamina <= 0){ u.tired = 1.7; u.stamina = 0; floatText('*huff*', r.position.clone().setY(2.9), '#bff6ff'); } }
    else { if (u.think <= 0){ u.dir += (Math.random()-.5)*2.4; u.think = 1 + Math.random()*2; } speed = 1.3; u.stamina = Math.min(1, u.stamina + dt*.25); }
    const lx = r.position.x - ZONE_POS.x, lz = r.position.z - ZONE_POS.z; if (Math.hypot(lx, lz) > 21) u.dir = lerpAng(u.dir, Math.atan2(-lx, -lz), Math.min(1, dt*8));
    speed *= (1 - (u.slow > 0 ? .6 : 0));
    r.position.x += Math.sin(u.dir)*speed*dt; r.position.z += Math.cos(u.dir)*speed*dt;
    if (pushOut(r.position, W.zoneObs, ZONE_POS, .55)) u.dir += (Math.random() < .5 ? 1 : -1)*dt*8;
    r.rotation.y = lerpAng(r.rotation.y, u.dir, Math.min(1, dt*10));
    const hf = speed > 2 ? 13 : 7, hop = Math.abs(Math.sin(u.t*hf));
    const bb = r.children[0]; bb.position.y = .5 + hop*(u.tired > 0 ? .1 : .38); const sq = 1 - (1 - hop)*.22; bb.scale.set(.85*(2 - sq), .85*sq*1.05, .85*(2 - sq));
    u.legs.forEach((l, k) => { l.rotation.x = Math.sin(u.t*hf + k*Math.PI)*.7; });
    u.holder.position.y = 2.25 + hop*.38 + Math.sin(u.t*3)*.08; u.icon.rotation.y += dt*2;
    u.holder.quaternion.copy(r.quaternion).invert().multiply(W.cam.quaternion); // bubble + icon always face you
    const isNeed = S.track && need.has(S.track) ? u.ing === S.track : (need.has(u.ing) || u.ing === 'core');
    u.glow.material.opacity += ((isNeed ? .55 : 0) - u.glow.material.opacity) * Math.min(1, dt*5); u.ring.material.opacity = isNeed ? .6 + Math.sin(u.t*6)*.3 : 0;
    if (isNeed && d < bd){ bd = d; best = r; }
  }
  const ar = W.arrow; ar.visible = !!best && bd > 3;
  if (best){ ar.position.set(P.x, .12, P.z); ar.rotation.y = Math.atan2(best.position.x - P.x, best.position.z - P.z); }
  const range = S.perks.sniff ? 40 : 20; UI.sniff = best ? Math.max(0, 1 - bd/range) : 0;
}
function swingNet(){
  const p = W.pl; if (p.swingT > 0) return;
  const N = NETS.find(n => n.id === S.net); p.swingT = N.swing + .12; p.swingTot = N.swing + .12; sfx('paper', .5, 1.5);
  playShot(W.player, 'SwordSlash', 1.6);
  const aim = W.runners.filter(r => !r.userData.caught).map(r => ({r, d:r.position.distanceTo(p.pos)})).filter(o => o.d < N.range + 1.2).sort((a,b) => a.d - b.d)[0];
  if (aim) p.face = Math.atan2(aim.r.position.x - p.pos.x, aim.r.position.z - p.pos.z);
  setTimeout(() => {
    const fx = Math.sin(p.face), fz = Math.cos(p.face); let caught = 0;
    const list = W.runners.filter(r => !r.userData.caught).map(r => ({r, d:r.position.distanceTo(p.pos)})).sort((a,b) => a.d - b.d);
    for (const {r, d} of list){
      const dx = (r.position.x - p.pos.x)/d, dz = (r.position.z - p.pos.z)/d, dot = dx*fx + dz*fz;
      if (d < N.range && (dot > .15 || d < 1.3) && caught < N.power){
        if (bagCount() >= bagCap() && r.userData.ing !== 'core'){ toast('Bag full! Tap BAG to drop or sell stuff', '#ffe23b'); W.bagFull = 1.5; break; }
        caught++; r.userData.caught = .001; const ing = r.userData.ing; const fresh = !S.seen[ing] && ing !== 'core'; r.userData.fresh = fresh; if (fresh) catchNew(ing);
        if (ing === 'core'){ S.cores++; toast('ETERNAL CORE!!', '#fff2a0'); sfx('boom', .7); }
        else S.bag[ing] = (S.bag[ing]||0) + 1;
        questAdd('catch', 1);
        S.seen[ing] = 1; sfx('plop', .9, 1 + caught*.1); floatText('+' + ING[ing].n, r.position.clone().setY(2.2), need(ing) ? '#ffe23b' : '#fff');
        updateHud(); tutEvent('caught');
      } else if (N.slow && d < N.range + 1.5) r.userData.slow = 2.5;
    }
    if (!caught) sfx('paper', .3, .8);
  }, (N.swing + .12)*550);
}
function need(ing){ return neededIngs().includes(ing); }
// ---------- shelf meshes ----------
function refreshShelf(newK, fromPos){
  const base = W.bases[0];
  const want = S.shelf.slice(0, 18);
  base.items = base.items.filter(m => { const ok = want.some(it => it.k === m.userData.item.k && it.lv === m.userData.item.lv && it.layers === m.userData.item.layers && it.stage === m.userData.item.stage && it.mut === m.userData.item.mut); if (!ok) base.g.remove(m); return ok; });
  want.forEach((it, i) => {
    let m = base.items.find(x => x.userData.item.k === it.k);
    if (!m){ m = makeShelfBurger(it); base.g.add(m); base.items.push(m); if (it.k === newK && fromPos){ m.userData.fly = {t:0, from:base.g.worldToLocal(fromPos.clone())}; } else if (it.k === newK) m.userData.pop = 0; }
    m.userData.slot = i;
  });
  base.items.forEach(m => { if (!m.userData.fly) m.position.copy(base.slots[m.userData.slot]); });
  updateHud();
}
function makeShelfBurger(it){
  const b = it.id === 'eternal' ? buildBurger('eternal', {stage:it.stage, layers:it.layers}) : buildBurger(it.id, {mut:it.mut, level:it.lv});
  const h = new THREE.Group(); h.add(b); const s = it.id === 'eternal' ? .55 : 1; b.scale.multiplyScalar(s);
  h.userData = {item:{...it}, b, ph:Math.random()*6};
  return shadowify(h);
}
function animShelves(t, dt){
  for (const base of W.bases){
    if (W.mode !== 'home') continue;
    for (const m of base.items){
      const u = m.userData;
      if (u.fly){ u.fly.t += dt*1.6; const k = Math.min(1, u.fly.t), to = base.slots[u.slot]; m.position.lerpVectors(u.fly.from, to, k); m.position.y += Math.sin(k*Math.PI)*3; m.rotation.y = k*Math.PI*4; if (k >= 1){ delete u.fly; sfx('plop2', .7); u.pop = 0; if (Math.random() < .02){ u.giant = 0; S.stats.giant = 1; } } continue; }
      // SECRET: giant burger (rare). Blows up huge, then pops back. Does nothing else.
      if (u.giant !== undefined){ u.giant += dt; const g2 = u.giant < .4 ? 1 + u.giant/.4*5 : u.giant < 5 ? 6 + Math.sin(u.giant*8)*.15 : Math.max(1, 6 - (u.giant - 5)*40); m.scale.setScalar(g2); if (u.giant > 5 && g2 <= 1){ delete u.giant; m.scale.setScalar(1); sfx('plop', 1, .6); } }
      else if (u.pop !== undefined){ u.pop += dt*3; const k = Math.min(1, u.pop); const s = 1 + Math.sin(k*Math.PI)*.4; m.scale.set(s, 2 - s, s); if (k >= 1){ delete u.pop; m.scale.setScalar(1); } }
      else { const j = Math.sin(t*3 + u.ph); m.scale.set(1 + j*.03, 1 - j*.04, 1 + j*.03); }
      u.b.rotation.y = t*.6 + u.ph;
      animBurger(u.b, t + u.ph);
    }
  }
}
// ---------- pot + dice visuals ----------
function setPot(){ const b = W.bases[0]; while (b.pot.children.length) b.pot.remove(b.pot.children[0]); b.pot.add(potMesh(S.pot)); b.potMesh = b.pot.children[0]; }
function setDice(){ const b = W.bases[0]; while (b.dice.children.length) b.dice.remove(b.dice.children[0]); b.dice.add(diceMesh(S.dice)); }
W.bubbles = [];
function animBase(t, dt){
  const b = W.bases[0];
  const fk = W.boil ? 1.5 : 1; b.flames.forEach((f, k) => { const u = f.userData; const fl = 1 + Math.sin(t*13 + u.o)*.18 + Math.sin(t*7.3 + u.o*2)*.12; f.scale.set(.32*fl, .9*fl*fk, .32*fl); f.position.set(u.x + Math.sin(t*9 + u.o)*.04, .45 + .45*fl*fk, u.z); });
  b.glow.material.opacity = .45 + Math.sin(t*11)*.08 + (W.boil ? .2 : 0); b.fireLight.intensity = 5 + Math.sin(t*13)*1.2 + Math.sin(t*7)*.8 + (W.boil ? 3 : 0);
  const pm = b.potMesh; if (pm){ const soup = pm.userData.soup; soup.material.color.setHSL(W.boil ? (t*.2)%1 : .08, .9, .55); pm.scale.set(1 + (W.boil ? Math.sin(t*14)*.025 : 0), 1 - (W.boil ? Math.sin(t*14)*.03 : 0), 1 + (W.boil ? Math.sin(t*14)*.025 : 0)); }
  if (W.boil && Math.random() < dt*14){ const s = sprite(SOFT, 0xffffff, 0, .9); s.scale.setScalar(.3); s.position.set(-4.2 + (Math.random()-.5)*1.6, 1.8, 2 + (Math.random()-.5)*1.6); b.g.add(s); W.bubbles.push({s, t:0}); }
  for (let i = W.bubbles.length - 1; i >= 0; i--){ const q = W.bubbles[i]; q.t += dt; q.s.position.y += dt*1.5; q.s.material.opacity = .9 - q.t; q.s.scale.setScalar(.3 + q.t*.6); if (q.t > .9){ b.g.remove(q.s); W.bubbles.splice(i, 1); } }
  if (W.boil){ W.boil.t += dt; if (W.boil.t >= W.boil.total) finishBoil(); }
  const d = b.dice;
  if (W.diceAnim){ const a = W.diceAnim; a.t += dt; const k = Math.min(1, a.t/1.1); d.position.y = 1.75 + Math.sin(k*Math.PI)*2.2; d.rotation.set(k*12, k*9, k*7); if (k >= 1){ W.diceAnim = null; d.rotation.set(0, 0, 0); d.position.y = 1.75; diceDone(a.res); } }
  else { d.rotation.y += dt*.6; d.position.y = 1.75 + Math.sin(t*2)*.06; }
  if (W.diceCd > 0) W.diceCd -= dt;
  animPortal(b.portalG, t, dt); animPortal(b.onlineG, t, dt); if (W.mode === 'zone') animPortal(W.zonePortalG, t, dt);
  if (W.gift) animGift(t);
}
// ---------- Christmas: a present under your tree every day (my add) ----------
function todayKey(){ const d = new Date(); return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate(); }
function setupGift(){ if (!XMAS() || !W.xtree) return; const g = new THREE.Group(); const box = ms(G.box, tm(0xffd21f, {roughness:.4, emissive:0x3a2a00})); box.scale.set(.9,.75,.9); box.position.y = .38; g.add(box); const rb = ms(G.box, tm(0xe0263f)); rb.scale.set(.92,.77,.2); rb.position.y = .38; g.add(rb); const rb2 = rb.clone(); rb2.rotation.y = Math.PI/2; g.add(rb2);
  const glow = sprite(SOFT, 0xffe23b, 1, .7); glow.scale.setScalar(2.4); glow.position.y = .5; g.add(glow); g.position.set(W.xtree.position.x + 2.6, 0, W.xtree.position.z + 2.2); shadowify(g); W.home.add(g); W.gift = g; g.visible = S.gift !== todayKey(); }
function animGift(t){ if (!W.gift.visible) return; W.gift.rotation.y = Math.sin(t*2)*.2; W.gift.children[0].position.y = .38 + Math.abs(Math.sin(t*4))*.1; }
function openGift(){
  if (S.gift === todayKey()) return; S.gift = todayKey(); W.gift.visible = false; sfx('bell3', .9); sfx('boom', .4);
  const r = Math.random();
  if (r < .06){ const lim = B.filter(b => b.look.ev === 'xmas2026' && RORDER.indexOf(b.r) <= 3); const pick = lim[Math.floor(Math.random()*lim.length)]; if (S.shelf.length < shelfCap()){ const it = {id:pick.id, lv:1, mut:null, k:S.nextK++}; S.shelf.push(it); S.book[pick.id] = 1; refreshShelf(it.k); popCard(it, true, 'CHRISTMAS GIFT!'); } else { S.coins += 5000*rbMult(); toast('Shelf full, got 5K coins instead', '#ffe23b'); } }
  else if (r < .45){ const xi = Object.keys(ING).filter(k => ING[k].ev === 'xmas2026'); const i = xi[Math.floor(Math.random()*xi.length)]; S.bag[i] = (S.bag[i]||0) + 2; toast('Present: 2 ' + ING[i].n + '!', '#ff4a5a', 3.5); }
  else { const c = Math.max(500, ips()*180); S.coins += c; toast('Present: ' + fmt(c) + ' coins!', '#ffe23b', 3.5); coinTick(); }
  save(); updateHud();
}
// ---------- weather ----------
W.weatherT = 120 + Math.random()*90;
function updateWeather(dt){
  if (W.weather){ W.weather.t -= dt; if (W.weather.t <= 0){ W.weather = null; W.weatherT = 150 + Math.random()*150; stopWeatherFx(); } }
  else { W.weatherT -= dt; if (W.weatherT <= 0 && (W.mode === 'home' || W.mode === 'zone')) startWeather(); }
  if (W.wfx) animWeatherFx(dt);
}
function startWeather(id){
  let w; if (id) w = WEATHER.find(x => x.id === id); else { let tot = 0; WEATHER.forEach(x => tot += x.w); let r = Math.random()*tot; for (const x of WEATHER){ if ((r -= x.w) < 0){ w = x; break; } } }
  W.weather = {id:w.id, t:60}; const M = MUTS.find(m => m.id === w.mut);
  toast(w.n + '!  ' + M.n + ' mutation chance up', M.col); sfx('bell2', .6, .8);
  makeWeatherFx(w.id);
}
function makeWeatherFx(id){
  stopWeatherFx(); const g = new THREE.Group(); W.scene.add(g); const parts = [];
  const cfg = {rain:[0x8ad0ff,SOFT,80,'fall'], snow:[0xffffff,FLAKE,70,'drift'], heat:[0xff8a3a,SOFT,40,'rise'], storm:[0xc0d8ff,SOFT,90,'fall'], goldrush:[0xffd21f,STARTEX,60,'fall'], hail:[0xd8faff,STARTEX,60,'fall'], meteor:[0xff9a3a,SOFT,16,'meteor'], glitchstorm:[0xff3af0,SOFT,50,'glitch'], rainbow:[0xffffff,STARTEX,60,'drift']}[id];
  for (let i=0;i<cfg[2];i++){ const s = sprite(cfg[1], cfg[0], cfg[3] !== 'fall' || id === 'goldrush', .8); s.userData = {x:(Math.random()-.5)*36, y:Math.random()*14, z:(Math.random()-.5)*30, v:Math.random()}; if (cfg[3] === 'fall' && id !== 'goldrush' && id !== 'hail') s.scale.set(.06, .7, 1); else s.scale.setScalar(.35); g.add(s); parts.push(s); }
  if (id === 'rainbow'){ const arc = new THREE.Mesh(new THREE.TorusGeometry(26, 2.2, 8, 48, Math.PI), new THREE.MeshBasicMaterial({map:bunTex('rainbow'), transparent:true, opacity:.55, depthWrite:false})); arc.position.set(0, -4, -36); g.add(arc); }
  W.wfx = {g, parts, kind:cfg[3], id, flash:0};
}
function stopWeatherFx(){ if (W.wfx){ W.scene.remove(W.wfx.g); W.wfx = null; } }
function animWeatherFx(dt){
  const f = W.wfx; f.g.position.set(W.pl.pos.x, 0, W.pl.pos.z); f.g.visible = W.mode === 'home' || W.mode === 'zone';
  for (const s of f.parts){ const u = s.userData;
    if (f.kind === 'fall'){ u.y -= dt*(f.id === 'goldrush' ? 5 : 18); if (u.y < 0) u.y = 14; }
    else if (f.kind === 'drift'){ u.y -= dt*1.6; u.x += Math.sin(u.y + u.v*6)*dt; if (u.y < 0) u.y = 14; if (f.id === 'rainbow') s.material.color.setHSL((u.v + performance.now()/3000)%1, 1, .7); }
    else if (f.kind === 'rise'){ u.y += dt*2; if (u.y > 8) u.y = 0; }
    else if (f.kind === 'meteor'){ u.y -= dt*14; u.x += dt*10; if (u.y < 0){ u.y = 14; u.x = (Math.random()-.5)*36 - 10; } }
    else if (f.kind === 'glitch'){ if (Math.random() < .05){ u.x = (Math.random()-.5)*36; u.y = Math.random()*10; } }
    s.position.set(u.x, u.y, u.z);
  }
  if (f.id === 'storm'){ f.flash -= dt; if (f.flash < -4 - Math.random()*4){ f.flash = .15; sfx('boom', .25, .6); } W.hemi.intensity = f.flash > 0 ? 3 : (W.baseHemi || .9); }
}
// ---------- floating text ----------
const FT = [];
function floatText(txt, pos, col='#fff', big){ const e = document.createElement('div'); e.className = 'ft o' + (big ? ' big' : ''); e.textContent = txt; e.style.color = col; document.getElementById('fts').appendChild(e); FT.push({e, pos:pos.clone(), t:0}); }
function updateFT(dt){ const v = new THREE.Vector3(); for (let i = FT.length - 1; i >= 0; i--){ const f = FT[i]; f.t += dt; f.pos.y += dt*1.2; v.copy(f.pos).project(W.cam); f.e.style.transform = `translate(${(v.x*.5+.5)*innerWidth}px, ${(-v.y*.5+.5)*innerHeight}px) translate(-50%,-50%) scale(${Math.min(1, f.t*6)})`; f.e.style.opacity = f.t > .9 ? 1 - (f.t - .9)*3 : 1; if (f.t > 1.25){ f.e.remove(); FT.splice(i, 1); } } }
// ---------- camera ----------
W.camPos = new THREE.Vector3(); W.shake = 0;
function updateCamera(dt){
  let target = W.pl.pos.clone().setY(W.pl.y*.5), off = new THREE.Vector3(0, 9, 10);
  if (W.cutCam) { W.cutCam(dt); return; }
  if (W.mode === 'cut' && W.cut) { W.cut(dt); return; }
  if (W.camFocus){ target = W.camFocus.clone(); }
  if (W.lookCam){ const p = W.pl.pos; W.pl.face = lerpAng(W.pl.face, 0, Math.min(1, dt*4)); W.camPos.lerp(new THREE.Vector3(p.x, p.y + 2.3, p.z + 6.2), Math.min(1, dt*5)); W.cam.position.copy(W.camPos); W.cam.lookAt(p.x, p.y + .15, p.z); return; } // LOCKER: look at yourself
  off.multiplyScalar(W.camK || 1);
  const want = target.clone().add(off);
  W.camPos.lerp(want, Math.min(1, dt*6));
  W.cam.position.copy(W.camPos);
  if (W.shake > 0){ W.shake -= dt; W.cam.position.x += (Math.random()-.5)*W.shake*1.2; W.cam.position.y += (Math.random()-.5)*W.shake*1.2; }
  W.cam.lookAt(W.camPos.x - off.x, W.camPos.y - off.y + 1.2, W.camPos.z - off.z - 1.5);
}
// ---------- player visuals ----------
function animPlayer(t, dt){
  const p = W.pl, m = W.player, u = m.userData;
  m.position.set(p.pos.x, p.y, p.pos.z); m.rotation.y = p.face;
  const sp = Math.hypot(p.vel.x, p.vel.z), moving = sp > .6;
  animChar(m, dt, {moving, run: sp > 3.5, air: p.y > p.ground + .25, carry: p.carry, moonwalk: p.moon > 0 && moving, speedK: Math.max(.6, sp/6.8)});
  // tools: net in zones, bat in duels, nothing at home
  u.net.visible = W.mode === 'zone'; u.bat.visible = W.mode === 'duel' && !p.carry && !(p.mustardOut > 0); u.mustard.visible = W.mode === 'duel' && p.mustardOut > 0;
  if (p.swingT > 0) p.swingT -= dt;
  // SECRET: long neck
  if (p.neck > 0){ p.neck -= dt; const k = Math.min(1, p.neck*2, (45 - p.neck)*2 + .001); u.bones.Neck.scale.set(1, 1 + k*4, 1); u.bones.Head.scale.set(1, 1/(1 + k*4), 1); }
  if (u.tag) u.tag.position.y = 2.75 + (p.neck > 0 ? .9 : 0);
  animEmoji(m, dt); animOwnerFx(m, t); animNetBag(dt); afkTick(dt);
}
// ---------- snowball (Christmas emote) ----------
W.balls = [];
function throwSnowball(g){ const s = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 8), tm(0xffffff, {roughness:.6})); const hp = g.userData.bones.FistR.getWorldPosition(new THREE.Vector3()); s.position.copy(hp); W.scene.add(s);
  const f = g.rotation.y; W.balls.push({s, v:new THREE.Vector3(Math.sin(f)*13, 5, Math.cos(f)*13), t:0, from:g}); sfx('paper', .5, 2); }
function updateBalls(dt){ for (let i = W.balls.length - 1; i >= 0; i--){ const b = W.balls[i]; b.t += dt; b.v.y -= 20*dt; b.s.position.addScaledVector(b.v, dt);
  let hit = b.s.position.y < .1; if (!hit && typeof plazaBallHit === 'function') hit = plazaBallHit(b);
  if (hit || b.t > 3){ for (let k=0;k<8;k++){ const p = sprite(SOFT, 0xffffff, 0, .9); p.scale.setScalar(.25); p.position.copy(b.s.position); p.userData.v = new THREE.Vector3((Math.random()-.5)*4, Math.random()*4, (Math.random()-.5)*4); W.scene.add(p); W.splats = W.splats || []; W.splats.push({p, t:0}); } sfx('plop2', .6, 1.3); W.scene.remove(b.s); W.balls.splice(i, 1); } }
  for (let i = (W.splats || []).length - 1; i >= 0; i--){ const q = W.splats[i]; q.t += dt; q.p.userData.v.y -= 12*dt; q.p.position.addScaledVector(q.p.userData.v, dt); q.p.material.opacity = .9 - q.t*1.5; if (q.t > .6){ W.scene.remove(q.p); W.splats.splice(i, 1); } } }
// ---------- emotes + emojis for you ----------
function doEmote(id){ if (W.mode === 'cut' || W.pl.y > W.pl.ground + .1) return; startEmote(W.player, id); const E = EMOTES.find(e => e.id === id); emoteSound(E, true); W.player.userData.onEmoteEnd = () => stopEmoteSound(); W.afkT = 0; NET.act && NET.act('emote', id); }
function emoteSound(E, mine, pos){ if (!E) return; if (E.music){ if (mine || !pos || pos.distanceTo(W.pl.pos) < 14) playEmoteSound(E.music, E.loop); } else if (E.snd) sfx(E.snd, .8); }
// every emoji makes a sound (cartoon pops and boings, no voices)
const EMOJI_SND = {happy:['ej_bing', 1], laugh:['ej_bing', 1.15], love:['ej_bing2', 1], cool:['ej_bloop', .9], sad:['ej_blung', .85], zzz:['ej_blung', .7], angry:['ej_bung', .9], skull:['ej_bung', .75], clown:['ej_bung', 1.25], shock:['ej_plup', 1.3], gg:['ej_bloop', 1.1], thumb:['ej_plup', 1], fire:['ej_bloop', 1.2], money:['ej_bing2', 1.2], crown:['ui_learn', 1], santa:['ej_bing2', .9], tree:['ej_bing2', 1.1], present:['ej_plup', 1.1], flake:['ej_bing', 1.3]};
function emojiSound(id, vol=.8){ const s = EMOJI_SND[id] || ['ej_plup', 1]; sfx(s[0], vol, s[1]); }
function doEmoji(id){ showEmoji(W.player, id); emojiSound(id); W.afkT = 0; NET.act && NET.act('emoji', id); }
// ---------- cutscenes ----------
function cutscene(title, sub, col, dur, onEnd){
  W.prevMode = W.mode; W.mode = 'cut'; let t = 0; const c = W.pl.pos.clone();
  const ov = document.getElementById('cut'); ov.innerHTML = `<div class="ct o" style="color:${col}">${title}</div><div class="cs o">${sub}</div>`; ov.className = 'on';
  const parts = []; for (let i=0;i<60;i++){ const s = sprite(i%2 ? STARTEX : SOFT, new THREE.Color(col), 1, 1); s.userData = {a:Math.random()*6.28, r:Math.random()*2, v:2 + Math.random()*4}; W.scene.add(s); parts.push(s); }
  sfx('boom', .8, .8, true); setTimeout(() => sfx('bell3', .9), 400); setTimeout(() => sfx('bell2', .9), 900);
  W.cut = (dt) => { t += dt; const a = t*.9; W.cam.position.set(c.x + Math.sin(a)*(8 - t*.6), 4 + t*.8, c.z + Math.cos(a)*(8 - t*.6)); W.cam.lookAt(c.x, 1.2, c.z);
    parts.forEach(s => { const u = s.userData; u.r += dt*u.v; s.position.set(c.x + Math.cos(u.a + t)*u.r, 1 + u.r*.6, c.z + Math.sin(u.a + t)*u.r); s.scale.setScalar(.5); s.material.opacity = Math.max(0, 1 - u.r/12); });
    W.pl.face += dt*4; W.pl.y = Math.sin(Math.min(1, t/dur)*Math.PI)*1.5;
    if (t > dur){ parts.forEach(s => W.scene.remove(s)); ov.className = ''; W.mode = W.prevMode; W.cut = null; W.pl.y = 0; W.camPos.copy(W.cam.position); onEnd && onEnd(); } };
}
function eternalCutscene(asc){
  const it = S.shelf.filter(x => x.id === 'eternal').slice(-1)[0];
  const nm = asc ? ['ETERNAL STACK','ETERNAL ASCENDED','ETERNAL INFINITE'][it ? it.stage : 0] : 'ETERNAL STACK';
  cutscene(nm, (S.name || 'You') + ' made the ' + nm + '!', '#fff2a0', 5.5, () => { banner('SERVER: ' + (S.name || 'A chef') + ' just made the ' + nm + '!'); NET.act && NET.act('shout', (S.name || 'A chef') + ' just made the ' + nm + '!'); });
}
// ---------- rebirth ----------
function doRebirth(){
  if (S.coins < rebirthCost()) return;
  closePanel();
  cutscene('REBIRTH ' + (S.rebirths + 1), 'Money x' + (1 + .5*(S.rebirths + 1)).toFixed(1) + ' forever  +1 Rebirth Token', '#ff6af0', 4.5, () => {
    const keepKeys = ['name','perks','book','seen','look','played','settings','dwins','dlosses','eternals','cores','nextK','best','tut','tips','emotes','emojis','baseCol','decor','decorOn','jetpack','gift','devCode','token'];
    const keep = {rebirths:S.rebirths + 1, tokens:S.tokens + 1}; keepKeys.forEach(k => keep[k] = S[k]);
    const eter = S.shelf.filter(x => x.id === 'eternal');
    const kp = S.perks.keeppot ? {pot:S.pot, dice:S.dice, owned:S.owned} : {};
    S = Object.assign(newSave(), keep, kp); S.shelf = [{id:'classic', lv:1, mut:null, k:S.nextK++}, ...eter]; if (S.perks.start) S.coins = 5000;
    setPot(); setDice(); refreshShelf(); save(); toast('Rebirth done. Everything makes more money now.', '#ff6af0');
  });
}
// ---------- main loop ----------
let T = 0, lastT = performance.now(), fpsT = 0, fpsN = 0, hudT = 0, saveT = 0, lowFps = 0;
function frame(now){
  const dt = Math.min(.05, (now - lastT)/1000); lastT = now; T += dt;
  readInput(); partyTick(dt);
  if (W.mode === 'home'){ movePlayer(dt, homeBounds, homeGround); const b = W.bases[0];
    const onZ = Math.hypot(W.pl.pos.x - (b.x - 3.4), W.pl.pos.z - (b.z + 7.4)) < 1.4, onO = Math.hypot(W.pl.pos.x - (b.x + 3.4), W.pl.pos.z - (b.z + 7.4)) < 1.4;
    if (onZ || onO){ if (!W.onPortal){ W.onPortal = 1; if (onZ && tutAllow('portal')) openPanel('map'); if (onO && tutAllow('online')) openPanel('servers'); } } else W.onPortal = 0;
    if (Math.hypot(IN.x, IN.z) > .2){ TU.moved += dt; if (TU.moved > .8) tutEvent('moved'); } }
  else if (W.mode === 'zone'){ movePlayer(dt, zoneBounds); updateRunners(dt); if (Math.hypot(W.pl.pos.x - ZONE_POS.x, W.pl.pos.z - (ZONE_POS.z + 19)) < 1.3){ if (!W.onPortal){ W.onPortal = 1; if (tutAllow('home')) goHome(); } } else W.onPortal = 0; }
  else if (W.mode === 'plaza' && typeof updatePlaza === 'function') updatePlaza(dt);
  else if (W.mode === 'duel' && typeof updateOnlineDuel === 'function') updateOnlineDuel(dt);
  if (W.mode !== 'zone') W.arrow.visible = false;
  S.played += dt; questAdd('play', dt);
  const inc = ips(); S.coins += inc*dt; if (S.coins > S.best) S.best = S.coins;
  updateWeather(dt); updateBalls(dt);
  animPlayer(T, PH.on && PH.freeze ? 0 : dt); animBase(T, dt); animShelves(T, dt);
  updateCamera(dt); updateWorldFx(dt); updateFT(dt); tutFrame(dt);
  renderFrame();
  hudT -= dt; if (hudT <= 0){ hudT = .2; updateHud(); if ((W.ttT = (W.ttT || 0) - .2) <= 0){ W.ttT = 3; checkTitles(); } }
  saveT -= dt; if (saveT <= 0){ saveT = 10; save(); }
  // auto quality: keep it smooth on every phone
  fpsT += dt; fpsN++; if (fpsT > 2.5){ const fps = fpsN/fpsT; fpsT = 0; fpsN = 0; if (S.settings.gfx === 'auto'){ if (fps < 38 && GFX.q > 0){ lowFps++; if (lowFps >= 2){ setGfx(GFX.q - 1); lowFps = 0; } } else { lowFps = 0; if (fps > 58 && GFX.q < 2 && T > 20 && !W.gfxCapped){ setGfx(GFX.q + 1); W.gfxCapped = 1; } } } }
  requestAnimationFrame(frame);
}
async function start(){
  load(); window.__lp(10, 'Loading...'); const tip = document.getElementById('ltip'); if (tip) tip.textContent = 'TIP: ' + TIPS[Math.floor(Math.random()*TIPS.length)];
  initRenderer(); window.__lp(30, 'Loading the world...');
  await Promise.all([loadTextures(), loadChars()]); window.__lp(70, 'Building your kitchen...');
  buildHome(); setPot(); setDice(); buildPlayer(); refreshShelf(); setupGift(); window.__lp(95, 'Almost ready...');
  if (XMAS()) makeSnow();
  const sh = new THREE.Shape(); sh.moveTo(-.25, 1.3); sh.lineTo(.25, 1.3); sh.lineTo(.25, 1.9); sh.lineTo(.55, 1.9); sh.lineTo(0, 2.5); sh.lineTo(-.55, 1.9); sh.lineTo(-.25, 1.9);
  const ag = new THREE.ShapeGeometry(sh); ag.rotateX(-Math.PI/2); ag.scale(1,1,-1);
  W.arrow = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({color:new THREE.Color(2, 1.8, .4), transparent:true, opacity:.9, side:THREE.DoubleSide})); W.arrow.visible = false; W.scene.add(W.arrow);
  W.mode = 'home'; setSky(-1);
  if (S.settings.gfx !== 'auto') setGfx(+S.settings.gfx); else setGfx(innerWidth*devicePixelRatio > 2200 ? 1 : 2);
  initUI(); if (typeof NET.init === 'function') NET.init();
  const away = Math.min(8*3600, (Date.now() - S.last)/1000);
  if (away > 60 && S.name){ const got = ips()*away; S.coins += got; W.awayMsg = 'While you were gone (' + fmtTime(away) + ') your burgers made ' + fmt(got) + ' coins!'; }
  W.camPos.set(0, 12.5, 15); document.getElementById('loading') && document.getElementById('loading').remove(); requestAnimationFrame(frame);
}
