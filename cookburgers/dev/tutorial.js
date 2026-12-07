// ================= COOK BURGERS: tutorial for new chefs (do-it steps, glowing arrow + big finger, can't get lost) =================
const TUT_STEPS = [
  null,
  {id:'move', txt:'Move with the stick! Put your thumb on the left side and drag', finger:'joy', allow:[]},
  {id:'roll', txt:'Walk to the DICE and press ROLL to get a burger recipe', target:[4.2, 2], btn:'#act', allow:['act:roll']},
  {id:'portal', txt:'Step on the ZONES portal, then pick FARM', target:[-3.4, 7.4], allow:['portal', 'zone0'], pfinger:'[data-z="0"]'},
  {id:'catch', txt:'Catch the glowing runners: follow the yellow arrow, get close, press NET', btn:'#act', allow:['act:net']},
  {id:'gohome', txt:'You got everything! Walk to the HOME portal', zt:[0, 19], allow:['act:net', 'home']},
  {id:'boil', txt:'Walk to the POT and press BOIL', target:[-4.2, 2], btn:'#act', allow:['act:boil', 'cook'], pfinger:'[data-cook="classic"]'},
  {id:'wait', txt:'Boiling... it goes on your shelf when it is done.', allow:[]},
  {id:'money', txt:'Burgers on your shelf make coins all the time, even when the game is closed.', point:'#coins', next:1, allow:[]},
  {id:'merge', txt:'Walk to your SHELF. Tap both Classic Burgers, then MERGE to level up!', target:[0, -3.2], btn:'#act', allow:['act:shelf', 'shelfcell', 'merge'], pfinger:'#merge,.cell[data-id="classic"]:not(.sel)'},
  {id:'done', txt:'Tutorial done. Here is a free burger to start you off.', next:1, allow:[]},
];
const TU = {el:null, finger:null, ring:null, arr3:null, t:0, moved:0};
function tutOn(){ return S.tut > 0 && S.tut < 99; }
function tutStep(){ return tutOn() ? TUT_STEPS[S.tut] : null; }
function tutStart(){ S.tut = 1; save(); tutShow(); }
function tutAllow(key){
  const st = tutStep(); if (!st) return true;
  if (st.allow.includes(key)) return true;
  if (key.startsWith('act:') && !['roll','boil','shelf','net'].includes(key.slice(4))) return true;
  tutNope(); return false;
}
function tutNope(){ const e = TU.el; if (e){ e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); } toast('Do this first!', '#ffe23b', 1.2); sfx('bonk2', .4); }
function tutWalls(){ const st = tutStep(); if (st && ['move','roll','boil','wait','money','merge','done'].includes(st.id)) return [-14, 14, -10, 12]; return [-42, 42, -30, 30]; }
function tutEvent(ev){
  const st = tutStep(); if (!st) return;
  const go = () => { S.tut++; save(); tutShow(); sfx('bell2', .6); };
  if (st.id === 'move' && ev === 'moved') go();
  else if (st.id === 'roll' && ev === 'rolled') go();
  else if (st.id === 'portal' && ev === 'zone') go();
  else if (st.id === 'catch' && ev === 'caught' && canCook('classic')) go();
  else if (st.id === 'gohome' && ev === 'home') go();
  else if (st.id === 'boil' && ev === 'boil') go();
  else if (st.id === 'wait' && ev === 'cooked') setTimeout(go, 2200);
  else if (st.id === 'merge' && ev === 'merged') setTimeout(go, 1800);
}
function tutNext(){ const st = tutStep(); if (!st) return;
  if (st.id === 'done'){ tutFinish(); return; } S.tut++; save(); tutShow(); sfx('click', .6); }
function tutFinish(gift=true){
  S.tut = 99; save(); tutShow();
  if (gift){ const rares = B.filter(b => b.r === 'R' && !b.look.ev); const pick = rares[Math.floor(Math.random()*rares.length)]; const it = {id:pick.id, lv:1, mut:null, k:S.nextK++}; if (S.shelf.length < shelfCap()){ S.shelf.push(it); S.book[pick.id] = 1; refreshShelf(it.k); setTimeout(() => popCard(it, true, 'FREE STARTER BURGER!'), 300); } save(); }
}
function tutSkip(){ tutFinish(false); toast('Tutorial skipped. Replay it any time in MORE > SETTINGS'); }
function tutShow(){
  let e = TU.el; const st = tutStep(); W.onPortal = 0;
  document.body.classList.toggle('tuton', !!st);
  if (!st){ if (e) e.style.display = 'none'; if (TU.finger) TU.finger.style.display = 'none'; if (TU.ring) TU.ring.visible = false; if (TU.edge) TU.edge.style.display = 'none'; return; }
  if (!e){ e = TU.el = document.createElement('div'); e.id = 'tut'; document.body.appendChild(e);
    TU.finger = document.createElement('div'); TU.finger.id = 'finger'; TU.finger.innerHTML = '<svg viewBox="0 0 64 80"><path d="M24 8c0-4 7-4 7 0v26l3-1c2-6 9-5 9 1l3-1c2-5 9-4 9 2v3c2-4 9-3 9 3v14c0 12-8 22-20 22h-6c-8 0-13-4-17-11L9 47c-3-5 3-9 7-5l8 8z" fill="#fff" stroke="#1a0b2b" stroke-width="4" stroke-linejoin="round"/></svg>'; document.body.appendChild(TU.finger);
    TU.edge = document.createElement('div'); TU.edge.id = 'tedge'; TU.edge.innerHTML = '<svg viewBox="0 0 40 40"><path d="M6 20h22M18 8l14 12-14 12" fill="none" stroke="#ffe23b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>'; document.body.appendChild(TU.edge);
    const ring = new THREE.Group(); const r1 = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 40).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:new THREE.Color(2, 1.8, .3), transparent:true, opacity:.9, depthWrite:false})); r1.position.y = .3; ring.add(r1);
    const ar = new THREE.Mesh(new THREE.ConeGeometry(.45, .9, 4), new THREE.MeshBasicMaterial({color:new THREE.Color(2, 1.8, .3)})); ar.rotation.x = Math.PI; ar.position.y = 3.4; ring.add(ar); TU.arr3 = ar; W.scene.add(ring); TU.ring = ring; }
  e.style.display = ''; const n = TUT_STEPS.length - 1;
  e.innerHTML = `<div class="tstep o">STEP ${Math.min(S.tut, n)}/${n}</div><div class="ttxt">${st.txt}</div><div class="tbtns">${st.next ? `<button class="btn o go" id="tnext">${st.id === 'done' ? 'GET IT!' : 'NEXT'}</button>` : ''}<button class="tskip" id="tskip">SKIP</button></div>`;
  if (st.next) $('#tnext').onclick = tutNext;
  $('#tskip').onclick = () => { if ($('#tskip').dataset.sure) tutSkip(); else { $('#tskip').dataset.sure = 1; $('#tskip').textContent = 'TAP AGAIN TO SKIP'; } };
}
// every frame: move the finger, the ring + the edge arrow
function tutFrame(dt){
  const st = tutStep(); if (!st || !TU.el) return; TU.t += dt;
  let tgt = null;
  if (st.target && W.mode === 'home') tgt = new THREE.Vector3(st.target[0], 0, st.target[1]);
  if (st.zt && W.mode === 'zone') tgt = new THREE.Vector3(ZONE_POS.x + st.zt[0], 0, ZONE_POS.z + st.zt[1]);
  if (st.id === 'portal' && W.mode === 'zone') tgt = null;
  TU.ring.visible = !!tgt;
  let near = false;
  if (tgt){ TU.ring.position.copy(tgt); TU.arr3.position.y = 3.2 + Math.abs(Math.sin(TU.t*4))*.6; TU.ring.children[0].scale.setScalar(1 + Math.sin(TU.t*5)*.08); near = W.pl.pos.distanceTo(tgt) < 3.2;
    // arrow at the edge of the screen when the target is off screen
    const v = tgt.clone().setY(1).project(W.cam); const off = Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1;
    const ed = TU.edge; if (off){ const ang = Math.atan2(tgt.z - W.pl.pos.z, tgt.x - W.pl.pos.x), R2 = Math.min(innerWidth, innerHeight)*.36; ed.style.display = ''; ed.style.transform = `translate(${innerWidth/2 + Math.cos(ang)*R2 - 30}px, ${innerHeight/2 + Math.sin(ang)*R2 - 30}px) rotate(${ang}rad)`; } else ed.style.display = 'none';
  } else TU.edge.style.display = 'none';
  // finger: on a panel button, on the big button when you are close, or on the joystick
  const f = TU.finger; let el = null, mode = 'tap';
  if (UI.panel && st.pfinger){ el = st.pfinger.split(',').map(s => document.querySelector('#pbody ' + s.trim()) || document.querySelector(s.trim())).find(Boolean); }
  else if (!UI.panel && st.btn && (near || st.id === 'catch')) el = document.querySelector(st.btn);
  else if (st.point) el = document.querySelector(st.point);
  if (st.finger === 'joy'){ f.style.display = ''; const x = 90 + Math.sin(TU.t*2.2)*40, y = innerHeight - 170 + Math.cos(TU.t*2.2)*14; f.style.transform = `translate(${x}px, ${y}px)`; f.className = ''; }
  else if (el && el.getClientRects().length && getComputedStyle(el).display !== 'none'){ const r = el.getBoundingClientRect(); f.style.display = ''; f.style.transform = `translate(${r.left + r.width/2 - 18}px, ${r.top + r.height/2 - 6}px)`; f.className = 'tap'; }
  else f.style.display = 'none';
}
// first time tips (plaza, trade, duel)
function showTip(key, txt){ if (S.tips[key]) return; S.tips[key] = 1; save(); const e = document.createElement('div'); e.className = 'tip'; e.innerHTML = `<div class="ttxt">${txt}</div><button class="btn o go">GOT IT</button>`; document.body.appendChild(e); e.querySelector('button').onclick = () => { e.remove(); sfx('click', .5); }; }
