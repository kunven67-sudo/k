// FNF 2 - song effects described by data instead of code. A pack can give any of its songs a file
// preload/data/ownfx/<song id>.json and get, with no code of its own:
//   talk      a talk scene before the song (two portraits, a speech bubble, typed lines with blips, mouth flaps,
//             a "pill" line = no box, the screen dims and the speaker turns away for a moment)
//   rain      rain over the stage            flicker   a stage prop (a neon sign) that buzzes on and off
//   trip      the picture warps (wavy, colors shift, seeing double) [before, after] the pill event, 0-3;
//             Options > Trip Effects turns it down or off
//   shake     the opponent shakes (px)       sweat     drops run down his face (drops a second, [x, y] on him)
//   shots     a chart event = he fires at a stage prop: the prop jumps, sparks, a flash, a real shot
//   pill      a chart event (value = ms) = the notes stop, he turns away + sinks, real pill sounds, then the trip grows
//   pillows   a note kind you must NOT hit: each hit = sleepier (darker + blurrier); too many = you fall asleep;
//             it wears off slowly
//   gameOver  'shoot' = he reloads, aims at you, fires, then your bones (a rare other one instead: a picture, a hit, a pop up the first time);
//             'sheet' = the player's own whole death animation from a sheet, on the stage, the stage going dark
(function () {
  const cache = {};
  const cfg = id => {
    if (!id || typeof id !== 'string' || id.includes('@')) return null;
    if (!(id in cache)) cache[id] = G.A.json('preload/data/ownfx/' + id + '.json');
    return cache[id];
  };
  const rnd = a => (Math.random() * 2 - 1) * a;
  const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const tripScale = () => ({ off: 0, light: 0.45 })[G.settings.tripFx] ?? 1;
  const flashOn = () => G.settings.flashing !== false;
  const img = p => p && G.A.image(p);
  const sfx = (p, o) => { if (p) G.sfx(p, o); };
  const seq = (list, holder) => { for (const [p, at, vol] of list || []) holder.push({ t: at || 0, f: () => sfx(p, { vol: vol == null ? 1 : vol }) }); };
  const save = () => (G.save.ownfx = G.save.ownfx || {});

  // ================================================================ the talk scene
  function Talk(P, C) {
    const T = C.talk, lines = T.lines || [], L = T.level || 0;
    const pics = {};
    for (const id in T.speakers) { pics[id] = {}; for (const k in T.speakers[id].pics) pics[id][k] = img(T.speakers[id].pics[k]); }
    const bub = new G.Sprite(0, 0).loadSparrow(T.bubble);
    bub.addAnim('open', 'Speech Bubble Normal Open', 24, false); bub.addAnim('idle', 'speech bubble normal', 24, true); bub.addAnim('loud', 'AHH speech bubble', 24, true);
    bub.origin.x = bub.origin.y = 0;
    const S = { done: false, li: 0, shown: 0, typed: 0, pillT: 0, endT: -1, pop: {}, last: null, mouth: 0, inT: 0, timers: [] };
    const cur = () => lines[S.li] || [];
    function newLine() {
      S.shown = 0; S.typed = 0; const [who, kind] = cur();
      if (kind === 'pill') { S.pillT = 0; seq(T.pillSfx, S.timers); return; }
      if (kind === 'loud') bub.play('loud', true); else if (S.last !== who || bub.animName === 'loud') bub.play('open', true);
      S.last = who; S.pop[who] = 1;
    }
    newLine();
    S.update = dt => {
      S.inT += dt;
      for (const t of S.timers) if (!t.done && (t.t -= dt) <= 0) { t.done = true; t.f(); }
      if (S.endT >= 0) { S.endT += dt; if (S.endT > 0.5) S.done = true; return; }
      for (const k in S.pop) S.pop[k] = Math.max(0, S.pop[k] - dt * 5);
      const [who, kind, txt] = cur();
      if (kind === 'pill') { S.pillT += dt; if (S.pillT > (T.pill || 1.8) * (L >= 2 ? 1.45 : 1)) { S.li++; S.li >= lines.length ? end() : newLine(); } return; }
      bub.update(dt); if (bub.animName === 'open' && bub.finished) bub.play('idle', true);
      const sp = T.speakers[who] || {};
      if (S.shown < txt.length) {
        S.typed += dt * (kind === 'loud' ? 55 : sp.speed ? sp.speed[L] || sp.speed[0] : 32);
        const n = Math.min(txt.length, Math.floor(S.typed));
        if (n > S.shown) { if (n % 2 === 0 && txt[n - 1] !== ' ') sfx(T.blip, { vol: 0.5, rate: (sp.blip || 1) - (sp.blipDrop || 0) * L }); S.pop[who] = Math.max(S.pop[who] || 0, 0.5); S.shown = n; S.mouth = (n >> 1) & 1; }
      } else S.mouth = 0;
    };
    function end() { if (S.endT < 0) { S.endT = 0; sfx(T.close, { vol: 0.8 }); } }
    S.accept = () => {
      if (S.endT >= 0 || cur()[1] === 'pill') return;
      const txt = cur()[2] || '';
      if (S.shown < txt.length) { S.shown = txt.length; return; }
      S.li++; if (S.li >= lines.length) end(); else newLine();
    };
    S.onAction = (a, down) => { if (!down) return; if (a === 'accept') S.accept(); else if (a === 'back') end(); };
    S.pointer = (type) => { if (type === 'down') S.accept(); };
    S.draw = ctx => {
      G.setScreenT(ctx);
      const fade = S.endT >= 0 ? 1 - Math.min(1, S.endT / 0.5) : Math.min(1, S.inT * 3);
      const [who, kind, txt] = S.endT >= 0 ? [] : cur();
      const pill = kind === 'pill', D = (T.pill || 1.8) * (L >= 2 ? 1.45 : 1);
      const pk = pill ? Math.min(1, S.pillT * 3) * Math.min(1, Math.max(0, (D - S.pillT) * 3)) : 0;
      ctx.save(); ctx.globalAlpha = fade * ((T.dim || 0.5) + pk * 0.3); ctx.fillStyle = '#000'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore();
      ctx.save(); ctx.globalAlpha = fade;
      for (const id in T.speakers) {
        const sp = T.speakers[id], ps = pics[id], act = who === id, mine = pill && id === lines[S.li][0];
        const show = mine && T.pillShow;
        const im = (show && ps.open) || (kind === 'loud' && act && ps.open) || (act && S.mouth && ps.open) || (mine && ps.hurt) || ps.closed;
        if (!im) continue;
        const s = sp.h / im.height * (1 + (S.pop[id] || 0) * 0.06), w = im.width * s, h = im.height * s;
        let x = sp.left ? sp.x : G.W - w - sp.x, y = sp.bottom - h;
        const sh = (sp.shake || [0])[L] || 0; if (sh) { x += rnd(sh * (act ? 1.5 : 1)); y += rnd(sh * (act ? 1.5 : 1)); }
        if (mine && !show) { y += 40 * pk; x += rnd(1.5); }
        if (show) y += pillBob(S.pillT, T.pillShow);
        ctx.save();
        if (mine && !show) { ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.translate(-(x + w / 2), 0); }
        ctx.drawImage(G.srcImg(im), x, y, w, h);
        ctx.restore();
        if (show) { const m = sp.mouth || [0.57, 0.59]; pourAt(ctx, S.pillT, x + w * (sp.left ? m[0] : 1 - m[0]), y + h * m[1], T.pillShow); }
        // (the one not talking sits in the dark: its own black shape over it, no filters)
        const dark = show ? 0 : mine ? 0.4 : act ? 0 : 0.55;
        if (dark) { ctx.save(); ctx.globalAlpha = fade * dark; shade(ctx, im, x, y, w, h, mine); ctx.restore(); }
      }
      if (!pill && who && S.endT < 0) {
        const loud = bub.animName === 'loud', sc = loud ? 0.84 : 0.9, jit = kind === 'loud' ? 4 + L * 2 : 0;
        bub.scale.x = bub.scale.y = sc; bub.flipX = who === T.leftSpeaker ? !loud : loud;
        bub.x = 115 + (loud ? 20 : 0) + rnd(jit); bub.y = 400 + (loud ? -42 : 0) + rnd(jit);
        bub.draw(ctx, null);
        const size = kind === 'loud' ? 40 : 34, ty = kind === 'loud' ? 548 : 524, tx = kind === 'loud' ? 200 : 180;
        const rows = wrap(ctx, txt.slice(0, S.shown), kind === 'loud' ? 860 : 890, size);
        rows.forEach((r, i) => {
          if (L >= 2 && who !== T.player) { let x = tx; for (const ch of r) { G.text(ctx, ch, x + rnd(1.6), ty + i * 46 + rnd(1.6), { size, font: 'vcr', color: '#000', align: 'left', baseline: 'top' }); x += mw(ctx, ch, size); } }
          else G.text(ctx, r, tx, ty + i * 46, { size, font: 'vcr', color: '#000', align: 'left', baseline: 'top' });
        });
        const nm = (T.speakers[who] || {}).name; if (nm) G.text(ctx, nm, 1120, 640, { size: 22, font: 'vcr', color: '#777', align: 'right', baseline: 'top' });
      }
      ctx.restore();
    };
    // a dark copy of a portrait (its own shape, no filters): drawn once into a canvas, reused
    const shades = new Map();
    function shade(ctx, im, x, y, w, h, flip) {
      let c = shades.get(im);
      if (!c) { c = G.makeCanvas(im.width, im.height); const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, im.width, im.height); shades.set(im, c); }
      if (flip) { ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.translate(-(x + w / 2), 0); }
      ctx.drawImage(c, x, y, w, h);
    }
    S.textures = () => { const o = new Set(); for (const id in pics) for (const k in pics[id]) if (pics[id][k]) o.add(pics[id][k]); return o; };
    return S;
  }
  let meas = null;
  const mw = (ctx, s, size) => { if (!meas) meas = G.makeCanvas(4, 4).getContext('2d'); meas.font = size + 'px ' + (G.FONT.vcr || 'monospace'); return meas.measureText(s).width; };
  function wrap(ctx, t, max, size) {
    const out = []; let l = '';
    for (const x of t.split(' ')) { const tt = l ? l + ' ' + x : x; if (mw(ctx, tt, size) > max && l) { out.push(l); l = x; } else l = tt; }
    out.push(l); return out;
  }

  // ================================================================ the song effects
  function FX(C) {
    const prop = (P, n) => P.stage.props.find(p => p.name === n);
    const O = {
      setup(P) {
        const S = P.ofx = { t: 0, trip: (C.trip || [0, 0])[0], tripTo: (C.trip || [0, 0])[0], pill: null, shots: [], drops: [], timers: [], wob: {}, sleepy: 0, sleepT: 0, flick: 1, flickT: 0, light: 0 };
        S.rain = [];
        if (C.rain) for (let i = 0; i < (C.rain.n || 140); i++) S.rain.push({ x: Math.random() * 1.2, y: Math.random(), s: 0.7 + Math.random() * 0.6 });
        if (C.pillows) {
          const K = C.pillows;
          G.NoteKinds[K.kind] = {
            style: K.style, trap: true,
            hit(P2) {
              const s = P2.ofx; s.sleepy++; s.sleepT = 0; sfx(K.sfx, { vol: 0.9 }); P2.cam.shake(0.004, 0.2);
              if (s.sleepy >= (K.hits || 3)) P2.health = -1;
            },
          };
        }
        if (C.gameOver && C.gameOver.rare && Math.random() < (C.gameOver.rare.chance || 0.01)) S.rare = true;
      },
      reset(P) { const S = P.ofx; if (!S) return; S.sleepy = 0; S.trip = S.tripTo = (C.trip || [0, 0])[0]; S.pill = null; },
      prepare(P, tex) {
        for (const p of [C.gameOver && C.gameOver.rare && C.gameOver.rare.img, C.gameOver && C.gameOver.sheet && C.gameOver.sheet + '.png']) { const i = img(p); if (i) tex.add(i); }
      },
      update(P, dt) {
        const S = P.ofx; if (!S) return; S.t += dt;
        for (const t of S.timers) if (!t.done && (t.t -= dt) <= 0) { t.done = true; t.f(); }
        S.trip += (S.tripTo - S.trip) * Math.min(1, dt * 0.6);
        // neon buzz: mostly on, now and then it stutters off
        if (C.flicker) {
          const p = prop(P, C.flicker.prop);
          S.flickT -= dt;
          if (S.flickT <= 0) { S.flick = Math.random() < (C.flicker.chance || 0.25) ? (C.flicker.min || 0.15) : 1; S.flickT = S.flick < 1 ? 0.04 + Math.random() * 0.1 : 0.3 + Math.random() * 1.6; }
          if (p) { if (p.a0 == null) p.a0 = p.alpha; p.alpha = p.a0 * (S.flick * (0.93 + 0.07 * Math.sin(S.t * 50))) * (S.sparkOff > 0 ? 0.1 : 1); }
          if (S.sparkOff > 0) S.sparkOff -= dt;
        }
        for (const n in S.wob) { const w = S.wob[n]; w.t += dt; const p = prop(P, n); if (p) { if (w.a0 == null) w.a0 = p.angle; p.angle = w.a0 + Math.sin(w.t * 38) * 9 * Math.exp(-w.t * 5); } }
        S.shots = S.shots.filter(s => (s.t += dt) < 0.6);
        if (C.sweat) {
          if (Math.random() < dt * C.sweat.rate * (1 + S.trip)) S.drops.push({ x: rnd(C.sweat.spread || 40), y: 0, v: 20 + Math.random() * 30, t: 0 });
          S.drops = S.drops.filter(d => { d.t += dt; d.v += dt * 140; d.y += d.v * dt; return d.t < 1.1; });
        }
        if (S.sleepy > 0 && C.pillows) { S.sleepT += dt; if (S.sleepT > (C.pillows.decay || 12)) { S.sleepy--; S.sleepT = 0; } }
        S.light = Math.max(0, S.light - dt * 6);
        const pl = S.pill; if (pl) {
          pl.t += dt;
          const W = C.pill.show;
          if (W && P.dad && pl.t > W.hold[0] && pl.t < W.hold[1]) { if (P.dad.animName !== (W.anim || 'singUP')) P.dad.playAnim(W.anim || 'singUP', true); P.dad.holdTimer = 0; }
          if (pl.t > pl.d) { S.pill = null; S.tripTo = (C.trip || [0, 0])[1]; }
        }
      },
      event(P, e, v) {
        const S = P.ofx; if (!S) return;
        const sh = C.shots, pi = C.pill;
        if (sh && e === sh.event) {
          const tg = sh.targets[S.shots.n = ((S.shots.n || 0) + 1) % sh.targets.length] || sh.targets[0];
          sfx(sh.sfx[Math.floor(Math.random() * sh.sfx.length)], { vol: 0.85 });
          if (tg.anim) { P.dad.playAnim(tg.anim, true); P.dad.holdTimer = 0; }
          const p = prop(P, tg.prop);
          if (p) { S.wob[tg.prop] = { t: 0, a0: S.wob[tg.prop] ? S.wob[tg.prop].a0 : null }; S.shots.push({ t: 0, x: p.x + p.width * (tg.at ? tg.at[0] : 0.5), y: p.y + p.height * (tg.at ? tg.at[1] : 0.4), sp: Array.from({ length: 9 }, () => ({ a: Math.random() * Math.PI * 2, v: 200 + Math.random() * 400 })) }); if (tg.hitSfx) sfx(tg.hitSfx, { vol: 0.5 }); if (tg.off) S.sparkOff = 0.5; }
          S.light = flashOn() ? 1 : 0.3; P.cam.shake(0.006, 0.12);
        }
        if (pi && e === pi.event) {
          const d = ((v && (v.value != null ? +v.value : +v)) || 3000) / 1000;
          S.pill = { t: 0, d: isFinite(d) && d > 0 ? d : 3 };
          seq(pi.sfx, S.timers);
        }
      },
      drawWorld(ctx, P, draw) {
        const S = P.ofx, d = P.dad;
        let ox = 0, oy = 0, flip = false;
        if (S && d && !P.gameOver) {
          const sh = (C.shake || 0) * (1 + S.trip * 0.5);
          if (sh) { ox = rnd(sh); oy = rnd(sh); }
          if (S.pill && !C.pill.show) { const k = Math.min(1, S.pill.t * 3) * Math.min(1, Math.max(0, (S.pill.d - S.pill.t) * 3)); oy += (C.pill.sink || 40) * k; flip = k > 0.5; }
          if (S.pill && C.pill.show) oy += pillBob(S.pill.t, C.pill.show);
          d.x += ox; d.y += oy; if (flip) d.flipX = !d.flipX;
        }
        try { draw(P.cam); } finally { if (S && d && !P.gameOver) { d.x -= ox; d.y -= oy; if (flip) d.flipX = !d.flipX; } }
        if (!S) return;
        const cam = P.cam;
        // sweat drops on his face
        if (C.sweat && S.drops.length && !P.gameOver) {
          cam.apply(ctx, 1, 1); ctx.save(); ctx.fillStyle = 'rgba(200,230,255,0.85)'; ctx.strokeStyle = 'rgba(20,30,50,0.9)'; ctx.lineWidth = 2;
          const [hx, hy] = C.sweat.at;
          for (const dr of S.drops) { const x = d.x + hx + dr.x, y = d.y + hy + dr.y; ctx.globalAlpha = Math.min(1, (1.1 - dr.t) * 3); ctx.beginPath(); ctx.ellipse(x, y, 4, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
          ctx.restore();
        }
        if (S.pill && C.pill.show && !P.gameOver) drawPill(ctx, P, S.pill, C.pill.show);
        // shots: sparks + a hot flash where it hit
        if (S.shots.length) {
          cam.apply(ctx, 1, 1); ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (const s of S.shots) {
            const k = 1 - s.t / 0.6;
            ctx.globalAlpha = k; ctx.fillStyle = '#ffd27a';
            for (const p of s.sp) { const r = p.v * s.t; ctx.fillRect(s.x + Math.cos(p.a) * r, s.y + Math.sin(p.a) * r + 300 * s.t * s.t, 5, 5); }
            if (s.t < 0.08) { ctx.globalAlpha = 1; ctx.fillStyle = '#fff4c0'; ctx.beginPath(); ctx.arc(s.x, s.y, 40, 0, Math.PI * 2); ctx.fill(); }
          }
          ctx.restore();
        }
        trip(ctx, P, S);
      },
      drawOver(ctx, P) {
        const S = P.ofx; if (!S) return;
        G.setScreenT(ctx);
        if (C.rain && S.rain.length) {
          const R = C.rain, len = R.len || 34, sl = R.slant || 0.18, sp = (R.speed || 1500) / 720;
          ctx.save(); ctx.strokeStyle = R.color || '#b8c4e0'; ctx.globalAlpha = R.alpha || 0.35; ctx.lineWidth = 1.6; ctx.beginPath();
          for (const r of S.rain) {
            const y = ((r.y + S.t * sp * r.s) % 1.1 - 0.05) * G.H, x = ((r.x - S.t * sp * r.s * sl * 0.56) % 1.2 + 1.2) % 1.2 * G.W - G.W * 0.1;
            ctx.moveTo(x, y); ctx.lineTo(x - len * sl * r.s, y + len * r.s);
          }
          ctx.stroke(); ctx.restore();
        }
        if (S.light > 0) { ctx.save(); ctx.globalAlpha = S.light * 0.22; ctx.fillStyle = '#ffcf8a'; ctx.globalCompositeOperation = 'lighter'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore(); }
        if (S.pill) { const k = Math.min(1, S.pill.t * 3) * Math.min(1, Math.max(0, (S.pill.d - S.pill.t) * 3)); ctx.save(); ctx.globalAlpha = k * (C.pill.dim || 0.4); ctx.fillStyle = '#000'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore(); }
        if (S.sleepy > 0 && C.pillows) sleepyLook(ctx, P, S);
      },
      drawTop(ctx, P) {
        const S = P.ofx; if (!S || !C.pillows) return;
        const K = C.pillows, n = K.hits || 3; G.setScreenT(ctx);
        const y = G.settings.downscroll ? 150 : G.H - 175, x0 = G.W / 2 - (n - 1) * 26;
        for (let i = 0; i < n; i++) {
          const on = i < S.sleepy;
          G.vcr(ctx, 'Z', x0 + i * 52, y + (on ? Math.sin(S.t * 3 + i) * 4 : 0), { size: on ? 34 : 26, align: 'center', outline: 3, color: on ? (K.color || '#bfe3ff') : '#556070', alpha: on ? 1 : 0.6 });
        }
      },
      leave() {},
    };
    if (C.gameOver) O.gameOver = GameOver(C.gameOver);
    if (C.gameOver) O.gameOverUpdate = (P, dt) => { const go = P.gameOver; if (go && go.spr && go.spr.camUpdate) go.spr.camUpdate(P, dt); };
    return O;
  }

  // the warp: strips of the picture slide (wavy), a color wash turns, a faded copy drifts (seeing double)
  function trip(ctx, P, S) {
    const k = S.trip * tripScale(); if (k < 0.02 || P.gameOver) return;
    const cv = ctx.canvas, W = cv.width, H = cv.height, t = S.t;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    // wavy: 18 bands, each nudged sideways
    const n = 18, bh = Math.ceil(H / n), amp = 7 * Math.min(k, 2) * (W / 1280);
    for (let i = 0; i < n; i++) { const dx = Math.sin(t * 2.2 + i * 0.7) * amp; if (Math.abs(dx) > 0.5) ctx.drawImage(cv, 0, i * bh, W, bh, dx, i * bh, W, bh); }
    // seeing double (level 3)
    if (k > 2.05) { const a = Math.min(0.35, (k - 2) * 0.35), off = (10 + Math.sin(t * 1.3) * 8) * (W / 1280); ctx.globalAlpha = a; ctx.drawImage(cv, off, 0); ctx.globalAlpha = 1; }
    // colors shift (level 2+)
    if (k > 1.02) {
      const a = Math.min(0.3, (k - 1) * 0.3), h = (t * 40) % 360;
      ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = a; ctx.fillStyle = 'hsl(' + h + ',90%,50%)'; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }
  // sleepy: the edges go dark and the picture doubles a little (soft), more each pillow
  function sleepyLook(ctx, P, S) {
    const k = S.sleepy / ((P.sfx && P.ofx && 3) || 3);
    const cv = ctx.canvas, W = cv.width, H = cv.height;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.25 * k; ctx.drawImage(cv, 3 * k * (W / 1280), 2 * k); ctx.drawImage(cv, -3 * k * (W / 1280), -1);
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, 'rgba(5,8,20,0)'); g.addColorStop(1, 'rgba(5,8,20,' + (0.35 + 0.5 * k) + ')');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(5,8,20,' + (0.18 * k) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // ================================================================ the pill moment, shown: a bottle at his face, pills poured into his open mouth
  // W = { bottle, pill, mouth: [x, y] on him (in his mouth-open pose), hold: [from, to] s, pour: [from, to] s, gulp: s, n: pills }
  function pillBob(t, W) { const g = t - (W.gulp || 2.7); return g > 0 && g < 0.35 ? Math.sin(g / 0.35 * Math.PI) * 14 : 0; }
  function drawPill(ctx, P, pl, W) {
    const d = P.dad; if (!d) return;
    P.cam.apply(ctx, 1, 1);
    pourAt(ctx, pl.t, d.x + W.mouth[0], d.y + W.mouth[1], W);
  }
  // (also the talk scene's pill line: the same bottle over his talking picture's open mouth, in screen space)
  function pourAt(ctx, t, mx, my, W) {
    const b = img(W.bottle), pi = img(W.pill);
    if (!b) return;
    const [p0, p1] = W.pour, out = (W.gulp || 2.7) + 0.25;
    const bh = W.bottleH || 150, bw = b.width * bh / b.height;
    // bottle: pops up beside his mouth, tips over it while pouring, then drops away
    const appear = Math.min(1, t / 0.25), tip = Math.min(1, Math.max(0, (t - p0 + 0.35) / 0.35)), fall = Math.max(0, t - out);
    const bx = mx + (W.side || 70) - 20 * tip, by = my - (W.lift || 130) + 20 * tip + 900 * fall * fall;
    const ang = -((W.tilt || 2.3) * tip) * (W.dir || 1) + fall * 6;
    ctx.save();
    if (t < out + 1.2) {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(ang); const sc = 0.4 + 0.6 * appear + 0.12 * Math.sin(appear * Math.PI);
      ctx.scale(sc, sc); ctx.globalAlpha = Math.min(1, 3 - fall * 3); ctx.drawImage(G.srcImg(b), -bw / 2, -bh / 2, bw, bh); ctx.restore();
    }
    // pills: out of the bottle's mouth, an arc down into his
    if (pi) {
      const n = W.n || 7, ph = W.pillH || 26, pw = pi.width * ph / pi.height;
      const ox = bx + Math.sin(ang) * bh / 2, oy = by - Math.cos(ang) * bh / 2;
      for (let k = 0; k < n; k++) {
        const s0 = p0 + (p1 - p0) * k / n, u = (t - s0) / 0.42;
        if (u < 0 || u > 1) continue;
        const x = ox + (mx - ox) * u + 10 * Math.sin(k * 2.1), y = oy + (my - oy) * u * u - 18 * Math.sin(u * Math.PI) * (0.6 + 0.4 * (k % 2));
        ctx.save(); ctx.translate(x, y); ctx.rotate(k * 1.3 + u * 7); const sh = u > 0.85 ? (1 - u) / 0.15 : 1; ctx.scale(sh, sh);
        ctx.drawImage(G.srcImg(pi), -pw / 2, -ph / 2, pw, ph); ctx.restore();
      }
    }
    if (W.debug) { ctx.fillStyle = '#0f0'; ctx.fillRect(mx - 4, my - 4, 8, 8); }
    ctx.restore();
  }

  // ================================================================ game overs
  function GameOver(D) {
    const ov = { music: D.music, end: D.end };
    if (D.type === 'shoot') {
      ov.sfx = D.reload;
      ov.sprite = P => ShootDeath(P, D);
    } else if (D.type === 'sheet') {
      ov.sfx = D.first;
      ov.sprite = P => SheetDeath(P, D);
    }
    return ov;
  }
  // draws the stage itself behind a game over (the play screen draws the game over in screen space)
  function world(ctx, P, dark, only) {
    G.screenOff.x -= G.CUT / 2;
    try {
      if (!only) P.drawWorld(ctx, P.cam);
      if (dark > 0) { G.setScreenT(ctx); ctx.save(); ctx.globalAlpha = dark; ctx.fillStyle = '#000'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore(); }
      for (const c of only || []) c.draw(ctx, P.cam);
    } finally { G.screenOff.x += G.CUT / 2; }
  }
  function ShootDeath(P, D) {
    const bf = P.bf, dad = P.dad, rare = P.ofx && P.ofx.rare && D.rare;
    const fire = D.fireAt || 1.0;
    // D.sheet: BF's own shot + fall + lying bones (fall, lie, bones), feet on BF's feet
    let s = null;
    if (D.sheet && !rare) {
      s = new G.Sprite(0, 0).loadSparrow(D.sheet);
      s.addAnim('fall', 'fall', 24, false); s.addAnim('lie', 'lie', 24, true); s.addAnim('bones', 'bones', 24, true);
      s.origin.x = s.origin.y = 0;
      const box = G.visBox ? G.visBox(bf) : null;
      const fx = box ? box.cx : bf.x + bf.width / 2, fy = box ? box.bottom : bf.y + bf.height;
      s.x = fx - (D.anchor ? D.anchor[0] : s.frameW / 2); s.y = fy - (D.anchor ? D.anchor[1] : s.frameH);
    }
    const M = {
      t: 0, finished: false, phase: 'aim', shot: false, pop: 0,
      bimg: rare ? img(D.rare.img) : null,
      play(name) {
        if (s) return;
        if (name === 'deathLoop') bf.playAnim('deathLoop', true);
        if (name === 'deathConfirm') bf.playAnim('deathConfirm', true);
      },
      update(dt) {
        M.t += dt;
        if (M.t > 0.05 && !M.reloaded && !rare) { M.reloaded = true; dad.playAnim(D.reloadAnim || 'singDOWN', true); dad.holdTimer = -9; }
        if (M.t > fire && !M.shot) {
          M.shot = true;
          if (rare) { sfx(D.rare.sfx, { vol: 1 }); const s = save(); if (!s[D.rare.flag || 'rare']) { s[D.rare.flag || 'rare'] = true; M.pop = 2.4; G.saveData(); } }
          else { dad.playAnim(D.aimAnim || 'singRIGHT', true); sfx(D.shot, { vol: 1 }); M.flash = 1; }
          P.cam.shake(0.012, 0.25);
        }
        if (s) {
          if (M.shot && !M.hit && M.t > fire + 0.04) { M.hit = true; M.state = 'fall'; s.play('fall', true); }
          if (M.state === 'fall' && s.finished) { M.state = 'lie'; M.lieAt = M.t; s.play('lie', true); P.cam.shake(0.012, 0.18); sfx(D.thud, { vol: 0.9 }); }
          if (M.state === 'lie' && M.t - M.lieAt > (D.lie || 1.1)) { M.state = 'bones'; M.died = true; M.boneAt = M.t; s.play('bones', true); M.flash = 1; sfx('death'); M.finished = true; }
          s.update(dt);
        } else {
          if (M.shot && !M.died && M.t > fire + 0.12) { M.died = true; sfx('death'); bf.playAnim('firstDeath', true); }
          if (M.died && !M.finished && bf.finished) M.finished = true;
        }
        dad.update(dt); bf.update(dt);
        M.flash = Math.max(0, (M.flash || 0) - dt * 5); M.pop = Math.max(0, M.pop - dt);
      },
      camUpdate(P2) {
        const go = P2.gameOver;
        if (s && M.state) { const k = M.state === 'fall' ? 0 : 1; go.zoom1 = (P2.stageZoom || 1) * (1.05 + 0.3 * k); P2.cam.follow(s.x + s.frameW * (D.focus ? D.focus[0] : 0.45), s.y + s.frameH * (D.focus ? D.focus[1] : 0.7)); return; }
        if (!M.died) { P2.cam.follow((bf.camFocus.x + dad.camFocus.x) / 2, (bf.camFocus.y + dad.camFocus.y) / 2); go.zoom1 = (P2.stageZoom || 1) * 0.95; }
        else { P2.cam.follow(go.target.x, go.target.y); go.zoom1 = (P2.stageZoom || 1) * ((bf.deathData || {}).cameraZoom || 1); }
      },
      draw(ctx) {
        if (ctx.globalCompositeOperation === 'lighter') {   // (the retry glow: BF only)
          if (s) { G.screenOff.x -= G.CUT / 2; s.draw(ctx, P.cam); G.screenOff.x += G.CUT / 2; } else world(ctx, P, 0, [bf]);
          return;
        }
        if (s && M.state) {
          bf.visible = false; world(ctx, P, 0); bf.visible = true;
          const dk = M.boneAt ? Math.min(D.dark || 0.8, (M.t - M.boneAt) * 0.9) : 0;
          G.setScreenT(ctx);
          if (dk > 0) { ctx.save(); ctx.globalAlpha = dk; ctx.fillStyle = '#000'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore(); }
          G.screenOff.x -= G.CUT / 2; s.draw(ctx, P.cam); G.screenOff.x += G.CUT / 2;
          G.setScreenT(ctx);
          if (M.flash > 0 && flashOn()) { ctx.save(); ctx.globalAlpha = M.flash * (M.boneAt ? 0.9 : 0.7); ctx.fillStyle = M.boneAt ? '#fff' : '#fff2d0'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore(); }
          return;
        }
        const dk = M.died ? Math.min(1, (M.t - fire - 0.12) / 0.6) : 0.25;
        if (rare) dad.visible = false;
        world(ctx, P, 0);
        dad.visible = true;
        if (rare && M.bimg) {
          G.screenOff.x -= G.CUT / 2; P.cam.apply(ctx, 1, 1);
          const h = (D.rare.h || 470), w = M.bimg.width * h / M.bimg.height, sw = M.shot ? Math.sin(Math.min(1, (M.t - fire) * 6) * Math.PI) * 0.35 : Math.sin(M.t * 4) * 0.04;
          const bx = dad.x + dad.width / 2, by = dad.y + dad.height;
          ctx.save(); ctx.translate(bx, by); ctx.rotate(sw); ctx.drawImage(G.srcImg(M.bimg), -w / 2, -h, w, h); ctx.restore();
          G.screenOff.x += G.CUT / 2;
        }
        if (dk > 0) world(ctx, P, dk, [bf]);
        G.setScreenT(ctx);
        if (M.flash > 0 && flashOn()) { ctx.save(); ctx.globalAlpha = M.flash * 0.7; ctx.fillStyle = '#fff2d0'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore(); }
        if (M.pop > 0) {
          const k = Math.min(1, (2.4 - M.pop) * 6), s = 1 + 0.25 * (1 - k);
          G.vcr(ctx, D.rare.text || 'BANANA!', G.W / 2, G.H * 0.3, { size: Math.round(96 * s), align: 'center', outline: 6, color: '#ffe23a', alpha: Math.min(1, M.pop * 2) });
          if (D.rare.sub) G.vcr(ctx, D.rare.sub, G.W / 2, G.H * 0.3 + 90, { size: 26, align: 'center', outline: 3, alpha: Math.min(1, M.pop * 2) });
        }
      },
    };
    return M;
  }
  function SheetDeath(P, D) {
    const bf = P.bf;
    const s = new G.Sprite(0, 0).loadSparrow(D.sheet);
    s.addAnim('fall', 'fall', 24, false, D.skip ? null : null); s.addAnim('snore', 'snore', 24, true); s.addAnim('bones', 'bones', 24, true);
    s.origin.x = s.origin.y = 0;
    // feet where his feet were
    const box = G.visBox ? G.visBox(bf) : null;
    const fx = box ? box.cx : bf.x + bf.width / 2, fy = box ? box.bottom : bf.y + bf.height;
    s.x = fx - (D.anchor ? D.anchor[0] : s.frameW / 2); s.y = fy - (D.anchor ? D.anchor[1] : s.frameH);
    s.play('fall', true); if (D.skip) { s.fi = D.skip; }
    const M = {
      t: 0, finished: false, z: 0, dark: 0, flash: 0, state: 'fall',
      play(name) { if (name === 'deathLoop') { M.state = 'bones'; s.play('bones', true); } },
      update(dt) {
        M.t += dt; s.update(dt);
        if (M.state === 'fall' && s.finished) { M.state = 'snore'; M.st = 0; s.play('snore', true); P.cam.shake(0.01, 0.15); sfx(D.thud, { vol: 0.8 }); }
        if (M.state === 'snore') { M.st += dt; M.z += dt; if (M.st > (D.snore || 2.4) && !M.bonesAt) { M.bonesAt = M.t; M.state = 'bones'; s.play('bones', true); M.flash = 1; sfx('death'); M.finished = true; } }
        if (M.bonesAt) { M.dark = Math.min(D.dark || 0.72, (M.t - M.bonesAt) * 0.8); M.z += dt; }
        M.flash = Math.max(0, M.flash - dt * 4);
      },
      camUpdate(P2) { const go = P2.gameOver; const k = M.state === 'fall' ? 0 : 1; go.zoom1 = (P2.stageZoom || 1) * (1.15 + 0.35 * k); P2.cam.follow(s.x + s.frameW * 0.5, s.y + s.frameH * (0.55 + 0.2 * k)); },
      draw(ctx) {
        if (ctx.globalCompositeOperation === 'lighter') { G.screenOff.x -= G.CUT / 2; s.draw(ctx, P.cam); G.screenOff.x += G.CUT / 2; return; }
        bf.visible = false; world(ctx, P, 0); bf.visible = true;
        G.setScreenT(ctx);
        if (M.dark > 0) { ctx.save(); ctx.globalAlpha = M.dark; ctx.fillStyle = D.darkColor || '#0a0e1e'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore(); }
        G.screenOff.x -= G.CUT / 2; s.draw(ctx, P.cam); G.screenOff.x += G.CUT / 2;
        // Z's float up off his head once he's out
        if (M.state !== 'fall') {
          G.screenOff.x -= G.CUT / 2; P.cam.apply(ctx, 1, 1);
          const hx = s.x + s.frameW * (D.zAt ? D.zAt[0] : 0.5), hy = s.y + s.frameH * (D.zAt ? D.zAt[1] : 0.6);
          for (let k = 0; k < 3; k++) {
            const u = (M.z * 0.7 + k / 3) % 1, a = Math.min((1 - u) * 3, u * 6);
            G.text(ctx, 'Z', hx + 60 * u + 20 * Math.sin(u * 6 + k), hy - 30 - 140 * u, { size: Math.round(40 + 46 * u), font: 'vcr', color: '#f0f4ff', align: 'center', baseline: 'middle', alpha: a, outline: 4 });
          }
          G.screenOff.x += G.CUT / 2;
        }
        G.setScreenT(ctx);
        if (M.flash > 0 && flashOn()) { ctx.save(); ctx.globalAlpha = M.flash * 0.9; ctx.fillStyle = '#fff'; ctx.fillRect(-G.CUT, 0, G.W + G.CUT * 2, G.H); ctx.restore(); }
      },
    };
    return M;
  }

  // ================================================================ hooking in (songs with a file only)
  const fxCache = {};
  const wrapGet = (target, make) => new Proxy(target, {
    get(t, k) { if (k in t || typeof k !== 'string') return t[k]; const c = cfg(k); return c ? make(k, c) : undefined; },
  });
  G.SongFX = wrapGet(G.SongFX || {}, (k, c) => fxCache[k] || (fxCache[k] = FX(c)));
  G.Cutscenes = wrapGet(G.Cutscenes || {}, (k, c) => c.talk ? { create: P => Talk(P, c) } : undefined);
  G.OwnFX = { cfg, Talk };
})();
