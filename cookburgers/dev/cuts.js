// ================= COOK BURGERS: CUTSCENES (movie bars, camera moves, captions, SKIP) =================
// W.cutCam takes over the camera. "freeze" scenes also stop the game (W.mode = 'cut'), others just move the camera.
const CUT = {o:null};
function cutUI(on, skippable){ let e = $('#cutbars'); if (!e){ e = document.createElement('div'); e.id = 'cutbars'; e.innerHTML = '<i class="cbt"></i><i class="cbb"></i><div class="ccap o" id="ccap"></div><div class="ctitle o" id="ctitle"></div><button id="cskip" class="o">SKIP &gt;&gt;</button>'; document.body.appendChild(e); }
  e.className = on ? 'on' : ''; document.body.classList.toggle('incut', on); $('#cskip').style.display = on && skippable ? '' : 'none'; if (!on){ $('#ccap').className = 'ccap o'; $('#ctitle').className = 'ctitle o'; } }
function cutCap(txt){ const c = $('#ccap'); if (!c) return; c.className = 'ccap o'; void c.offsetWidth; if (txt){ c.textContent = txt; c.className = 'ccap o on'; } }
function cutTitle(html, col, pos){ const c = $('#ctitle'); c.innerHTML = html; c.style.color = col || '#ffe23b'; c.style.top = pos === 'top' ? '14%' : ''; c.className = 'ctitle o'; void c.offsetWidth; c.className = 'ctitle o on'; }
// camera keys: [time, camX, camY, camZ, lookX, lookY, lookZ] - smooth moves between them
function camKeys(keys, t){ let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const k = b[0] > a[0] ? Math.max(0, Math.min(1, (t - a[0])/(b[0] - a[0]))) : 1, e = k*k*(3 - 2*k), L = (j) => a[j] + (b[j] - a[j])*e;
  W.cam.position.set(L(1), L(2), L(3)); W.cam.lookAt(L(4), L(5), L(6)); }
function runCut(o){ if (CUT.o) cutEnd(true); CUT.o = o; o.t = 0; o.fired = new Set();
  if (o.freeze){ o.prev = W.mode; W.mode = 'cut'; } cutUI(true, o.skip !== false); o.tags = [W.player, ...DUO.metas].filter(Boolean).flatMap(g => [g.userData.tag, g.userData.ttag, g.userData.ownerFx && g.userData.ownerFx.badge]).filter(x => x && x.visible); o.tags.forEach(x => x.visible = false);
  $('#cskip').onclick = () => { sfx('click', .5); cutEnd(); };
  W.cutCam = dt => { if (!CUT.o) return; o.t += dt; (o.events || []).forEach((ev, i) => { if (o.t >= ev[0] && !o.fired.has(i)){ o.fired.add(i); try { ev[1](); } catch(e){ console.warn(e); } } });
    o.cam(o.t, dt); if (o.tick) o.tick(o.t, dt); if (o.t >= o.dur) cutEnd(); }; }
function cutEnd(silent){ const o = CUT.o; if (!o) return; CUT.o = null; W.cutCam = null; if (o.freeze && W.mode === 'cut') W.mode = o.prev; cutUI(false); (o.tags || []).forEach(x => x.visible = true); if (o.clean) o.clean(); W.camPos.copy(W.cam.position); if (!silent && o.onEnd) o.onEnd(); }
// ---------- 1. INTRO STORY (first time you play) ----------
function cutIntro(onEnd){ if (W.mode !== 'home'){ onEnd && onEnd(); return; }
  const b = W.bases[0], B = new THREE.Vector3(b.x, 0, b.z), P = W.pl.pos; P.set(B.x, 0, B.z + 5); W.pl.face = 0; W.pl.vel.set(0, 0, 0);
  const pot = b.pot.getWorldPosition(new THREE.Vector3()), runners = [], ings = ['patty','cheese','lettuce','tomato','onion','pickle','bacon','egg'].filter(i => ING[i]);
  const spawn = () => ings.forEach((ing, i) => { const r = makeRunner(ing); r.userData.holder.visible = false; r.userData.glow.visible = false; r.position.copy(pot); r.scale.setScalar(.85);
    const a = -1.2 + i/(ings.length - 1)*2.4; r.userData.c = {v:new THREE.Vector3(Math.sin(a)*7.5, 0, Math.cos(a)*7.5 + 1), vy:7 + Math.random()*3, y:pot.y, d:i*.13}; W.scene.add(r); runners.push(r); });
    const k = (t, cx, cy, cz, lx, ly, lz) => [t, B.x + cx, cy, B.z + cz, B.x + lx, ly, B.z + lz];
  runCut({freeze:true, dur:16.5, onEnd,
    cam: t => camKeys([k(0, 0, 34, 46, 0, 0, 0), k(3.6, 0, 15, 24, 0, 1, 0), k(3.8, -12, 4.2, 3.5, pot.x - B.x + 1.5, 1, pot.z - B.z + 2), k(7.4, -10, 3, 9, pot.x - B.x + 3, .8, pot.z - B.z + 6),
      k(7.5, 0, 1.8, P.z - B.z + 4.6, 0, 1.45, P.z - B.z), k(10.4, 1.2, 1.7, P.z - B.z + 3.7, 0, 1.5, P.z - B.z), k(10.5, 4, 2.4, P.z - B.z + 4.5, 0, 1.4, P.z - B.z),
      k(13.4, -4.5, 3.2, P.z - B.z + 6, 0, 1.4, P.z - B.z), k(13.5, 0, 6, P.z - B.z + 12, 0, 1.8, P.z - B.z), k(16.5, 0, 14, P.z - B.z + 20, 0, 3, P.z - B.z)], t),
    events:[[.2, () => cutCap('Burger Town. Every kitchen was ready to open...')], [3.8, () => { cutCap('...until the ingredients grew legs.'); sfx('boom', .6, 1.2); spawn(); }],
      [5.2, () => { cutCap('And RAN AWAY.'); sfx('spring', .8, .7); }], [7.5, () => { W.pl.face = 0; showEmoji(W.player, 'shock'); emojiSound('shock'); cutCap('Every chef in town gave up.'); }],
      [9, () => cutCap('Every chef... except YOU.')], [10.5, () => { startEmote(W.player, 'flex'); cutCap('Catch them. Cook them. Build the best kitchen in the world.'); }],
      [13.5, () => { stopEmote(W.player); cutCap(''); cutTitle('COOK<span>BURGERS</span>'); sfx('boom', .9, .8, true); setTimeout(() => sfx('bell3', .9), 350); W.shake = .3; burst(P.clone().setY(2), new THREE.Color(0xffe23b), 40); }]],
    tick: (t, dt) => runners.forEach(r => { const c = r.userData.c, lt = t - 3.8 - c.d; if (lt < 0){ r.visible = false; return; } r.visible = true;
      c.vy -= 22*dt; c.y = Math.max(0, c.y + c.vy*dt); if (c.y <= 0) c.vy = 0; r.position.x += c.v.x*dt; r.position.z += c.v.z*dt; r.position.y = c.y + (c.y <= 0 ? Math.abs(Math.sin(lt*14))*.18 : 0);
      r.rotation.y = Math.atan2(c.v.x, c.v.z); r.userData.legs.forEach((l, j) => { l.rotation.x = Math.sin(lt*16 + j*Math.PI)*.8; }); }),
    clean: () => { runners.forEach(r => W.scene.remove(r)); stopEmote(W.player); S.introSeen = 1; save(); }}); }
// ---------- 2. RARE CATCH (camera zoom + the burger rises out of the pot) ----------
function cutRare(it, kind){ const bd = BID[it.id]; if (!bd || W.mode !== 'home' || CUT.o){ rareReveal(it, kind); return; }
  const pot = W.bases[0].pot.getWorldPosition(new THREE.Vector3()), col = new THREE.Color(it.mut && mutOf(it.mut) ? mutOf(it.mut).col : RAR[bd.r].col);
  const g = new THREE.Group(), bb = buildBurger(it.id, {mut:it.mut}); bb.scale.setScalar(1.1); g.add(bb); g.position.copy(pot); W.scene.add(g);
  const glow = sprite(SOFT, col, 1, 0); glow.scale.setScalar(3.4); g.add(glow);
  const beams = []; for (let i = 0; i < 8; i++){ const m = new THREE.Mesh(new THREE.PlaneGeometry(.35, 9), new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide})); m.position.y = 4.5; m.rotation.y = i/8*Math.PI; g.add(m); beams.push(m); }
  const c0 = W.cam.position.clone(), dir = new THREE.Vector3(c0.x - pot.x, 0, c0.z - pot.z).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
  const at = (d, h, s) => pot.clone().addScaledVector(dir, d).addScaledVector(side, s).setY(pot.y + h);
  const p1 = at(7.5, 3.6, 2.2), p2 = at(6, 2.7, -1.4), p3 = at(5.6, 3.3, .4);
  sfx('ui_whoosh', .8); W.slowmo = 0;
  runCut({freeze:true, dur:3.4, skip:false, onEnd:() => rareReveal(it, kind),
    cam: t => camKeys([[0, c0.x, c0.y, c0.z, pot.x, pot.y, pot.z], [.7, p1.x, p1.y, p1.z, pot.x, pot.y + .6, pot.z], [2.2, p2.x, p2.y, p2.z, pot.x, pot.y + 1.9, pot.z], [3.4, p3.x, p3.y, p3.z, pot.x, pot.y + 2.5, pot.z]], t),
    events:[[.6, () => { sfx('spring', .7, .6); }], [1.4, () => { sfx('bell2', .8, .8); }], [2.2, () => { sfx('boom', .7, 1.1, true); W.shake = .25; burst(pot.clone().setY(pot.y + 2.2), col, 40); }], [2.6, () => sfx('bell3', .9)]],
    tick: (t, dt) => { const r = Math.min(1, Math.max(0, (t - .5)/1.7)), e = 1 - Math.pow(1 - r, 3); g.position.y = pot.y + e*2.2; bb.rotation.y += dt*(2 + t*3); bb.scale.setScalar(.4 + e*.9 + (t > 2.2 ? Math.sin((t - 2.2)*12)*.06*Math.max(0, 1 - (t - 2.2)) : 0));
      glow.material.opacity = Math.min(1, t/1.2)*.45; beams.forEach((m, i) => { m.material.opacity = Math.min(.28, Math.max(0, t - .4)*.3); m.rotation.y += dt*.8; m.scale.y = .3 + e*.7; }); },
    clean: () => W.scene.remove(g)}); }
// ---------- 3. DUEL: face-off before round 1, winner pose / loser slump at the end ----------
function duelFaceoff(then){ if (DUO.watch && !DUO.metas[0] || !DUO.metas[1 - (DUO.watch ? 0 : DUO.side)]){ then && then(); return; }
  const me = DUO.watch ? DUO.metas[0] : W.player, them = DUO.metas[DUO.watch ? 1 : 1 - DUO.side]; W.pl.frozen = 7;
  const pm = me.position.clone(), pt = them.position.clone(), mid = pm.clone().add(pt).multiplyScalar(.5);
  const fr = (g, d) => { const f = g.position.clone(), o = mid.clone().sub(f).setY(0).normalize(); return [f.x + o.x*4.4 + o.z*d, 2, f.z + o.z*4.4 - o.x*d, f.x, 1.25, f.z]; };
  const back = pm.clone().sub(pt).setY(0).normalize(), sd = new THREE.Vector3(-back.z, 0, back.x), vs = pm.clone().addScaledVector(back, 3.6).addScaledVector(sd, .6);
  const nm = DUO.watch ? (DUO.names || [])[0] : S.name, on = DUO.watch ? (DUO.names || [])[1] : DUO.opp, dw = (DUO.setup && DUO.setup.oppDw) || '';
  runCut({freeze:false, dur:3.5, skip:false, onEnd:then,
    cam: t => camKeys([[0, ...fr(me, .8)], [1.1, ...fr(me, -.6)], [1.2, ...fr(them, -.8)], [2.3, ...fr(them, .6)], [2.4, vs.x, 3.9, vs.z, pt.x, 1.1, pt.z], [3.5, vs.x - back.x*.8, 3.7, vs.z - back.z*.8, pt.x, 1.1, pt.z]], t),
    events:[[0, () => { cutTitle(`<small>${DUO.watch ? '' : 'YOU'}</small>${esc(nm || '')}`, '#7afff0', 'top'); sfx('slam', .6); if (!DUO.watch) startEmote(me, 'flex'); }],
      [1.2, () => { cutTitle(`<small>CHALLENGER</small>${esc(on || '?')}`, '#ff5a6a', 'top'); sfx('slam', .6, .85); startEmote(them, 'flex'); }],
      [2.4, () => { cutTitle('VS', '#ffe23b'); sfx('boom', .8, 1, true); W.shake = .2; stopEmote(me); stopEmote(them); }]],
    clean: () => { stopEmote(me); stopEmote(them); }}); }
function duelEndCut(won, then){ if (DUO.watch || !W.player){ then && then(); return; } const P = W.player.position.clone(); let f = W.pl.face;
  if (W.mode === 'duel'){ f = Math.atan2(DUEL_POS.x - P.x, DUEL_POS.z - P.z); W.pl.face = f; P.x += Math.sin(f)*4; P.z += Math.cos(f)*4; W.pl.pos.x = P.x; W.pl.pos.z = P.z; W.pl.vel.set(0, 0, 0); }  // step out in front of your burger stand
  // in a duel the camera looks from the middle of the arena (your burger stand is behind you)
  W.pl.frozen = 5; if (won){ startEmote(W.player, S.emotes && S.emotes.floss ? 'floss' : 'cheer'); const o = DUO.metas[1 - DUO.side]; if (o) startEmote(o, 'afk_sit'); }
  else { startEmote(W.player, 'afk_sit'); showEmoji(W.player, 'sad'); emojiSound('sad'); const o = DUO.metas[1 - DUO.side]; if (o) startEmote(o, 'cheer'); }
  runCut({freeze:false, dur:3.6, skip:true, onEnd:then,
    cam: t => { const a = f + (won ? t*.55 : -.3), r = won ? 5.6 - t*.3 : 3.8 + t*.35, h = won ? 1.6 + t*.35 : 1.7 + t*.25; W.cam.position.set(P.x + Math.sin(a)*r, h, P.z + Math.cos(a)*r); W.cam.lookAt(P.x, won ? 1.3 : .7, P.z); },
    events:[[.1, () => { cutTitle(won ? 'YOU WIN!' : 'YOU LOST', won ? '#5aff6a' : '#ff5a5a', 'top'); }], ...(won ? [[.3, () => burst(P.clone().setY(2.4), new THREE.Color(0xffe23b), 50)], [1.4, () => burst(P.clone().setY(2.6), new THREE.Color(0x5aff6a), 40)]] : [])],
    clean: () => { stopEmote(W.player); DUO.metas.forEach(m => m && stopEmote(m)); W.pl.frozen = 0; }}); }
// ---------- 4. ADMIN ABUSE PARTY DROP (camera only, you can still move after) ----------
function cutParty(id){ if (CUT.o || W.mode === 'cut' || !W.player) return; const P = W.player.position.clone();
  runCut({freeze:false, dur:2.6, skip:false,
    cam: t => { const up = t < 1.3, k = up ? t/1.3 : Math.min(1, (t - 1.3)/.35), a = t*2.2; const h = up ? 3 + k*k*22 : 25 - k*k*16, r = up ? 6 + k*8 : 14 - k*4;
      W.cam.position.set(P.x + Math.sin(a)*r, h, P.z + Math.cos(a)*r); W.cam.lookAt(P.x, 1, P.z); if (!up && k >= 1) W.cam.position.y += Math.sin(t*40)*.15*Math.max(0, 2.6 - t); },
    events:[[0, () => sfx('ui_whoosh', .8, .7)], [1.3, () => { sfx('boom', 1, .8, true); W.shake = .5; burst(P.clone().setY(1), new THREE.Color(0xff4af0), 60); burst(P.clone().setY(1), new THREE.Color(0x4affea), 60); }]]}); }
// the TEST menu can play every cutscene
const CUTS = {intro:{n:'Intro story', run:() => { if (W.mode !== 'home') return toast('Go home first', '#ff8a8a'); cutIntro(); }},
  rare:{n:'Rare catch', run:() => { if (W.mode !== 'home') return toast('Go home first', '#ff8a8a'); const b = luckPool('M')[0]; cutRare({id:b.id, lv:1, mut:'rainbow'}, 'TEST'); }},
  faceoff:{n:'Duel face-off', run:() => toast('Use BOTS > DUEL REQUEST: the face-off plays before round 1', '#9ad8ff', 4)},
  win:{n:'Duel win pose', run:() => duelEndCut(true)}, lose:{n:'Duel lose slump', run:() => duelEndCut(false)},
  party:{n:'Party drop', run:() => cutParty('disco')}};
function playCut(id){ const c = CUTS[id]; if (c) c.run(); }
