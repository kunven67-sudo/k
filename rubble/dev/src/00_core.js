'use strict';
/* RUBBLE core: helpers, assets, sound, settings */
const pl = planck, V = pl.Vec2;
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const $ = id => document.getElementById(id);
const IS_TOUCH = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

/* ---------- settings ---------- */
const SET = Object.assign({ vol: 0.85, quality: 'auto', fps: false, shake: true, map: 'city' },
  JSON.parse(localStorage.getItem('rubble_set') || '{}'));
function saveSet() { localStorage.setItem('rubble_set', JSON.stringify(SET)); }

/* ---------- images ---------- */
const IMG = {}, TEX = {};
function loadImages() {
  const jobs = [];
  for (const [k, src] of Object.entries(ASSETS.img)) jobs.push(new Promise(r => { const i = new Image(); i.onload = () => { IMG[k] = i; r(); }; i.onerror = r; i.src = src; }));
  for (const [k, src] of Object.entries(ASSETS.tex)) jobs.push(new Promise(r => { const i = new Image(); i.onload = () => { TEX[k] = i; r(); }; i.onerror = r; i.src = src; }));
  return Promise.all(jobs);
}

/* ---------- sound ---------- */
const AU = { ctx: null, master: null, buf: {}, groups: {}, voices: 0, loops: {}, ready: false };
function b64ToBuf(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
function initAudio() {
  if (AU.ctx) return;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  AU.ctx = new C(); AU.master = AU.ctx.createGain(); AU.master.gain.value = SET.vol;
  const comp = AU.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  AU.master.connect(comp); comp.connect(AU.ctx.destination);
  const names = Object.keys(ASSETS.snd); let left = names.length;
  for (const n of names) {
    AU.ctx.decodeAudioData(b64ToBuf(ASSETS.snd[n]), b => {
      AU.buf[n] = b; const g = n.replace(/_?\d+$/, ''); (AU.groups[g] = AU.groups[g] || []).push(n);
      if (--left === 0) { AU.ready = true; startLoops(); }
    }, () => { if (--left === 0) { AU.ready = true; startLoops(); } });
  }
}
function unlockAudio() { initAudio(); if (AU.ctx && AU.ctx.state === 'suspended') AU.ctx.resume(); }
window.__pauseMusic = () => { if (AU.ctx) AU.ctx.suspend(); };
window.__resumeMusic = () => { if (AU.ctx) AU.ctx.resume(); };
const groupBusy = {};
/* play a sound or a group (name without number = random from group). x,y = world spot for volume/pan */
function sfx(name, vol = 1, rate = 1, x = null, y = null, maxGroup = 99) {
  if (!AU.ready || !AU.ctx || AU.ctx.state !== 'running') return null;
  let key = name;
  if (!AU.buf[key]) { const g = AU.groups[name]; if (!g) return null; key = pick(g); }
  if (AU.voices > 28) return null;
  const gname = name;
  if ((groupBusy[gname] || 0) >= maxGroup) return null;
  let pan = 0;
  if (x !== null && typeof CAM !== 'undefined') {
    const sx = (x - CAM.x) * CAM.z, sy = (y - CAM.y) * CAM.z;
    const d = Math.hypot(sx / (W * 0.6), sy / (H * 0.6));
    vol *= clamp(1.25 - d * 0.55, 0.06, 1) * clamp(0.55 + CAM.z / 40, 0.55, 1.15);
    pan = clamp(sx / (W * 0.7), -0.85, 0.85);
  }
  if (vol < 0.02) return null;
  const src = AU.ctx.createBufferSource(); src.buffer = AU.buf[key];
  src.playbackRate.value = rate * (typeof TIME !== 'undefined' && TIME.slow ? 0.6 : 1);
  const g = AU.ctx.createGain(); g.gain.value = vol;
  let node = g;
  if (AU.ctx.createStereoPanner) { const p = AU.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
  src.connect(g); node.connect(AU.master);
  AU.voices++; groupBusy[gname] = (groupBusy[gname] || 0) + 1;
  src.onended = () => { AU.voices--; groupBusy[gname]--; };
  src.start();
  return src;
}
/* looping ambience with a gain we steer every frame */
const LOOPS = ['fire_loop', 'rain_loop', 'wind_loop', 'crowd', 'siren'];
function startLoops() {
  for (const n of LOOPS) {
    if (!AU.buf[n]) continue;
    const s = AU.ctx.createBufferSource(); s.buffer = AU.buf[n]; s.loop = true;
    const g = AU.ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(AU.master); s.start();
    AU.loops[n] = { g, want: 0 };
  }
}
function loopVol(n, v) { const L = AU.loops[n]; if (L) L.want = v; }
function updateLoops(dt) {
  for (const n in AU.loops) { const L = AU.loops[n]; const cur = L.g.gain.value; L.g.gain.value = cur + (L.want - cur) * Math.min(1, dt * 3); }
}

/* ---------- vibration ---------- */
function buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } }
