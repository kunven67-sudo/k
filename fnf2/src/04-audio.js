// FNF 2 - audio: plays FNF's real music + sounds through WebAudio.
// Songs = instrumental + one track per singer's voice, all started on the same
// audio-clock tick so they stay locked together (the song position comes from the clock).
G.audio = (function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = null; }
  const A = { ctx, ready: !!ctx };
  if (!ctx) return Object.assign(A, { unlock() {}, update() {}, sfx() {}, applyVolumes() {}, music: { play() {}, stop() {}, time: () => G.time * 1000, current: () => null, setVolume() {} }, song: () => null });
  const master = ctx.createGain(); master.connect(ctx.destination);
  const bus = { music: ctx.createGain(), vocals: ctx.createGain(), sfx: ctx.createGain() };
  for (const k in bus) bus[k].connect(master);
  A.bus = bus;
  // the song's instrumental also feeds an analyser (Nene's A-Bot visualizer bars)
  A.analyser = ctx.createAnalyser(); A.analyser.fftSize = 1024; A.analyser.smoothingTimeConstant = 0.5;
  // ...and the menu music feeds one too (Nene's visualizer in the character select)
  A.musicAnalyser = ctx.createAnalyser(); A.musicAnalyser.fftSize = 512; A.musicAnalyser.smoothingTimeConstant = 0.1; bus.music.connect(A.musicAnalyser);
  A.applyVolumes = function () {
    const v = G.settings.vol;
    master.gain.value = v.master; bus.music.gain.value = v.music; bus.vocals.gain.value = v.vocals; bus.sfx.gain.value = v.sfx;
  };
  A.applyVolumes();
  A.unlock = function () { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  // how late the speakers play what the game sends them (ms). Windows (Edge/Chrome) keeps changing the number it
  // reports while a song plays (tiny jumps, sometimes 0 for a moment), and reading it live every frame made the
  // timing on PC move around by itself. Now it is held still: it only takes a new value when the new one stays
  // for 3 seconds (headphones plugged in / out), and a song keeps the value it started with (A.song.lat).
  const rawLat = () => G.clamp(((ctx.outputLatency || 0) + (ctx.baseLatency || 0)) * 1000, 0, 300);
  let lat = null, latNew = null, latNewAt = 0;
  A.latency = function () {
    const r = rawLat(), now = performance.now();
    if (lat == null) { lat = r; return lat; }
    if (Math.abs(r - lat) < 8) { latNew = null; return lat; }
    if (latNew == null || Math.abs(r - latNew) >= 8) { latNew = r; latNewAt = now; }
    else if (now - latNewAt > 3000) { lat = latNew; latNew = null; }
    return lat;
  };

  // ---- every sound goes through its own little volume knob, so a cutscene can be FROZEN (phone pause button:
  // its music, voices + sounds stop where they are and carry on from there on Resume)
  const live = new Set();
  function mkSrc() {
    const s = ctx.createBufferSource(), pg = ctx.createGain(), con = s.connect.bind(s);
    s._pg = pg; s.connect = d => { con(pg); return pg.connect(d); };
    const st = s.start.bind(s);
    s.start = (...a) => { live.add(s); s.addEventListener('ended', () => live.delete(s)); return st(...a); };
    return s;
  }
  // videos (cutscenes) too: every <video> that plays is remembered while it plays
  const media = new Set();
  try {
    const play0 = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { media.add(this); return play0.apply(this, arguments); };
  } catch (e) {}
  // freeze everything playing right now (the song's own tracks are paused by the song); the menu's sounds after it
  // play normally. The music channel is set aside, so the pause menu can use it.
  A.freeze = function () {
    const t = ctx.currentTime, tok = { t, srcs: [], vids: [], music: Object.assign({}, M) };
    for (const s of live) {
      const r = s.playbackRate.value;
      s._pg.gain.cancelScheduledValues(t); s._pg.gain.setValueAtTime(s._pg.gain.value, t); s._pg.gain.linearRampToValueAtTime(0, t + 0.03);
      s.playbackRate.cancelScheduledValues(t); s.playbackRate.setValueAtTime(r, t); s.playbackRate.setValueAtTime(0, t + 0.03);
      tok.srcs.push({ s, r });
    }
    for (const v of media) { if (!v.paused && !v.ended) { try { v.pause(); } catch (e) {} tok.vids.push(v); } else if (v.ended || !v.isConnected && v.paused) media.delete(v); }
    M.src = null; M.gain = null; M.id = null; M.token = null;
    return tok;
  };
  // ...and back on (kill = stop them for good instead: leaving the song)
  A.unfreeze = function (tok, kill) {
    if (!tok || tok.done) return; tok.done = true;
    const t = ctx.currentTime;
    for (const { s, r } of tok.srcs) {
      if (kill) { try { s.stop(); } catch (e) {} continue; }
      s.playbackRate.cancelScheduledValues(t); s.playbackRate.setValueAtTime(r, t);
      s._pg.gain.cancelScheduledValues(t); s._pg.gain.setValueAtTime(0, t); s._pg.gain.linearRampToValueAtTime(1, t + 0.05);
    }
    for (const v of tok.vids) { if (kill) continue; try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
    A.music.stop(kill ? 0 : 0.1);
    if (!kill && tok.music.src) { Object.assign(M, tok.music); M.start += t - tok.t; }   // (its clock skips the paused time)
  };

  // ---- sound effects (path = packed asset path, e.g. "preload/sounds/scrollMenu.ogg")
  A.sfx = function (path, o) {
    o = o || {};
    if (!path.includes('/')) path = SFX[path] || path;
    G.A.audio(path).then(buf => {
      if (!buf) return;
      const src = mkSrc(); src.buffer = buf; if (o.rate) src.playbackRate.value = o.rate;
      const g = ctx.createGain(); g.gain.value = o.vol == null ? 1 : o.vol;
      src.connect(g); g.connect(bus.sfx); src.start();
    });
  };
  // a sound you can stop again (voice lines in cutscenes, loops): -> { stop(fade) }; o = {vol, loop, fadeIn (s), bus}
  A.voice = function (path, o) {
    o = o || {};
    const h = { src: null, g: null, stopped: false, stop(fade) {
      this.stopped = true; if (!this.src) return;
      const t = ctx.currentTime;
      if (fade) { this.g.gain.cancelScheduledValues(t); this.g.gain.setValueAtTime(this.g.gain.value, t); this.g.gain.linearRampToValueAtTime(0.0001, t + fade); try { this.src.stop(t + fade + 0.05); } catch (e) {} }
      else try { this.src.stop(); } catch (e) {}
    } };
    G.A.audio(path).then(buf => {
      if (!buf || h.stopped) return;
      const src = mkSrc(); src.buffer = buf; src.loop = !!o.loop;
      const g = ctx.createGain(), vol = o.vol == null ? 1 : o.vol; g.gain.value = vol;
      if (o.fadeIn) { const t = ctx.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + o.fadeIn); }   // (FlxSound.fadeIn)
      src.connect(g); g.connect(o.bus === 'music' ? bus.music : bus.sfx); src.start(); h.src = src; h.g = g;
    });
    return h;
  };
  // short names used around the game
  const SFX = {
    fav: 'preload/sounds/fav.ogg', unfav: 'preload/sounds/unfav.ogg',
    scroll: 'preload/sounds/scrollMenu.ogg', confirm: 'preload/sounds/confirmMenu.ogg', cancel: 'preload/sounds/cancelMenu.ogg',
    miss1: 'shared/sounds/missnote1.ogg', miss2: 'shared/sounds/missnote2.ogg', miss3: 'shared/sounds/missnote3.ogg',
    intro3: 'shared/sounds/gameplay/countdown/funkin/introTHREE.ogg', intro2: 'shared/sounds/gameplay/countdown/funkin/introTWO.ogg',
    intro1: 'shared/sounds/gameplay/countdown/funkin/introONE.ogg', introGo: 'shared/sounds/gameplay/countdown/funkin/introGO.ogg',
    death: 'shared/sounds/gameplay/gameover/fnf_loss_sfx.ogg', deathPico: 'shared/sounds/gameplay/gameover/fnf_loss_sfx-pico.ogg',
  };
  A.SFX = SFX;
  A.preload = list => Promise.all(list.map(p => G.A.audio(SFX[p] || p)));

  // ---- one looping/one-shot music track (menus, pause, game over)
  const M = { src: null, gain: null, id: null, bpm: 102, start: 0, dur: 0, loop: true, vol: 1 };
  A.music = {
    play(path, o) {
      o = o || {};
      if (M.id === path && M.src && !o.restart) { if (o.vol != null) this.setVolume(o.vol, 0.3); return; }
      this.stop(o.fadeOutOld || 0);
      M.id = path; M.bpm = o.bpm || 102; M.loop = o.loop !== false; M.vol = o.vol == null ? 1 : o.vol;
      const token = M.token = {};
      // clip: only the offset..end part is kept decoded (freeplay previews), it loops on its own
      const clip = o.clip && o.end > (o.offset || 0) + 1;
      (clip ? G.A.audioClip(path, o.offset || 0, o.end) : G.A.audio(path)).then(buf => {
        if (!buf || M.token !== token) return;
        if (clip) {
          const src = mkSrc(); src.buffer = buf; src.loop = M.loop;
          const g = ctx.createGain(); src.connect(g); g.connect(bus.music);
          const t = ctx.currentTime, off = o.offset || 0;
          if (o.fadeIn) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(M.vol, t + o.fadeIn); } else g.gain.value = M.vol;
          src.start(t, 0); M.src = src; M.gain = g; M.start = t - off; M.lat = A.latency(); M.dur = off + buf.duration;
          M.loopA = off; M.loopB = off + buf.duration;
          return;
        }
        const src = mkSrc(); src.buffer = buf; src.loop = M.loop;
        const g = ctx.createGain(); src.connect(g); g.connect(bus.music);
        const t = ctx.currentTime;
        if (o.fadeIn) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(M.vol, t + o.fadeIn); } else g.gain.value = M.vol;
        // offset/end in seconds: start partway in, and loop only that part (freeplay song previews)
        // randomStart: start somewhere in the first part but still loop the whole track (pause music)
        const off = o.randomStart ? Math.random() * buf.duration * o.randomStart : Math.max(0, Math.min(buf.duration - 0.05, o.offset || 0));
        const end = o.end && o.end > off + 1 ? Math.min(o.end, buf.duration) : 0;
        if (M.loop && !o.randomStart && (off || end)) { src.loopStart = off; src.loopEnd = end || buf.duration; }
        if (o.onEnd) src.onended = () => { if (M.src === src) { M.src = null; M.id = null; o.onEnd(); } };
        src.start(t, off); M.src = src; M.gain = g; M.start = t - off; M.lat = A.latency(); M.dur = buf.duration;
        M.loopA = M.loop && !o.randomStart ? off : 0; M.loopB = M.loop ? (end || buf.duration) : buf.duration;
      });
    },
    stop(fade) {
      M.token = null;
      if (!M.src) { M.id = null; return; }
      const s = M.src, g = M.gain, t = ctx.currentTime;
      if (fade) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + fade); s.stop(t + fade + 0.05); }
      else try { s.stop(); } catch (e) {}
      M.src = null; M.id = null;
    },
    setVolume(v, fade) { M.vol = v; if (!M.gain) return; const t = ctx.currentTime; M.gain.gain.cancelScheduledValues(t); M.gain.gain.setValueAtTime(M.gain.gain.value, t); M.gain.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + (fade || 0.01)); },
    current() { return M.src ? { id: M.id, bpm: M.bpm } : null; },
    // playback speed (pitch goes with it, like FlxSound.pitch)
    setRate(r, fade) { if (!M.src) return; const p = M.src.playbackRate, t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(r, t + (fade || 0.01)); },
    duration() { return M.dur || 0; },
    time() {
      if (!M.src) return 0; let t = (ctx.currentTime - M.start) * 1000 - (M.lat != null ? M.lat : A.latency()); if (t < 0) return 0;
      if (M.loop && M.dur) { const a = (M.loopA || 0) * 1000, b = (M.loopB || M.dur) * 1000; if (t >= b) t = a + (t - b) % (b - a); }
      return t;
    },  // never wrap the first few ms of latency to the end of the loop
  };

  // ---- songs: {inst, voices:[{path, who:'p'|'o'}]} -> handle
  A.song = async function (def) {
    G.A.pinSong([def.inst].concat((def.voices || []).map(v => v.path)));
    const inst = await G.A.audio(def.inst);
    const vbufs = await Promise.all((def.voices || []).map(v => G.A.audio(v.path)));
    const tracks = [];
    if (inst) tracks.push({ buf: inst, who: 'inst', vol: 1, bus: bus.music });
    (def.voices || []).forEach((v, i) => { if (vbufs[i]) tracks.push({ buf: vbufs[i], who: v.who, vol: 1, bus: bus.vocals }); });
    const length = inst ? inst.duration * 1000 : Math.max(0, ...vbufs.filter(Boolean).map(b => b.duration * 1000));
    const H = {
      length, rate: def.rate || 1, paused: true, ended: false, pos: 0, t0: 0,
      _play(posMs) {
        this._stopNodes();
        const now = ctx.currentTime;
        // t0 = audio-clock time of song position 0
        this.t0 = now - posMs / 1000 / this.rate;
        this.lat = A.latency();                                                  // held for the whole song (see A.latency)
        for (const tr of tracks) {
          const g = ctx.createGain(); g.gain.value = tr.vol; g.connect(tr.bus);
          if (tr.who === 'inst') g.connect(A.analyser);
          const s = mkSrc(); s.buffer = tr.buf; s.playbackRate.value = this.rate; s.connect(g);
          if (posMs >= 0) s.start(now, posMs / 1000); else s.start(now - posMs / 1000 / this.rate, 0);
          tr.src = s; tr.gain = g;
        }
        this.paused = false; A.songPlaying = true; this._raw = null; this._out = null;
      },
      _stopNodes() { A.songPlaying = false; for (const tr of tracks) { if (tr.src) { try { tr.src.stop(); } catch (e) {} tr.src.disconnect(); tr.src = null; } } },
      play(posMs) { this.ended = false; this._play(posMs || 0); },
      // the audio clock moves in little jumps (bigger ones on some PCs), so between jumps the song keeps going
      // on the normal clock: notes scroll smoothly instead of stuttering
      time() {
        if (this.paused) return this.pos;
        const raw = (ctx.currentTime - this.t0) * 1000 * this.rate - this.lat, now = performance.now();
        if (raw !== this._raw) { this._raw = raw; this._rawAt = now; }
        let t = this._raw + (now - this._rawAt) * this.rate;
        if (t > raw + 40) t = raw + 40;                                          // never far ahead of the music
        if (this._out != null && t < this._out && this._out - t < 40) t = this._out;   // never a tiny step backwards
        this._out = t;
        if (t >= this.length && !this.ended) this.ended = true;
        return t;
      },
      pause() { if (this.paused) return; this.pos = this.time() + this.lat; this._stopNodes(); this.paused = true; },
      resume() { if (!this.paused) return; this._play(this.pos); },
      seek(ms) { if (this.paused) this.pos = ms; else this._play(ms); },
      stop() { this._stopNodes(); this.paused = true; },
      // FNF: player vocals mute on a miss, come back on the next hit
      setVolume(who, v) {
        // (only when it really changes: it used to add volume changes to the audio on every single note hit)
        for (const tr of tracks) if (tr.who === who && tr.vol !== v) { tr.vol = v; if (tr.gain) { const t = ctx.currentTime; tr.gain.gain.cancelScheduledValues(t); tr.gain.gain.setValueAtTime(tr.gain.gain.value, t); tr.gain.gain.linearRampToValueAtTime(v, t + 0.01); } }
      },
      hasVoices: tracks.some(t => t.who !== 'inst'),
    };
    return H;
  };
  A.update = function () {};
  // resume the context on the first gesture (mobile browsers start it suspended)
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, () => A.unlock(), { passive: true });
  return A;
})();
G.sfx = function (name, o) { try { if (G.audio) G.audio.sfx(name, o); } catch (e) { console.warn(e); } };
