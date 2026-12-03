// FNF 2 - CUSTOMIZE (a main menu button): how the game looks + sounds when you hit notes.
//   rating words (FNF's pictures, or your own words: type them, or pick a set), their look (letters, color, size,
//   how they pop), the combo numbers, hit splashes (size + color), hit sounds, the color of each arrow, note skins
//   (FNF's, every note style the game + your mods have, and unlockable ones a pack lists in
//   preload/data/ownfx/skins.json: {skins: [{id, name, unlock: {week} | {flag}, how}], hide: [ids]}),
// with a test area on the right that plays it all live. Kept in G.settings.custom.
(function () {
  const DEF = { mode: 'pictures', words: { sick: 'SICK!!', good: 'GOOD', bad: 'BAD', shit: 'SHIT' }, font: 'fnf', color: 'rating', size: 1, pop: 'normal',
    combo: true, comboSize: 1, splash: 'normal', splashColor: 'arrow', hit: 'off', hitVol: 0.6, hues: [null, null, null, null], skin: 'song' };
  const SETS = {
    'FNF': { sick: 'SICK!!', good: 'GOOD', bad: 'BAD', shit: 'SHIT' },
    'Hype': { sick: 'FIRE!!', good: 'NICE', bad: 'MEH', shit: 'TRASH' },
    'Cussing': { sick: 'FUCK YEAH!!', good: 'SOLID', bad: 'SHIT', shit: 'BITCH WHAT' },
    'Chill': { sick: 'PERFECT', good: 'NICE', bad: 'OOPS', shit: 'YIKES' },
    'Loud': { sick: 'INSANE!!!', good: 'CLEAN', bad: 'SLOPPY', shit: 'WHAT WAS THAT' },
  };
  const RCOL = { sick: '#5ef2ff', good: '#7dff6a', bad: '#ffb347', shit: '#b0b0b0' };
  const COLORS = ['rating', '#ffffff', '#ffe23a', '#ff4d6d', '#ff8c1a', '#7dff6a', '#5ef2ff', '#4d7cff', '#c06bff', '#ff6bd6', '#000000'];
  const HITS = { off: null, 'key click': 'shared/sounds/stickersounds/keys/keyClick1.ogg', 'hi-hat': 'preload/sounds/CS_hihat.ogg', tick: 'preload/sounds/scrollMenu.ogg', 'text click': 'shared/sounds/clickText.ogg', pop: 'preload/sounds/fav.ogg', select: 'preload/sounds/CS_select.ogg' };
  const BASE_HUE = [322, 180, 117, 358];
  const LANE = ['LEFT', 'DOWN', 'UP', 'RIGHT'];
  const C = () => {
    const s = G.settings; s.custom = Object.assign({}, DEF, s.custom || {});
    s.custom.words = Object.assign({}, DEF.words, s.custom.words || {}); if (!Array.isArray(s.custom.hues)) s.custom.hues = DEF.hues.slice();
    return s.custom;
  };
  const isDefault = () => { const c = C(); return c.mode === 'pictures' && c.size === 1 && c.pop === 'normal'; };
  const hueOf = hex => { const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
  const filt = {};
  // ---------------------------------------------------------------- what the play screen asks
  const unlockedSkin = id => { const sk = skinList().find(s => s.id === id); return !sk || !sk.locked; };
  G.Custom = {
    C, SETS,
    skin(songStyle) {
      const c = C(); if (!c.skin || c.skin === 'song') return null;
      if (!unlockedSkin(c.skin)) return null;
      if (c.skin !== 'funkin' && !G.A.json('preload/data/notestyles/' + c.skin + '.json')) return null;
      return c.skin;
    },
    noteFilter(lane) {
      const h = C().hues[lane]; if (h == null) return null;
      const d = Math.round(((h - BASE_HUE[lane]) % 360 + 540) % 360 - 180);
      return d ? (filt[d] || (filt[d] = 'adj:0,' + d + ',0,0')) : null;
    },
    hitSound() { const c = C(), p = HITS[c.hit]; if (p) G.sfx(p, { vol: c.hitVol }); },
    // rating popup: false = the game's own
    rating(P, r, NS) {
      if (isDefault()) return false;
      const c = C(), o = popup(P.cond.crochet / 1000, c);
      if (c.mode === 'pictures') {
        const jp = NS.judge(r), img = jp && G.A.image(jp.path); if (!img) return true;
        const s = new G.Sprite(0, 0).loadImage(img); s.scale.x = s.scale.y = jp.scale * c.size; s.updateHitbox();
        s.x = G.W * 0.474 - s.width / 2; s.y = G.H * 0.45 - 60 - s.height / 2;
        Object.assign(s, o); wrapPop(s, c); P.popups.push(s); return true;
      }
      const txt = c.words[r] || r.toUpperCase(), col = c.color === 'rating' ? RCOL[r] : c.color;
      o.x = G.W * 0.474; o.y = G.H * 0.45 - 60; o.alpha = 1;
      o.draw = function (ctx) { G.setScreenT(ctx); drawWord(ctx, txt, this.x, this.y, 56 * c.size * (this.sc || 1), col, this.alpha); };
      wrapPop(o, c); P.popups.push(o); return true;
    },
    combo(P, combo, NS) {
      const c = C(); if (!c.combo) return true;
      if (c.comboSize === 1) return false;
      const digits = []; let n = combo; while (n !== 0) { digits.push(n % 10); n = Math.floor(n / 10); } while (digits.length < 3) digits.push(0);
      let loop = 1;
      for (const d of digits) {
        const dp = NS.digit(d), img = dp && G.A.image(dp.path); if (!img) continue;
        const s = new G.Sprite(0, 0).loadImage(img); s.scale.x = s.scale.y = dp.scale * c.comboSize; s.updateHitbox();
        s.x = G.W * 0.507 - 36 * c.comboSize * loop - 65; s.y = G.H * 0.44;
        s.ay = 250 + Math.random() * 50; s.vy = -(130 + Math.random() * 20); s.vx = Math.random() * 10 - 5;
        s.fadeAt = P.cond.crochet * 2 / 1000; s.life = s.fadeAt + 0.2;
        P.popups.push(s); loop++;
      }
      return true;
    },
    splashLook(sp, lane) {
      const c = C(), k = { small: 0.7, normal: 1, big: 1.35 }[c.splash] || 1;
      if (k !== 1) { const w = sp.width, h = sp.height; sp.scale.x *= k; sp.scale.y *= k; sp.updateHitbox(); sp.x -= (sp.width - w) / 2; sp.y -= (sp.height - h) / 2; sp.offset.x = sp.width * 0.3; sp.offset.y = sp.height * 0.3; }
      if (c.splashColor === 'arrow') sp.tint = G.Custom.noteFilter(lane);
      else if (c.splashColor === 'white') sp.tint = 'adj:90,0,0,-100';
      else if (c.splashColor === 'rainbow') { const d = Math.floor(Math.random() * 12) * 30; sp.tint = filt[d] || (filt[d] = 'adj:0,' + d + ',0,0'); }
    },
  };
  function popup(cro, c) {
    if (c.pop === 'none') return { vx: 0, vy: 0, ay: 0, life: cro + 0.4, fadeAt: cro + 0.2 };
    if (c.pop === 'big') return { vx: 0, vy: -220, ay: 700, life: cro + 0.3, fadeAt: cro + 0.1, grow: 0.6 };
    if (c.pop === 'bounce') return { vx: 0, vy: -330, ay: 1300, life: cro + 0.4, fadeAt: cro + 0.2, bounce: true };
    return { vx: -Math.random() * 10, vy: -(140 + Math.random() * 35), ay: 550, life: cro + 0.2, fadeAt: cro };
  }
  // 'big' starts large and settles; 'bounce' hops twice (the popup list moves x/y/alpha; this adds the size)
  function wrapPop(s, c) {
    const draw = s.draw.bind(s), sx = s.scale ? s.scale.x : 1;
    s.draw = function (ctx, cam) {
      const a = this.age || 0;
      if (this.grow) { const k = 1 + this.grow * Math.max(0, 1 - a / 0.12); if (this.scale) this.scale.x = this.scale.y = sx * k; else this.sc = k; }
      if (this.bounce && this.vy > 0 && a < 0.5 && !this.hopped) { this.hopped = true; this.vy = -200; }
      draw(ctx, cam);
    };
  }
  function drawWord(ctx, txt, x, y, size, col, alpha) {
    const f = C().font;
    if (f === 'fnf') G.alpha(ctx, txt, x, y, { size, align: 'center', color: col, alpha });
    else G.text(ctx, txt, x, y, { size, font: f === 'vcr' ? 'vcr' : 'body', color: col, align: 'center', baseline: 'middle', outline: Math.max(3, size / 10), outlineColor: col === '#000000' ? '#fff' : '#000', alpha });
  }

  // ---------------------------------------------------------------- skins
  function skinList() {
    const ext = G.A.json('preload/data/ownfx/skins.json') || {}, hide = new Set(ext.hide || []), own = {};
    for (const s of ext.skins || []) own[s.id] = s;
    const ids = new Set();
    const add = k => { const m = /^preload\/data\/notestyles\/(.+)\.json$/.exec(k); if (m) ids.add(m[1]); };
    for (const k in G.A.raw) add(k);
    for (const k of G.Packs.owner.keys()) add(k);
    const out = [{ id: 'song', name: "Each song's own" }, { id: 'funkin', name: 'Normal FNF' }];
    const beat = w => ['easy', 'normal', 'hard', 'erect', 'nightmare'].some(d => G.getWeekScore(w, d, 'bf') > 0);
    for (const id of [...ids].sort()) {
      if (id === 'funkin' || hide.has(id)) continue;
      const j = G.A.json('preload/data/notestyles/' + id + '.json'); if (!j) continue;
      const o = own[id], u = o && o.unlock;
      const locked = !!u && !((u.week && beat(u.week)) || (u.flag && G.save.ownfx && G.save.ownfx[u.flag]));
      out.push({ id, name: (o && o.name) || j.name || id, locked, how: o && o.how });
    }
    return out;
  }

  // ---------------------------------------------------------------- the main menu button
  const WORD = 'preload/images/mainmenu/customize';
  function makeWord() {
    if (G.Sparrow.cache.get(WORD)) return;
    const size = 96, pad = 30, m = G.makeCanvas(4, 4).getContext('2d'); m.font = size + 'px ' + G.FONT.alpha;
    const w = Math.ceil(m.measureText('CUSTOMIZE').width * 0.96 + pad * 2), h = size + pad * 2;
    const cv = G.makeCanvas(w, h * 4), x = cv.getContext('2d'), frames = [];
    for (let i = 0; i < 4; i++) {
      const sel = i > 0;
      x.save();
      if (sel) { x.shadowColor = 'rgba(255,255,255,' + [0, 0.9, 0.65, 0.8][i] + ')'; x.shadowBlur = 18 + i * 4; }   // (once, into the picture)
      G.alpha(x, 'CUSTOMIZE', w / 2, i * h + h / 2, { size, align: 'center', color: sel ? '#ffffff' : '#ffffff', outlineColor: sel ? '#ffd21a' : '#000', time: i * 0.13, seed: 7 });
      x.restore();
      frames.push({ name: (sel ? 'customize selected000' + (i - 1) : 'customize idle0000'), x: 0, y: i * h, w, h, ox: 0, oy: 0, fw: w, fh: h, rot: false });
    }
    G.Sparrow.cache.set(WORD, { kind: 'sparrow', img: cv, imgs: [cv], frames, base: WORD });
  }
  const MM = G.screens.mainMenu;
  if (MM && !MM.ITEMS.some(it => it.name === 'customize')) {
    const at = MM.ITEMS.findIndex(it => it.name === 'options');
    MM.ITEMS.splice(at < 0 ? MM.ITEMS.length : at, 0, { name: 'customize', go: () => G.setScreen('customize', {}) });
    const enter = MM.enter;
    MM.enter = function (p) { try { makeWord(); } catch (e) { G.reportError(e, 'customize word'); } return enter.call(this, p); };
  }

  // ---------------------------------------------------------------- the screen
  const pick = (list, v, d) => list[(list.indexOf(v) + d + list.length) % list.length];
  function rows(S) {
    const c = C(), R = [];
    const head = t => R.push({ head: t });
    head('RATING WORDS');
    R.push({ name: 'Show', val: () => c.mode === 'pictures' ? "FNF's pictures" : 'Your words', ch: d => { c.mode = c.mode === 'pictures' ? 'words' : 'pictures'; } });
    R.push({ name: 'Word set', val: () => (Object.keys(SETS).find(k => ['sick', 'good', 'bad', 'shit'].every(r => SETS[k][r] === c.words[r])) || 'Your own'), ch: d => { const ks = Object.keys(SETS); const cur = ks.find(k => ['sick', 'good', 'bad', 'shit'].every(r => SETS[k][r] === c.words[r])); c.words = Object.assign({}, SETS[pick(ks, cur || ks[0], cur ? d : 0)]); c.mode = 'words'; } });
    for (const r of ['sick', 'good', 'bad', 'shit']) R.push({ name: r.toUpperCase() + ' says', val: () => c.words[r], type: () => { const t = window.prompt('What should ' + r.toUpperCase() + ' say?', c.words[r]); if (t != null && t.trim()) { c.words[r] = t.trim().slice(0, 24); c.mode = 'words'; } } });
    head('RATING LOOK');
    R.push({ name: 'Letters', val: () => ({ fnf: 'FNF menu letters', vcr: 'VCR', body: 'Round' })[c.font], ch: d => { c.font = pick(['fnf', 'vcr', 'body'], c.font, d); } });
    R.push({ name: 'Color', val: () => c.color === 'rating' ? 'Each rating its own' : c.color, swatch: () => c.color === 'rating' ? null : c.color, ch: d => { c.color = pick(COLORS, c.color, d); } });
    R.push({ name: 'Size', val: () => Math.round(c.size * 100) + '%', ch: d => { c.size = Math.max(0.5, Math.min(2, Math.round((c.size + d * 0.1) * 10) / 10)); } });
    R.push({ name: 'Pop', val: () => ({ normal: 'FNF jump', big: 'Big hit', bounce: 'Bounce', none: 'Stay still' })[c.pop], ch: d => { c.pop = pick(['normal', 'big', 'bounce', 'none'], c.pop, d); } });
    R.push({ name: 'Combo numbers', val: () => c.combo ? 'On' : 'Off', ch: () => { c.combo = !c.combo; } });
    R.push({ name: 'Combo size', val: () => Math.round(c.comboSize * 100) + '%', ch: d => { c.comboSize = Math.max(0.5, Math.min(2, Math.round((c.comboSize + d * 0.1) * 10) / 10)); } });
    head('HITS');
    R.push({ name: 'Hit splashes', val: () => G.settings.noteSplashes ? 'On' : 'Off', ch: () => { G.settings.noteSplashes = !G.settings.noteSplashes; } });
    R.push({ name: 'Splash size', val: () => ({ small: 'Small', normal: 'Normal', big: 'Big' })[c.splash], ch: d => { c.splash = pick(['small', 'normal', 'big'], c.splash, d); } });
    R.push({ name: 'Splash color', val: () => ({ arrow: 'Same as the arrow', normal: 'Normal', white: 'White', rainbow: 'Rainbow' })[c.splashColor], ch: d => { c.splashColor = pick(['arrow', 'normal', 'white', 'rainbow'], c.splashColor, d); } });
    R.push({ name: 'Hit sound', val: () => c.hit === 'off' ? 'Off' : c.hit, ch: d => { c.hit = pick(Object.keys(HITS), c.hit, d); G.Custom.hitSound(); } });
    R.push({ name: 'Hit sound volume', val: () => Math.round(c.hitVol * 100) + '%', ch: d => { c.hitVol = Math.max(0.1, Math.min(1, Math.round((c.hitVol + d * 0.1) * 10) / 10)); G.Custom.hitSound(); } });
    head('ARROW COLORS');
    for (let l = 0; l < 4; l++) R.push({ name: LANE[l] + ' arrow', val: () => c.hues[l] == null ? 'Normal' : 'Color ' + Math.round(c.hues[l]), swatch: () => 'hsl(' + (c.hues[l] == null ? BASE_HUE[l] : c.hues[l]) + ',90%,55%)', hue: l, ch: d => { const h = c.hues[l] == null ? BASE_HUE[l] : c.hues[l]; c.hues[l] = (h + d * 15 + 360) % 360; }, type: () => { c.hues[l] = null; } });
    R.push({ name: 'All arrows back to normal', val: () => '', type: () => { c.hues = [null, null, null, null]; } });
    head('NOTE SKIN');
    R.push({ name: 'Skin', val: () => { const s = S.skins.find(x => x.id === c.skin) || S.skins[0]; return s.name + (s.locked ? ' (locked)' : ''); }, ch: d => { const ids = S.skins.map(s => s.id); c.skin = pick(ids, ids.includes(c.skin) ? c.skin : 'song', d); S.testNS = null; } });
    R.push({ name: 'Reset everything', val: () => '', type: () => { G.settings.custom = JSON.parse(JSON.stringify(DEF)); S.testNS = null; } });
    return R;
  }

  G.screens.customize = {
    enter() {
      this.bg = new G.Sprite(0, 0).loadImage('preload/images/menuDesat.png'); this.bg.tint = 'mul:#6b4fa0';
      this.bg.setGraphicSize(Math.floor(G.W * 1.1)); this.bg.updateHitbox(); this.bg.screenCenter();
      this.skins = skinList(); this.rows = rows(this); this.sel = 1; this.scroll = 0; this.t = 0;
      this.notes = []; this.nextT = 0.6; this.pops = []; this.spl = []; this.flash = [0, 0, 0, 0]; this.pressed = [0, 0, 0, 0]; this.combo = 0;
      this.testNS = null;
    },
    leave() { G.saveSettings(); },
    ns() {
      if (this.testNS && this.testNS.k === C().skin) return this.testNS.N;
      const id = G.Custom.skin('funkin') || 'funkin';
      // (the play screen's note style maker isn't reachable here: read the same data file)
      const j = id !== 'funkin' ? G.A.json('preload/data/notestyles/' + id + '.json') : null, A = (j && j.assets) || {};
      const path = p => G.A.imagePath(p);
      const N = {
        notes: A.note ? path(A.note.assetPath) : 'shared/images/notes', pre: d => A.note ? A.note.data[['left', 'down', 'up', 'right'][d]].prefix : 'note' + ['Left', 'Down', 'Up', 'Right'][d], sc: A.note && A.note.scale != null ? A.note.scale : 0.7,
        strum: A.noteStrumline ? path(A.noteStrumline.assetPath) : 'shared/images/noteStrumline', spre: d => A.noteStrumline ? (A.noteStrumline.data[['left', 'down', 'up', 'right'][d] + 'Static'] || {}).prefix : 'static' + ['Left', 'Down', 'Up', 'Right'][d] + '0',
        cpre: d => A.noteStrumline ? (A.noteStrumline.data[['left', 'down', 'up', 'right'][d] + 'Confirm'] || {}).prefix : 'confirm' + ['Left', 'Down', 'Up', 'Right'][d] + '0',
        ssc: A.noteStrumline && A.noteStrumline.scale != null ? A.noteStrumline.scale : 0.7,
        judge: r => ({ path: 'preload/images/ui/popup/funkin/' + r + '.png', scale: 0.65 }),
      };
      this.testNS = { k: C().skin, N }; return N;
    },
    move(d) { do { this.sel = (this.sel + d + this.rows.length) % this.rows.length; } while (this.rows[this.sel].head); G.sfx('scroll', { vol: 0.4 }); },
    change(d) { const r = this.rows[this.sel]; if (r.ch) { r.ch(d); G.sfx('scroll', { vol: 0.5 }); } else if (r.type && d === 0) { r.type(); G.sfx('confirm', { vol: 0.5 }); } },
    onAction(a, down, repeat) {
      const m = /^note(\d)$/.exec(a);
      if (m) { if (down && !repeat) this.hit(+m[1]); return true; }
      if (!down) return;
      if (a === 'ui_up') this.move(-1); else if (a === 'ui_down') this.move(1);
      else if (a === 'ui_left') this.change(-1); else if (a === 'ui_right') this.change(1);
      else if (a === 'accept' && !repeat) { const r = this.rows[this.sel]; if (r.type) { r.type(); G.sfx('confirm', { vol: 0.5 }); } else this.change(1); }
      else if (a === 'back' && !repeat) { G.sfx('cancel', { vol: 0.7 }); G.saveSettings(); G.setScreen('mainMenu', {}); }
      return true;
    },
    onWheel(d) { this.move(d); },
    onPointer(type, x, y) {
      if (type !== 'down') return;
      if (x > 760) { const l = Math.max(0, Math.min(3, Math.floor((x - 800) / 112))); this.hit(l); return; }
      if (y < 70 && x < 160) { G.saveSettings(); G.setScreen('mainMenu', {}); return; }
      const i = Math.floor((y - 110 + this.scroll) / 40); if (i < 0 || i >= this.rows.length || this.rows[i].head) return;
      if (i !== this.sel) { this.sel = i; G.sfx('scroll', { vol: 0.4 }); return; }
      const r = this.rows[i]; if (r.type && !r.ch) { r.type(); G.sfx('confirm', { vol: 0.5 }); } else if (r.ch) this.change(x < 380 ? -1 : 1); else if (r.type) r.type();
    },
    // the test area: arrows fall to four strums; press your note keys (or tap the lanes)
    hit(l) {
      this.pressed[l] = 0.12;
      const n = this.notes.find(n => n.l === l && Math.abs(n.t) < 0.2);
      if (!n) return;
      n.done = true; const e = Math.abs(n.t), r = e < 0.045 ? 'sick' : e < 0.09 ? 'good' : e < 0.135 ? 'bad' : 'shit';
      this.flash[l] = 0.15; this.combo = r === 'bad' || r === 'shit' ? 0 : this.combo + 1;
      G.Custom.hitSound(r);
      if (r === 'sick' && G.settings.noteSplashes) this.spl.push({ l, t: 0, v: Math.floor(Math.random() * 2) });
      const c = C(), o = popup(0.45, c); o.r = r; o.age = 0; o.x = 0; o.y = 0; this.pops.push(o);
    },
    update(dt) {
      this.t += dt; this.nextT -= dt;
      if (this.nextT <= 0) { this.nextT = 0.32 + Math.random() * 0.3; this.notes.push({ l: Math.floor(Math.random() * 4), t: 1.6 }); }
      for (const n of this.notes) n.t -= dt;
      this.notes = this.notes.filter(n => !n.done && n.t > -0.3);
      for (let l = 0; l < 4; l++) { this.flash[l] = Math.max(0, this.flash[l] - dt); this.pressed[l] = Math.max(0, this.pressed[l] - dt); }
      for (const p of this.pops) { p.vy += p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.age += dt; if (p.bounce && p.vy > 0 && p.age < 0.5 && !p.hopped) { p.hopped = true; p.vy = -200; } }
      this.pops = this.pops.filter(p => p.age < p.life);
      for (const s of this.spl) s.t += dt; this.spl = this.spl.filter(s => s.t < 0.4);
      const target = Math.max(0, this.sel * 40 - 420); this.scroll += (target - this.scroll) * Math.min(1, dt * 10);
    },
    draw(ctx) {
      G.setScreenT(ctx); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, G.W, G.H);
      this.bg.draw(ctx, null);
      G.setScreenT(ctx);
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 760, G.H);
      G.alpha(ctx, 'CUSTOMIZE', 30, 48, { size: 54 });
      ctx.save(); ctx.beginPath(); ctx.rect(0, 96, 760, G.H - 130); ctx.clip();
      this.rows.forEach((r, i) => {
        const y = 110 + i * 40 - this.scroll + 20; if (y < 80 || y > G.H) return;
        if (r.head) { G.vcr(ctx, r.head, 30, y - 12, { size: 22, color: '#ffd21a' }); return; }
        const on = i === this.sel;
        if (on) { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(20, y - 18, 720, 36); }
        G.vcr(ctx, r.name, 44, y - 12, { size: 22, color: on ? '#fff' : '#bbb' });
        const v = r.val(); const sw = r.swatch && r.swatch();
        if (sw) { ctx.fillStyle = sw; ctx.fillRect(560 - 44, y - 12, 26, 26); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(560 - 44, y - 12, 26, 26); }
        if (v !== '') G.vcr(ctx, (r.ch && on ? '< ' : '') + v + (r.ch && on ? ' >' : ''), 740, y - 12, { size: 22, align: 'right', color: on ? '#fff' : '#ddd' });
        else if (on) G.vcr(ctx, 'ENTER', 740, y - 12, { size: 22, align: 'right', color: '#fff' });
      });
      ctx.restore();
      G.vcr(ctx, G.touchMode ? 'Tap a row, tap again to change it. Tap the arrows to test.' : 'UP/DOWN pick  LEFT/RIGHT change  ENTER type/reset  your note keys = test', 30, G.H - 30, { size: 16, color: '#aaa' });
      this.drawTest(ctx);
    },
    drawTest(ctx) {
      const N = this.ns(), x0 = 800, y0 = 120, gap = 112;
      G.vcr(ctx, 'TEST', x0, 60, { size: 26 });
      const st = G.Sparrow.load(N.strum), nt = G.Sparrow.load(N.notes);
      for (let l = 0; l < 4; l++) {
        const x = x0 + l * gap;
        const f = st && G.Sparrow.byPrefix(st, this.flash[l] > 0 ? N.cpre(l) : N.spre(l))[0];
        if (f) { ctx.save(); ctx.translate(x, y0); ctx.scale(N.ssc * (this.pressed[l] > 0 ? 0.92 : 1), N.ssc * (this.pressed[l] > 0 ? 0.92 : 1)); G.imgFilter = G.Custom.noteFilter(l); G.Sparrow.draw(ctx, st, f); G.imgFilter = null; ctx.restore(); }
      }
      for (const n of this.notes) {
        const f = nt && G.Sparrow.byPrefix(nt, N.pre(n.l))[0]; if (!f) continue;
        ctx.save(); ctx.translate(x0 + n.l * gap, y0 + n.t * 420); ctx.scale(N.sc, N.sc); G.imgFilter = G.Custom.noteFilter(n.l); G.Sparrow.draw(ctx, nt, f); G.imgFilter = null; ctx.restore();
      }
      // splashes (FNF's sheet, sized + colored like in a song)
      const sp = G.Sparrow.load('shared/images/noteSplashes'), c = C();
      for (const s of this.spl) {
        const pre = ['note impact ' + (s.v + 1) + ' purple0', 'note impact ' + (s.v + 1) + (s.v ? ' blue0' : '  blue0'), 'note impact ' + (s.v + 1) + ' green0', 'note impact ' + (s.v + 1) + ' red0'][s.l];
        const fr = sp && G.Sparrow.byPrefix(sp, pre); if (!fr || !fr.length) continue;
        const f = fr[Math.min(fr.length - 1, Math.floor(s.t * 24))], k = { small: 0.7, normal: 1, big: 1.35 }[c.splash] || 1;
        ctx.save(); ctx.translate(x0 + s.l * gap + 55, y0 + 55); ctx.scale(k, k); ctx.translate(-f.fw * 0.5, -f.fh * 0.5); ctx.globalAlpha = 0.8;
        G.imgFilter = c.splashColor === 'arrow' ? G.Custom.noteFilter(s.l) : c.splashColor === 'white' ? 'adj:90,0,0,-100' : null; G.Sparrow.draw(ctx, sp, f); G.imgFilter = null; ctx.restore();
      }
      // ratings
      for (const p of this.pops) {
        const a = p.age > p.fadeAt ? Math.max(0, 1 - (p.age - p.fadeAt) / 0.2) : 1, k = p.grow ? 1 + p.grow * Math.max(0, 1 - p.age / 0.12) : 1;
        const x = 1020 + p.x, y = 430 + p.y;
        if (c.mode === 'pictures') { const im = G.A.image(N.judge(p.r).path); if (im) { const w = im.width * 0.65 * c.size * k, h = im.height * 0.65 * c.size * k; ctx.save(); ctx.globalAlpha = a; ctx.drawImage(G.srcImg(im), x - w / 2, y - h / 2, w, h); ctx.restore(); } }
        else drawWord(ctx, c.words[p.r], x, y, 56 * c.size * k, c.color === 'rating' ? RCOL[p.r] : c.color, a);
      }
      if (c.combo && this.combo >= 2) G.vcr(ctx, 'COMBO ' + this.combo, 1020, 560, { size: Math.round(24 * c.comboSize), align: 'center', outline: 3 });
    },
  };
})();
