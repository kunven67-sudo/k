// Touch controls, HUD, menus. Keyboard + mouse also work (for testing on a computer).
export class UI {
  constructor(game) {
    this.g = game; this.input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, run: false };
    this.el = id => document.getElementById(id);
    this.sens = +(localStorage.jfSens || 1);
    this.setupTouch(); this.setupKeys(); this.setupMenus();
    this.splatC = this.el('splat'); this.splatG = this.splatC.getContext('2d'); this.splatA = 0;
  }
  show(id, on) { this.el(id).classList.toggle('hide', !on); }
  toast(t) { const e = this.el('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.toastT); this.toastT = setTimeout(() => e.classList.remove('on'), 2200); }
  setupTouch() {
    const stick = this.el('stick'), knob = this.el('knob'), I = this.input;
    let moveId = null, lookId = null, sx = 0, sy = 0, lx = 0, ly = 0;
    const R = 58;
    const zone = this.el('touch');
    zone.addEventListener('touchstart', e => {
      this.g.audio.unlock();
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.42 && moveId === null) { moveId = t.identifier; sx = t.clientX; sy = t.clientY; stick.style.left = (sx - 70) + 'px'; stick.style.top = (sy - 70) + 'px'; stick.classList.add('on'); knob.style.transform = 'translate(0,0)'; }
        else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    zone.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) { let dx = t.clientX - sx, dy = t.clientY - sy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; I.moveX = dx / R; I.moveY = -dy / R; }
        else if (t.identifier === lookId) { const k = 0.0052 * this.sens; I.lookX += (t.clientX - lx) * k; I.lookY += (t.clientY - ly) * k; lx = t.clientX; ly = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    const end = e => { for (const t of e.changedTouches) { if (t.identifier === moveId) { moveId = null; I.moveX = I.moveY = 0; stick.classList.remove('on'); } if (t.identifier === lookId) lookId = null; } };
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    const btn = (id, fn, hold) => { const b = this.el(id); b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); this.g.audio.unlock(); b.classList.add('down'); fn(true); }, { passive: false });
      b.addEventListener('touchend', e => { e.preventDefault(); b.classList.remove('down'); hold && fn(false); }, { passive: false });
      b.addEventListener('mousedown', e => { e.stopPropagation(); this.g.audio.unlock(); fn(true); }); };
    btn('bL', () => this.g.player.punch('Left')); btn('bR', () => this.g.player.punch('Right'));
    btn('bK', () => this.g.player.kick()); btn('bCam', () => this.g.toggleCam());
    btn('bPause', () => this.g.pause(true));
  }
  setupKeys() {
    const I = this.input, k = {};
    addEventListener('keydown', e => {
      if (k[e.code]) return; k[e.code] = 1; this.g.audio.unlock();
      if (e.code === 'KeyJ') this.g.player.punch('Left'); if (e.code === 'KeyK') this.g.player.punch('Right'); if (e.code === 'KeyL') this.g.player.kick();
      if (e.code === 'KeyV') this.g.toggleCam(); if (e.code === 'Escape') this.g.pause(!this.g.paused);
    });
    addEventListener('keyup', e => { k[e.code] = 0; });
    this.keys = k;
    let drag = false, px = 0, py = 0; const c = this.el('touch');
    c.addEventListener('mousedown', e => { drag = true; px = e.clientX; py = e.clientY; this.g.audio.unlock(); });
    addEventListener('mouseup', () => drag = false);
    addEventListener('mousemove', e => { if (!drag) return; I.lookX += (e.clientX - px) * 0.004 * this.sens; I.lookY += (e.clientY - py) * 0.004 * this.sens; px = e.clientX; py = e.clientY; });
  }
  pollKeys() {
    const k = this.keys, I = this.input; if (!k) return;
    const x = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), y = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
    if (x || y || this.kbMove) { I.moveX = x * (k.ShiftLeft ? 1 : 0.6); I.moveY = y * (k.ShiftLeft ? 1 : 0.6); this.kbMove = !!(x || y); }
  }
  setupMenus() {
    const g = this.g, $ = this.el;
    $('mResume').onclick = () => g.pause(false);
    $('mCam').onclick = () => { g.toggleCam(); this.refresh(); };
    $('mPeopleMinus').onclick = () => { g.setCount(g.count - 2); this.refresh(); };
    $('mPeoplePlus').onclick = () => { g.setCount(g.count + 2); this.refresh(); };
    $('mSpawn').onclick = () => { g.spawnAround(5); g.pause(false); };
    $('mFighters').onclick = () => { g.spawnAround(3, 'fight'); g.pause(false); };
    $('mClear').onclick = () => { g.clearBodies(); g.pause(false); };
    $('mSlow').onclick = () => { g.slow = !g.slow; this.refresh(); };
    $('mGod').onclick = () => { g.god = !g.god; this.refresh(); };
    $('mGore').onclick = () => { g.fx.mul = g.fx.mul >= 2 ? 0.5 : g.fx.mul + 0.5; localStorage.jfGore = g.fx.mul; this.refresh(); };
    $('mSound').onclick = () => { g.audio.setOn(!g.audio.on); localStorage.jfSound = g.audio.on ? 1 : 0; this.refresh(); };
    $('mSens').oninput = e => { this.sens = +e.target.value; localStorage.jfSens = this.sens; };
    $('mCredits').onclick = () => { this.show('credits', true); };
    $('cClose').onclick = () => this.show('credits', false);
    $('mQuit').onclick = () => g.toTitle();
    $('tPlay').onclick = () => g.start();
    $('tCredits').onclick = () => this.show('credits', true);
    $('mSens').value = this.sens;
  }
  refresh() {
    const g = this.g, $ = this.el;
    $('mCam').textContent = 'Camera: ' + (g.player.fp ? 'First person' : 'Third person');
    $('mPeopleN').textContent = g.count;
    $('mSlow').textContent = 'Slow motion: ' + (g.slow ? 'On' : 'Off');
    $('mGod').textContent = 'They can hurt you: ' + (g.god ? 'No' : 'Yes');
    $('mGore').textContent = 'Blood amount: ' + ({ 0.5: 'Less', 1: 'Normal', 1.5: 'More', 2: 'Way more' })[g.fx.mul];
    $('mSound').textContent = 'Sound: ' + (g.audio.on ? 'On' : 'Off');
  }
  hud(p) {
    this.el('hp').style.width = Math.max(0, p.hp) + '%';
    const h = this.el('hurt'); h.style.opacity = Math.min(0.85, p.hurtFlash * 0.7 + (p.hp < 35 ? 0.25 + Math.sin(performance.now() / 300) * 0.1 : 0));
    this.el('aim').classList.toggle('hot', !!p.target);
    this.el('aim').style.display = p.fp ? 'block' : 'none';
  }
  // blood drops on the screen
  splat(a) {
    const c = this.splatC, g = this.splatG; if (c.width !== innerWidth) { c.width = innerWidth; c.height = innerHeight; }
    const n = 2 + Math.random() * 3;
    for (let i = 0; i < n; i++) {
      const x = Math.random() * c.width, y = Math.random() * c.height * 0.8, r = 6 + Math.random() * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(110,0,0,0.85)'); gr.addColorStop(0.75, 'rgba(90,0,0,0.6)'); gr.addColorStop(1, 'rgba(60,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = 'rgba(90,0,0,0.5)'; g.fillRect(x - r * 0.1, y, r * 0.2, r * (1 + Math.random() * 3));
    }
    this.splatA = Math.min(1, this.splatA + a); c.style.opacity = this.splatA;
  }
  update(dt) {
    if (this.splatA > 0) { this.splatA = Math.max(0, this.splatA - dt * 0.18); this.splatC.style.opacity = this.splatA; if (this.splatA === 0) this.splatG.clearRect(0, 0, this.splatC.width, this.splatC.height); }
  }
}
