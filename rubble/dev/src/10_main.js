/* RUBBLE main: loop, boot, reset */
let FRAME = 0;
const GAME = { menu: 'loading', started: false };

function resetAll() {
  if (GRAB.joint) { GRAB.joint = null; GRAB.body = null; GRAB.thing = null; }
  for (const s of [PEOPLE, ORGANS, PROPS, CARS, HEROES]) { if (s.clear) s.clear(); else s.length = 0; }
  for (const s of [PIECES, BUILDINGS]) { if (s.clear) s.clear(); else s.length = 0; }
  DEBRIS.length = 0; POST.length = 0; KILLQ.length = 0; LATER.length = 0; UNDO.length = 0; C4S.clear();
  for (const k in KILLS) if (typeof KILLS[k] === 'number') KILLS[k] = 0;
  resetFx(); resetChaos();
  TIME.chaos = 0; CAM.follow = null; CAM.shake = 0;
  ENV.weather = 'clear'; ENV.rainAmt = 0; ENV.flashT = 0; ENV.nukeFlash = 0; ENV.lightning.length = 0;
  if (typeof updDetonate === 'function' && $('detonate')) updDetonate();
}

function applyQuality() {
  if (SET.quality === 'low') { QUAL.level = 0; QUAL.mul = 0.5; QUAL.dpr = 1; }
  else if (SET.quality === 'high') { QUAL.level = 2; QUAL.mul = 1; QUAL.dpr = 2; }
  else { QUAL.dpr = Math.min(QUAL.dpr || 1.5, 1.5); }
  resize(); makeBackdrop();
  $('fps').classList.toggle('hide', !SET.fps);
}
/* auto quality: watch frame time and step down/up quietly */
const AUTOQ = { acc: 0, n: 0, t: 0 };
function autoQuality(dt) {
  if (SET.quality !== 'auto') return;
  AUTOQ.acc += dt; AUTOQ.n++; AUTOQ.t += dt;
  if (AUTOQ.t < 2) return;
  const avg = AUTOQ.acc / AUTOQ.n; AUTOQ.acc = 0; AUTOQ.n = 0; AUTOQ.t = 0;
  if (avg > 1 / 42 && (QUAL.mul > 0.45 || QUAL.dpr > 1)) {
    if (QUAL.dpr > 1) { QUAL.dpr = Math.max(1, QUAL.dpr - 0.25); resize(); makeBackdrop(); }
    else QUAL.mul = Math.max(0.4, QUAL.mul - 0.15);
    QUAL.level = QUAL.mul < 0.7 ? 0 : 1;
  } else if (avg < 1 / 57 && QUAL.mul < 1) { QUAL.mul = Math.min(1, QUAL.mul + 0.1); QUAL.level = QUAL.mul >= 0.95 ? 2 : 1; }
}

function startGame() {
  buildMap(SET.map);
  CAM.z = clamp(H / 17, 16, 40); CAM.x = 0; CAM.y = (H / 2 - 125) / CAM.z;
  TIME.paused = false; TIME.slow = false;
  GAME.started = true;
  showScreen(null); buildHUD();
  showHint('Pick something at the bottom, then tap the world. Pinch to zoom, drag to look around');
}
function goTitle() {
  showScreen('title');
  // title screen: city in the background keeps living
  if (!GAME.started) { buildMap('city'); CAM.x = 0; CAM.y = 10; CAM.z = Math.max(8, H / 30); }
}

function physicsStep(dt) {
  world.step(dt, 8, 3);
  processHits();
  for (const B of BUILDINGS) if (B.dirty) settleBuilding(B);
  while (KILLQ.length) { const b = KILLQ.pop(); try { world.destroyBody(b); } catch (e) { } }
}
function simulate(dt) {
  // dt = game time for this frame (after slow-mo)
  updLater(dt);
  for (const p of [...PEOPLE]) if (!p.removed) p.update(dt);
  for (const o of [...ORGANS]) if (!o.removed) o.update(dt);
  for (const o of [...PROPS]) if (!o.removed && !o.dead) o.update(dt);
  for (const c of [...CARS]) if (!c.removed && !c.dead) c.update(dt);
  for (const f of [...FIRES]) f.update(dt);
  updTornados(dt); updTsunami(dt); updLava(dt); updQuake(dt); updHoles(dt); updMeteors(dt);
  updateWaves(dt);
  if (FRAME % 30 === 0) trimDebris();
}
let last = 0, acc = 0, fpsAcc = 0, fpsN = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let rdt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  FRAME++;
  try {
    if (!TIME.paused) {
      const scale = TIME.slow ? 0.25 : 1; TIME.scale = scale;
      const gdt = rdt * scale;
      // heroes always think (Shadow runs during Chaos Control)
      for (const h of [...HEROES]) if (!h.removed && !h.dead) h.update(gdt);
      if (TIME.chaos > 0) {
        TIME.chaos -= rdt;
      } else {
        acc += gdt;
        let n = 0;
        while (acc >= 1 / 60 && n < 3) { physicsStep(1 / 60); acc -= 1 / 60; n++; }
        if (n === 3) acc = 0;
        TIME.t += gdt;
        simulate(gdt);
      }
      updateParticles(gdt);
    }
    updWeather(rdt);
    // camera follow + shake decay
    if (CAM.follow) {
      const b = CAM.follow;
      const alive = !b.m_destroyed;
      const u = udata(b); if (!alive || (u.o && (u.o.removed || u.o.dead && u.t === 'prop'))) CAM.follow = null;
      else { const p = b.getPosition(); CAM.x += (p.x - CAM.x) * Math.min(1, rdt * 4); CAM.y += (p.y + 2 - CAM.y) * Math.min(1, rdt * 4); }
    }
    CAM.x = clamp(CAM.x, WORLD_L, WORLD_R); CAM.y = clamp(CAM.y, -0.1 * H / CAM.z, 260);
    CAM.shake = Math.max(0, CAM.shake - rdt * 3.2);
    ENV.flashT = Math.max(0, ENV.flashT - rdt * 1.6); ENV.nukeFlash = Math.max(0, (ENV.nukeFlash || 0) - rdt);
    // ambience
    let fireN = 0; for (const f of FIRES) { const p = f.pos && f.pos(); if (p && Math.abs(p.x - CAM.x) < W / CAM.z) fireN++; }
    loopVol('fire_loop', Math.min(0.55, fireN * 0.06));
    loopVol('rain_loop', ENV.rainAmt * 0.5);
    loopVol('wind_loop', Math.min(0.7, ENV.wind * 0.1 + (CHAOS.tornados.length ? 0.6 : 0)));
    let panic = 0; for (const p of PEOPLE) if (p.state === 'panic' && !p.dead) panic++;
    loopVol('crowd', GAME.menu ? 0.05 : Math.min(0.35, panic * 0.03));
    loopVol('siren', GAME.menu ? 0 : (FIRES.size > 6 || KILLS.n > 10 ? 0.12 : 0));
    if (AU.ctx) updateLoops(rdt);
    if (hintT > 0) { hintT -= rdt; if (hintT <= 0) $('hint').style.opacity = 0; }
    if (FRAME % 20 === 0 && !GAME.menu) updDetonate();
    autoQuality(rdt);
    render();
  } catch (e) { console.error(e); if (!loop.err) { loop.err = 1; window.__err = String(e && e.stack || e); } }
  fpsAcc += rdt; fpsN++; if (fpsAcc > 0.5) { if (SET.fps) $('fps').textContent = Math.round(fpsN / fpsAcc) + ' FPS'; fpsAcc = 0; fpsN = 0; }
}

async function boot() {
  const bar = $('loadbar').firstElementChild;
  bar.style.width = '20%';
  await loadImages();
  bar.style.width = '55%';
  try { await document.fonts.load('40px Stencil'); await document.fonts.load('600 16px Cond'); } catch (e) { }
  bar.style.width = '75%';
  applyQuality();
  if (SET.quality === 'auto') { QUAL.dpr = Math.min(window.devicePixelRatio || 1, 1.5); resize(); }
  makePatterns(); makeBackdrop();
  hookInput(); hookMenus();
  addEventListener('resize', () => { resize(); makeBackdrop(); });
  buildMap('city'); CAM.x = 0; CAM.y = 10; CAM.z = Math.max(8, H / 30);
  bar.style.width = '100%';
  $('loading').classList.add('hide');
  showScreen('title');
  last = performance.now(); requestAnimationFrame(loop);
  // pause when the app goes to the background
  document.addEventListener('visibilitychange', () => { if (document.hidden && !GAME.menu) { TIME.wasPaused = TIME.paused; TIME.paused = true; showScreen('pause'); } if (AU.ctx) { document.hidden ? AU.ctx.suspend() : AU.ctx.resume(); } });
}
boot();
// the Android app calls these when it goes to the background / comes back
window.__appPause = () => { if (AU.ctx) AU.ctx.suspend(); if (!GAME.menu) { TIME.wasPaused = TIME.paused; TIME.paused = true; showScreen('pause'); } };
window.__appResume = () => { if (AU.ctx) AU.ctx.resume(); };
