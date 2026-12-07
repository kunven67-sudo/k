// ================= COOK BURGERS: sound + music =================
const AU = {ctx:null, buf:{}, cur:null, curName:'', ready:false};
function audioInit(){
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
  // louder: everything goes through a limiter so it can be loud without crackling
  AU.comp = C.createDynamicsCompressor(); AU.comp.threshold.value = -14; AU.comp.ratio.value = 6; AU.comp.attack.value = .003; AU.comp.release.value = .2; AU.comp.connect(C.destination);
  AU.master = C.createGain(); AU.master.gain.value = 1.7; AU.master.connect(AU.comp);
  AU.sfxG = C.createGain(); AU.sfxG.connect(AU.master); AU.musG = C.createGain(); AU.musG.connect(AU.master);
  setVolumes();
  // small room reverb for hits
  const len = C.sampleRate * 1.2, ir = C.createBuffer(2, len, C.sampleRate);
  for (let ch=0; ch<2; ch++){ const d = ir.getChannelData(ch); for (let i=0;i<len;i++) d[i] = (Math.random()*2-1) * Math.pow(1 - i/len, 3.2); }
  AU.rev = C.createConvolver(); AU.rev.buffer = ir; AU.revG = C.createGain(); AU.revG.gain.value = .18; AU.rev.connect(AU.revG); AU.revG.connect(AU.sfxG);
  const keys = Object.keys(window.SND || {});
  let left = keys.length;
  keys.forEach(k => { fetch(SND[k]).then(r => r.arrayBuffer()).then(a => C.decodeAudioData(a)).then(b => { AU.buf[k] = b; if (k === AU.want) playMusic(k, true); }).catch(() => {}).finally(() => { if (--left === 0) AU.ready = true; }); });
}
function setVolumes(){ if (!AU.ctx) return; AU.sfxG.gain.value = S.settings.sfx*1.2; AU.musG.gain.value = S.settings.music * .9; }
function sfx(name, vol=1, rate=1, rev=false){
  const b = AU.buf[name]; if (!b || !AU.ctx) return;
  const s = AU.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random()-.5)*.06);
  const g = AU.ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(AU.sfxG); if (rev) g.connect(AU.rev); s.start();
}
function playMusic(name, force){
  AU.want = name;
  if (!AU.ctx || (AU.curName === name && !force)) return;
  const b = AU.buf[name]; if (!b) return;
  const C = AU.ctx, now = C.currentTime;
  if (AU.cur){ const o = AU.cur; o.g.gain.cancelScheduledValues(now); o.g.gain.setValueAtTime(o.g.gain.value, now); o.g.gain.linearRampToValueAtTime(0, now + 1); setTimeout(() => { try { o.s.stop(); } catch(e){} }, 1200); }
  const s = C.createBufferSource(); s.buffer = b; s.loop = true; const g = C.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + 1.2);
  s.connect(g); g.connect(AU.musG); s.start(); AU.cur = {s, g}; AU.curName = name;
}
// little made-in-code sounds
function tone(f, d=.12, type='square', vol=.08, slide=0){ if (!AU.ctx) return; const C = AU.ctx, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, C.currentTime); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f*slide), C.currentTime + d); g.gain.setValueAtTime(vol, C.currentTime); g.gain.exponentialRampToValueAtTime(.0001, C.currentTime + d); o.connect(g); g.connect(AU.sfxG); o.start(); o.stop(C.currentTime + d + .02); }
function coinTick(){ tone(1320, .06, 'square', .035); setTimeout(() => tone(1760, .08, 'square', .03), 50); }
window.__pauseMusic = () => { if (AU.ctx) AU.ctx.suspend(); };
window.__resumeMusic = () => { if (AU.ctx) AU.ctx.resume(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) window.__pauseMusic(); else window.__resumeMusic(); });
// emote music (Take the L): the background music gets quiet while it plays
function playEmoteSound(name, loop){ stopEmoteSound(); const b = AU.buf[name]; if (!b || !AU.ctx) return; const C = AU.ctx; const s = C.createBufferSource(); s.buffer = b; s.loop = !!loop; const g = C.createGain(); g.gain.value = .9; s.connect(g); g.connect(AU.sfxG); s.start(); AU.emo = s;
  AU.musG.gain.setTargetAtTime(S.settings.music*.9*.15, C.currentTime, .15); s.onended = () => { if (AU.emo === s) stopEmoteSound(); }; }
function stopEmoteSound(){ if (!AU.ctx) return; if (AU.emo){ try { AU.emo.stop(); } catch(e){} AU.emo = null; } AU.musG.gain.setTargetAtTime(S.settings.music*.9, AU.ctx.currentTime, .3); }
// sound at a spot in the world: quieter when far from you (other players online)
function sfxAt(name, pos, vol=1, rate=1){ const d = W.pl ? W.pl.pos.distanceTo(pos) : 0; const v = vol * Math.max(0, 1 - d/28); if (v > .03) sfx(name, v, rate); }
