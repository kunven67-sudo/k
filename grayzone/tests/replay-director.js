// Director for the side-by-side test: the game re-enacts the reference clip frame by frame (30 fps).
// The black guy plays his traced motion ('full'); the gray guys are real game enemies told what to do and when.
window.DIRECTOR = (function () {
  const W = G.world, FX = G.fx;
  const D = {};
  const U = G.ROTO_META ? G.ROTO_META.K : 2.35;
  const px = x => (x - 515) / U;               // clip pixel x -> world x
  D.setup = () => {
    G.manual = true; G.hideHUD = true;
    G.save.settings.hints = false; G.save.settings.blood = 1; G.save.settings.blur = true;
    G.ui.startFight(1);
    const f = W.fight; f.state = 'fight'; f.spawnT = 1e9; f.total = 999; W.banner = null;
    W.camLock = { x: 0, y: (0.8 * 576 - (G.ROTO_META ? G.ROTO_META.FY : 469)) / (576 / W.VIEW_H) };  // the clip's floor line
    W.enemies = [];
    const p = W.player; p.replay = true; p.x = 0; p.y = 0; p.f = 1; p.weapon = 'sniper';
    p.stick.playRoto('full', { blend: 0 }); p.stick.update(0); p.stick.solve();
    D.grays = {};
  };
  // where the traced rifle's muzzle is right now (world) + which way it points
  D.muzzle = () => {
    const p = W.player, rw = p.stick.rw; if (!rw) return null;
    const s = rw.len / 101.9, lx = rw.x + Math.cos(rw.a) * 77.5 * s, ly = rw.y + Math.sin(rw.a) * 77.5 * s;
    return { x: p.x + p.f * lx, y: p.y + ly, a: p.f === 1 ? rw.a : Math.PI - rw.a };
  };
  D.shoot = (power = 1.2, target) => {
    const m = D.muzzle(); if (!m) return;
    if (target) { const e = D.grays[target.id]; const tx = e ? (e.rag ? e.rag.x : e.x) : target.x, ty = (target.y != null ? target.y : -55) + (e ? e.dz || 0 : 0); m.a = Math.atan2(ty - m.y, tx - m.x); }
    const dx = Math.cos(m.a), dy = Math.sin(m.a);
    FX.bigFlash(m.x + dx * 22, m.y + dy * 22, power); FX.muzzle(m.x, m.y, m.a, 2.2);
    FX.streak(m.x, m.y, m.x + dx * 1400, m.y + dy * 1400, power);
    FX.smoke(m.x, m.y, dx * 120, dy * 120, 4, 1.1); FX.shake(0.45);
    return m;
  };
  // gray guy helpers
  D.gray = (id, xpx, o = {}) => {
    const e = new G.Enemy(G.ENEMIES.grunt, W.fight.plan, 1);
    e.x = px(xpx); e.y = 0; e.f = o.f || -1; e.dz = o.dz || 0; e.atkCd = 1e9; e.director = true;
    e.stick.x = e.x; e.stick.f = e.f; e.stick.play(o.clip || 'tstand', { blend: 0 }); e.stick.update(0); e.stick.solve();
    W.enemies.push(e); D.grays[id] = e; return e;
  };
  // sprint toward a clip-pixel x and stop there (upright sprint like the clip)
  D.hooks = [];
  D.sprintTo = (id, xpx, speed = 330, then = 'tstand') => {
    const e = D.grays[id], tx = px(xpx); e.f = tx > e.x ? 1 : -1; e.vx = e.f * speed; e.dClip = 'sprint'; e.dSpeed = speed / 300;
    D.hooks.push(() => { if (e.director && e.vx && (tx - e.x) * Math.sign(e.vx) <= 0) { e.x = tx; e.vx = 0; e.dClip = then; e.dSpeed = 1; return true; } });
  };
  D.tween = (id, xpx, frames) => { const e = D.grays[id], x0 = e.x, x1 = px(xpx); let k = 0; D.hooks.push(() => { k++; const u = Math.min(1, k / frames); const v = 1 - Math.pow(1 - u, 2); e.x = x0 + (x1 - x0) * v; e.vx = 0; return u >= 1; }); };
  // lay a downed guy out flat at an exact spot (clip pixels), sliding there over a few frames
  D.layFlat = (id, headPx, feetPx, frames = 8) => {
    const e = D.grays[id], rag = e.rag; if (!rag) return;
    const hx = px(headPx), fx = px(feetPx), dir = Math.sign(fx - hx) || 1, L = Math.abs(fx - hx), s = e.s || 1;
    const T = { head: [hx, -11], neck: [hx + dir * L * 0.16, -4], hip: [hx + dir * L * 0.5, -4], k1: [hx + dir * L * 0.75, -5], f1: [fx, -4], k2: [hx + dir * L * 0.74, -3], f2: [fx - dir * 4, -3],
      e1: [hx + dir * L * 0.28, -9], h1: [hx + dir * L * 0.42, -5], e2: [hx + dir * L * 0.25, -3], h2: [hx + dir * L * 0.36, -3] };
    let k = 0; const from = {}; for (const j in T) from[j] = { x: rag.pts[j].x, y: rag.pts[j].y };
    D.hooks.push(() => { k++; const u = Math.min(1, k / frames), v = 1 - Math.pow(1 - u, 3);
      for (const j in T) { const p = rag.pts[j]; p.x = from[j].x + (T[j][0] - from[j].x) * v; p.y = from[j].y + (T[j][1] - from[j].y) * v; p.px = p.x; p.py = p.y; }
      rag.asleep = u >= 1; e.stateT = 0; return u >= 1; });
  };
  D.face = (id, f) => { const e = D.grays[id]; e.f = f; e.stick.f = f; };
  D.hit = (id, o) => { const e = D.grays[id]; return e.hurt(o.dmg || 1, Object.assign({ dirx: 1, kind: 'melee' }, o)); };
  D.kill = (id, o) => { const e = D.grays[id]; e.hp = 1; return e.hurt(999, Object.assign({ dirx: 1, kind: 'bullet', big: true }, o)); };
  D.TL = [];
  D.at = (f, fn, first) => first ? D.TL.unshift([f, fn]) : D.TL.push([f, fn]);
  D.step = f => {
    if (f > 0) { G.stepSim(1 / 60); G.stepSim(1 / 60); }   // exactly like the game runs (60 steps a second)
    for (const ev of D.TL) if (ev[0] === f) ev[1]();
    D.hooks = D.hooks.filter(h => !h());
    G.renderNow();
  };
  // ---- gray guys (positions in clip pixels, frame = 30 fps index) ----
  D.at(0, () => { D.gray('g1', 610, { f: -1, dz: 10 }); });
  D.at(22, () => { D.hit('g1', { dirx: 1, react: 'head', x: px(600), y: -100 }); G.fx.spark(px(598), -102, -1, 6); });
  D.at(30, () => { D.hit('g1', { dirx: 1, react: 'stomach', x: px(620), y: -60 }); D.grays.g1.stunT = 99; D.tween('g1', 765, 6); G.fx.spark(px(625), -62, -1, 7); });
  D.at(65, () => { D.kill('g1', { dirx: 1, knock: 2900, up: 300, x: D.grays.g1.x, y: -55 }); });
  D.at(74, () => { const e = D.gray('g2', -40, { f: 1, dz: 6, clip: 'sprint' }); D.sprintTo('g2', 235, 700, 'sprint'); });
  D.at(80, () => { D.sprintTo('g2', 330, 260, 'sprint'); });
  D.at(83, () => { D.kill('g2', { dirx: -1, knock: 2500, up: 420, x: D.grays.g2.x, y: -70 }); });
  D.at(88, () => { D.gray('g3', 1080, { f: -1, dz: 4, clip: 'sprint' }); D.sprintTo('g3', 575, 640); });
  D.at(99, () => { D.hit('g3', { dirx: 1, react: 'head', x: px(585), y: -100 }); G.fx.spark(px(585), -100, 1, 6); });
  D.at(103, () => { D.grays.g3.foldOver(1, 99); });
  D.at(114, () => { D.hit('g3', { dirx: -1, knock: 160, up: -300, knockdown: true, x: px(570), y: -80, kind: 'melee' }); G.fx.spark(px(565), -60, 1, 8); G.fx.shake(0.35); D.grays.g3.stunT = 99; });
  D.at(118, () => { D.layFlat('g3', 390, 650, 14); });
  D.at(141, () => { const e = D.grays.g3; D.kill('g3', { dirx: -1, knock: 60, up: -120, x: px(395), y: -8 }); G.fx.burst(px(395), -6, -0.3, -1, 1.2); });
  D.at(143, () => { D.gray('g4', 1080, { f: -1, dz: 6, clip: 'sprint' }); D.sprintTo('g4', 690, 700); });
  D.at(153, () => { D.grays.g4.foldOver(1, 0.45); G.fx.spark(px(655), -62, 1, 7); D.tween('g4', 700, 5); });
  D.at(168, () => { D.hit('g4', { dirx: 1, react: 'head', x: px(660), y: -100 }); G.fx.spark(px(660), -104, 1, 7); });
  D.at(176, () => { D.tween('g4', 505, 10); });
  D.at(186, () => { const e = D.grays.g4; e.state = 'held'; e.stick.playRoto('grayIdle'); });
  D.at(214, () => { const e = D.grays.g4; e.stick.play('slump', { restart: true, blend: 0.1 }); });
  D.at(206, () => { D.gray('g5', 1080, { f: -1, dz: 4, clip: 'sprint' }); D.sprintTo('g5', 860, 700, 'sprint'); });
  D.at(212, () => { D.kill('g5', { dirx: 1, knock: 2300, up: 380, x: D.grays.g5.x, y: -70 }); });
  D.at(232, () => { G.fx.spark(D.grays.g4.x + 4, -98, -1, 6); });
  D.at(248, () => { const e = D.grays.g4; e.state = 'chase'; D.kill('g4', { dirx: -1, knock: 200, up: 40, x: e.x, y: -40, kind: 'melee', big: false }); });
  D.at(284, () => { D.gray('g6', -60, { f: 1, dz: 8, clip: 'sprint' }); D.sprintTo('g6', 230, 760, 'sprint'); });
  D.at(291, () => { G.fx.spark(D.grays.g6.x + 4, -104, -1, 7); D.kill('g6', { dirx: -1, knock: 520, up: 260, x: D.grays.g6.x, y: -100, kind: 'melee', big: false }); });
  // ---- the four sniper shots (flash frames in the clip) ----
  D.at(65, () => D.shoot(1.25, { id: 'g1', y: -48 }), true); D.at(83, () => D.shoot(1.15, { id: 'g2', y: -62 }), true); D.at(141, () => D.shoot(1.2, { id: 'g3', y: -6 }), true); D.at(212, () => D.shoot(1.2, { id: 'g5', y: -62 }), true);
  return D;
})();
