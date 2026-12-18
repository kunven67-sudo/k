// ================= COOK BURGERS: big moments (net catch, NEW ingredient catch, rare reveals, AFK, loading) =================
// ---------- the net really catches them: they fly into the bag, the bag bulges ----------
const FX = {bulge:0};
function netCatchFrame(r, u, dt){
  u.caught += dt*(u.fresh ? 1.6 : 3.2); const t = Math.min(1, u.caught);
  const bag = W.player.userData.net.userData.bag, to = bag.getWorldPosition(new THREE.Vector3());
  if (!u.from) u.from = r.position.clone();
  r.position.lerpVectors(u.from, to, ss(t)); r.position.y += Math.sin(t*Math.PI)*1.4; r.rotation.y += dt*14;
  r.scale.setScalar(Math.max(.01, 1 - t*.95));
  if (t >= 1){ W.scene.remove(r); FX.bulge = .5; sfx('plop2', .8, .9); return true; } return false;
}
function animNetBag(dt){ const net = W.player && W.player.userData.net; if (!net) return; const bag = net.userData.bag;
  if (FX.shake > 0){ FX.shake -= dt; const k = Math.sin(FX.shakeT += dt*22); bag.rotation.z = k*.35*(FX.shake > 0 ? 1 : 0); }
  if (FX.bulge > 0){ FX.bulge -= dt; const k = Math.sin((.5 - FX.bulge)*20)*FX.bulge*1.4; bag.scale.set(1 + k, 1 + Math.abs(k)*1.6, 1 + k); } else bag.scale.setScalar(1); }
// ---------- NEW ingredient: you freeze, the net shakes 3 times... CAUGHT! ----------
function catchNew(ing){
  W.pl.stun = 2.6; FX.shake = 2.1; FX.shakeT = 0; W.slowmo = 2.6; sfx('ui_whoosh', .7);
  [0.55, 1.15, 1.75].forEach((s, i) => setTimeout(() => { sfx('wood', .9, 1 + i*.15); floatText(['.', '..', '...'][i], W.pl.pos.clone().setY(3.2), '#fff', 1); }, s*1000));
  setTimeout(() => { FX.shake = 0; sfx('ui_pickup', 1); sfx('bell3', .8); burst(W.player.userData.net.userData.bag.getWorldPosition(new THREE.Vector3()), 0xffe23b, 40);
    const e = $('#pop'); e.innerHTML = `<div class="pc caught" style="border-color:#ffe23b"><div class="pt o">CAUGHT!</div><div class="newi o">NEW INGREDIENT</div>${thumb('i', ing, null, 'bigth')}<div class="pn o" style="color:#ffb81f">${esc(ING[ing].n)}</div><div class="pr">Found in ${ING[ing].ev ? 'every zone (Christmas)' : ZONES[ING[ing].z].n}. Recipes with it can show up now!</div></div>`;
    e.className = 'on'; clearTimeout(UI.popT); UI.popT = setTimeout(() => e.className = '', 3200); e.onclick = () => e.className = ''; }, 2200);
}
function burst(pos, col, n=30){ for (let i=0;i<n;i++){ const p = sprite(i%2 ? STARTEX : SOFT, col, 1, 1); p.scale.setScalar(.3); p.position.copy(pos); p.userData.v = new THREE.Vector3((Math.random()-.5)*7, Math.random()*7, (Math.random()-.5)*7); W.scene.add(p); (W.splats = W.splats || []).push({p, t:0}); } }
// ---------- something really good: light beams + the card slams in ----------
function rareReveal(it, kind){
  const b = BID[it.id]; if (!b) return; const col = RAR[b.r].col, M = it.mut && mutOf(it.mut);
  const e = document.createElement('div'); e.className = 'reveal'; e.style.setProperty('--c', M ? M.col : col);
  e.innerHTML = `<div class="beams"></div><div class="rcard"><div class="rk o">${kind}</div><div class="rr o" style="color:${col}">${b.look.ev ? 'LIMITED ' : ''}${RAR[b.r].name.toUpperCase()}${M ? ' + ' + M.n.toUpperCase() : ''}</div>${thumb('b', it.id, it.mut, 'hugeth')}<div class="pn o" style="color:${col}">${esc(b.n)}</div><div class="pm o">+${fmt(burgerInc(Object.assign({lv:1}, it))*rbMult())}/s</div><div class="tap">TAP</div></div>`;
  document.body.appendChild(e); sfx('ui_whoosh', .8); setTimeout(() => { sfx('ui_levelup', 1); sfx('boom', .5); W.shake = .4; }, 450); setTimeout(() => sfx('bell3', .9), 800);
  if (navigator.vibrate) try { navigator.vibrate([40, 60, 120]); } catch(er){}
  const close = () => { e.classList.add('out'); setTimeout(() => e.remove(), 300); }; e.onclick = close; setTimeout(close, 4200);
}
function isRare(it){ const b = BID[it.id]; return b && (RORDER.indexOf(b.r) >= 3 || b.look.ev || ['rainbow','glitch','galaxy','frosted','diamond'].includes(it.mut)); }
// ---------- AFK: stand still 20 seconds = your AFK pose (buy more) ----------
const AFKS = [{id:'sit', n:'Sit Down', price:0}, {id:'sleep', n:'Nap', price:4000}, {id:'phone', n:'On The Phone', price:9000}, {id:'juggle', n:'Burger Juggle', price:25000}, {id:'meditate', n:'Float', price:80000}];

function afkTick(dt){
  if (W.mode === 'cut' || W.mode === 'duel' || UI.panel) { W.afkT = 0; return; }
  const p = W.pl, idle = Math.hypot(IN.x, IN.z) < .1 && p.y <= p.ground + .02 && !W.diceAnim;
  if (!idle){ if (W.player.userData.emote && W.player.userData.emote.startsWith('afk_')){ stopEmote(W.player); NET.act && NET.act('emote', 'stop'); } W.afkT = 0; return; }
  W.afkT += dt; if (W.afkT > 20 && !W.player.userData.emote){ const id = 'afk_' + (S.afk || 'sit'); startEmote(W.player, id); NET.act && NET.act('emote', id); }
}
// ---------- loading screen tips ----------
const TIPS = ['Merge 2 of the same burger at the same level to level it up', 'Weather makes some mutations way more likely', 'Some burger pairs merge into SECRET burgers', 'Tap an ingredient in your RECIPE BOOK and the arrow only hunts that one', 'Your burgers make coins even when the game is closed', 'Bat hit = they drop your burger', 'Rainbow is the best mutation. x15 money'];
