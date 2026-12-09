// JUST FIGHT: a city block sandbox. Walk up to people and beat them with your fists.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { World, ROAD, WALK, LIMIT } from './world.js';
import { FX } from './fx.js';
import { Audio } from './audio.js';
import { BodyType } from './body.js';
import { Person, NAV } from './person.js';
import { Player, findImpacts } from './player.js';
import { UI } from './ui.js';

const PEOPLE = ['coat', 'andrew', 'paul', 'gordon', 'peter', 'daren', 'marvin', 'dude', 'duke', 'marcus', 'michael', 'dylan', 'daniel', 'jamal', 'nasier', 'antony', 'serj'];
const ME = 'david';
const TEX = ['asphalt_02', 'concrete_pavement', 'red_brick_03', 'brick_wall_02', 'plastered_wall_02', 'concrete_wall_008'];
const rnd = (a, b) => a + Math.random() * (b - a);
const isPhone = matchMedia('(pointer: coarse)').matches;

class Game {
  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: !isPhone, powerPreference: 'high-performance' });
    this.maxPR = Math.min(devicePixelRatio, isPhone ? 1.25 : 1.5); this.pr = this.maxPR; r.setPixelRatio(this.pr);
    r.setSize(innerWidth, innerHeight); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('view').appendChild(r.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 400);
    addEventListener('resize', () => { r.setSize(innerWidth, innerHeight); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); });
    this.audio = new Audio(); this.audio.on = localStorage.jfSound !== '0';
    this.people = []; this.count = +(localStorage.jfCount || (isPhone ? 12 : 16)); this.slow = false; this.god = false; this.paused = true; this.mode = 'load'; this.hitStop = 0; this.kills = 0;
    window.__appBack = () => { if (this.mode === 'play') this.pause(!this.paused); };
    window.__appPause = () => { if (this.mode === 'play') this.pause(true); if (this.audio.ctx) this.audio.ctx.suspend(); };
    window.__appResume = () => { if (this.audio.ctx) this.audio.ctx.resume(); };
  }
  async load() {
    const bar = document.getElementById('loadBar'), set = f => bar.style.width = (f * 100).toFixed(0) + '%';
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    let done = 0; const total = PEOPLE.length + 1 + TEX.length * 3 + 2; const tick = () => set(++done / total * 0.85);
    const tl = new THREE.TextureLoader(); const tex = {};
    const texP = Promise.all(TEX.flatMap(n => ['d', 'n', 'r'].map(s => new Promise(res => tl.load(`assets/tex/${n}_${s}.webp`, t => { tex[`${n}_${s}`] = t; tick(); res(); }, undefined, () => { tick(); res(); })))));
    const animP = fetch('assets/anims.json').then(r => r.json()).then(j => { tick(); return j; });
    const audP = this.audio.load('assets/', () => { }).then(tick);
    const gl = {}; const glP = Promise.all([...PEOPLE, ME].map(n => loader.loadAsync(`assets/people/${n}.glb`).then(g => { gl[n] = g; tick(); })));
    const [anims] = await Promise.all([animP, texP, glP, audP]);
    this.world = new World(this.scene, this.renderer, tex);
    this.fx = new FX(this.scene, this.world); this.fx.cam = this.camera; this.fx.mul = +(localStorage.jfGore || 1);
    this.types = {}; let i = 0;
    for (const n of [...PEOPLE, ME]) { this.types[n] = new BodyType(n, gl[n], anims); set(0.85 + 0.12 * (++i / (PEOPLE.length + 1))); await new Promise(r => setTimeout(r, 0)); }
    // the punches people throw (both hands), found from the animations
    const me = this.types[ME];
    this.punches = [];
    for (const c of ['Punching', 'Punching_2', 'Hook', 'Fist_Fight_A', 'Fist_Fight_B']) for (const p of findImpacts(me, c, ['LeftHand', 'RightHand'])) this.punches.push({ ...p, t0: Math.max(0, p.hit - 0.3), t1: Math.min(me.clips[c].duration, p.hit + 0.3) });
    this.kicks = findImpacts(me, 'Zombie_Kicking', ['LeftFoot', 'RightFoot']).concat(findImpacts(me, 'Drop_Kick', ['LeftFoot', 'RightFoot'])).slice(0, 1).map(p => ({ ...p, t0: Math.max(0, p.hit - 0.45), t1: Math.min(me.clips[p.clip].duration, p.hit + 0.4) }));
    console.log('punches', this.punches.map(p => p.clip + ':' + p.hand + '@' + p.hit.toFixed(2)).join(' '), 'kicks', this.kicks.map(k => k.clip + '@' + k.hit.toFixed(2)).join(' '));
    this.player = new Player(this, me);
    this.ui = new UI(this); this.ui.refresh();
    this.setCount(this.count);
    for (const p of this.people) { const n = NAV[(Math.random() * NAV.length) | 0]; p.pos.set(n.x + rnd(-15, 15) * (Math.abs(n.x) > Math.abs(n.z) ? 1 : 0), 0.15, n.z + rnd(-15, 15) * (Math.abs(n.z) > Math.abs(n.x) ? 1 : 0)); this.world.push(p.pos, 0.3); }
    set(1); document.getElementById('loading').classList.add('hide');
    this.toTitle();
    this.clock = new THREE.Clock(); this.frames = 0; this.ft = 0;
    this.renderer.setAnimationLoop(() => this.frame());
  }
  toTitle() { this.mode = 'title'; this.paused = false; this.ui.show('menu', false); this.ui.show('hud', false); this.ui.show('title', true); this.player.root.visible = false; this.orbit = 0; }
  start() { this.audio.unlock(); this.mode = 'play'; this.paused = false; this.ui.show('title', false); this.ui.show('hud', true); this.player.root.visible = true; this.player.respawn(); this.player.setFirstPerson(this.player.fp); }
  pause(on) { if (this.mode !== 'play') return; this.paused = on; this.ui.show('menu', on); this.ui.refresh(); }
  toggleCam() { this.player.setFirstPerson(!this.player.fp); this.camera.fov = this.player.fp ? 72 : 62; this.camera.updateProjectionMatrix(); this.ui.refresh(); }
  randomType() { return this.types[PEOPLE[(Math.random() * PEOPLE.length) | 0]]; }
  spawnPerson(pos, mood) { const p = new Person(this, this.randomType(), pos, { mood }); this.people.push(p); return p; }
  farSpot() { for (let k = 0; k < 20; k++) { const n = NAV[(Math.random() * NAV.length) | 0]; const p = new THREE.Vector3(n.x, 0.15, n.z); if (!this.player || p.distanceTo(this.player.pos) > 22) return p; } return new THREE.Vector3(LIMIT - 5, 0.15, WALK - 2); }
  setCount(n) {
    this.count = Math.max(0, Math.min(isPhone ? 30 : 40, n)); localStorage.jfCount = this.count;
    const alive = this.people.filter(p => p.alive && !p.down);
    while (alive.length < this.count) alive.push(this.spawnPerson(this.farSpot()));
    while (alive.length > this.count) { const p = alive.pop(); p.remove(); this.people.splice(this.people.indexOf(p), 1); }
  }
  spawnAround(n, mood) {
    const pl = this.player.pos;
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), d = rnd(2.5, 6); const p = new THREE.Vector3(pl.x + Math.cos(a) * d, 0.15, pl.z + Math.sin(a) * d); this.world.push(p, 0.4); const q = this.spawnPerson(p, mood); q.yaw = Math.atan2(pl.x - p.x, pl.z - p.z); if (mood === 'fight') { q.state = 'fight'; } }
  }
  clearBodies() { for (const p of [...this.people]) if (!p.alive || p.down) { p.remove(); this.people.splice(this.people.indexOf(p), 1); } this.fx.clear(); this.setCount(this.count); }
  alarm(pos, victim) { for (const p of this.people) if (p !== victim) p.hear(pos); }
  onDeath(p) { this.kills++; this.ui.el('kills').textContent = this.kills; }
  frame() {
    let dt = Math.min(0.05, this.clock.getDelta());
    this.autoQuality(dt);
    if (this.mode === 'title') {
      this.orbit += dt * 0.05; const c = this.camera; c.position.set(Math.cos(this.orbit) * 24, 7.5, Math.sin(this.orbit) * 24); c.lookAt(0, 1.2, 0);
      this.player.pos.set(0, -50, 0);
      for (const p of this.people) p.update(dt); this.fx.update(dt); this.world.follow(c.position);
      this.audio.listener = c.position; this.renderer.render(this.scene, c); return;
    }
    if (this.paused) { this.renderer.render(this.scene, this.camera); return; }
    this.step(dt);
    this.renderer.render(this.scene, this.camera);
  }
  // test hook: look from somewhere else (freezes the game until look(null))
  look(pos, at) { if (!pos) { this.paused = false; return; } this.paused = true; this.camera.position.copy(pos); this.camera.lookAt(at); this.renderer.render(this.scene, this.camera); }
  // test hook: run the game for some seconds without drawing
  sim(sec, h = 1 / 30) { for (let t = 0; t < sec; t += h) this.step(h); this.renderer.render(this.scene, this.camera); }
  step(dt) {
    if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.08; }
    if (this.slow) dt *= 0.3;
    this.ui.pollKeys();
    this.player.update(dt, this.ui.input);
    for (const p of this.people) p.update(dt);
    // keep the street busy
    this.refillT = (this.refillT || 0) - dt; if (this.refillT < 0) { this.refillT = 3; const alive = this.people.filter(p => p.alive && !p.down).length; if (alive < this.count) this.spawnPerson(this.farSpot()); if (this.people.length > this.count + 25) { const d = this.people.find(p => !p.alive && p.dist2(this.player.pos) > 30 * 30); if (d) { d.remove(); this.people.splice(this.people.indexOf(d), 1); } } }
    this.fx.update(dt); this.ui.update(dt); this.ui.hud(this.player);
    this.world.follow(this.player.pos);
    this.audio.listener = this.camera.position; this.audio.right = new THREE.Vector3(-Math.cos(this.player.yaw), 0, Math.sin(this.player.yaw)).negate();
  }
  autoQuality(dt) {
    this.frames++; this.ft += dt; if (this.ft < 2.5) return;
    const ms = this.ft / this.frames * 1000; this.frames = 0; this.ft = 0;
    if (ms > 26 && this.pr > 0.6) { this.pr = Math.max(0.6, this.pr - 0.15); this.renderer.setPixelRatio(this.pr); }
    else if (ms < 15 && this.pr < this.maxPR) { this.pr = Math.min(this.maxPR, this.pr + 0.1); this.renderer.setPixelRatio(this.pr); }
  }
}
const game = window.game = new Game();
game.load().catch(e => { document.getElementById('loadErr').textContent = 'Something broke while loading: ' + e.message; console.error(e); });
