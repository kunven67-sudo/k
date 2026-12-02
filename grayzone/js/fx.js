'use strict';
// GRAYZONE effects: blood, decals, mist, flash, light streaks, sparks, smoke, shells, shake.
(function () {
  const { rand, clamp, lerp, pick } = G;
  const FX = G.fx = {
    drops: [], mists: [], sparks: [], smokes: [], shells: [], streaks: [], flashes: [], rings: [], texts: [], pools: [], spurts: [], muzz: [], trails: [], shards: [], dots: [], mags: [],
    trauma: 0, hitstop: 0, darken: 0,
  };
  // ---- floor decal layer (blood that stays) ----
  const DX0 = -1400, DW = 2800, DY0 = -10, DH = 34, DPX = 2;
  FX.decal = document.createElement('canvas');
  FX.decal.width = DW * DPX; FX.decal.height = DH * DPX;
  const dctx = FX.decal.getContext('2d');
  FX.clearDecals = () => { dctx.clearRect(0, 0, FX.decal.width, FX.decal.height); FX.pools = []; };
  const BLOODS = ['#7a0606', '#8e0a0a', '#a10d0d', '#6a0505', '#930c0c'];
  FX.stamp = (x, d, r, alpha = 0.85, color) => {
    const px = (x - DX0) * DPX, py = (d - DY0) * DPX; if (px < -50 || px > FX.decal.width + 50) return;
    dctx.globalAlpha = alpha; dctx.fillStyle = color || pick(BLOODS);
    const n = r > 5 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const rr = r * rand(0.55, 1) * DPX, ox = (i ? rand(-r, r) : 0) * DPX * 0.8, oy = (i ? rand(-r, r) : 0) * DPX * 0.12;
      dctx.beginPath(); dctx.ellipse(px + ox, py + oy, rr, Math.max(0.8, rr * 0.26), 0, 0, G.TAU); dctx.fill();
    }
    dctx.globalAlpha = 1;
  };
  FX.smear = (x0, x1, d, alpha = 0.5) => { const n = Math.ceil(Math.abs(x1 - x0) / 4); for (let i = 0; i <= n; i++) FX.stamp(lerp(x0, x1, i / Math.max(1, n)), d + rand(-0.6, 0.6), rand(1.5, 3.5), alpha * rand(0.5, 1)); };
  FX.drawDecals = ctx => { ctx.drawImage(FX.decal, DX0, DY0, DW, DH); };
  FX.pool = (x, max, dz = 0) => { FX.pools.push({ x, d: dz + rand(1, 5), r: 2, max: max * G.save.settings.blood, t: 0 }); };

  // ---- sprites ----
  const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  FX.mistSprite = mk(128, 128, (c, w) => {
    for (let i = 0; i < 9; i++) {
      const x = w / 2 + rand(-20, 20), y = w / 2 + rand(-20, 20), r = rand(22, 44);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(190,20,20,0.55)'); g.addColorStop(0.6, 'rgba(170,15,15,0.22)'); g.addColorStop(1, 'rgba(160,10,10,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, w);
    }
  });
  FX.smokeSprite = mk(96, 96, (c, w) => {
    for (let i = 0; i < 7; i++) {
      const x = w / 2 + rand(-14, 14), y = w / 2 + rand(-14, 14), r = rand(18, 34);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(190,190,188,0.3)'); g.addColorStop(1, 'rgba(190,190,188,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, w);
    }
  });
  FX.shadowSprite = mk(128, 32, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(0.5, 'rgba(0,0,0,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.setTransform(1, 0, 0, h / w, 0, 0); c.fillStyle = g; c.fillRect(0, 0, w, w);
  });

  FX.beamSprite = mk(8, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,236,196,0)'); g.addColorStop(0.3, 'rgba(255,236,196,0.10)'); g.addColorStop(0.44, 'rgba(255,240,210,0.38)');
    g.addColorStop(0.5, 'rgba(255,250,236,0.95)'); g.addColorStop(0.56, 'rgba(255,240,210,0.38)'); g.addColorStop(0.7, 'rgba(255,236,196,0.10)'); g.addColorStop(1, 'rgba(255,236,196,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  // ---- spawners ----
  const bloodMul = () => G.save.settings.blood;
  FX.blood = (x, y, dirx, diry, n, speed = 420, spread = 0.7) => {
    n = Math.round(n * bloodMul());
    const base = Math.atan2(diry, dirx);
    for (let i = 0; i < n; i++) {
      if (FX.drops.length > 900) FX.drops.shift();
      const a = base + rand(-spread, spread), v = speed * rand(0.25, 1.15);
      FX.drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rand(0, 120), r: rand(1.1, 3.1), d: rand(-1, 18), life: 3 });
    }
  };
  FX.bloodDrop = (x, y, n) => FX.blood(x, y, 0, -1, n, 120, 1.4);
  FX.mist = (x, y, dirx, diry, size = 1, n = 4) => {
    for (let i = 0; i < n; i++) {
      const sp = rand(40, 260) * size;
      FX.mists.push({ x: x + rand(-6, 6), y: y + rand(-10, 6), vx: dirx * sp * 0.5 + rand(-15, 15), vy: diry * sp * 0.3 + rand(-30, 0), r: rand(10, 17) * size, gr: rand(12, 24) * size, t: 0, life: rand(0.38, 0.62) * (0.8 + size * 0.2), a: rand(0.28, 0.42), tall: 1.45 });
    }
  };
  // red burst out of the back (point blank / sniper exit wound)
  FX.shardBurst = (x, y, dirx, diry, power = 1) => {
    const base = Math.atan2(diry, dirx), n = Math.round(9 * power * G.save.settings.blood);
    for (let i = 0; i < n; i++) { const a = base + rand(-1.1, 1.1) - (Math.random() < 0.5 ? 0.6 : 0) * Math.sign(Math.cos(base) || 1) * 0; const v = rand(160, 460) * power;
      FX.shards.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rand(60, 260), len: rand(8, 20) * power, w: rand(1.6, 3.4), t: 0, life: rand(0.14, 0.26) }); }
  };
  FX.bigMist = (x, y, dirx, power = 1) => {
    for (let i = 0; i < 6; i++) FX.mists.push({ x: x + dirx * rand(4, 22) + rand(-6, 6), y: y + rand(-16, 10), vx: dirx * rand(10, 45), vy: rand(-22, -4), r: rand(13, 20) * power, gr: rand(14, 24) * power, t: 0, life: rand(0.62, 0.86), a: rand(0.36, 0.5), tall: 1.55 });
  };
  FX.burst = (x, y, dirx, diry, power = 1) => {
    FX.shardBurst(x, y, dirx, diry, power);
    if (power >= 0.75) FX.bigMist(x, y, Math.sign(dirx) || 1, power); else FX.mist(x, y, dirx, diry, 0.8 * power, Math.round(5 * power));
    FX.blood(x, y, dirx, diry, 34 * power, 700 * power, 0.55);
    FX.blood(x, y, dirx, diry - 0.4, 12 * power, 350, 1.1);
  };
  FX.spurt = (pt, dur = 1.6, dir = -1) => FX.spurts.push({ pt, t: 0, dur, acc: 0, dir });
  FX.spark = (x, y, dir = 1, n = 6, color = '#ffd21f') => {
    for (let i = 0; i < n; i++) {
      const a = (dir > 0 ? 0 : Math.PI) + rand(-1.25, 1.25) - 0.25;
      FX.sparks.push({ x, y, a, len: rand(8, 17), d0: rand(3, 7), t: 0, life: rand(0.09, 0.16), color, w: rand(1.6, 2.6) });
    }
    if (color === '#ffd21f') for (let i = 0; i < 3; i++) { const a = (dir > 0 ? 0 : Math.PI) + rand(-1.2, 0.6); const v = rand(90, 220); FX.dots.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: rand(1.2, 2.2), t: 0, life: rand(0.18, 0.3) }); }
    FX.flashes.push({ x, y, t: 0, life: 0.05, r: 12, power: 0.4, small: true, color: '255,240,190' });
  };
  FX.smoke = (x, y, vx, vy, n = 3, size = 1) => { for (let i = 0; i < n; i++) FX.smokes.push({ x, y, vx: vx * rand(0.3, 1) + rand(-20, 20), vy: vy * rand(0.3, 1) + rand(-30, 0), r: rand(8, 16) * size, gr: rand(30, 60) * size, t: 0, life: rand(0.6, 1.2), a: rand(0.35, 0.6) }); };
  FX.shell = (x, y, dir, big) => { FX.shells.push({ x, y, vx: -dir * rand(60, 160), vy: rand(-320, -200), rot: 0, vr: rand(-30, 30), big, t: 0, bounced: 0 }); if (FX.shells.length > 60) FX.shells.shift(); };
  FX.streak = (x0, y0, x1, y1, power = 1) => {
    FX.streaks.push({ x0, y0, x1, y1, t: 0, life: 0.13, power });
    // the beam leaves a light gray wavy smoke trail that hangs ~1.3 s (frames 67-80 of the clip)
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.ceil(L / 14)), pts = [];
    const nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1);
    let w = 0; for (let i = 0; i <= n; i++) { w += rand(-0.9, 0.9); w *= 0.8; const t = i / n; pts.push({ x: x0 + (x1 - x0) * t + nx * w, y: y0 + (y1 - y0) * t + ny * w, ph: rand(0, 6) }); }
    FX.trails.push({ pts, t: 0, life: 1.35, delay: 0.07 });
  };
  FX.tracer = (x0, y0, x1, y1, enemy) => FX.streaks.push({ x0, y0, x1, y1, t: 0, life: 0.07, power: 0.18, tracer: true, enemy });
  FX.bigFlash = (x, y, power = 1) => { FX.flashes.push({ x, y, t: 0, life: 0.1, r: 135 * (0.8 + power * 0.2), power, big: true, color: '255,246,214' }); FX.darken = Math.max(FX.darken, 0.8 * Math.min(1, 0.7 + power * 0.3)); FX.darkHold = 0.035; };
  FX.muzzle = (x, y, a, size = 1) => { FX.muzz.push({ x, y, a, t: 0, life: 0.05, size }); FX.flashes.push({ x, y, t: 0, life: 0.06, r: 60 * size, power: 0.55, small: true, color: '255,232,170' }); };
  FX.ring = (x, y, r1, life = 0.35) => FX.rings.push({ x, y, r1, t: 0, life });
  FX.text = (x, y, s, color = '#111', size = 15) => FX.texts.push({ x, y, s, color, size, t: 0, life: 0.9 });
  FX.mag = (x, y, vx, vy) => { const m = { x, y, vx, vy, rot: 0, vr: 0, t: 0, flying: true, px: x, py: y }; FX.mags.push(m); return m; };
  FX.magBounce = m => { m.flying = false; m.vx = -Math.sign(m.vx || 1) * 90; m.vy = -430; m.vr = 14; };
  FX.shake = amt => { FX.trauma = clamp(FX.trauma + amt * G.save.settings.shake, 0, 1); };
  FX.stop = sec => { FX.hitstop = Math.max(FX.hitstop, sec); };
  FX.reset = () => { for (const k of ['drops', 'mists', 'sparks', 'smokes', 'shells', 'streaks', 'flashes', 'rings', 'texts', 'pools', 'spurts', 'muzz', 'trails', 'shards', 'dots', 'mags']) FX[k] = []; FX.trauma = 0; FX.hitstop = 0; FX.darken = 0; };

  // ---- update ----
  FX.update = (dt, rdt) => {
    const g = 1900;
    for (let i = FX.drops.length - 1; i >= 0; i--) {
      const p = FX.drops[i]; p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y >= -0.5 + p.d * 0.05 && p.vy > 0) { FX.stamp(p.x, p.d, p.r * rand(1.2, 2.4), 0.8); if (Math.random() < 0.25) FX.stamp(p.x + p.vx * 0.02, p.d, p.r, 0.6); FX.drops.splice(i, 1); }
    }
    for (let i = FX.mists.length - 1; i >= 0; i--) { const m = FX.mists[i]; m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= Math.pow(0.04, dt); m.vy = m.vy * Math.pow(0.1, dt) + 25 * dt; m.r += m.gr * dt; if (m.t > m.life) FX.mists.splice(i, 1); }
    for (let i = FX.smokes.length - 1; i >= 0; i--) { const m = FX.smokes[i]; m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= Math.pow(0.1, dt); m.vy = m.vy * Math.pow(0.2, dt) - 20 * dt; m.r += m.gr * dt; if (m.t > m.life) FX.smokes.splice(i, 1); }
    for (const arr of [FX.sparks, FX.streaks, FX.rings, FX.texts, FX.muzz]) for (let i = arr.length - 1; i >= 0; i--) { arr[i].t += dt; if (arr[i].t > arr[i].life) arr.splice(i, 1); }
    for (let i = FX.flashes.length - 1; i >= 0; i--) { FX.flashes[i].t += rdt; if (FX.flashes[i].t > FX.flashes[i].life) FX.flashes.splice(i, 1); }
    if (FX.darkHold > 0) FX.darkHold -= rdt; else FX.darken = Math.max(0, FX.darken - rdt * 8);
    for (let i = FX.trails.length - 1; i >= 0; i--) { const tr = FX.trails[i]; tr.t += rdt; for (const p of tr.pts) p.y -= rdt * 4; if (tr.t > tr.life + tr.delay) FX.trails.splice(i, 1); }
    for (let i = FX.shards.length - 1; i >= 0; i--) { const s = FX.shards[i]; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt; if (s.t > s.life) FX.shards.splice(i, 1); }
    for (let i = FX.mags.length - 1; i >= 0; i--) {
      const m = FX.mags[i]; m.t += dt; m.px = m.x; m.py = m.y;
      if (!m.flying) m.vy += 900 * dt;
      m.x += m.vx * dt; m.y += m.vy * dt; m.rot += m.vr * dt;
      if (m.y > -2 && !m.flying) { m.y = -2; m.vy *= -0.3; m.vx *= 0.5; m.vr *= 0.5; if (Math.abs(m.vy) < 30) { m.vy = 0; m.vx = 0; m.vr = 0; } }
      if (m.t > 8) FX.mags.splice(i, 1);
    }
    for (let i = FX.dots.length - 1; i >= 0; i--) { const s = FX.dots[i]; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; if (s.t > s.life) FX.dots.splice(i, 1); }
    for (let i = FX.shells.length - 1; i >= 0; i--) {
      const s = FX.shells[i]; s.t += dt;
      if (s.vy !== 0 || s.y < -1) { s.vy += g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt; }
      if (s.y > -1) { s.y = -1; if (Math.abs(s.vy) > 80 && s.bounced < 3) { s.vy *= -0.4; s.vx *= 0.6; s.vr *= 0.5; s.bounced++; G.audio.play(s.bounced === 1 ? 'shell' : 'shell2', { vol: 0.25, rate: rand(0.9, 1.3) }); } else { s.vy = 0; s.vx *= 0.85; s.vr = 0; } }
      if (s.t > 10) FX.shells.splice(i, 1);
    }
    for (let i = FX.spurts.length - 1; i >= 0; i--) {
      const s = FX.spurts[i]; s.t += dt; s.acc += dt;
      const pulse = 0.5 + 0.5 * Math.sin(s.t * 14);
      while (s.acc > 0.025) { s.acc -= 0.025; const k = (1 - s.t / s.dur) * pulse; if (k > 0.1) FX.blood(s.pt.x, s.pt.y, rand(-0.4, 0.4), -1, 2, 300 * k, 0.35); }
      if (s.t > s.dur) FX.spurts.splice(i, 1);
    }
    for (let i = FX.pools.length - 1; i >= 0; i--) {
      const p = FX.pools[i]; p.t += dt;
      if (p.r < p.max) { p.r += dt * 4; FX.stamp(p.x + rand(-p.r * 0.3, p.r * 0.3), p.d, p.r * 0.5, 0.05, '#6e0606'); } else FX.pools.splice(i, 1);
    }
    FX.trauma = Math.max(0, FX.trauma - rdt * 1.7);
  };

  // ---- draw (world space) ----
  FX.drawUnder = ctx => {
    // shells on floor & mist behind bodies
    for (const s of FX.shells) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.fillStyle = '#b8902e'; ctx.fillRect(-2.2 * (s.big ? 1.5 : 1), -0.9, 4.4 * (s.big ? 1.5 : 1), 1.8); ctx.restore();
    }
  };
  FX.drawOver = (ctx, quality) => {
    ctx.strokeStyle = '#8e0a0a'; ctx.lineCap = 'round';
    for (const p of FX.drops) { ctx.lineWidth = p.r * 0.75; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.007, p.y - p.vy * 0.007); ctx.stroke(); }
    for (const m of FX.smokes) { ctx.globalAlpha = m.a * (1 - m.t / m.life); ctx.drawImage(FX.smokeSprite, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2); }
    for (const m of FX.mists) { const k = m.t / m.life, t = m.tall || 1; ctx.globalAlpha = m.a * (1 - k * k); ctx.drawImage(FX.mistSprite, m.x - m.r, m.y - m.r * t, m.r * 2, m.r * 2 * t); }
    ctx.globalAlpha = 1;
    for (const s of FX.shards) { // sharp red splash shards with a dark edge
      const k = s.t / s.life, sp = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / sp, uy = s.vy / sp, L = s.len * (1 - k * 0.5), w = s.w * (1 - k * 0.4);
      ctx.fillStyle = '#5c0404'; ctx.beginPath(); ctx.moveTo(s.x + ux * L * 0.5, s.y + uy * L * 0.5); ctx.lineTo(s.x - ux * L * 0.5 - uy * (w + 0.6), s.y - uy * L * 0.5 + ux * (w + 0.6)); ctx.lineTo(s.x - ux * L * 0.5 + uy * (w + 0.6), s.y - uy * L * 0.5 - ux * (w + 0.6)); ctx.fill();
      ctx.fillStyle = '#b3120f'; ctx.beginPath(); ctx.moveTo(s.x + ux * L * 0.45, s.y + uy * L * 0.45); ctx.lineTo(s.x - ux * L * 0.4 - uy * w, s.y - uy * L * 0.4 + ux * w); ctx.lineTo(s.x - ux * L * 0.4 + uy * w, s.y - uy * L * 0.4 - ux * w); ctx.fill();
    }
    for (const m of FX.mags) {
      const sp = Math.hypot(m.vx, m.vy);
      if (m.flying && sp > 350) { ctx.strokeStyle = 'rgba(28,29,25,0.85)'; ctx.lineWidth = 3.2; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(m.x - m.vx * 0.05, m.y - m.vy * 0.05); ctx.lineTo(m.x, m.y); ctx.stroke(); }
      else { ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.rot); ctx.fillStyle = '#1e1f1b'; ctx.fillRect(-2.2, -3.4, 4.4, 6.8); ctx.fillStyle = '#3a3c34'; ctx.fillRect(-2.2, -3.4, 4.4, 1.2); ctx.restore(); }
    }
    for (const d of FX.dots) { ctx.globalAlpha = 1 - d.t / d.life; ctx.fillStyle = '#ffd21f'; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 1.3, d.r, 0, 0, G.TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const r of FX.rings) {
      const k = r.t / r.life; ctx.strokeStyle = `rgba(240,240,240,${0.7 * (1 - k)})`; ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r1 * G.easeOut(k), r.r1 * 0.18 * G.easeOut(k), 0, 0, G.TAU); ctx.stroke();
    }
    ctx.lineCap = 'round';
    for (const s of FX.sparks) {
      const k = s.t / s.life, d = s.d0 + 24 * G.easeOut(k), l = s.len * (1 - k * 0.6);
      ctx.strokeStyle = s.color; ctx.lineWidth = s.w * (1 - k * 0.5); ctx.globalAlpha = 1 - k * 0.4;
      const c = Math.cos(s.a), sn = Math.sin(s.a);
      ctx.beginPath(); ctx.moveTo(s.x + c * d, s.y + sn * d); ctx.lineTo(s.x + c * (d + l), s.y + sn * (d + l)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const m of FX.muzz) {
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a); ctx.fillStyle = '#fff6d8';
      const L = 26 * m.size * (1 - m.t / m.life * 0.5);
      ctx.beginPath(); ctx.moveTo(0, -3 * m.size); ctx.lineTo(L, 0); ctx.lineTo(0, 3 * m.size); ctx.lineTo(L * 0.3, -9 * m.size); ctx.lineTo(L * 0.35, 9 * m.size); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    for (const t of FX.texts) {
      const k = t.t / t.life; ctx.globalAlpha = 1 - k * k; ctx.fillStyle = t.color; ctx.font = `${t.size}px Bebas, Impact, sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(t.s, t.x, t.y - 30 * G.easeOut(k));
    }
    ctx.globalAlpha = 1;
  };
  // light: darkening + glows + beams, drawn after the world (still world space)
  FX.drawTrails = ctx => { // light gray wavy smoke trail left by the sniper beam
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const tr of FX.trails) {
      if (tr.t < tr.delay) continue;
      const k = (tr.t - tr.delay) / tr.life, a = 0.55 * (1 - k) * Math.min(1, (tr.t - tr.delay) / 0.05);
      ctx.strokeStyle = `rgba(178,178,176,${a})`; ctx.lineWidth = 2.6 + k * 2.2;
      ctx.beginPath(); tr.pts.forEach((p, i) => { const wob = Math.sin(p.ph + tr.t * 3) * k * 2.5; i ? ctx.lineTo(p.x, p.y + wob) : ctx.moveTo(p.x, p.y + wob); }); ctx.stroke();
      ctx.strokeStyle = `rgba(205,205,203,${a * 0.7})`; ctx.lineWidth = 1.1;
      ctx.beginPath(); tr.pts.forEach((p, i) => { const wob = Math.sin(p.ph + tr.t * 3) * k * 2.5; i ? ctx.lineTo(p.x, p.y + wob - 0.6) : ctx.moveTo(p.x, p.y + wob - 0.6); }); ctx.stroke();
    }
  };
  // the clip's shot light: cream glow BEHIND the characters (he stays solid black in it) ...
  FX.drawGlow = (ctx, view) => {
    ctx.globalCompositeOperation = 'lighter';
    for (const f of FX.flashes) {
      if (!f.big) continue;
      const k = f.t / f.life, a = Math.pow(1 - k, 1.4), r = f.r;
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, `rgba(${f.color},${0.78 * a})`); g.addColorStop(0.22, `rgba(${f.color},${0.55 * a})`);
      g.addColorStop(0.55, `rgba(${f.color},${0.22 * a})`); g.addColorStop(1, `rgba(${f.color},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, G.TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };
  // ... and the room going dark AWAY from the muzzle (drawn over everything, clear around the flash)
  FX.drawDark = (ctx, view) => {
    if (FX.darken <= 0.01) return;
    const big = FX.flashes.find(f => f.big);
    if (big) {
      const g = ctx.createRadialGradient(big.x, big.y, big.r * 0.35, big.x, big.y, big.r * 1.9);
      g.addColorStop(0, 'rgba(8,8,10,0)'); g.addColorStop(1, `rgba(8,8,10,${FX.darken})`);
      ctx.fillStyle = g;
    } else ctx.fillStyle = `rgba(8,8,10,${FX.darken})`;
    ctx.fillRect(view.x0, view.y0, view.w, view.h);
  };
  FX.drawLight = (ctx, view) => {
    FX.drawDark(ctx, view);
    ctx.globalCompositeOperation = 'lighter';
    for (const s of FX.streaks) {
      const k = s.t / s.life;
      if (s.tracer) {
        ctx.strokeStyle = s.enemy ? `rgba(255,190,140,${0.8 * (1 - k)})` : `rgba(255,240,200,${0.85 * (1 - k)})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(lerp(s.x0, s.x1, k * 0.6), lerp(s.y0, s.y1, k * 0.6)); ctx.lineTo(s.x1, s.y1); ctx.stroke(); continue;
      }
      const a = (1 - k) * (1 - k), w = (1 - k * 0.7) * s.power;
      const ang = Math.atan2(s.y1 - s.y0, s.x1 - s.x0), len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
      ctx.save(); ctx.translate(s.x0, s.y0); ctx.rotate(ang);
      ctx.globalAlpha = a; ctx.drawImage(FX.beamSprite, 0, -6 * w, len, 12 * w);
      ctx.globalAlpha = 1; ctx.restore();
      ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(255,255,250,${a})`; ctx.lineWidth = 1.5 * w; ctx.beginPath(); ctx.moveTo(s.x0, s.y0); ctx.lineTo(s.x1, s.y1); ctx.stroke();
    }
    for (const f of FX.flashes) {
      if (f.big) { // hot white core right at the muzzle (on top of everything)
        const k = f.t / f.life, a = Math.pow(1 - k, 1.6), r = 22 * (0.8 + 0.2 * f.power);
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
        g.addColorStop(0, `rgba(255,255,250,${a})`); g.addColorStop(0.4, `rgba(255,248,226,${0.7 * a})`); g.addColorStop(1, 'rgba(255,240,210,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, G.TAU); ctx.fill(); continue;
      }
      const k = f.t / f.life, a = 1 - k, r = f.r;
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, `rgba(${f.color},${a})`); g.addColorStop(0.25, `rgba(${f.color},${0.85 * a})`);
      g.addColorStop(0.6, `rgba(${f.color},${0.32 * a * f.power})`); g.addColorStop(1, `rgba(${f.color},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, G.TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };
})();
