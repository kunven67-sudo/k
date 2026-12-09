// Sound: Web Audio, loaded mp3s, groups picked at random, volume falls off with distance.
const GROUPS = {
  punch: 37, crunch: 10, bone: 4, wet: 6, pain: 6, death: [1, 2, 4, 5, 6, 9], scream: 14, glass: 3, metal: 2, swish: 3,
};
export class Audio {
  constructor() { this.ctx = null; this.buf = {}; this.on = true; this.vol = 1; this.listener = null; this.loops = []; }
  async load(base, onProgress) {
    const list = [];
    for (const [g, n] of Object.entries(GROUPS)) {
      const ids = Array.isArray(n) ? n : Array.from({ length: n }, (_, i) => i + 1);
      for (const i of ids) list.push([g, g === 'glass' || g === 'metal' || g === 'hit' ? `${g}_0${i}` : `${g}_${i}`]);
    }
    list.push(['crowd', 'crowd'], ['wind', 'wind_loop'], ['siren', 'siren']);
    this.raw = {};
    let done = 0;
    await Promise.all(list.map(async ([g, f]) => {
      try { const r = await fetch(`${base}snd/${f}.mp3`); this.raw[f] = [g, await r.arrayBuffer()]; } catch (e) { }
      onProgress && onProgress(++done / list.length);
    }));
  }
  // must run after a tap (phones block sound before that)
  async unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    this.master.disconnect(); this.master.connect(comp); comp.connect(this.ctx.destination);
    await Promise.all(Object.entries(this.raw).map(async ([f, [g, ab]]) => {
      try { const b = await this.ctx.decodeAudioData(ab.slice(0)); (this.buf[g] = this.buf[g] || []).push(b); this.buf[f] = [b]; } catch (e) { }
    }));
    this.master.gain.value = this.on ? this.vol : 0;
    this.startLoop('crowd', 0.12); this.startLoop('wind', 0.08);
  }
  setOn(v) { this.on = v; if (this.master) this.master.gain.value = v ? this.vol : 0; }
  startLoop(name, v) {
    const b = this.buf[name]; if (!b) return;
    const s = this.ctx.createBufferSource(); s.buffer = b[0]; s.loop = true; const g = this.ctx.createGain(); g.gain.value = v;
    s.connect(g); g.connect(this.master); s.start(); this.loops.push(s);
  }
  // pos: THREE.Vector3 or null (no falloff). opts: {vol, rate, dist}
  play(name, pos, vol = 1, rate = 1) {
    if (!this.ctx || !this.on) return null;
    const list = this.buf[name]; if (!list || !list.length) return null;
    let v = vol;
    if (pos && this.listener) { const d = pos.distanceTo(this.listener); v *= 1 / (1 + d * d * 0.012); if (v < 0.01) return null; }
    const s = this.ctx.createBufferSource(); s.buffer = list[(Math.random() * list.length) | 0];
    s.playbackRate.value = rate * (0.92 + Math.random() * 0.16);
    const g = this.ctx.createGain(); g.gain.value = v;
    let out = g;
    if (pos && this.listener && this.ctx.createStereoPanner && this.right) {
      const p = this.ctx.createStereoPanner(); const d = pos.clone().sub(this.listener); d.y = 0; const l = d.length();
      p.pan.value = l > 0.3 ? Math.max(-0.8, Math.min(0.8, d.dot(this.right) / l)) : 0; g.connect(p); out = p;
    }
    s.connect(g); out.connect(this.master); s.start();
    return s;
  }
}
