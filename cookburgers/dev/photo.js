// ================= COOK BURGERS: EMOTE MIRROR (see it on you before you buy) + PHOTO MODE =================
// ---------- mirror: a gold mirror with YOUR character doing the emote (flipped like a real mirror) ----------
const MIR = {R:null, sc:null, cam:null, g:null, raf:0, id:null};
function mirrorInit(){ if (MIR.R) return; const R = new THREE.WebGLRenderer({antialias:true, alpha:true}); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(240, 300); R.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5a7a, 1.7)); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(2.5, 5, 4); sc.add(d); const rim = new THREE.DirectionalLight(0x9ad8ff, 1.1); rim.position.set(-3, 3, -3); sc.add(rim);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshStandardMaterial({color:0xc8a070, roughness:.8})); fl.rotation.x = -Math.PI/2; sc.add(fl);
  const cam = new THREE.PerspectiveCamera(30, 240/300, .1, 50); cam.position.set(0, 1.35, 5.4); cam.lookAt(0, 1.05, 0); Object.assign(MIR, {R, sc, cam}); }
function openMirror(id, onBuy){ const E = EMOTES.find(e => e.id === id); if (!E) return; mirrorInit(); closeMirror();
  MIR.id = id; MIR.g = makeChar(Object.assign({}, S.look)); MIR.sc.add(MIR.g); startEmote(MIR.g, id); if (E.music) playEmoteSound(E.music, true); else if (E.snd) sfx(E.snd, .8);
  const e = document.createElement('div'); e.id = 'mirror'; e.className = 'bigpop'; e.innerHTML = `<div class="pc"><div class="mframe"><div class="mglass"></div></div><div class="pt o">${E.n}</div><div class="sub">This is how it looks on you</div>
    <button class="btn o buy" id="mbuy"><i class="coin"></i> BUY ${fmt(E.price)}</button> <button class="btn o" id="mno">CLOSE</button></div>`; document.body.appendChild(e);
  e.querySelector('.mframe').prepend(MIR.R.domElement); sfx('paper', .6);
  $('#mno').onclick = () => { closeMirror(); sfx('click', .5); }; $('#mbuy').onclick = () => { closeMirror(); onBuy && onBuy(); };
  let last = performance.now(); const loop = now => { if (!MIR.g) return; const dt = Math.min(.05, (now - last)/1000); last = now; const u = MIR.g.userData;
    if (!u.emote) startEmote(MIR.g, id); animChar(MIR.g, dt, {}); animCos(MIR.g, now/1000); MIR.R.render(MIR.sc, MIR.cam); MIR.raf = requestAnimationFrame(loop); };
  MIR.raf = requestAnimationFrame(loop); }
function closeMirror(){ cancelAnimationFrame(MIR.raf); if (MIR.g){ MIR.sc.remove(MIR.g); MIR.g = null; stopEmoteSound(); } const e = $('#mirror'); if (e) e.remove(); }
// ---------- photo mode ----------
const PH = {on:false, yaw:0, dist:5.5, h:1.6, freeze:false, filter:'none', tags:true, drag:null};
const PH_FILTERS = [['none','NORMAL',''], ['warm','WARM','sepia(.25) saturate(1.35) brightness(1.05)'], ['cool','COOL','hue-rotate(-12deg) saturate(1.15) brightness(1.04) contrast(1.05)'], ['bw','BLACK + WHITE','grayscale(1) contrast(1.15)'], ['film','OLD FILM','sepia(.65) contrast(1.1) brightness(.95)'], ['pop','POP','saturate(1.9) contrast(1.15)'], ['dream','DREAM','brightness(1.12) saturate(1.3) blur(.6px)']];
function phFilter(){ return (PH_FILTERS.find(f => f[0] === PH.filter) || PH_FILTERS[0])[2]; }
function startPhoto(){ if (PH.on || W.mode === 'cut' || CUT.o) return; closeEmotes(); closePanel(); PH.on = true; PH.prev = W.mode; W.mode = 'cut'; PH.yaw = W.pl.face; PH.dist = 5.5; PH.h = 1.6; PH.freeze = false;
  document.body.classList.add('incut', 'photo'); PH.tags = true;
  const poses = [['','STAND'], ...EMOTES.filter(e => S.emotes[e.id] || (e.ev && eventOn(e.ev))).map(e => [e.id, e.n.toUpperCase()]), ...AFKS.filter(a => !a.price || (S.cos && S.cos['afk:' + a.id])).map(a => ['afk_' + a.id, a.n.toUpperCase()])];
  const e = document.createElement('div'); e.id = 'photo'; e.innerHTML = `<button id="phx" class="o">X</button><div class="phhint o">Drag to turn the camera</div>
    <div class="phside"><b class="o">ZOOM</b><input type="range" id="phz" min="2.2" max="12" step=".1" value="${PH.dist}"><b class="o">HEIGHT</b><input type="range" id="phh" min=".3" max="6" step=".1" value="${PH.h}"></div>
    <div class="phbar"><div class="phrow">${poses.map(([id, n]) => `<button class="phc ${id ? '' : 'on'}" data-pp="${id}">${n}</button>`).join('')}</div>
    <div class="phrow">${PH_FILTERS.map(([id, n]) => `<button class="phc ${id === PH.filter ? 'on' : ''}" data-pf="${id}">${n}</button>`).join('')}</div>
    <div class="phrow c"><button class="phc" id="phfr">FREEZE</button><button id="phsnap" aria-label="take photo"></button><button class="phc on" id="phtag">NAME: ON</button></div></div><div id="phflash"></div>`;
  document.body.appendChild(e); $('#game').style.filter = phFilter(); stopEmote(W.player);
  $('#phx').onclick = endPhoto; $('#phz').oninput = ev => PH.dist = +ev.target.value; $('#phh').oninput = ev => PH.h = +ev.target.value;
  e.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => { e.querySelectorAll('[data-pp]').forEach(x => x.classList.toggle('on', x === b)); PH.freeze = false; $('#phfr').classList.remove('on'); stopEmote(W.player); stopEmoteSound(); if (b.dataset.pp) startEmote(W.player, b.dataset.pp); sfx('click', .5); });
  e.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { PH.filter = b.dataset.pf; e.querySelectorAll('[data-pf]').forEach(x => x.classList.toggle('on', x === b)); $('#game').style.filter = phFilter(); sfx('click', .5); });
  $('#phfr').onclick = () => { PH.freeze = !PH.freeze; $('#phfr').classList.toggle('on', PH.freeze); sfx('click', .5); };
  $('#phtag').onclick = () => { PH.tags = !PH.tags; const u = W.player.userData; [u.tag, u.ttag, u.ownerFx && u.ownerFx.badge].forEach(x => x && (x.visible = PH.tags)); $('#phtag').textContent = 'NAME: ' + (PH.tags ? 'ON' : 'OFF'); $('#phtag').classList.toggle('on', PH.tags); sfx('click', .5); };
  $('#phsnap').onclick = snapPhoto;
  // drag anywhere (not on the buttons) to turn the camera around you
  e.addEventListener('pointerdown', ev => { if (ev.target.closest('button,input,.phbar,.phside')) return; PH.drag = {x:ev.clientX, y:ev.clientY, yaw:PH.yaw, h:PH.h}; });
  e.addEventListener('pointermove', ev => { if (!PH.drag) return; PH.yaw = PH.drag.yaw - (ev.clientX - PH.drag.x)*.012; PH.h = Math.max(.3, Math.min(6, PH.drag.h + (ev.clientY - PH.drag.y)*.012)); $('#phh').value = PH.h; });
  e.addEventListener('pointerup', () => PH.drag = null); e.addEventListener('pointercancel', () => PH.drag = null);
  W.cutCam = () => { const P = W.pl.pos, y = W.pl.y; W.cam.position.set(P.x + Math.sin(PH.yaw)*PH.dist, y + PH.h, P.z + Math.cos(PH.yaw)*PH.dist); W.cam.lookAt(P.x, y + 1.1 + (PH.dist < 3.5 ? .35 : 0), P.z); };
  sfx('paper', .7); }
function endPhoto(){ if (!PH.on) return; PH.on = false; W.cutCam = null; if (W.mode === 'cut') W.mode = PH.prev; document.body.classList.remove('incut', 'photo'); $('#game').style.filter = '';
  const u = W.player.userData; [u.tag, u.ttag, u.ownerFx && u.ownerFx.badge].forEach(x => x && (x.visible = true)); stopEmote(W.player); stopEmoteSound(); PH.freeze = false;
  const e = $('#photo'); if (e) e.remove(); W.camPos.copy(W.cam.position); sfx('click', .5); }
function snapPhoto(){ const src = W.R.domElement; renderFrame(); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d');
  x.filter = phFilter() || 'none'; x.drawImage(src, 0, 0); x.filter = 'none';
  const s = c.width/420; x.font = `${Math.round(18*s)}px LO, sans-serif`; x.textAlign = 'right'; x.lineWidth = 5*s; x.strokeStyle = 'rgba(26,11,43,.85)'; x.fillStyle = '#ffe23b';
  x.strokeText('COOK BURGERS', c.width - 14*s, c.height - 16*s); x.fillText('COOK BURGERS', c.width - 14*s, c.height - 16*s);
  const url = c.toDataURL('image/jpeg', .92); const fl = $('#phflash'); fl.className = ''; void fl.offsetWidth; fl.className = 'on'; sfx('click', 1, .5); setTimeout(() => sfx('paper', .7, 1.4), 90);
  const e = document.createElement('div'); e.id = 'phprev'; e.innerHTML = `<div class="phpic"><img src="${url}"></div><div class="phbtns"><button class="btn o go" id="phsave">SAVE</button>${navigator.share ? ' <button class="btn o" id="phshare">SHARE</button>' : ''} <button class="btn o" id="phback">BACK</button></div>`;
  document.body.appendChild(e);
  $('#phback').onclick = () => e.remove();
  $('#phsave').onclick = () => { const name = 'cook-burgers-' + Date.now() + '.jpg';
    if (window.CBApp && CBApp.savePhoto){ const ok = CBApp.savePhoto(url.split(',')[1], name); toast(ok ? 'Saved to your Pictures!' : "Couldn't save the photo", ok ? '#5aff6a' : '#ff8a8a'); }
    else { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Photo saved!', '#5aff6a'); } };
  if ($('#phshare')) $('#phshare').onclick = async () => { try { const blob = await (await fetch(url)).blob(); const f = new File([blob], 'cook-burgers.jpg', {type:'image/jpeg'}); if (navigator.canShare && navigator.canShare({files:[f]})) await navigator.share({files:[f], title:'Cook Burgers'}); else toast("Sharing doesn't work here, press SAVE", '#ffe23b'); } catch(er){} }; }
