'use strict';
// GRAYZONE main loop
(function () {
  const W = G.world, UI = G.ui, I = G.input;
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d', { alpha: false });
  let cw = 0, ch = 0, scale = 1, bg = null;
  const maxScale = () => Math.min(window.devicePixelRatio || 1, 1.5);
  G.applyQuality = () => {
    const q = G.save.settings.quality;
    scale = q === 'low' ? 0.66 : q === 'high' ? maxScale() : Math.min(scale || 1, maxScale());
    resize();
  };

  // the studio: gray wall, soft dark seam, gray floor, grain + vignette (built once per size)
  // the studio from the clip: flat dark-gray wall, soft dark seam, lighter floor. Built taller than the screen so the camera can rise.
  function buildBg() {
    const top = Math.round(ch * 0.6);
    bg = document.createElement('canvas'); bg.width = cw; bg.height = ch + top; bg.top = top;
    const b = bg.getContext('2d'), H = bg.height;
    const feet = top + ch * 0.8, seam = feet - ch * 0.125;
    b.fillStyle = '#656564'; b.fillRect(0, 0, cw, H);
    let g = b.createLinearGradient(0, seam - ch * 0.05, 0, feet - ch * 0.02);
    g.addColorStop(0, '#656564'); g.addColorStop(0.42, '#535353'); g.addColorStop(0.55, '#545454'); g.addColorStop(0.75, '#656565'); g.addColorStop(1, '#727272');
    b.fillStyle = g; b.fillRect(0, seam - ch * 0.05, cw, feet - seam + ch * 0.03);
    b.fillStyle = '#727272'; b.fillRect(0, feet - ch * 0.02, cw, H);
    g = b.createLinearGradient(0, feet, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.08)');
    b.fillStyle = g; b.fillRect(0, feet, cw, H - feet);
    g = b.createRadialGradient(cw / 2, top + ch * 0.55, ch * 0.45, cw / 2, top + ch * 0.55, Math.hypot(cw, ch) * 0.7);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.14)');
    b.fillStyle = g; b.fillRect(0, 0, cw, H);
    const n = document.createElement('canvas'); n.width = n.height = 256;
    const nc = n.getContext('2d'), id = nc.createImageData(256, 256);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 7; }
    nc.putImageData(id, 0, 0);
    b.fillStyle = b.createPattern(n, 'repeat'); b.fillRect(0, 0, cw, H);
  }
  function resize() {
    cw = Math.max(320, Math.round(innerWidth * scale)); ch = Math.max(180, Math.round(innerHeight * scale));
    canvas.width = cw; canvas.height = ch;
    W.setupCam(cw, ch, scale);
    buildBg();
  }
  window.addEventListener('resize', resize);
  scale = G.save.settings.quality === 'low' ? 0.66 : maxScale();
  resize();

  // auto quality: watch frame time, drop resolution quietly if frames run long
  let ftAvg = 16, goodT = 0, checkT = 0;
  function autoQuality(ms, rdt) {
    if (G.save.settings.quality !== 'auto') return;
    ftAvg = ftAvg * 0.95 + ms * 0.05; checkT += rdt;
    if (checkT < 2) return;
    if (ftAvg > 21 && scale > 0.6) { scale = Math.max(0.6, scale - 0.15); resize(); checkT = 0; goodT = 0; }
    else if (ftAvg < 12) { goodT += rdt; if (goodT > 6 && scale < maxScale()) { scale = Math.min(maxScale(), scale + 0.1); resize(); goodT = 0; checkT = 0; } }
    else goodT = 0;
  }

  let last = performance.now(), fps = 60;
  function frame(now) {
    const ms = now - last; last = now;
    const rdt = Math.min(0.05, Math.max(0.0001, ms / 1000));
    fps = fps * 0.9 + (1000 / Math.max(1, ms)) * 0.1;
    try {
      if (!UI.paused && !G.manual) W.update(rdt);
      W.render(ctx, cw, ch, bg);
      UI.drawHUD(ctx, cw, ch, rdt, fps);
      UI.drawCursor(ctx, cw, ch);
    } catch (e) { console.error(e); G.lastError = e; }
    I.endFrame();
    autoQuality(ms, rdt);
    requestAnimationFrame(frame);
  }
  if (document.fonts && document.fonts.load) { document.fonts.load('40px Bebas'); document.fonts.load('16px InterV'); }
  G.audio.init(); // decode sounds right away (plays once the window gets its first input)
  // test hooks: step the game by hand (1/30 s like the reference clip) and draw right away
  G.stepSim = dt => W.update(dt);
  G.renderNow = () => { W.render(ctx, cw, ch, bg); UI.drawHUD(ctx, cw, ch, 1 / 30, 30); UI.drawCursor(ctx, cw, ch); };
  G.canvas = canvas;
  UI.showMenu();
  requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => G.writeSave());
  setInterval(() => G.writeSave(), 15000);
})();
