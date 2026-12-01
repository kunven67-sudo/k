'use strict';
// GRAYZONE: the reference clip's moves, playable. Every move plays the animation traced from the clip
// (tools/roto -> js/roto-data.js); hits, sparks, flashes and blood fire on the clip's own frames.
(function () {
  const W = G.world, FX = G.fx, A = G.audio, I = G.input, P = G.Player.prototype;
  const { clamp, rand, sign } = G;
  const lv = id => (G.save.body[id] || 0);
  const str = () => 1 + 0.12 * lv('strength');
  const wl = () => 1 + 0.16 * (G.save.wlvl.sniper || 0);
  const RIFLE_LEN = () => (G.ROTO_META && G.ROTO_META.rifleUnits) || 113.6;
  const crouchHeld = () => I.keys.KeyS || I.keys.ArrowDown;

  // enemies along the facing direction between a and b units (negative = behind)
  function around(p, a, b, o = {}) {
    const out = [];
    for (const e of W.enemies) {
      if (!e.alive() || (e.state === 'held' && !o.held)) continue;
      if (o.standing && !e.standing()) continue;
      const dx = (e.x - p.x) * p.f;
      if (dx < a || dx > b || Math.abs(e.y - p.y) > 90) continue;
      out.push(e);
    }
    return out.sort((x, y) => Math.abs(x.x - p.x) - Math.abs(y.x - p.x));
  }
  const jointsOf = e => e.state === 'down' && e.rag ? e.rag.pts : e.stick.W;
  const headOf = e => { const J = jointsOf(e); return { x: J.head.x, y: J.head.y + (e.dz || 0) }; };
  const chestOf = e => { const J = jointsOf(e); return { x: (J.neck.x + J.hip.x) / 2, y: (J.neck.y + J.hip.y) / 2 + (e.dz || 0) }; };

  function strike(p, list, o) {
    let hit = 0;
    for (const e of list) {
      const at = o.where === 'head' ? headOf(e) : chestOf(e);
      e.hurt((o.dmg || 18) * str() * wl(), { dirx: o.dirx || p.f, react: o.react, knock: o.knock || 160, knockdown: !!o.knockdown, up: o.up, x: at.x, y: at.y, kind: 'melee' });
      FX.spark(at.x - (o.dirx || p.f) * 4, at.y, -(o.dirx || p.f), o.sparks || 7);
      hit++;
      if (o.one) break;
    }
    if (hit) { A.play(o.sound || 'kick', { vol: 0.9 }); FX.stop(o.stop || 0.05); FX.shake(o.shake || 0.22); p.gainFocus(6); }
    else A.play('whoosh', { vol: 0.45, rate: 0.9 });
    return hit;
  }

  // ---------------- the moves (clip = traced segment, root = how much of the clip's travel to keep) ----------------
  const MOVES = G.CLIP_MOVES = {
    butt: { clip: 'vButt', rifle: 1, root: 1, combo: 'swing', on: { hit: p => strike(p, around(p, 0, 92, { standing: true }), { react: 'head', where: 'head', dmg: 16, one: true }) } },
    swing: { clip: 'vSwing', rifle: 1, root: 0.6, combo: 'smash', on: { hit: p => strike(p, around(p, 0, 105, { standing: true }), { react: 'stomach', dmg: 20, knock: 120 }) } },
    smash: { clip: 'vSmash', rifle: 1, root: 0.6, on: { hit: p => strike(p, around(p, -10, 100), { knockdown: true, up: -420, knock: 170, dmg: 38, sparks: 9, shake: 0.42, stop: 0.07, sound: 'kick' }) } },
    backButt: { clip: 'vBackButt', rifle: 1, root: 1, on: { hit: p => strike(p, around(p, -100, 6, { standing: true }), { react: 'head', where: 'head', dmg: 16, dirx: -p.f, one: true }) } },
    frontKick: { clip: 'vFrontKick', body: 1, root: 0.7, combo: 'highKick', on: { hit: p => strike(p, around(p, 0, 96, { standing: true }), { react: 'stomach', dmg: 22, knock: 160, sound: 'kick' }) } },
    highKick: { clip: 'vHighKick', body: 1, rifle: 1, root: 0.7, on: { hit: p => strike(p, around(p, 0, 102, { standing: true }), { react: 'head', where: 'head', dmg: 30, knock: 280, knockdown: G.hasMove('ironkick'), up: 200, sparks: 8, shake: 0.3 }) } },
    toss: { clip: 'vToss', rifle: 1, root: 0.3, speed: p => 0.73 / Math.max(0.3, G.wstat('sniper').reload),
      on: { release: () => A.play('whoosh', { vol: 0.5, rate: 0.6 }), catch: p => { p.ammo.sniper = G.wstat('sniper').mag; A.play('bolt', { vol: 0.7 }); } } },
    recoil: { clip: 'vRecoil', root: 0.2, on: { bolt: p => { A.play('bolt', { vol: 0.6 }); FX.shell(p.stick.W.neck.x, p.stick.W.neck.y, p.f, true); } }, then: p => (p.ammo.sniper <= 0 ? p.startMove('toss') : crouchHeld() ? p.enterSumo() : null) },
    vault: { clip: 'vVault', root: 1, invuln: 1, on: { plant: () => A.play('clang', { vol: 0.5, rate: 0.8 }) }, then: p => p.enterHang() },
    downShot: { clip: 'vDownShot', root: 0.6, invuln: 1, then: p => p.startMove('land') },
    land: { clip: 'vLand', root: 0.6, on: { land: () => A.play('fall', { vol: 0.25, rate: 1.6 }) } },
    overVault: { clip: 'vOverVault', root: 1, invuln: 1, on: { hook: () => A.play('clang', { vol: 0.45, rate: 1.2 }), land: p => p.settleHostage() }, then: p => p.enterShield() },
    smack: { clip: 'vSmack', rifle: 1, root: 0.3, on: { hit: p => p.smackHostage() }, then: p => p.startMove('shove') },
    shove: { clip: 'vShove', root: 0.3, on: { release: p => p.releaseHostage(true) } },
    cool: { clip: 'vCool', root: 0, then: p => p.holdPose('pCool') },
    wave: { clip: 'vWave', root: 0 },
    throwMag: { clip: 'vDuckThrow', root: 0.5, on: { throw: p => p.throwMag() }, then: p => { if (p.ammo.sniper <= 0) p.startMove('toss'); } },
  };

  // ---------------- move engine ----------------
  P.startMove = function (name, o = {}) {
    const d = MOVES[name], st = this.stick; if (!d || !G.ROTO || !G.ROTO[d.clip]) return false;
    if (o.f) this.f = o.f;
    st.f = this.f;
    this.state = 'move'; this.stateT = 0; this.move = { name, d, t: 0, comboQueued: false };
    st.rotoAim = null; st.noStep = false;
    st.playRoto(d.clip, { restart: true, blend: o.blend != null ? o.blend : 0.06, speed: d.speed ? d.speed(this) : 1 });
    st.smearOn = !!d.body; st.smearRifle = !!d.rifle;
    this.vx = 0; this.crouch = false;
    if (d.invuln) this.invuln = Math.max(this.invuln, 9);
    return true;
  };
  P.endMove = function (toNormal = true) {
    const st = this.stick, d = this.move && this.move.d;
    if (this.move) this.lastMove = { name: this.move.name, t: W.time };
    if (d && d.invuln) this.invuln = 0.15;
    this.move = null; st.smearOn = false; st.smearRifle = false; st.rotoAim = null;
    if (toNormal) { this.state = 'normal'; st.stopRoto(0.1); st.noStep = false; }
  };
  P.tickCommon = function (dt) {
    this.switchT = (this.switchT || 0) + dt; this.stateT += dt; this.fireCd -= dt; this.invuln -= dt; this.hurtT += dt; this.sinceHurt += dt;
    this.rollCd -= dt; this.comboT -= dt; this.lastShot += dt; this.recoil = G.damp(this.recoil, 0, 14, dt);
    if (lv('recovery') && this.sinceHurt > 3) this.hp = Math.min(this.maxHp, this.hp + 0.7 * lv('recovery') * dt);
    if (this.boltT > 0) { this.boltT -= dt; if (this.boltT <= 0) { A.play('bolt', { vol: 0.6 }); const g = this.gripW; FX.shell(g.x, g.y - 4, this.f, true); } }
    this.mouseW = W.screenToWorld(I.mx, I.my);
  };
  // play the stick one step, move the body by the clip's travel, keep him in the arena
  P.stepStick = function (dt, rootK) {
    const st = this.stick;
    st.x = this.x; st.y = this.y; st.f = this.f;
    st.update(dt);
    if (st.roto && st.rootDelta) this.x += this.f * st.rootDelta * st.s * (rootK == null ? 1 : rootK);
    this.x = clamp(this.x, -G.ARENA, G.ARENA); this.y = 0; this.vy = 0; this.onGround = true;
    st.x = this.x; st.solve();
  };
  P.updateMove = function (dt, ctrl) {
    const m = this.move, d = m.d, st = this.stick;
    m.t += dt;
    // combo: press again during the last part of the move (or right after) to chain
    if (ctrl && d.combo) {
      const want = (d.combo === 'swing' || d.combo === 'smash') ? I.pressed.KeyF : I.mPressed[2];
      if (want) m.comboQueued = true;
    }
    this.stepStick(dt, d.root);
    for (const e of st.takeEvents()) if (d.on && d.on[e]) d.on[e](this);
    if (this.dead || this.state !== 'move' || this.move !== m) return;
    if (st.done()) {
      const next = m.comboQueued && d.combo && MOVES[d.combo] ? d.combo : null;
      this.endMove(false);
      if (next) { const t = this.pickTarget(); this.startMove(next, { f: t ? sign(t.x - this.x) : this.f }); return; }
      if (d.then) { d.then(this); if (this.state !== 'move' && this.state !== 'sumo' && this.state !== 'hang' && this.state !== 'shield' && this.state !== 'pose') { this.state = 'normal'; st.stopRoto(0.1); } return; }
      this.state = 'normal'; st.stopRoto(0.1);
    }
  };
  P.pickTarget = function (range = 140) {
    let best = null, bd = 1e9;
    for (const e of W.enemies) { if (!e.alive() || e.state === 'held') continue; const d = Math.abs(e.x - this.x); if (d < range && d < bd && Math.abs(e.y - this.y) < 90) { bd = d; best = e; } }
    return best;
  };

  // ---------------- held poses with aiming (sumo crouch, upside-down hang, behind the hostage) ----------------
  P.holdPose = function (name, state = 'pose') {
    this.state = state; this.stateT = 0; this.poseName = name; this.coolMouse = { x: I.mx, y: I.my };
    this.stick.playRoto(name, { restart: true, blend: 0.09 });
    this.stick.noStep = state !== 'pose';   // aiming poses stay smooth
  };
  P.aimRoto = function (lo, hi, allowTurn) {
    const st = this.stick, R = st.RL; if (!R) return;
    const N = R.neck, sw = { x: this.x + this.f * N.x * st.s, y: this.y + N.y * st.s };
    const Aw = Math.atan2(this.mouseW.y - sw.y, this.mouseW.x - sw.x);
    if (allowTurn) { const nf = this.mouseW.x >= this.x ? 1 : -1; if (nf !== this.f) { this.f = nf; st.f = nf; } }
    let a = clamp(st.localAngle(Aw), lo, hi);
    const wd = G.WEAPONS.sniper, k = (RIFLE_LEN() / 101.9) / (wd.art || 1);
    const hx = wd.hold[0] * k, hy = wd.hold[1] * k;
    st.rotoAim = { gx: N.x + Math.cos(a) * hx - Math.sin(a) * hy, gy: N.y + Math.sin(a) * hx + Math.cos(a) * hy, a, sx: wd.sup[0] * k, sy: wd.sup[1] * k, len: RIFLE_LEN(), wt: 1 };
    this.gunA = a;
  };
  P.enterSumo = function () { this.endMove(false); this.crouch = true; this.holdPose('pSumo', 'sumo'); };
  P.enterHang = function () { this.endMove(false); this.crouch = true; this.invuln = 9; this.holdPose('pHang', 'hang'); this.hangT = 0; };
  P.enterShield = function () { this.endMove(false); this.crouch = true; this.holdPose('pShield', 'shield'); this.shieldT = 0; };

  // the muzzle of the traced / aimed rifle while a clip pose is showing
  const baseMuzzle = P.muzzle;
  P.muzzle = function () {
    const st = this.stick;
    if (st.roto && st.rw && this.weapon === 'sniper') {
      const rw = st.rw, s = rw.len / 101.9, lx = rw.x + Math.cos(rw.a) * 77.5 * s, ly = rw.y + Math.sin(rw.a) * 77.5 * s;
      return { x: this.x + this.f * lx * st.s, y: this.y + ly * st.s, a: st.worldAngle(rw.a), gx: this.x + this.f * rw.x * st.s, gy: this.y + rw.y * st.s };
    }
    return baseMuzzle.call(this);
  };

  P.updateHeld = function (dt, ctrl) {
    const st = this.stick;
    if (this.state === 'sumo') {
      this.aimRoto(-1.15, 0.85, true);
      this.stepStick(dt, 0);
      if (!ctrl) return;
      if (I.pressed.Space || I.pressed.KeyW) { this.leaveHeld(); this.startMove('vault'); return; }
      if (I.pressed.KeyF) { this.leaveHeld(); this.startMove('butt', { f: this.f }); return; }
      if (!crouchHeld() || I.keys.KeyA || I.keys.KeyD) { this.leaveHeld(); return; }
      if (I.mPressed[2]) { this.leaveHeld(); this.startMove('frontKick', { f: this.f }); return; }
      if (I.pressed.KeyR && this.ammo.sniper < G.wstat('sniper').mag) { this.startMove('toss'); return; }
      if (I.mPressed[0] && this.fireCd <= 0) {
        if (this.ammo.sniper <= 0) { A.play('dry', { vol: 0.6 }); this.startMove('toss'); return; }
        this.fire(); this.startMove('recoil', { blend: 0.03 });
      }
    } else if (this.state === 'hang') {
      this.hangT += dt;
      this.aimRoto(0.25, 2.9, false);
      this.stepStick(dt, 0);
      const fireNow = ctrl && I.mPressed[0] && this.ammo.sniper > 0;
      if (fireNow || this.hangT > 0.9) {
        if (fireNow) this.fire();
        this.crouch = false; this.startMove('downShot', { blend: 0.04 });
      }
    } else if (this.state === 'shield') {
      this.shieldT += dt;
      const h = this.grabbed;
      if (!h || !h.alive() || h.state !== 'held') { this.grabbed = null; this.leaveHeld(); return; }
      h.x = this.x - this.f * 8; h.f = this.f; h.stick.f = this.f;
      this.aimRoto(-0.6, 0.45, false);
      this.stepStick(dt, 0);
      if (!ctrl) return;
      if (I.pressed.KeyE || this.shieldT > 6) { this.startMove('smack'); return; }
      if (I.mPressed[2] && this.ammo.sniper > 0) { this.state = 'grab'; this.executeShot(h); this.leaveHeld(); return; }
      if (I.mPressed[0] && this.fireCd <= 0) {
        if (this.ammo.sniper <= 0) { A.play('dry', { vol: 0.6 }); return; }
        this.fire();
      }
    } else if (this.state === 'pose') {   // cool pose: any input ends it
      this.stepStick(dt, 0);
      const moved = Math.hypot(I.mx - this.coolMouse.x, I.my - this.coolMouse.y) > 40;
      if (!ctrl || moved || I.mPressed[0] || I.mPressed[2] || Object.keys(I.pressed).length || I.keys.KeyA || I.keys.KeyD) this.leaveHeld();
    }
  };
  P.leaveHeld = function () { this.state = 'normal'; this.crouch = false; this.stick.rotoAim = null; this.stick.stopRoto(0.1); this.stick.noStep = false; this.idleT = 0; };

  // ---------------- human shield ----------------
  P.startOverVault = function (e) {
    this.grabbed = e; e.state = 'held'; e.vx = 0; e.stick.playRoto('grayIdle');
    this.vaultFrom = this.x;
    return this.startMove('overVault', { f: sign(e.x - this.x) || this.f });
  };
  P.settleHostage = function () { const h = this.grabbed; if (h && h.alive()) { h.x = this.x - this.f * 8; h.f = this.f; } };
  P.smackHostage = function () {
    const h = this.grabbed; if (!h || !h.alive()) return;
    const hd = headOf(h); FX.spark(hd.x, hd.y - 4, -this.f, 7); A.play('kick', { vol: 0.85 }); FX.shake(0.18); FX.stop(0.04);
    h.hp -= 18 * str();
  };
  P.releaseHostage = function (kill) {
    const h = this.grabbed; this.grabbed = null;
    if (!h || !h.alive()) return;
    h.state = 'chase';
    if (kill) h.hurt(9999, { dirx: -this.f, knock: 320, up: 80, x: h.x, y: -50, kind: 'melee', exec: true });
  };

  // ---------------- the magazine throw ----------------
  W.playerMags = [];
  P.throwMag = function () {
    const h = this.stick.W.h1, t = around(this, 0, 520)[0];
    const tx = t ? headOf(t).x : this.x + this.f * 400, ty = t ? headOf(t).y : this.y - 90;
    const a = Math.atan2(ty - h.y, tx - h.x), sp = 820;
    const m = FX.mag(h.x, h.y, Math.cos(a) * sp, Math.sin(a) * sp); m.from = this.x; W.playerMags.push(m);
    this.ammo.sniper = 0; A.play('whoosh', { vol: 0.6, rate: 1.3 });
  };
  function checkMags() {
    for (let i = W.playerMags.length - 1; i >= 0; i--) {
      const m = W.playerMags[i];
      if (!m.flying || Math.abs(m.x - m.from) > 700) { W.playerMags.splice(i, 1); continue; }
      for (const e of W.enemies) {
        if (!e.alive() || e.state === 'held') continue;
        const hd = headOf(e);
        if (Math.hypot(hd.x - m.x, hd.y - m.y) < 17 * (e.s || 1)) {
          const dir = sign(m.vx);
          FX.magBounce(m); FX.spark(hd.x - dir * 3, hd.y, -dir, 8); A.play('clang', { vol: 0.6 }); A.play('punch', { vol: 0.8 }); FX.shake(0.2); FX.stop(0.05);
          e.hurt(20 * str(), { dirx: dir, knockdown: !e.boss, up: 140, knock: 320, x: hd.x, y: hd.y, kind: 'melee' });
          if (e.rag) { const h = e.rag.h || 1 / 120; e.rag.pts.head.px -= dir * 380 * h; e.rag.pts.neck.px -= dir * 260 * h; e.rag.pts.f1.px += dir * 160 * h; e.rag.pts.f2.px += dir * 150 * h; e.rag.pts.f1.py += 200 * h; e.rag.pts.f2.py += 180 * h; }
          W.playerMags.splice(i, 1); break;
        }
      }
    }
  }
  const baseWorldUpdate = W.update;
  W.update = rdt => { baseWorldUpdate(rdt); if (W.mode === 'fight') checkMags(); };
  const baseClear = W.clear;
  W.clear = () => { baseClear(); W.playerMags = []; };

  // ---------------- sniper reload = the toss-and-catch twirl ----------------
  const baseReload = P.startReload;
  P.startReload = function () {
    if (this.weapon === 'sniper' && G.ROTO && G.ROTO.vToss) {
      if (this.ammo.sniper >= G.wstat('sniper').mag || this.state === 'move') return;
      if (['normal', 'sumo'].includes(this.state) && this.onGround) { if (this.state === 'sumo') this.leaveHeld(); this.startMove('toss'); }
      return;
    }
    return baseReload.call(this);
  };

  // ---------------- input: start the clip moves ----------------
  P.clipInput = function () {
    const sn = this.weapon === 'sniper', st = this.stick;
    if (!this.onGround) return false;
    const target = this.pickTarget(150);
    const faceT = target ? (sign(target.x - this.x) || this.f) : this.f;
    // a combo press that comes just after the move ended still chains (0.3 s grace)
    const lm = this.lastMove, fresh = lm && W.time - lm.t < 0.3;
    if (fresh && I.mPressed[2] && lm.name === 'frontKick') { I.mPressed[2] = false; return this.startMove('highKick', { f: faceT }); }
    if (fresh && I.pressed.KeyF && sn && MOVES[lm.name] && MOVES[lm.name].combo && (lm.name === 'butt' || lm.name === 'swing')) return this.startMove(MOVES[lm.name].combo, { f: faceT });
    // F: rifle moves (butt strike > stomach swing > smash), backward butt when the guy is behind you
    if (I.pressed.KeyF && sn) {
      const front = around(this, 0, 110, { standing: true }), back = around(this, -110, 0, { standing: true });
      if (!front.length && back.length) return this.startMove('backButt');
      return this.startMove('butt', { f: front.length ? this.f : faceT });
    }
    // right click: front kick > high kick (any weapon)
    if (I.mPressed[2]) { I.mPressed[2] = false; return this.startMove('frontKick', { f: target ? faceT : this.f }); }
    if (!sn) return false;
    // S + jump: pole vault on the rifle into the upside-down shot
    if ((crouchHeld() || I.pressed.KeyS) && (I.pressed.Space || I.pressed.KeyW)) { I.pressed.Space = I.pressed.KeyW = false; return this.startMove('vault'); }
    // E: vault over the guy in front into a human shield
    if (I.pressed.KeyE) {
      const e = around(this, -10, 95, { standing: true })[0];
      if (e && !e.def.nograb) { I.pressed.KeyE = false; return this.startOverVault(e); }
      return false;
    }
    // G: duck and throw the magazine
    if (I.pressed.KeyG && this.ammo.sniper > 0) return this.startMove('throwMag', { f: target ? faceT : this.f });
    // T: "come on"
    if (I.pressed.KeyT) return this.startMove('wave');
    // hold S: the sumo crouch aim
    if (crouchHeld() && !I.keys.KeyA && !I.keys.KeyD) { this.enterSumo(); return true; }
    return false;
  };

  // ---------------- hook into the player's update ----------------
  const HELD = ['sumo', 'hang', 'shield', 'pose'];
  const baseUpdate = P.update;
  P.update = function (dt) {
    if (this.replay || this.dead) return baseUpdate.call(this, dt);
    const ctrl = W.fight && W.fight.state === 'fight';
    if (this.state === 'move') { this.tickCommon(dt); this.updateMove(dt, ctrl); return; }
    if (HELD.includes(this.state)) { this.tickCommon(dt); this.updateHeld(dt, ctrl); return; }
    if (this.state === 'normal' && ctrl && this.clipInput()) {
      if (this.state === 'move') { this.tickCommon(dt); this.updateMove(dt, ctrl); return; }
      if (HELD.includes(this.state)) { this.tickCommon(dt); this.updateHeld(dt, ctrl); return; }
    }
    baseUpdate.call(this, dt);
    // empty rifle: the toss-and-catch reload starts by itself
    if (this.state === 'normal' && ctrl && this.weapon === 'sniper' && this.onGround && this.ammo.sniper <= 0 && this.fireCd < 0.6) { this.startMove('toss'); return; }
    // standing still with the rifle for a bit: the clip's cool pose
    if (this.state === 'normal' && ctrl && this.weapon === 'sniper' && this.onGround && Math.abs(this.vx) < 5 && !I.down[0] && !I.down[2]) {
      this.idleT = (this.idleT || 0) + dt;
      const quiet = !W.enemies.some(e => e.alive() && Math.abs(e.x - this.x) < 260);
      if (this.idleT > 2.6 && quiet) { this.idleT = 0; this.startMove('cool'); }
    } else this.idleT = 0;
  };
  // other weapons during a traced move: keep the weapon in his hand at the traced angle
  const baseDrawWeapon = P.drawWeapon;
  P.drawWeapon = function (ctx) {
    const st = this.stick;
    if (st.roto && this.weapon !== 'sniper' && this.weapon !== 'fists') { const h = st.W.h1; G.drawWeapon(ctx, this.weapon, h.x, h.y, st.rw ? st.rw.a : 0.9, this.f, 1, 0, st.rw ? !!st.rw.flip : false); return; }
    return baseDrawWeapon.call(this, ctx);
  };
  // getting hurt while holding a pose: stay in it (the clip never flinches there), dying still works
  const baseHurt = P.hurt;
  P.hurt = function (dmg, dirx, src) {
    const r = baseHurt.call(this, dmg, dirx, src);
    if (this.dead && this.grabbed) this.releaseHostage(false);
    return r;
  };
})();
