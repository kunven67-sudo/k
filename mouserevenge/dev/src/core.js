// MOUSE REVENGE: engine core (renderer, toon look, outlines, merged parts, sound, input, save)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export { THREE };

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[(Math.random() * a.length) | 0];
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
export const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export const backOut = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

// ---------- renderer ----------
export const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 900);
export const quality = { level: 'auto', ratio: Math.min(window.devicePixelRatio || 1, 1.6), shadows: true };
export function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(quality.ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------- toon look ----------
function gradTex(steps) {
  const d = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(d, steps.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
export const GRAD = gradTex([90, 170, 235, 255]);
const toonCache = new Map();
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (toonCache.has(key) && !opts.unique) return toonCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: GRAD, ...opts.mat });
  if (opts.emissive) m.emissive = new THREE.Color(opts.emissive);
  toonCache.set(key, m); return m;
}
export const VC_TOON = () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD });

// outline: back faces pushed out along the normal in WORLD space, so thickness stays even when parts are scaled
export function outlineMat(thick = 0.03, color = 0x1d1018) {
  return new THREE.ShaderMaterial({
    uniforms: { thick: { value: thick }, col: { value: new THREE.Color(color) } },
    vertexShader: `uniform float thick;
      void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vec3 wn = normalize(mat3(modelMatrix) * normal);
      wp.xyz += wn * thick; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 col; void main(){ gl_FragColor = vec4(col,1.0); }`,
    side: THREE.BackSide,
  });
}
export function addOutline(mesh, mat) {
  const o = new THREE.Mesh(mesh.geometry, mat);
  o.raycast = () => {}; o.userData.outline = true; mesh.add(o); mesh.userData.ol = o; return o;
}

// ---------- merged part builder (one draw call per moving piece) ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
export class Parts {
  constructor() { this.list = []; }
  add(geo, color, pos = [0, 0, 0], scl = [1, 1, 1], rot = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    _e.set(rot[0], rot[1], rot[2]); _q.setFromEuler(_e);
    _m.compose(_p.set(pos[0], pos[1], pos[2]), _q, _s.set(scl[0], scl[1], scl[2]));
    g.applyMatrix4(_m);
    _c.set(color).convertSRGBToLinear();
    const n = g.attributes.position.count, cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cols[i * 3] = _c.r; cols[i * 3 + 1] = _c.g; cols[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    this.list.push(g); return this;
  }
  build(mat, outline) {
    const geo = mergeGeometries(this.list, false);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat || VC_TOON());
    if (outline) addOutline(mesh, outline);
    return mesh;
  }
}
export const G = {
  sph: (w = 16, h = 12) => new THREE.SphereGeometry(1, w, h),
  cyl: (t = 1, b = 1, r = 10) => new THREE.CylinderGeometry(t, b, 1, r),
  cone: (r = 10) => new THREE.ConeGeometry(1, 1, r),
  box: () => new THREE.BoxGeometry(1, 1, 1),
  cap: (len = 1, r = 8) => new THREE.CapsuleGeometry(1, len, 4, r),
  tor: (t = 0.25) => new THREE.TorusGeometry(1, t, 8, 20),
};

// ---------- assets (all packed into data.js so the phone app never needs network or file fetches) ----------
const D = window.MR_DATA || { glb: {}, tex: {}, sfx: {} };
function b64ToBuf(b64) {
  const s = atob(b64), n = s.length, u = new Uint8Array(n);
  for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}
export const models = {};
export async function loadModels() {
  const loader = new GLTFLoader();
  const names = Object.keys(D.glb);
  await Promise.all(names.map(n => new Promise(res => {
    loader.parse(b64ToBuf(D.glb[n]), '', g => {
      const root = g.scene;
      root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const box = new THREE.Box3().setFromObject(root);
      const holder = new THREE.Group();
      root.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      holder.add(root);
      holder.userData.size = box.getSize(new THREE.Vector3()); holder.userData.anims = g.animations;
      models[n] = holder; res();
    }, e => { console.warn('model fail', n, e); res(); });
  })));
}
const texLoader = new THREE.TextureLoader();
export function tex(name, rep = 1, srgb = true) {
  const src = D.tex[name];
  if (!src) return null;
  const t = texLoader.load(src);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- sound ----------
export const Snd = {
  ctx: null, bufs: {}, master: null, sfxVol: 0.9, musVol: 0.6, music: null, musName: '', tracks: {},
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = this.sfxVol; this.master.connect(this.ctx.destination);
      for (const [n, b64] of Object.entries(D.sfx)) {
        this.ctx.decodeAudioData(b64ToBuf(b64)).then(b => this.bufs[n] = b).catch(() => {});
      }
    } catch (e) { console.warn(e); }
  },
  unlock() { this.init(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); if (this.music && this.music.paused && !this.paused) this.music.play().catch(() => {}); },
  play(n, vol = 1, rate = 1, jit = 0.06) {
    if (!this.ctx || !this.bufs[n]) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.bufs[n];
    s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jit);
    const g = this.ctx.createGain(); g.gain.value = vol;
    s.connect(g); g.connect(this.master); s.start();
  },
  setSfx(v) { this.sfxVol = v; if (this.master) this.master.gain.value = v; },
  track(n) {
    if (!this.tracks[n]) { const a = new Audio('snd/' + n + '.mp3'); a.loop = true; a.preload = 'auto'; this.tracks[n] = a; }
    return this.tracks[n];
  },
  playMusic(n, fade = 0.8) {
    if (this.musName === n) return;
    const old = this.music; this.musName = n;
    const a = n ? this.track(n) : null; this.music = a;
    if (a) { a.currentTime = 0; a.volume = 0; a.play().catch(() => {}); }
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / (fade * 1000));
      if (a && this.music === a) a.volume = k * this.musVol;
      if (old && old !== a) { old.volume = Math.max(0, (1 - k) * this.musVol); if (k >= 1) old.pause(); }
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  },
  setMus(v) { this.musVol = v; if (this.music) this.music.volume = v; },
  // wing buzz for flying bugs (a real buzz is just a fast saw wave through a filter, wobbling)
  buzz(vol = 0, hz = 160) {
    if (!this.ctx || !isFinite(vol) || !isFinite(hz)) return;
    if (vol <= 0 && (!this.bz || this.bz.v < 0.002)) { if (this.bz && this.bz.v) { this.bz.v = 0; this.bz.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); } return; }
    if (!this.bz) {
      const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; o2.type = 'sawtooth'; o2.detune.value = 18; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.value = 900;
      const tg = c.createGain(); tg.gain.value = 0.65; lfo.frequency.value = 23; lg.gain.value = 0.35; lfo.connect(lg); lg.connect(tg.gain); g.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(tg); tg.connect(g); g.connect(this.master); o.start(); o2.start(); lfo.start();
      this.bz = { o, o2, g, f, v: 0 };
    }
    const t = this.ctx.currentTime, b = this.bz;
    b.v += (vol - b.v) * 0.15; b.hz = hz;
    b.g.gain.setTargetAtTime(b.v * 0.22, t, 0.05); b.o.frequency.setTargetAtTime(hz, t, 0.08); b.o2.frequency.setTargetAtTime(hz * 1.01, t, 0.08); b.f.frequency.setTargetAtTime(hz * 4, t, 0.1);
  },
  pauseAll() { this.paused = true; if (this.music) this.music.pause(); if (this.ctx) this.ctx.suspend(); },
  resumeAll() { this.paused = false; if (this.music) this.music.play().catch(() => {}); if (this.ctx) this.ctx.resume(); },
};
window.__pauseMusic = () => Snd.pauseAll();
window.__resumeMusic = () => Snd.resumeAll();
export function buzz(ms) { try { if (Save.d.vib && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

// ---------- save ----------
const KEY = 'mouserevenge_v1';
export const Save = {
  d: null,
  fresh() {
    return { mass: 1, protein: 0, up: { arms: 0, chest: 0, legs: 0, jaws: 0 }, opening: false, step: 0, door: false, queen: false,
      tier: 1, tierDone: false, mus: 0.6, sfx: 0.9, vib: true, q: 'auto', eaten: 0, kos: 0, firstGym: false, playTime: 0,
      sk: {}, spE: 0, spAt: 1, spQ: false, spN: false, gear: { own: [], on: {} }, sword: 0, swLv: 0, wep: 'fist',
      ench: { fire: 0, zap: 0, ice: 0, poison: 0, steal: 0 }, el: null, gore: 'real', nest: false, scars: [], fins: 0, seenTree: false,
      next: { nstep: 0, trips: 0, done: false, seen: false }, area: 'house' };
  },
  load() { try { this.d = Object.assign(this.fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { this.d = this.fresh(); } this.d.up = Object.assign({ arms: 0, chest: 0, legs: 0, jaws: 0 }, this.d.up);
    const f = this.fresh(); this.d.ench = Object.assign(f.ench, this.d.ench); this.d.gear = Object.assign(f.gear, this.d.gear); this.d.gear.on = this.d.gear.on || {}; this.d.sk = this.d.sk || {}; this.d.scars = this.d.scars || []; this.d.next = Object.assign(f.next, this.d.next); },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) {} },
  reset() { const keep = { mus: this.d.mus, sfx: this.d.sfx, vib: this.d.vib, q: this.d.q }; this.d = Object.assign(this.fresh(), keep); this.save(); },
};

// ---------- input (touch joystick + buttons, keyboard for testing on PC) ----------
export const Input = {
  mx: 0, my: 0, camDX: 0, camDY: 0, punch: false, jump: false, dash: false, grab: false, swap: false, eatHeld: false,
  keys: {}, joyId: null, camId: null, joyO: { x: 0, y: 0 }, camLast: { x: 0, y: 0 }, enabled: true,
  init() {
    const joy = document.getElementById('joy'), knob = document.getElementById('knob');
    const zone = document.getElementById('touch');
    const R = 56;
    const start = e => {
      Snd.unlock();
      for (const t of e.changedTouches) {
        if (t.clientX < window.innerWidth * 0.42 && this.joyId === null) {
          this.joyId = t.identifier; this.joyO = { x: t.clientX, y: t.clientY };
          joy.style.left = t.clientX + 'px'; joy.style.top = t.clientY + 'px'; joy.classList.add('on');
          knob.style.transform = 'translate(-50%,-50%)';
        } else if (this.camId === null) { this.camId = t.identifier; this.camLast = { x: t.clientX, y: t.clientY }; }
      }
      e.preventDefault();
    };
    const move = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyId) {
          let dx = t.clientX - this.joyO.x, dy = t.clientY - this.joyO.y;
          const d = Math.hypot(dx, dy);
          if (d > R) { // joystick follows the thumb when pulled far
            this.joyO.x += dx * (1 - R / d); this.joyO.y += dy * (1 - R / d);
            joy.style.left = this.joyO.x + 'px'; joy.style.top = this.joyO.y + 'px';
            dx = t.clientX - this.joyO.x; dy = t.clientY - this.joyO.y;
          }
          this.mx = dx / R; this.my = dy / R;
          knob.style.transform = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
        } else if (t.identifier === this.camId) {
          this.camDX += t.clientX - this.camLast.x; this.camDY += t.clientY - this.camLast.y;
          this.camLast = { x: t.clientX, y: t.clientY };
        }
      }
      e.preventDefault();
    };
    const end = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyId) { this.joyId = null; this.mx = this.my = 0; joy.classList.remove('on'); }
        if (t.identifier === this.camId) this.camId = null;
      }
    };
    zone.addEventListener('touchstart', start, { passive: false });
    zone.addEventListener('touchmove', move, { passive: false });
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    // mouse drag = camera (PC testing)
    let md = false, ml = { x: 0, y: 0 };
    zone.addEventListener('mousedown', e => { Snd.unlock(); md = true; ml = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('mousemove', e => { if (md) { this.camDX += e.clientX - ml.x; this.camDY += e.clientY - ml.y; ml = { x: e.clientX, y: e.clientY }; } });
    window.addEventListener('mouseup', () => md = false);
    const btn = (id, prop) => {
      const b = document.getElementById(id);
      const on = e => { Snd.unlock(); this[prop] = true; b.classList.add('down'); e.preventDefault(); e.stopPropagation(); };
      const off = e => { b.classList.remove('down'); if (prop === 'eatHeld') this.eatHeld = false; e.preventDefault(); };
      b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off, { passive: false });
      b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', e => b.classList.remove('down'));
    };
    btn('bPunch', 'punch'); btn('bJump', 'jump'); btn('bDash', 'dash'); btn('bGrab', 'grab'); btn('bSwap', 'swap');
    window.addEventListener('keydown', e => {
      Snd.unlock(); this.keys[e.code] = true;
      if (e.code === 'KeyJ' || e.code === 'Enter') this.punch = true;
      if (e.code === 'Space') this.jump = true;
      if (e.code === 'KeyK' || e.code === 'ShiftLeft') this.dash = true;
      if (e.code === 'KeyL') this.grab = true;
      if (e.code === 'KeyF' || e.code === 'Tab') { this.swap = true; e.preventDefault(); }
    });
    window.addEventListener('keyup', e => this.keys[e.code] = false);
  },
  readMove() {
    let x = this.mx, y = this.my;
    if (this.keys.KeyA || this.keys.ArrowLeft) x -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) x += 1;
    if (this.keys.KeyW || this.keys.ArrowUp) y -= 1;
    if (this.keys.KeyS || this.keys.ArrowDown) y += 1;
    if (this.keys.KeyQ) this.camDX -= 6; if (this.keys.KeyE) this.camDX += 6;
    const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    return { x, y, d: Math.min(1, d) };
  },
  clear() { this.punch = this.jump = this.dash = this.grab = this.swap = false; },
  reset() { this.mx = this.my = 0; this.joyId = this.camId = null; this.clear(); document.getElementById('joy').classList.remove('on'); },
};
