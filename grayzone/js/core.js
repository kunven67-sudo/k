'use strict';
// GRAYZONE core: math, input, save, audio
const G = window.G = {};
G.TAU = Math.PI * 2;
G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.lerp = (a, b, t) => a + (b - a) * t;
G.rand = (a, b) => a + Math.random() * (b - a);
G.randi = (a, b) => Math.floor(G.rand(a, b + 1));
G.pick = arr => arr[Math.floor(Math.random() * arr.length)];
G.sign = v => v < 0 ? -1 : 1;
G.damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
G.angDamp = (cur, target, rate, dt) => {
  let d = target - cur; while (d > Math.PI) d -= G.TAU; while (d < -Math.PI) d += G.TAU;
  return cur + d * (1 - Math.exp(-rate * dt));
};
G.easeOut = t => 1 - Math.pow(1 - G.clamp(t, 0, 1), 3);
G.easeIn = t => { t = G.clamp(t, 0, 1); return t * t * t; };
G.easeInOut = t => { t = G.clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
G.fmt = n => Math.floor(n).toLocaleString('en-US');
G.fin = v => (typeof v === 'number' && isFinite(v)) ? v : 0;

// distance from point to segment
G.distPtSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = G.clamp(t, 0, 1);
  const cx = ax + dx * t - px, cy = ay + dy * t - py; return Math.sqrt(cx * cx + cy * cy);
};
// ray (origin o, unit dir d, length L) vs circle: returns distance along ray or -1
G.rayCircle = (ox, oy, dx, dy, L, cx, cy, r) => {
  const fx = ox - cx, fy = oy - cy, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r;
  if (c < 0) return 0;
  const disc = b * b - c; if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc); return (t >= 0 && t <= L) ? t : -1;
};
// ray vs capsule (segment a-b radius r): sample-based exact enough for game use
G.rayCapsule = (ox, oy, dx, dy, L, ax, ay, bx, by, r) => {
  let best = -1;
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const t = i / n, cx = G.lerp(ax, bx, t), cy = G.lerp(ay, by, t);
    const h = G.rayCircle(ox, oy, dx, dy, L, cx, cy, r);
    if (h >= 0 && (best < 0 || h < best)) best = h;
  }
  return best;
};

// ---------- input ----------
const I = G.input = {
  keys: {}, pressed: {}, released: {},
  mx: 0, my: 0, down: [false, false, false], mPressed: [false, false, false], mReleased: [false, false, false],
  wheel: 0, any: false, locked: false,
};
const gameKeys = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1', 'AltLeft', 'AltRight']);
window.addEventListener('keydown', e => {
  if (gameKeys.has(e.code)) e.preventDefault();
  if (e.target && (e.target.tagName === 'INPUT') && e.target.type === 'text') return;
  if (!I.keys[e.code]) I.pressed[e.code] = true;
  I.keys[e.code] = true; I.any = true;
  G.audio && G.audio.unlock();
});
window.addEventListener('keyup', e => { I.keys[e.code] = false; I.released[e.code] = true; });
window.addEventListener('mousemove', e => { I.mx = e.clientX; I.my = e.clientY; });
window.addEventListener('mousedown', e => {
  I.mx = e.clientX; I.my = e.clientY;
  if (e.button <= 2) { if (!I.down[e.button]) I.mPressed[e.button] = true; I.down[e.button] = true; }
  I.any = true; G.audio && G.audio.unlock();
});
window.addEventListener('mouseup', e => { if (e.button <= 2) { I.down[e.button] = false; I.mReleased[e.button] = true; } });
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('wheel', e => { I.wheel += Math.sign(e.deltaY); }, { passive: true });
window.addEventListener('blur', () => {
  for (const k in I.keys) I.keys[k] = false; I.down = [false, false, false];
  G.onBlur && G.onBlur();
});
I.endFrame = () => {
  I.pressed = {}; I.released = {}; I.mPressed = [false, false, false]; I.mReleased = [false, false, false]; I.wheel = 0;
};
I.consumeMouse = () => { I.mPressed = [false, false, false]; I.down = [false, false, false]; };

// ---------- save ----------
const SAVE_KEY = 'grayzone.save.v1';
G.defaultSave = () => ({
  coins: 0, fight: 1, best: 0,
  owned: { fists: 1, sniper: 1 }, wlvl: {}, body: {}, moves: {},
  equipped: 'sniper',
  stats: { kills: 0, headshots: 0, executions: 0, coinsEarned: 0, deaths: 0, fightsWon: 0 },
  settings: { master: 0.8, sfx: 0.9, shake: 1, blood: 1, blur: true, quality: 'auto', hints: true, fps: false },
  seenTips: false,
});
G.loadSave = () => {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { s = null; }
  const d = G.defaultSave();
  if (!s || typeof s !== 'object') return d;
  const out = Object.assign(d, s);
  out.settings = Object.assign(G.defaultSave().settings, s.settings || {});
  out.stats = Object.assign(G.defaultSave().stats, s.stats || {});
  out.owned = Object.assign({ fists: 1, sniper: 1 }, s.owned || {});
  out.coins = Math.max(0, G.fin(out.coins)); out.fight = Math.max(1, Math.floor(G.fin(out.fight)) || 1);
  return out;
};
G.writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) { } };
G.save = G.loadSave();

// ---------- audio ----------
G.audio = {
  ctx: null, buf: {}, groups: {}, master: null, sfx: null, ready: false, rateMul: 1, lastPlay: {},
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    // light glue compressor so many hits don't clip
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -10; this.comp.knee.value = 8; this.comp.ratio.value = 4;
    this.comp.attack.value = 0.003; this.comp.release.value = 0.15;
    this.sfx = this.ctx.createGain(); this.sfx.connect(this.comp); this.comp.connect(this.master);
    this.applyVolume();
    const S = window.GZ_SOUNDS || {};
    for (const name in S) {
      const bin = atob(S[name]), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      this.ctx.decodeAudioData(arr.buffer).then(b => {
        this.buf[name] = b;
        const g = name.replace(/\d+$/, '');
        (this.groups[g] = this.groups[g] || []).push(name);
      }).catch(() => { });
    }
    this.ready = true;
  },
  unlock() { if (!this.ctx) this.init(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  applyVolume() {
    if (!this.ctx) return;
    const st = G.save.settings;
    this.master.gain.value = G.clamp(st.master, 0, 1);
    this.sfx.gain.value = G.clamp(st.sfx, 0, 1);
  },
  // name: exact buffer or group (e.g. 'punch' -> punch1..5)
  play(name, o = {}) {
    if (!this.ctx) return;
    let b = this.buf[name];
    if (!b) { const g = this.groups[name]; if (!g || !g.length) return; b = this.buf[G.pick(g)]; }
    if (!b) return;
    const now = this.ctx.currentTime;
    // avoid stacking the exact same sound in the same few ms
    const key = name, last = this.lastPlay[key] || 0;
    if (now - last < (o.gap != null ? o.gap : 0.025)) return;
    this.lastPlay[key] = now;
    const src = this.ctx.createBufferSource(); src.buffer = b;
    const rv = o.rateVar != null ? o.rateVar : 0.06;
    src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * rv) * (o.noSlow ? 1 : this.rateMul);
    const g = this.ctx.createGain(); g.gain.value = (o.vol != null ? o.vol : 1);
    let node = src; node.connect(g); node = g;
    if (o.pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = G.clamp(o.pan, -1, 1); node.connect(p); node = p; }
    if (o.lowpass) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lowpass; node.connect(f); node = f; }
    node.connect(this.sfx);
    src.start(now + (o.delay || 0));
    return src;
  },
  // simple synthesized coin chime (clean two-tone ding)
  coin(step = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, last = this.lastPlay.__coin || 0;
    if (now - last < 0.035) return; this.lastPlay.__coin = now;
    const base = 1318.5 * Math.pow(2, Math.min(step, 12) / 24);
    [[base, 0], [base * 1.5, 0.045]].forEach(([f, d]) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + d); g.gain.exponentialRampToValueAtTime(0.16, now + d + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.22);
      o.connect(g); g.connect(this.sfx); o.start(now + d); o.stop(now + d + 0.25);
    });
  },
  buy() { this.coin(0); setTimeout(() => this.coin(5), 70); setTimeout(() => this.coin(10), 140); },
};
