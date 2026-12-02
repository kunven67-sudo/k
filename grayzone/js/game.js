'use strict';
// GRAYZONE gameplay: player, enemies, bullets, coins, fights, camera, world render.
(function () {
  const { clamp, lerp, rand, pick, sign } = G;
  const I = G.input, FX = G.fx, A = G.audio;
  const ARENA = 560, GRAV = 2300, BLACK = '#050505', WHITE = '#bcbcbc';
  G.ARENA = ARENA;

  const W = G.world = {
    mode: 'menu', // menu | fight | shop
    player: null, enemies: [], bodies: [], parts: [], props: [], bullets: [], coins: [],
    cam: { x: 0, y: 0, zoom: 1, punch: 0, s: 1, W: 1, H: 1, floorY: 0 },
    ts: 1, slowT: 0, slowTs: 1, bulletTime: false, time: 0,
    fight: null, banner: null,
  };
  const lv = id => (G.save.body[id] || 0);
  const hasMove = id => !!G.save.moves[id];
  G.hasMove = hasMove;

  // ---------- weapon stats with upgrades ----------
  G.wstat = id => {
    const b = G.WEAPONS[id], l = G.save.wlvl[id] || 0, out = Object.assign({}, b);
    out.dmg = b.dmg * (1 + 0.16 * l);
    if (b.kind === 'gun') {
      out.mag = Math.ceil(b.mag * (1 + 0.15 * l));
      out.reload = b.reload * (1 - 0.07 * l) * (1 - 0.08 * lv('reload'));
      out.rate = b.rate * (1 - 0.04 * l) * (id === 'sniper' ? (1 - 0.08 * lv('reload')) * (hasMove('quickbolt') ? 0.6 : 1) : 1);
    } else { out.dmg *= 1 + 0.12 * lv('strength'); out.rate = b.rate * (1 - 0.03 * l); }
    return out;
  };
  G.ownedWeapons = () => G.WEAPON_ORDER.filter(id => G.save.owned[id]);

  // ---------- hit testing ----------
  // returns {t, head} for ray vs a skeleton (W joints) or null
  function rayBody(ox, oy, dx, dy, L, J, s) {
    let best = -1, head = false;
    const h = G.rayCircle(ox, oy, dx, dy, L, J.head.x, J.head.y, G.LEN.head * s * 1.1);
    const t1 = G.rayCapsule(ox, oy, dx, dy, L, J.neck.x, J.neck.y, J.hip.x, J.hip.y, 8.5 * s);
    const t2 = G.rayCapsule(ox, oy, dx, dy, L, J.hip.x, J.hip.y, J.f1.x, J.f1.y, 6 * s);
    const t3 = G.rayCapsule(ox, oy, dx, dy, L, J.hip.x, J.hip.y, J.f2.x, J.f2.y, 6 * s);
    for (const t of [t1, t2, t3]) if (t >= 0 && (best < 0 || t < best)) best = t;
    if (h >= 0 && (best < 0 || h <= best + 4)) { best = best < 0 ? h : Math.min(best, h); head = true; }
    return best >= 0 ? { t: best, head } : null;
  }
  // segment (moving bullet) vs body, cheap
  function segBody(x0, y0, x1, y1, J, s) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    return rayBody(x0, y0, dx / L, dy / L, L, J, s);
  }
  G.rayBody = rayBody;

  // ======================= PLAYER =======================
  class Player {
    constructor() {
      this.stick = new G.Stick({ color: BLACK, width: 10 });
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.f = 1; this.onGround = true;
      this.maxHp = 100 + 20 * lv('health'); this.hp = this.maxHp; this.focus = 40;
      this.weapon = G.save.owned[G.save.equipped] ? G.save.equipped : 'sniper';
      this.ammo = {}; for (const id of G.ownedWeapons()) { const w = G.wstat(id); if (w.kind === 'gun') this.ammo[id] = w.mag; }
      this.reloadT = 0; this.fireCd = 0; this.state = 'normal'; this.stateT = 0; this.combo = 0; this.comboT = 0;
      this.jumps = 0; this.leapT = 9; this.crouch = false; this.aimA = 0; this.aimLocal = 0; this.recoil = 0;
      this.grabbed = null; this.grabT = 0; this.invuln = 0; this.hurtT = 9; this.sinceHurt = 9; this.rollCd = 0; this.dead = false;
      this.boltT = 0; this.kickHit = false; this.lastShot = 9; this.gripW = { x: 0, y: 0 }; this.gunA = 0; this.mouseW = { x: 100, y: -60 };
      this.stepT = 0; this.landT = 0;
      this.stick.x = 0; this.stick.y = 0; this.stick.solve();
    }
    get w() { return G.wstat(this.weapon); }
    isGun() { return G.WEAPONS[this.weapon].kind === 'gun'; }
    chest() { return { x: this.stick.W.neck.x * 0.6 + this.stick.W.hip.x * 0.4, y: this.stick.W.neck.y * 0.6 + this.stick.W.hip.y * 0.4 }; }
    switchTo(id) {
      if (!G.save.owned[id] || id === this.weapon || this.state === 'grab' && !G.WEAPONS[id]) return;
      this.weapon = id; this.reloadT = 0; this.fireCd = Math.max(this.fireCd, 0.18); G.save.equipped = id; this.switchT = 0;
      if (G.WEAPONS[id].kind === 'gun' && this.ammo[id] == null) this.ammo[id] = this.w.mag;
      A.play('switch', { vol: 0.5 });
    }
    startReload() {
      if (!this.isGun() || this.reloadT > 0) return;
      const w = this.w; if (this.ammo[this.weapon] >= w.mag) return;
      this.reloadT = w.reload; this.reloadTotal = w.reload; A.play('click', { vol: 0.5 });
      setTimeout(() => A.play('magin', { vol: 0.55 }), w.reload * 450);
    }
    hurt(dmg, dirx, src) {
      if (this.dead || this.invuln > 0 || W.fight && W.fight.state !== 'fight') return false;
      dmg *= (1 - 0.06 * lv('armor'));
      this.hp -= dmg; this.hurtT = 0; this.sinceHurt = 0;
      const c = this.chest();
      FX.blood(c.x, c.y, dirx, -0.3, 7, 260, 0.9); FX.shake(0.22); A.play('punch', { vol: 0.7, rate: 0.85 });
      if (this.hp <= 0) { this.die(dirx, src); return true; }
      if (this.state === 'normal' && this.onGround) { this.stick.play('flinch', { restart: true }); this.state = 'flinch'; this.stateT = 0; this.vx += dirx * 120; }
      return false;
    }
    die(dirx, src) {
      if (this.grabbed) this.releaseGrab();
      this.dead = true; this.hp = 0; this.state = 'dead';
      this.rag = new G.Ragdoll(this.stick, { onLand: bodyLand });
      this.rag.impulse(dirx * 520, -300, this.chest().x, this.chest().y);
      W.bodies.push(this.rag);
      FX.burst(this.chest().x, this.chest().y, dirx, -0.2, 0.8);
      FX.shake(0.6); W.slow(0.22, 1.4);
      G.save.stats.deaths++;
      W.fight && W.fight.lose();
    }
    releaseGrab() { if (this.grabbed && this.grabbed.state === 'held') this.grabbed.state = 'chase'; this.grabbed = null; this.state = 'normal'; }

    update(dt) {
      const st = this.stick, w = this.w, ctrl = W.fight && W.fight.state === 'fight';
      if (this.replay) { st.x = this.x; st.y = this.y; st.f = this.f; const d = st.update(dt); if (st.roto && st.rootDelta) this.x += this.f * st.rootDelta * st.s; st.solve(); return; }
      if (this.dead) return;
      this.switchT = (this.switchT == null ? 0 : this.switchT) + dt; this.stateT += dt; this.fireCd -= dt; this.invuln -= dt; this.hurtT += dt; this.sinceHurt += dt; this.rollCd -= dt; this.comboT -= dt; this.leapT += dt; this.lastShot += dt;
      this.recoil = G.damp(this.recoil, 0, 14, dt);
      if (lv('recovery') && this.sinceHurt > 3) this.hp = Math.min(this.maxHp, this.hp + 0.7 * lv('recovery') * dt);
      // aim
      const m = W.screenToWorld(I.mx, I.my); this.mouseW = m;
      const turnable = ['normal', 'melee', 'flinch'].includes(this.state);
      if (turnable && ctrl) { const nf = m.x >= this.x ? 1 : -1; if (nf !== this.f && !(this.state === 'melee' && this.stateT < 0.2)) this.f = nf; }
      st.f = this.f;
      // reload
      if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { this.ammo[this.weapon] = w.mag; this.reloadT = 0; A.play('bolt', { vol: 0.45 }); } }
      // bolt cycle sound + shell (sniper / shotgun pump)
      if (this.boltT > 0) { this.boltT -= dt; if (this.boltT <= 0) { A.play('bolt', { vol: 0.6 }); const g = this.gripW; FX.shell(g.x, g.y - 4, this.f, true); } }

      const kx = (I.keys.KeyD || I.keys.ArrowRight ? 1 : 0) - (I.keys.KeyA || I.keys.ArrowLeft ? 1 : 0);
      const jumpP = I.pressed.KeyW || I.pressed.Space || I.pressed.ArrowUp;
      const crouchHeld = I.keys.KeyS || I.keys.ArrowDown;
      let speed = 285 * (1 + 0.06 * lv('speed'));

      if (ctrl) {
        // weapon switching
        const owned = G.ownedWeapons();
        for (let i = 0; i < 9; i++) if (I.pressed['Digit' + (i + 1)] && owned[i]) this.switchTo(owned[i]);
        if (I.wheel && this.state !== 'grab') { const i = owned.indexOf(this.weapon); this.switchTo(owned[(i + (I.wheel > 0 ? 1 : -1) + owned.length) % owned.length]); }
        if (I.pressed.KeyR) this.startReload();
        if (I.pressed.KeyQ && hasMove('bullettime')) W.toggleBulletTime();
      }

      // ---- states ----
      if (this.state === 'roll') {
        if (this.stateT > 0.42) { this.state = 'normal'; }
        this.vx = this.rollDir * 430 * (this.stateT < 0.32 ? 1 : 0.4);
      } else if (this.state === 'kick') {
        this.vx = G.damp(this.vx, 0, 12, dt);
        for (const e of st.takeEvents()) if (e === 'hit') this.doKick(false);
        if (st.done()) this.state = 'normal';
      } else if (this.state === 'airkick') {
        if (this.flying) { this.vx = this.f * 620; this.vy = Math.max(this.vy, 420); }
        if (!this.kickHit) this.checkFlyKick();
        for (const e of st.takeEvents()) if (e === 'hit' && !this.flying) this.doKick(true);
        if (this.onGround && this.stateT > 0.08 || this.stateT > 0.7) { this.state = 'normal'; this.flying = false; }
      } else if (this.state === 'melee') {
        this.vx = G.damp(this.vx, kx * speed * 0.3, 10, dt);
        for (const e of st.takeEvents()) if (e === 'hit') this.doMelee();
        if (st.done()) this.state = 'normal';
      } else if (this.state === 'flinch') {
        if (this.stateT > 0.14) this.state = 'normal';
      } else if (this.state === 'slam') {
        this.vy = 1700; this.vx *= 0.9;
        if (this.onGround) this.doSlam();
      } else if (this.state === 'slamland') {
        this.vx = 0; if (st.done() || this.stateT > 0.4) this.state = 'normal';
      } else if (this.state === 'grab') {
        this.updateGrab(dt, kx, ctrl);
      }

      if (this.state === 'normal' && ctrl) {
        this.crouch = crouchHeld && this.onGround;
        const target = this.crouch ? kx * 70 : kx * speed;
        this.vx = G.damp(this.vx, target, this.onGround ? 16 : 6, dt);
        if (jumpP) {
          if (this.onGround) { this.vy = -800 * (1 + 0.06 * lv('jump')); this.onGround = false; this.jumps = 1; if (Math.abs(this.vx) > 200 && sign(this.vx) === this.f) { this.leapT = 9; st.play('flip', { restart: true }); A.play('whoosh', { vol: 0.5, rate: 0.7 }); } else { this.leapT = 0; st.play('leap', { restart: true }); A.play('whoosh', { vol: 0.35, rate: 0.8 }); } }
          else if (hasMove('flip') && this.jumps < 2) { this.vy = -760; this.jumps = 2; st.play('flip', { restart: true }); this.leapT = 9; A.play('whoosh', { vol: 0.5, rate: 0.7 }); }
        }
        if ((I.pressed.ShiftLeft || I.pressed.ShiftRight) && this.onGround && this.rollCd <= 0) {
          this.state = 'roll'; this.stateT = 0; this.rollDir = kx || this.f; this.invuln = 0.34; this.rollCd = 0.62; st.play('roll', { restart: true }); A.play('whoosh', { vol: 0.45, rate: 0.6 }); this.crouch = false;
        } else if (I.mPressed[2]) {
          if (this.onGround) { this.state = 'kick'; this.stateT = 0; st.play('kick', { restart: true }); this.kickHit = false; this.crouch = false; A.play('whoosh', { vol: 0.5, rate: 1.1 }); }
          else { this.state = 'airkick'; this.stateT = 0; st.play('airKick', { restart: true }); this.kickHit = false; this.flying = hasMove('flykick'); A.play('whoosh', { vol: 0.6, rate: 0.9 }); }
        } else if (I.pressed.KeyE) { this.tryGrab(); }
        else if (crouchHeld && I.pressed.KeyS && !this.onGround && hasMove('slam')) { this.state = 'slam'; this.stateT = 0; st.play('slamDive', { restart: true }); A.play('whoosh', { vol: 0.6, rate: 0.5 }); }
        else this.tryAttack();
      } else if (!ctrl && this.state === 'normal') { this.vx = G.damp(this.vx, 0, 10, dt); this.crouch = false; }

      // ---- physics ----
      const wasGround = this.onGround, fallV = this.vy;
      this.vy += GRAV * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.y >= 0) { this.y = 0; this.vy = 0; this.onGround = true; this.jumps = 0; } else this.onGround = false;
      if (!wasGround && this.onGround && this.state !== 'slam') {
        if (fallV > 300) { A.play('fall', { vol: 0.25, rate: 1.5 }); FX.smoke(this.x, -2, 0, -10, 2, 0.6); }
        if (this.state === 'normal') { st.play('land', { restart: true }); this.landT = 0.12; }
      }
      this.landT -= dt;
      // enemies' bodies block you (roll goes through them)
      if (this.state !== 'roll' && this.state !== 'grab') for (const e of W.enemies) {
        if (!e.standing() || Math.abs(e.y - this.y) > 70) continue;
        const d = this.x - e.x, r = 30 * e.s;
        if (Math.abs(d) < r && sign(this.vx) === -sign(d)) { this.x = e.x + sign(d || -this.f) * r; this.vx = 0; }
      }
      this.x = clamp(this.x, -ARENA, ARENA);
      // ---- animation choice ----
      if (this.state === 'normal' || this.state === 'grab') {
        let clip = null;
        if (this.state === 'grab') clip = (st.clipName === 'jab' && !st.done()) ? null : 'grab';
        else if (!this.onGround) {
          if (st.clipName === 'flip' && !st.done()) clip = 'flip';
          else if (st.clipName === 'airKick' && !st.done()) clip = 'airKick';
          else if (this.leapT < 0.42 && this.lastShot > 0.25) clip = 'leap';
          else clip = this.vy < 80 ? 'tuck' : 'fall';
        } else if (this.landT > 0 && Math.abs(this.vx) < 120) clip = 'land';
        else if (this.crouch) clip = 'crouch';
        else if (Math.abs(this.vx) > 40) clip = Math.abs(this.vx) > 150 ? 'run' : 'walk';
        else clip = this.isGun() ? 'idle' : 'guard';
        if (clip) {
          if (clip === 'run') { const back = sign(this.vx) !== this.f; st.play('run'); st.speed = (Math.abs(this.vx) / 285) * (back ? -0.85 : 1); }
          else if (clip === 'walk') { const back = sign(this.vx) !== this.f; st.play('walk'); st.speed = (Math.abs(this.vx) / 110) * (back ? -1 : 1); }
          else st.play(clip);
        }
      }
      if (st.clipName === 'run' || st.clipName === 'walk') for (const e of st.takeEvents()) { if (e === 'step') A.play('fall', { vol: 0.05, rate: 2.4, gap: 0.1 }); } else if (this.state === 'normal') st.takeEvents();

      // ---- arms: hold the gun at the mouse (keyed body + aimed arms) ----
      st.x = this.x; st.y = this.y;
      this.computeAim(dt);
      st.noStep = (this.state === 'normal' || this.state === 'grab') && this.isGun() && !st.roto;   // aiming stays smooth; moves use the clip's drawing rate
      st.update(dt);
      if (!this.isGun() && (this.weapon === 'bat' || this.weapon === 'katana')) { // two hands on the handle
        const p = st.pose; p.h2x = p.h1x + Math.cos(p.w) * 7; p.h2y = p.h1y + Math.sin(p.w) * 7;
      }
      st.solve();
    }
    computeAim(dt) {
      const st = this.stick, gun = this.isGun();
      const S = st.shoulderLocal();
      const sw = { x: this.x + this.f * S.x, y: this.y + S.y };
      this.aimA = Math.atan2(this.mouseW.y - sw.y, this.mouseW.x - sw.x);
      let a = clamp(st.localAngle(this.aimA), -1.5, 1.4);
      // overhead rifle in the leap, then snap back to aim (like the clip)
      const leaping = !this.onGround && this.leapT < 0.4 && this.lastShot > 0.25 && this.state === 'normal';
      let wt = 1;
      if (!gun || this.state === 'roll' || st.clipName === 'flip' || this.state === 'slam' || this.state === 'slamland' || leaping) wt = 0;
      if (this.state === 'kick' || this.state === 'airkick') { wt = 1; a = clamp(a, -0.6, 0.5); }
      if (this.state === 'grab') { a = 0.32; }
      this.aimLocal = G.angDamp(this.aimLocal, a, 40, dt);
      a = this.aimLocal;
      const wd = G.WEAPONS[this.weapon];
      st.over = st.over || {};
      if (gun) {
        const hold = this.state === 'grab' ? [22, 10] : wd.hold;
        const r = this.recoil;
        const aa = a - r * 0.02;
        let gx = S.x + Math.cos(aa) * hold[0] - Math.sin(aa) * hold[1] - Math.cos(aa) * r;
        let gy = S.y + Math.sin(aa) * hold[0] + Math.cos(aa) * hold[1] - Math.sin(aa) * r;
        const sp = G.wPoint(gx, gy, aa, wd.sup[0], wd.sup[1]);
        st.over.h1x = gx / st.s; st.over.h1y = gy / st.s;
        if (this.state === 'grab') { st.over.h2x = null; } else { st.over.h2x = sp.x / st.s; st.over.h2y = sp.y / st.s; }
        st.over.w = aa; st.over.ta = this.crouch ? null : clamp(aa * 0.25, -0.2, 0.25);
        this.gunA = aa; this.gunLocal = { x: gx, y: gy };
      } else { st.over.h1x = null; st.over.h2x = null; st.over.w = null; st.over.ta = null; }
      st.over.wt = G.damp(st.over.wt || 0, wt, 30, dt);
      if (this.state === 'grab' && this.grabbed) { // support hand on the guy's neck
        const n = this.grabbed.stick.W.neck; const l = st.toLocal(n.x, n.y + 4);
        st.over.h2x = l.x; st.over.h2y = l.y; if (!gun) { st.over.h1x = null; }
        st.over.wt = 1;
      }
    }
    // world-space muzzle + direction
    muzzle() {
      const st = this.stick, wd = G.WEAPONS[this.weapon], g = this.gunLocal || st.shoulderLocal();
      const m = G.wPoint(g.x, g.y, this.gunA, wd.muz[0], wd.muz[1]);
      const A_ = st.worldAngle(this.gunA);
      return { x: this.x + this.f * m.x, y: this.y + m.y, a: A_, gx: this.x + this.f * g.x, gy: this.y + g.y };
    }
    tryAttack() {
      const w = this.w, wd = G.WEAPONS[this.weapon];
      if (wd.kind === 'gun') {
        const want = wd.semi ? I.mPressed[0] : I.down[0];
        if (!want || this.fireCd > 0) return;
        if (this.reloadT > 0) return;
        if (this.ammo[this.weapon] <= 0) { if (I.mPressed[0]) { A.play('dry', { vol: 0.6 }); this.startReload(); } return; }
        this.fire();
      } else {
        if ((I.mPressed[0] || (I.down[0] && this.comboT < -0.05)) && this.fireCd <= 0) this.startMelee();
      }
    }
    startMelee() {
      const w = this.w, wd = G.WEAPONS[this.weapon];
      if (this.comboT <= 0) this.combo = 0;
      const clip = wd.combo[this.combo % wd.combo.length];
      this.combo++; this.comboT = 0.55; this.fireCd = w.rate; this.state = 'melee'; this.stateT = 0;
      this.stick.play(clip, { restart: true, speed: 1 + 0.03 * (G.save.wlvl[this.weapon] || 0) });
      this.meleeClip = clip;
      A.play('whoosh', { vol: 0.4, rate: this.weapon === 'bat' ? 0.7 : 1.2 });
    }
    // ---------- shooting ----------
    fire() {
      const w = this.w, wd = G.WEAPONS[this.weapon], id = this.weapon;
      this.ammo[id]--; this.fireCd = w.rate; this.lastShot = 0; this.leapT = 9;
      const m = this.muzzle(); this.gripW = { x: m.gx, y: m.gy };
      const braced = wd.sniper && this.crouch;
      const pellets = wd.pellets || 1;
      let endX = m.x, endY = m.y, anyKill = false;
      for (let p = 0; p < pellets; p++) {
        const a = m.a + rand(-w.spread, w.spread) * (this.onGround ? 1 : 1.6) * (braced ? 0.3 : 1);
        const dx = Math.cos(a), dy = Math.sin(a);
        const pierce = (w.pierce || 0) + (braced ? 3 : 0) + (braced && hasMove('piercing') ? 99 : 0);
        const res = W.shoot(m.x, m.y, dx, dy, {
          dmg: w.dmg * (braced ? 1.6 : 1), knock: w.knock * (braced ? 1.5 : 1), pierce, big: !!wd.sniper, braced, src: 'player', id,
          blast: id === 'shotgun',
        });
        endX = res.x; endY = res.y; if (res.kills) anyKill = true;
        if (!wd.sniper) FX.tracer(m.x, m.y, res.x, res.y);
      }
      A.play(wd.sound, { vol: wd.sniper ? 0.95 : id === 'shotgun' ? 0.8 : 0.6, rateVar: 0.04, pan: (this.x - W.cam.x) / 700 });
      const dx = Math.cos(m.a), dy = Math.sin(m.a);
      if (wd.sniper) {
        // the clip's shot: giant flash + long light streak + room goes dark
        FX.bigFlash(m.x + dx * 22, m.y + dy * 22, braced ? 1.25 : 0.85); FX.muzzle(m.x, m.y, m.a, braced ? 2.2 : 1.8);
        FX.streak(m.x, m.y, m.x + dx * 2400, m.y + dy * 2400, braced ? 1.25 : 0.85);
        FX.smoke(m.x, m.y, dx * 200, dy * 200, 5, 1.3);
        FX.shake(braced ? 0.6 : 0.42); FX.stop(braced ? 0.06 : 0.035); W.cam.punch = braced ? 0.05 : 0.03;
        this.recoil = braced ? 9 : 15; this.boltT = 0.42;
        if (!braced) this.vx -= this.f * (this.onGround ? 140 : 380);
        if (!this.onGround) this.vy -= 120;
      } else {
        FX.muzzle(m.x, m.y, m.a, id === 'shotgun' ? 1.5 : id === 'smg' ? 0.8 : 1);
        FX.smoke(m.x, m.y, dx * 80, dy * 80, id === 'shotgun' ? 4 : 1, id === 'shotgun' ? 1 : 0.5);
        this.recoil = wd.recoil;
        FX.shake(id === 'shotgun' ? 0.3 : id === 'pistol' ? 0.09 : 0.05);
        if (id === 'shotgun') { this.boltT = 0.3; if (!this.onGround) this.vx -= this.f * 300; W.cam.punch = 0.02; }
        else FX.shell(m.gx, m.gy - 3, this.f, false);
      }
      if (this.ammo[id] <= 0) setTimeout(() => { if (this.weapon === id && !this.dead) this.startReload(); }, 250);
    }
    // ---------- kicks ----------
    doKick(air) {
      const st = this.stick, foot = st.W.f1, str = 1 + 0.12 * lv('strength'), iron = hasMove('ironkick');
      let hit = false;
      for (const e of W.enemies) {
        if (!e.alive() || e.state === 'held') continue;
        const dx = (e.x - this.x) * this.f;
        if (dx < -10 || dx > 86 * (air ? 1.1 : 1)) continue;
        if (Math.abs(e.y - this.y) > 70) continue;
        hit = true;
        const big = (iron || e.def.scale == null || e.def.scale < 1.3);
        e.hurt(22 * str * (iron ? 2 : 1), { dirx: this.f, knock: big ? 780 : 260, x: foot.x, y: foot.y, kind: 'kick', knockdown: big });
        FX.spark(foot.x + this.f * 4, foot.y, this.f, 7);
      }
      if (hit) { A.play('kick', { vol: 0.9 }); FX.stop(0.06); FX.shake(0.28); this.gainFocus(6); this.vx -= this.f * 60; }
      return hit;
    }
    checkFlyKick() {
      const foot = this.stick.W.f1;
      for (const e of W.enemies) {
        if (!e.alive() || e.state === 'held') continue;
        const J = e.state === 'down' ? e.rag.pts : e.stick.W;
        const near = G.distPtSeg(foot.x, foot.y, J.neck.x, J.neck.y, J.hip.x, J.hip.y) < 22 * e.s || Math.hypot(foot.x - J.head.x, foot.y - J.head.y) < 22 * e.s || G.distPtSeg(foot.x, foot.y, J.hip.x, J.hip.y, J.f1.x, J.f1.y) < 14 * e.s;
        if (near) {
          this.kickHit = true;
          const str = 1 + 0.12 * lv('strength');
          e.hurt(38 * str * (hasMove('ironkick') ? 1.6 : 1), { dirx: this.f, knock: 1000, x: foot.x, y: foot.y, kind: 'kick', knockdown: true, up: 360 });
          FX.spark(foot.x, foot.y, this.f, 9); A.play('kick', { vol: 1 }); FX.stop(0.08); FX.shake(0.4);
          this.vx = -this.f * 260; this.vy = -520; this.flying = false; this.gainFocus(10);
          return;
        }
      }
    }
    doSlam() {
      this.state = 'slamland'; this.stateT = 0; this.stick.play('slamHit', { restart: true });
      FX.ring(this.x, -2, 190); FX.smoke(this.x, -4, 0, -40, 8, 1.4); FX.shake(0.65); FX.stop(0.07); W.cam.punch = 0.05;
      A.play('slam', { vol: 1 }); A.play('boom', { vol: 0.6, rate: 0.8 });
      for (const e of W.enemies) {
        if (!e.alive() || e.state === 'held') continue;
        const d = Math.abs(e.x - this.x); if (d > 190) continue;
        const k = 1 - d / 190;
        e.hurt(30 * (1 + 0.12 * lv('strength')) * (0.5 + k * 0.5), { dirx: sign(e.x - this.x), knock: 500 + 500 * k, kind: 'blast', knockdown: true, up: 500 * k + 200, x: this.x, y: -10 });
      }
      // bodies jump too
      for (const b of W.bodies) { const d = Math.abs(b.x - this.x); if (d < 220) b.impulse(sign(b.x - this.x) * 300 * (1 - d / 220), -500 * (1 - d / 220)); }
    }
    // ---------- melee ----------
    doMelee() {
      const w = this.w, wd = G.WEAPONS[this.weapon], hand = this.stick.W.h1;
      const reach = w.range;
      let hit = false;
      for (const e of W.enemies) {
        if (!e.alive() || e.state === 'held') continue;
        const dx = (e.x - this.x) * this.f;
        if (dx < -12 || dx > reach + 22 * e.s) continue;
        if (Math.abs(e.y - this.y) > 80) continue;
        hit = true;
        const last = this.meleeClip === 'upper';
        e.hurt(w.dmg * (last ? 1.5 : 1), {
          dirx: this.f, knock: last ? 600 : w.knock, x: hand.x, y: hand.y, kind: 'melee', weapon: this.weapon,
          knockdown: !!wd.knockdown || last, sever: wd.sever && Math.random() < 0.4, bleed: wd.bleed, up: last ? 520 : 0,
        });
        if (wd.bleed) FX.blood(hand.x, hand.y, this.f, -0.3, 10, 380, 0.6);
        if (this.weapon === 'fists') FX.spark(hand.x + this.f * 3, hand.y, this.f, 4, '#ffffff');
        if (this.weapon === 'bat') FX.spark(hand.x + this.f * 20, hand.y, this.f, 6);
      }
      if (hit) {
        this.gainFocus(4);
        A.play(wd.hitSound || 'punch', { vol: 0.85 }); if (this.weapon === 'fists' || this.weapon === 'bat') A.play('punch', { vol: 0.5 });
        FX.stop(this.weapon === 'bat' ? 0.07 : 0.035); FX.shake(this.weapon === 'bat' ? 0.3 : 0.1);
      }
    }
    // ---------- grab + point blank ----------
    tryGrab() {
      let best = null, bd = 1e9;
      for (const e of W.enemies) {
        if (!e.alive() || !e.standing() || e.def.nograb) continue;
        const dx = (e.x - this.x) * this.f; if (dx < -5 || dx > 80) continue;
        if (Math.abs(e.y - this.y) > 40) continue;
        if (dx < bd) { bd = dx; best = e; }
      }
      if (!best) { A.play('whoosh', { vol: 0.3, rate: 1.5 }); return; }
      this.grabbed = best; this.state = 'grab'; this.stateT = 0; this.grabT = 0; this.stabs = 0;
      best.state = 'held'; best.stick.play('held', { restart: true }); best.vx = 0;
      A.play('punch', { vol: 0.6, rate: 0.7 }); FX.shake(0.12);
    }
    updateGrab(dt, kx, ctrl) {
      const e = this.grabbed;
      if (!e || !e.alive() || e.state !== 'held') { this.grabbed = null; this.state = 'normal'; return; }
      this.grabT += dt;
      this.vx = G.damp(this.vx, kx * 110, 10, dt);
      e.x = this.x + this.f * 31 * (e.s > 1 ? e.s : 1); e.y = this.y; e.f = -this.f; e.stick.f = e.f;
      if (!ctrl) return;
      if (I.mPressed[0]) {
        const wd = G.WEAPONS[this.weapon];
        if (wd.kind === 'gun' && this.ammo[this.weapon] > 0 && this.reloadT <= 0) this.executeShot(e);
        else {
          this.stabs++; const n = e.stick.W.neck;
          A.play(wd.hitSound || 'punch', { vol: 0.9 }); FX.shake(0.15); FX.stop(0.04);
          FX.blood(n.x, n.y + 10, this.f, -0.2, 10, 300, 0.7);
          if (this.stabs >= 3) { e.hurt(9999, { dirx: this.f, knock: 650, x: n.x, y: n.y + 10, kind: 'melee', exec: true, up: 200 }); this.grabbed = null; this.state = 'normal'; this.stick.play('jab', { restart: true }); }
          else { e.hp -= 5; this.stick.play('jab', { restart: true }); }
        }
      } else if (I.mPressed[2]) {
        const n = e.stick.W.hip;
        this.grabbed = null; this.state = 'kick'; this.stateT = 0.1; this.stick.play('kick', { restart: true, t: 0.08 });
        e.state = 'chase';
        e.hurt(16 * (1 + 0.12 * lv('strength')), { dirx: this.f, knock: 950, x: n.x, y: n.y, kind: 'kick', knockdown: true, up: 330 });
        FX.spark(n.x, n.y - 10, this.f, 8); A.play('kick', { vol: 1 }); FX.shake(0.35); FX.stop(0.07);
      } else if (I.pressed.KeyE) { this.releaseGrab(); }
      else if (this.grabT > 3.6) { // breaks free
        this.releaseGrab(); e.flinch(-this.f); this.hurt(6, -this.f); this.vx -= this.f * 200;
      }
    }
    executeShot(e) {
      const wd = G.WEAPONS[this.weapon], w = this.w, id = this.weapon;
      this.ammo[id]--; this.fireCd = w.rate; this.lastShot = 0;
      const m = this.muzzle(); this.gripW = { x: m.gx, y: m.gy };
      const c = { x: e.stick.W.neck.x * 0.55 + e.stick.W.hip.x * 0.45, y: e.stick.W.neck.y * 0.55 + e.stick.W.hip.y * 0.45 };
      A.play(wd.sound, { vol: 0.9 }); A.play('splat', { vol: 1 });
      FX.muzzle(m.x, m.y, m.a, 1.6);
      if (wd.sniper) { FX.bigFlash(m.x, m.y, 0.7); FX.streak(c.x, c.y, c.x + this.f * 2000, c.y, 0.6); this.boltT = 0.42; }
      FX.burst(c.x + this.f * 8, c.y, this.f, -0.05, 1.5);
      FX.shake(0.5); FX.stop(0.09); W.cam.punch = 0.04; this.recoil = 10;
      this.grabbed = null; this.state = 'normal';
      e.hurt(9999, { dirx: this.f, knock: 650, x: c.x, y: c.y, kind: 'bullet', exec: true, up: 180, id });
      if (this.ammo[id] <= 0) setTimeout(() => { if (this.weapon === id && !this.dead) this.startReload(); }, 250);
    }
    gainFocus(n) { if (hasMove('bullettime')) this.focus = Math.min(100, this.focus + n); }
    draw(ctx) {
      if (this.dead) return;
      const st = this.stick;
      drawStickWithSmear(ctx, st, this.dtLast || 0.016);
      this.drawWeapon(ctx);
    }
    drawWeapon(ctx) {
      const st = this.stick, wd = G.WEAPONS[this.weapon];
      if (this.weapon === 'fists') { this.wPrev = null; return; }
      const p = st.pose;
      const smearW = (x, y, a) => { // ragged olive smear when the weapon whips around
        const span = WSPAN[this.weapon] || [-10, 30], k = wd.art || 1, cx = Math.cos(a) * this.f, sy = Math.sin(a);
        const t0 = { x: x + cx * span[0] * k, y: y + sy * span[0] * k }, t1 = { x: x + cx * span[1] * k, y: y + sy * span[1] * k };
        const hip = st.W.hip;
        if (this.wPrev && G.save.settings.blur && (st.smearOn || st.smearRifle) && Math.hypot(this.wPrev[0].x - t1.x, this.wPrev[0].y - t1.y) < 300) {
          const dx = hip.x - this.wPrevHip.x, dy = hip.y - this.wPrevHip.y;   // only the swing itself smears, not his travel
          const p0 = { x: this.wPrev[0].x + dx, y: this.wPrev[0].y + dy }, p1 = { x: this.wPrev[1].x + dx, y: this.wPrev[1].y + dy };
          ctx.globalAlpha = 0.78; smearQuad(ctx, t1, t0, p0, p1, 5 * k, wd.kind === 'gun' ? '#4a4e3c' : '#8d8d8d', 10); ctx.globalAlpha = 1;
        }
        this.wPrev = [t1, t0]; this.wPrevHip = { x: hip.x, y: hip.y };
      };
      if (st.roto && st.rw && this.weapon === 'sniper') {   // traced from the clip: grip, angle, scope side, length
        const rw = st.rw, gx = this.x + this.f * rw.x * st.s, gy = this.y + rw.y * st.s;
        if (!this.rifleFree) { smearW(gx, gy, rw.a); G.drawWeapon(ctx, this.weapon, gx, gy, rw.a, this.f, (rw.len / 101.9) / (wd.art || 1), 0, !!rw.flip); }
        return;
      }
      if (wd.kind === 'gun' && st.over && st.over.wt > 0.5) {
        const g = this.gunLocal; if (!g) return;
        let a = this.gunA;
        if (this.weapon === 'sniper' && this.reloadT > 0) { const k = 1 - this.reloadT / (this.reloadTotal || 1); if (k < 0.55) a += G.easeInOut(k / 0.55) * G.TAU; } // rifle twirl
        const gx = this.x + this.f * g.x, gy = this.y + g.y;
        smearW(gx, gy, a);
        G.drawWeapon(ctx, this.weapon, gx, gy, a, this.f, 1);
      } else {
        const h = st.W.h1, e = st.W.e1;
        let a;
        if (wd.kind === 'gun') { // held loosely (flip/roll/leap): along the pose's weapon angle, rotated with the spin
          a = p.w + p.sp;
          if (st.clipName === 'roll' || st.clipName === 'flip') a = Math.atan2((h.y - e.y), (h.x - e.x) * this.f);
        } else a = p.w + p.sp;
        smearW(h.x, h.y, a);
        G.drawWeapon(ctx, this.weapon, h.x, h.y, a, this.f, 1);
      }
    }
  }
  G.Player = Player;

  // SMEAR FRAMES (the clip's signature): a fast limb leaves a ragged swept shape behind it
  function smearQuad(ctx, a1, b1, a0, b0, width, color, minMove) {
    const ma = Math.hypot(a1.x - a0.x, a1.y - a0.y), mb = Math.hypot(b1.x - b0.x, b1.y - b0.y);
    if (Math.max(ma, mb) < minMove) return;
    const ex = 2.1, N = 7;
    const ta = { x: a1.x + (a0.x - a1.x) * ex, y: a1.y + (a0.y - a1.y) * ex }, tb = { x: b1.x + (b0.x - b1.x) * ex, y: b1.y + (b0.y - b1.y) * ex };
    const nx = -(b1.y - a1.y), ny = b1.x - a1.x, nl = Math.hypot(nx, ny) || 1, hw = width * 0.5;
    ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(a1.x + nx / nl * hw, a1.y + ny / nl * hw); ctx.lineTo(b1.x + nx / nl * hw, b1.y + ny / nl * hw);
    ctx.lineTo(b1.x - nx / nl * hw, b1.y - ny / nl * hw);
    for (let i = 0; i <= N; i++) {
      const t = i / N, cx = b1.x + (a1.x - b1.x) * t, cy = b1.y + (a1.y - b1.y) * t;
      const px = tb.x + (ta.x - tb.x) * t, py = tb.y + (ta.y - tb.y) * t;
      const j = i % 2 ? rand(0.25, 0.6) : rand(0.75, 1.05);
      ctx.lineTo(cx + (px - cx) * j, cy + (py - cy) * j);
    }
    ctx.lineTo(a1.x - nx / nl * hw, a1.y - ny / nl * hw); ctx.closePath(); ctx.fill();
  }
  G.smearQuad = smearQuad;
  const SMEAR_SEGS = [['hip', 'k1'], ['k1', 'f1'], ['hip', 'k2'], ['k2', 'f2'], ['neck', 'e1'], ['e1', 'h1'], ['neck', 'e2'], ['e2', 'h2'], ['hip', 'neck']];
  const WSPAN = { sniper: [-24, 77], shotgun: [-20, 59], smg: [-15, 34], pistol: [-4, 18], knife: [-5, 20], bat: [-8, 51], katana: [-9, 68] };
  function drawStickWithSmear(ctx, st, dt) {
    if (G.save.settings.blur && st.prevW && dt > 0 && st.smearOn && st.smearBody !== false) {
      const P0 = st.prevW, Wc = st.W, w = st.width * st.s, min = 13 * st.s;
      if (Math.hypot(P0.hip.x - Wc.hip.x, P0.hip.y - Wc.hip.y) > 70 || (P0.hip.x === 0 && P0.hip.y === 0)) { G.drawSkeleton(ctx, st.W, st.color, st.width, st.s, st.headless); return; }
      const dhx = Wc.hip.x - P0.hip.x, dhy = Wc.hip.y - P0.hip.y, P = {};
      for (const j in P0) P[j] = { x: P0[j].x + dhx, y: P0[j].y + dhy };   // remove the body's own travel
      ctx.globalAlpha = 0.88;
      for (const [a, b] of SMEAR_SEGS) smearQuad(ctx, Wc[a], Wc[b], P[a], P[b], w, st.color, min);
      if (!st.headless) { const h = Wc.head, ph = P.head; if (Math.hypot(h.x - ph.x, h.y - ph.y) > min) { const r = G.LEN.head * st.s; smearQuad(ctx, { x: h.x, y: h.y - r * 0.7 }, { x: h.x, y: h.y + r * 0.7 }, { x: ph.x, y: ph.y - r * 0.7 }, { x: ph.x, y: ph.y + r * 0.7 }, r * 1.2, st.color, min); } }
      ctx.globalAlpha = 1;
    }
    G.drawSkeleton(ctx, st.W, st.color, st.width, st.s, st.headless);
  }
  G.drawStickWithSmear = drawStickWithSmear;

  function bodyLand(rag, impact) {
    A.play('fall', { vol: clamp(impact / 10, 0.3, 1), pan: (rag.x - W.cam.x) / 700 });
    FX.smoke(rag.x, -3, 0, -20, 2, 0.8);
    if (rag.dead) FX.pool(rag.x, rand(10, 17) * rag.s, rag.dz || 0);
  }

  // ======================= ENEMIES =======================
  class Enemy {
    constructor(def, plan, side, boss) {
      this.def = def; this.boss = !!boss; this.s = def.scale || 1;
      this.stick = new G.Stick({ color: WHITE, scale: this.s, width: def.width || 10 });
      this.x = side * (ARENA + 90 + rand(0, 80)); this.y = 0; this.vx = 0; this.vy = 0; this.f = -side;
      const tier = boss ? 1 + 0.45 * (plan.bossTier || 0) : 1;
      this.maxHp = def.hp * plan.hpMul * tier; this.hp = this.maxHp; this.dmg = def.dmg * plan.dmgMul * (boss ? 1 + 0.2 * (plan.bossTier || 0) : 1);
      this.coins = def.coins * plan.coinMul;
      this.state = 'chase'; this.stateT = 0; this.atkCd = rand(def.cd[0], def.cd[1]) * 0.7 + 0.6;
      this.rag = null; this.bleed = 0; this.aimT = 0; this.burstLeft = 0; this.burstT = 0; this.flinchT = 0; this.dashT = 0;
      this.keepDist = def.gun ? rand(170, def.sniper ? 420 : 300) : 0; this.wobble = rand(0, 10);
      this.stick.x = this.x; this.stick.f = this.f; this.stick.solve(); this.prevSolve = true;
      this.getT = 0; this.laser = 0;
      this.dz = boss ? 2 : rand(-2, 10);   // gray guys stand at slightly different depths, like the clip
    }
    alive() { return this.state !== 'dead'; }
    standing() { return ['chase', 'attack', 'flinch', 'aim', 'doubled'].includes(this.state); }
    // clip reactions: head snaps back / folds over in pain (stunned, can't attack)
    snapHead(dirx) { if (!this.standing()) return; this.state = 'flinch'; this.stateT = 0; this.f = -dirx; this.stick.play('headSnap', { restart: true }); this.vx += dirx * 90; }
    foldOver(dirx, dur = 1.6) { if (!this.standing() || this.boss) { this.flinch(dirx); return; } this.state = 'doubled'; this.stateT = 0; this.stunT = dur; this.f = -dirx; this.stick.play('doubled', { restart: true, blend: 0.08 }); this.vx += dirx * 70; }
    flinch(dirx) { if (!this.standing()) return; this.state = 'flinch'; this.stateT = 0; this.stick.play('flinch', { restart: true }); this.vx += dirx * 140; }
    hurt(dmg, o) {
      if (this.state === 'dead') return false;
      if (!(o.dirx === 1 || o.dirx === -1)) o.dirx = (W.player && W.player.x > this.x) ? -1 : 1;
      const head = !!o.head;
      if (this.boss && o.exec) dmg = Math.min(dmg, this.maxHp * 0.25);
      this.hp -= dmg;
      const bx = o.x != null ? o.x : this.x, by = o.y != null ? o.y : this.y - 60 * this.s;
      // blood every hit
      const bl = o.kind === 'bullet' ? (o.big ? 26 : 10) : o.kind === 'kick' || o.kind === 'blast' ? 4 : (o.bleed ? 12 : 5);
      FX.blood(bx, by, o.dirx, o.kind === 'bullet' ? -0.1 : -0.5, bl, o.kind === 'bullet' ? 520 : 300, 0.6);
      if (o.kind === 'bullet') { if (!o.big) FX.mist(bx + o.dirx * 6, by, o.dirx, 0, 0.55, 2); A.play('splat', { vol: o.big ? 0.9 : 0.55, gap: 0.04 }); }
      if (o.bleed) this.bleed = 2;
      if (this.hp <= 0) { this.die(o, head); return true; }
      if (this.state === 'down') { this.rag.impulse(o.dirx * (o.knock || 200) * 0.25, -(o.up || 60) * 0.6, bx, by); return false; }
      if (this.state === 'held') return false;
      if (o.knockdown && !this.boss) this.knockdown(o);
      else if (o.knockdown && this.boss) { this.vx += o.dirx * 220; if (this.standing()) this.flinch(o.dirx); }
      else if (o.react === 'head') this.snapHead(o.dirx);
      else if (o.react === 'stomach') this.foldOver(o.dirx);
      else if (this.state === 'doubled') { this.vx += o.dirx * 60; }
      else if (!(this.boss && this.state === 'attack')) { this.flinch(o.dirx); this.vx += o.dirx * (o.knock || 100) * 0.35 / this.s; }
      return false;
    }
    knockdown(o) {
      if (W.player && W.player.grabbed === this) W.player.releaseGrab();
      this.state = 'down'; this.stateT = 0;
      this.rag = new G.Ragdoll(this.stick, { dead: false, onLand: bodyLand }); this.rag.dz = this.dz || 0;
      const kn = (o.knock || 600) * 0.5 / Math.sqrt(this.s);
      this.rag.impulse(o.dirx * kn, -(o.up != null ? o.up : 260) * 0.8 - kn * 0.25, o.x, o.y, 0.8);
    }
    die(o, head) {
      const p = W.player, f = W.fight;
      if (p && p.grabbed === this) p.grabbed = null;
      const wasDown = this.state === 'down';
      this.state = 'dead';
      const rag = wasDown ? this.rag : new G.Ragdoll(this.stick, { onLand: bodyLand }); rag.dz = this.dz || 0;
      rag.dead = true; rag.landed = wasDown ? rag.landed : false;
      const knock = (o.knock || 400) * 0.45 / Math.sqrt(this.s);
      rag.impulse(o.dirx * knock, -(o.up != null ? o.up : 120) - knock * 0.18, o.x, o.y, 0.8);
      if (wasDown && rag.landed) FX.pool(rag.x, rand(10, 16) * this.s);
      this.rag = rag; W.bodies.push(rag);
      // head pop / sever
      const pop = head && (o.big || o.id === 'shotgun' || o.exec) || (o.sever && Math.random() < 0.5);
      if (pop) {
        const hp = rag.detach('head');
        if (hp) {
          W.parts.push(new G.Part(hp.x, hp.y, o.dirx * rand(250, 520), rand(-520, -280), G.LEN.head * this.s, WHITE, 'head'));
          FX.burst(hp.x, hp.y, o.dirx, -0.3, 0.9); FX.spurt(rag.pts.neck, 1.8);
          A.play('splat', { vol: 1, rate: 0.85 });
        }
      } else if (o.sever) {
        const tag = pick(['a1', 'a2']); const jp = rag.detach(tag);
        if (jp) { W.parts.push(new G.Part(jp.x, jp.y, o.dirx * rand(200, 400), rand(-420, -200), 6 * this.s, WHITE, 'limb')); FX.spurt(rag.pts.neck, 1.2); }
      }
      // weapon drops
      if (this.def.weapon) W.props.push({ id: this.def.weapon, x: this.stick.W.h1.x, y: this.stick.W.h1.y, vx: o.dirx * rand(80, 220), vy: rand(-380, -200), rot: 0, vr: rand(-14, 14), f: this.f, rest: false });
      // coins + score
      if (f) f.onKill(this, o, head);
    }
    update(dt) {
      const p = W.player, def = this.def, st = this.stick;
      this.stateT += dt; this.atkCd -= dt; this.wobble += dt;
      if (this.bleed > 0 && this.state !== 'dead') {
        this.bleed -= dt; this.hp -= 5 * dt;
        if (Math.random() < dt * 14) { const h = st.W.hip; FX.blood(h.x, h.y - 10, 0, 1, 1, 60, 1); }
        if (this.hp <= 0) this.hurt(1, { dirx: -this.f, knock: 120, kind: 'bleed' });
      }
      if (this.state === 'dead') return;
      if (this.state === 'down') {
        this.rag.update(dt);
        this.x = this.rag.x;
        if (this.stateT > 1.25 && (this.rag.asleep || this.stateT > 2.4)) this.beginGetUp();
        return;
      }
      if (this.state === 'getup') {
        this.getT += dt / 0.5;
        st.x = this.x; st.f = this.f; st.play('idle'); st.update(dt); st.solve();
        if (this.getT >= 1) { this.state = 'chase'; this.stateT = 0; this.rag = null; this.atkCd = Math.max(this.atkCd, 0.5); }
        return;
      }
      if (this.state === 'held') {
        st.x = this.x; st.y = this.y; st.f = this.f; st.update(dt); st.solve(); return;
      }
      if (this.director && this.state !== 'doubled' && this.state !== 'flinch') {   // told what to do by the replay test
        this.x += this.vx * dt; st.x = this.x; st.y = this.y; st.f = this.f;
        if ((this.dClip || 'tstand') === 'tstand') st.playRoto('grayIdle'); else { st.play(this.dClip); if (this.dSpeed) st.speed = this.dSpeed; }
        st.update(dt); if (this.dLean && !st.roto) { st.pose.ta += this.dLean; st.pose.hy += this.dLean * 12; } st.solve(); return;
      }
      const playerAlive = p && !p.dead && W.fight && W.fight.state === 'fight';
      const tx = p ? p.x : 0, dx = tx - this.x, adx = Math.abs(dx);
      // face the player
      if (this.state === 'chase' || this.state === 'aim') this.f = dx >= 0 ? 1 : -1;
      let want = 0;
      if (this.state === 'chase') {
        if (!playerAlive) want = 0;
        else if (def.gun) {
          if (adx > this.keepDist + 60 || Math.abs(this.x) > ARENA - 20) want = this.f;
          else if (adx < this.keepDist - 90) want = -this.f * 0.7;
          if (this.atkCd <= 0 && adx < def.range && Math.abs(this.x) < ARENA + 20) { this.state = 'aim'; this.stateT = 0; this.aimT = def.sniper ? 1.3 : 0.62; this.burstLeft = def.burst || 1; }
        } else {
          if (adx > def.range * 0.85) want = this.f;
          if (this.atkCd <= 0 && adx < def.range && Math.abs(p.y) < 90) { this.attack(); }
        }
        if (def.dodge && playerAlive && Math.random() < dt * 0.5 && this.onGround()) { this.vy = -720; }
      }
      // separation
      for (const o of W.enemies) {
        if (o === this || !o.standing()) continue;
        const d = this.x - o.x, r = 30 * Math.max(this.s, o.s);
        if (Math.abs(d) < r) this.vx += sign(d || rand(-1, 1)) * 1100 * dt * (1 - Math.abs(d) / r + 0.3);
      }
      const sp = def.speed * (adx > 300 ? 1 : 0.8);
      if (this.state === 'chase') this.vx = G.damp(this.vx, want * sp, 8, dt);
      else if (this.state === 'attack') {
        if (this.dashT > 0) { this.dashT -= dt; this.vx = this.f * 560; } else this.vx = G.damp(this.vx, 0, 10, dt);
        for (const e of st.takeEvents()) if (e === 'hit') this.strike();
        if (st.done()) { this.state = 'chase'; this.atkCd = rand(def.cd[0], def.cd[1]); }
        if (def.attack === 'eKick' && this.stateT > 0.17 && this.stateT < 0.2 && this.dashT <= 0) { this.dashT = 0.26; this.vy = -380; }
      } else if (this.state === 'flinch') {
        this.vx = G.damp(this.vx, 0, 6, dt);
        if (st.done() || this.stateT > (st.clipName === 'headSnap' ? 0.34 : 0.3)) { this.state = 'chase'; this.atkCd = Math.max(this.atkCd, 0.25); }
      } else if (this.state === 'doubled') {
        this.vx = G.damp(this.vx, 0, 6, dt); st.play('doubled');
        if (this.stateT > this.stunT) { this.state = 'chase'; this.atkCd = Math.max(this.atkCd, 0.4); }
      } else if (this.state === 'aim') {
        this.vx = G.damp(this.vx, 0, 10, dt);
        this.aimT -= dt; this.laser = def.sniper ? clamp(1 - this.aimT / 1.3, 0, 1) : 0;
        if (this.aimT <= 0) {
          this.burstT -= dt;
          if (this.burstT <= 0 && this.burstLeft > 0) { this.shootAtPlayer(); this.burstLeft--; this.burstT = 0.11; }
          if (this.burstLeft <= 0 && this.burstT <= -0.25) { this.state = 'chase'; this.atkCd = rand(def.cd[0], def.cd[1]); this.laser = 0; }
        }
      }
      // physics
      this.vy += GRAV * dt; this.x += this.vx * dt; this.y = Math.min(0, this.y + this.vy * dt); if (this.y >= 0) this.vy = 0;
      if (Math.abs(this.x) > ARENA + 260) this.x = sign(this.x) * (ARENA + 260);
      // bodies can't stand inside the player
      if (p && !p.dead && p.state !== 'roll' && Math.abs(p.y - this.y) < 70) {
        const d = this.x - p.x, r = 30 * this.s;
        if (Math.abs(d) < r) { const sd = d !== 0 ? sign(d) : -this.f; this.x = p.x + sd * r; if (this.vx * sd < 0) this.vx = 0; }
      }
      // animation
      if (this.state === 'chase') {
        if (!this.onGround()) st.play('tuck');
        else if (Math.abs(this.vx) > 30) { const back = sign(this.vx) !== this.f; st.play('sprint'); st.speed = Math.max(0.45, Math.abs(this.vx) / 300) * (back ? -1 : 1); }
        else if (!def.gun && adx > 120) st.playRoto('grayIdle'); else st.play(def.gun ? 'idle' : 'guard');
      } else if (this.state === 'aim') st.play(def.gun && def.weapon !== 'pistol' ? 'idle' : 'aim1');
      st.x = this.x; st.y = this.y; st.f = this.f;
      // two handed guns aim like the player
      st.over = st.over || {};
      if (def.gun) {
        const S = st.shoulderLocal(), wd = G.WEAPONS[def.weapon];
        const pc = p ? p.chest() : { x: this.x + this.f * 100, y: -60 };
        const A_ = Math.atan2(pc.y - (this.y + S.y), pc.x - (this.x + this.f * S.x));
        const a = clamp(st.localAngle(A_), -1.2, 1.2);
        const raise = this.state === 'aim' ? 1 : 0.0;
        const aa = lerp(0.9, a, raise);
        const hold = wd.hold, gx = S.x + Math.cos(aa) * hold[0] - Math.sin(aa) * hold[1], gy = S.y + Math.sin(aa) * hold[0] + Math.cos(aa) * hold[1];
        const spp = G.wPoint(gx, gy, aa, wd.sup[0], wd.sup[1]);
        st.over.h1x = gx / this.s; st.over.h1y = gy / this.s; st.over.h2x = spp.x / this.s; st.over.h2y = spp.y / this.s; st.over.w = aa; st.over.ta = null;
        st.over.wt = G.damp(st.over.wt || 0, this.state === 'aim' ? 1 : 0, 14, dt);
        this.gunA = aa; this.gunLocal = { x: gx, y: gy };
      }
      st.update(dt);
      if (def.weapon === 'bat') { const p2 = st.pose; p2.h2x = p2.h1x + Math.cos(p2.w) * 7; p2.h2y = p2.h1y + Math.sin(p2.w) * 7; }
      st.solve();
    }
    onGround() { return this.y >= -0.5; }
    attack() {
      this.state = 'attack'; this.stateT = 0; this.dashT = 0;
      this.stick.play(this.def.attack, { restart: true });
    }
    strike() {
      const p = W.player; if (!p || p.dead) return;
      const dx = (p.x - this.x) * this.f, def = this.def;
      const reach = def.attack === 'eKick' ? 70 : def.range * 1.25;
      if (dx > -15 && dx < reach && Math.abs(p.y - this.y) < 80) {
        const killed = p.hurt(this.dmg, this.f, this);
        const hand = def.attack === 'eKick' ? this.stick.W.f1 : this.stick.W.h1;
        FX.spark(hand.x, hand.y, this.f, 5, def.attack === 'eKick' ? '#ffd21f' : '#ffffff');
        A.play(def.attack === 'eSmash' || def.attack === 'eBat' ? 'kick' : def.weapon === 'knife' ? 'splat' : 'punch', { vol: 0.8 });
        if (def.attack === 'eSmash' || def.attack === 'eBat') { FX.shake(0.4); if (!killed) { p.vx += this.f * 420; p.vy = -300; } }
      } else A.play('whoosh', { vol: 0.3 });
    }
    shootAtPlayer() {
      const p = W.player, wd = G.WEAPONS[this.def.weapon], st = this.stick;
      const g = this.gunLocal || st.shoulderLocal();
      const m = G.wPoint(g.x, g.y, this.gunA, wd.muz[0], wd.muz[1]);
      const mx = this.x + this.f * m.x, my = this.y + m.y;
      const pc = p.chest();
      const lead = this.def.sniper ? 0 : p.vx * 0.12;
      let a = Math.atan2(pc.y - my, pc.x + lead - mx) + rand(-1, 1) * (this.def.sniper ? 0.01 : 0.07);
      const speed = this.def.sniper ? 3600 : 1500;
      W.bullets.push({ x: mx, y: my, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg: this.dmg, life: 1.4, from: this, big: !!this.def.sniper });
      FX.muzzle(mx, my, a, this.def.sniper ? 1.4 : 0.8);
      if (this.def.sniper) { FX.bigFlash(mx, my, 0.55); FX.streak(mx, my, mx + Math.cos(a) * 2400, my + Math.sin(a) * 2400, 0.5); FX.shake(0.25); }
      A.play(this.def.sniper ? 'sniper2' : this.def.weapon === 'smg' ? 'smg2' : 'pistol3', { vol: this.def.sniper ? 0.8 : 0.45, pan: (this.x - W.cam.x) / 700 });
      FX.shell(this.x + this.f * g.x, this.y + g.y - 3, this.f, false);
    }
    beginGetUp() {
      this.state = 'getup'; this.getT = 0; this.x = clamp(this.rag.x, -ARENA - 200, ARENA + 200); this.y = 0;
      this.ragSnap = {}; for (const j of G.JN) this.ragSnap[j] = { x: this.rag.pts[j].x, y: this.rag.pts[j].y };
      this.f = W.player && W.player.x >= this.x ? 1 : -1;
      this.stick.x = this.x; this.stick.f = this.f; this.stick.play('crouch', { restart: true, blend: 0 }); this.stick.update(0); this.stick.solve();
    }
    draw(ctx, dt) {
      if (this.dz) { ctx.save(); ctx.translate(0, this.dz); this.draw2(ctx, dt); ctx.restore(); } else this.draw2(ctx, dt);
    }
    draw2(ctx, dt) {
      const st = this.stick;
      if (this.state === 'dead') return;
      if (this.state === 'down') { this.rag.draw(ctx); return; }
      if (this.state === 'getup') {
        const k = G.easeInOut(this.getT), Wt = {};
        for (const j of G.JN) Wt[j] = { x: lerp(this.ragSnap[j].x, st.W[j].x, k), y: lerp(this.ragSnap[j].y, st.W[j].y, k) };
        G.drawSkeleton(ctx, Wt, st.color, st.width, st.s); return;
      }
      if (this.laser > 0 && this.gunLocal) { // sniper boss laser sight
        const wd = G.WEAPONS[this.def.weapon], m = G.wPoint(this.gunLocal.x, this.gunLocal.y, this.gunA, wd.muz[0], wd.muz[1]);
        const mx = this.x + this.f * m.x, my = this.y + m.y, a = st.worldAngle(this.gunA);
        ctx.strokeStyle = `rgba(255,30,30,${0.25 + 0.55 * this.laser})`; ctx.lineWidth = 1 + this.laser * 1.5;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a) * 2400, my + Math.sin(a) * 2400); ctx.stroke();
      }
      drawStickWithSmear(ctx, st, dt);
      const def = this.def;
      if (def.weapon) {
        const wd = G.WEAPONS[def.weapon];
        if (wd.kind === 'gun' && st.over && st.over.wt > 0.5) G.drawWeapon(ctx, def.weapon, this.x + this.f * this.gunLocal.x, this.y + this.gunLocal.y, this.gunA, this.f, this.s);
        else G.drawWeapon(ctx, def.weapon, st.W.h1.x, st.W.h1.y, st.pose.w + st.pose.sp, this.f, this.s);
      }
    }
  }
  G.Enemy = Enemy;

  // ======================= WORLD =======================
  // shoot a hitscan ray from the player. returns end point
  W.shoot = (ox, oy, dx, dy, o) => {
    const L = 2400, hits = [];
    for (const e of W.enemies) {
      if (!e.alive()) continue;
      let J = e.stick.W;
      if (e.state === 'down') J = e.rag.pts; else if (e.state === 'getup') continue;
      const h = rayBody(ox, oy, dx, dy, L, J, e.s); if (h) hits.push({ e, t: h.t, head: h.head });
    }
    for (const b of W.bodies) {
      if (b === (W.player && W.player.rag)) continue;
      const h = rayBody(ox, oy, dx, dy, L, b.pts, b.s); if (h) hits.push({ b, t: h.t, head: false });
    }
    hits.sort((a, b) => a.t - b.t);
    let left = o.pierce + 1, end = L, kills = 0;
    // floor
    if (dy > 0.01) { const tf = (0 - oy) / dy; if (tf > 0 && tf < end) end = tf; }
    for (const h of hits) {
      if (h.t > end) break;
      const x = ox + dx * h.t, y = oy + dy * h.t;
      if (h.e) {
        const headMul = h.head ? (o.big ? 2.5 : 1.8) : 1;
        const killed = h.e.hurt(o.dmg * headMul, { dirx: sign(dx), knock: o.knock, x, y, kind: 'bullet', head: h.head, big: o.big, id: o.id, up: o.big ? 160 : 60, knockdown: o.blast && h.t < 160 });
        if (killed) kills++;
        if (h.head && killed) { G.save.stats.headshots++; W.fight && (W.fight.headshots++); FX.text(x, y - 20, 'HEADSHOT', '#111', 16); }
        if (o.big) FX.burst(x + dx * 10, y + dy * 10, dx, dy, h.head ? 1.1 : 0.8);
        if (W.player) W.player.gainFocus(killed ? 12 : 5);
        left--; if (left <= 0) { end = h.t; break; }
      } else if (h.b) {
        h.b.impulse(dx * o.knock * 0.2, dy * o.knock * 0.2 - 80, x, y); FX.blood(x, y, dx, -0.5, 6, 300, 0.8); A.play('splat', { vol: 0.4, gap: 0.05 });
      }
    }
    const ex = ox + dx * end, ey = oy + dy * end;
    if (end < L && ey > -2) { FX.smoke(ex, -2, 0, -40, o.big ? 3 : 1, o.big ? 1 : 0.4); FX.spark(ex, -1, sign(-dx), 3, '#ffe8a0'); }
    return { x: ex, y: ey, kills };
  };

  W.slow = (ts, dur) => { W.slowTs = ts; W.slowT = dur; };
  W.toggleBulletTime = () => {
    const p = W.player; if (!p) return;
    if (W.bulletTime) { W.bulletTime = false; return; }
    if (p.focus < 25) { A.play('dry', { vol: 0.5 }); return; }
    W.bulletTime = true; A.play('slowmo', { vol: 0.7, noSlow: true });
  };

  // camera helpers
  W.screenToWorld = (sx, sy) => { const c = W.cam, k = c.W / Math.max(1, innerWidth), k2 = c.H / Math.max(1, innerHeight); return { x: (sx * k - c.ox) / c.s, y: (sy * k2 - c.oy) / c.s }; };
  W.setupCam = (cw, ch, dpr) => {
    const c = W.cam; c.W = cw; c.H = ch; c.dpr = dpr;
  };

  // ======================= FIGHT =======================
  class Fight {
    constructor(n) {
      this.n = n; this.plan = G.fightPlan(n); this.state = 'intro'; this.t = 0;
      this.spawned = 0; this.killed = 0; this.spawnT = 1.2; this.side = pick([-1, 1]);
      this.earned = 0; this.kills = 0; this.headshots = 0; this.execs = 0; this.combo = 0; this.comboT = 0; this.bestCombo = 0;
      this.bossSpawned = false; this.boss = null; this.endT = 0;
      this.total = this.plan.total + (this.plan.boss ? 1 : 0);
      W.banner = { text: 'FIGHT ' + n, sub: this.plan.boss ? 'BOSS: ' + this.plan.bossDef.name : (n === 1 ? 'GET COINS. STAY ALIVE.' : ''), t: 0, life: 1.9 };
    }
    alive() { return W.enemies.filter(e => e.alive()).length; }
    update(dt) {
      this.t += dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
      if (this.state === 'intro') { if (this.t > 1.4) { this.state = 'fight'; this.t = 0; } return; }
      if (this.state === 'fight') {
        const plan = this.plan;
        if (plan.boss && !this.bossSpawned && this.t > 0.4) {
          this.bossSpawned = true;
          const e = new Enemy(plan.bossDef, plan, this.side, true); this.boss = e; W.enemies.push(e);
          this.side = -this.side; this.spawnT = 3;
        }
        this.spawnT -= dt;
        if (this.spawnT <= 0 && this.spawned < plan.total && this.alive() < plan.maxAlive) {
          const type = this.pickType();
          W.enemies.push(new Enemy(G.ENEMIES[type], plan, this.side));
          this.spawned++; this.side = Math.random() < 0.65 ? -this.side : this.side;
          this.spawnT = rand(0.35, 1.25) * (this.alive() < 2 ? 0.5 : 1);
        }
        if (this.killed >= this.total) this.win();
      }
      if (this.state === 'won' || this.state === 'lost') {
        this.endT += dt / Math.max(0.05, W.ts);
        if (this.endT > (this.state === 'won' ? 2.6 : 2.4) && !this.reported) { this.reported = true; G.ui.showResults(this); }
      }
    }
    pickType() {
      const pool = this.plan.pool;
      // weights: newer types are rarer at first
      const ws = pool.map(k => { const d = G.ENEMIES[k]; const age = this.n - d.fight; return k === 'grunt' ? 3 : k === 'brute' ? 0.6 + age * 0.08 : 1 + Math.min(age, 6) * 0.2; });
      let r = Math.random() * ws.reduce((a, b) => a + b, 0);
      for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; }
      return pool[0];
    }
    onKill(e, o, head) {
      this.killed++; this.kills++; G.save.stats.kills++;
      this.combo++; this.comboT = 3; this.bestCombo = Math.max(this.bestCombo, this.combo);
      if (o.exec) { this.execs++; G.save.stats.executions++; }
      const greed = 1 + 0.1 * lv('greed');
      let v = e.coins * greed * (1 + 0.1 * Math.min(this.combo - 1, 10)) * (head ? 1.5 : 1) * (o.exec ? 1.25 : 1);
      v = Math.max(1, Math.round(v));
      W.spawnCoins(e.stick.W.hip.x, e.stick.W.hip.y - 10, v, e.boss);
      if (this.combo >= 3) W.comboPop = { n: this.combo, t: 0 };
      if (e.boss) { FX.shake(0.8); W.slow(0.2, 1.6); }
      else if (this.killed >= this.total) W.slow(0.25, 1.1);
    }
    win() {
      if (this.state !== 'fight') return;
      this.state = 'won'; this.endT = 0;
      const bonus = Math.round((40 + 15 * this.n) * (1 + 0.1 * lv('greed')));
      this.bonus = bonus; G.save.coins += bonus; this.earned += bonus; G.save.stats.coinsEarned += bonus;
      G.save.stats.fightsWon++;
      if (G.save.fight === this.n) G.save.fight = this.n + 1;
      G.save.best = Math.max(G.save.best, this.n);
      W.banner = { text: 'FIGHT CLEARED', sub: '+' + bonus + ' BONUS', t: 0, life: 2.4 };
      for (const c of W.coins) c.magnet = true;
      G.writeSave();
    }
    lose() {
      if (this.state !== 'fight') return;
      this.state = 'lost'; this.endT = 0;
      W.banner = { text: 'YOU DROPPED', sub: 'KEEP WHAT YOU PICKED UP', t: 0, life: 2.4 };
      G.writeSave();
    }
  }
  G.Fight = Fight;

  function spawnCoins(x, y, value, boss) {
    let n = Math.min(boss ? 40 : 14, Math.max(1, Math.round(value / 3)));
    let left = value;
    for (let i = 0; i < n; i++) {
      const v = i === n - 1 ? left : Math.max(1, Math.floor(value / n)); left -= v;
      W.coins.push({ x, y, vx: rand(-160, 160), vy: rand(-520, -260), v, t: 0, magnet: false, spin: rand(0, 6), rest: false });
    }
  }
  W.spawnCoins = spawnCoins;

  // ---------- world lifecycle ----------
  W.clear = () => { W.enemies = []; W.bodies = []; W.parts = []; W.props = []; W.bullets = []; W.coins = []; FX.reset(); FX.clearDecals(); W.bulletTime = false; W.slowT = 0; W.ts = 1; W.comboPop = null; };
  W.startFight = n => {
    W.clear(); W.mode = 'fight';
    W.player = new Player(); W.fight = new Fight(n);
    W.cam.x = 0; W.coinStreak = 0;
  };
  W.startScene = mode => { // menu / shop backdrop
    W.clear(); W.mode = mode; W.fight = null; W.banner = null;
    W.player = new Player(); W.player.x = mode === 'menu' ? -165 : -215;
    W.scene = { t: 0, script: null };
    if (mode === 'menu') {
      const e = new Enemy(G.ENEMIES.grunt, G.fightPlan(1), 1); e.x = 115; e.f = -1; e.state = 'chase'; e.atkCd = 1e9; W.enemies.push(e);
      W.scene.enemy = e;
    }
    W.cam.x = mode === 'menu' ? -70 : -90;
  };
  // menu: the black guy crouches and takes the shot, then the fight starts
  W.menuShot = cb => {
    const sc = W.scene; if (!sc || sc.script) return;
    sc.script = { t: 0, cb, fired: false };
  };

  W.update = (rdt) => {
    const p = W.player;
    // time scale
    let ts = 1;
    if (W.slowT > 0) { W.slowT -= rdt; ts = W.slowTs; }
    if (W.bulletTime) { ts = Math.min(ts, 0.35); if (p) { p.focus -= rdt * 22; if (p.focus <= 0 || p.dead) { p.focus = Math.max(0, p.focus); W.bulletTime = false; } } }
    W.ts = G.damp(W.ts, ts, 12, rdt);
    A.rateMul = clamp(0.55 + W.ts * 0.45, 0.6, 1);
    if (FX.hitstop > 0) { FX.hitstop -= rdt; FX.update(0, rdt); W.updateCam(rdt); return; }
    const dt = rdt * W.ts;
    W.time += dt;
    const pdt = W.bulletTime ? Math.min(rdt * 0.7, dt * 2) : dt; // the player moves faster than the world in bullet time
    if (W.fight) W.fight.update(dt);
    if (W.mode === 'menu') W.updateMenu(dt);
    if (p) { p.dtLast = pdt; if (W.mode === 'fight') p.update(pdt); else W.idlePlayer(p, pdt); }
    for (const e of W.enemies) { if (W.mode === 'menu' && e.state === 'chase') { e.stick.x = e.x; e.stick.f = e.f; e.stick.play('idle'); e.stick.update(dt); e.stick.solve(); } else e.update(dt); }
    W.enemies = W.enemies.filter(e => e.alive() || false);
    for (const b of W.bodies) b.update(dt);
    // keep the floor readable: oldest bodies fade if too many
    const MAXB = 70; if (W.bodies.length > MAXB) { const b = W.bodies[0]; b.fade -= rdt * 1.5; if (b.fade <= 0) W.bodies.shift(); }
    for (const pt of W.parts) pt.update(dt);
    if (W.parts.length > 40) W.parts.shift();
    for (const pr of W.props) {
      if (pr.rest) continue;
      pr.vy += GRAV * dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.rot += pr.vr * dt;
      if (pr.y > -2) { pr.y = -2; if (Math.abs(pr.vy) > 120) { pr.vy *= -0.3; pr.vx *= 0.5; pr.vr *= 0.4; A.play('clang', { vol: 0.25, rate: rand(1, 1.4) }); } else { pr.vy = 0; pr.vx *= 0.7; pr.vr = 0; pr.rot = Math.round(pr.rot / Math.PI) * Math.PI; if (Math.abs(pr.vx) < 4) pr.rest = true; } }
    }
    if (W.props.length > 30) W.props.shift();
    W.updateBullets(dt);
    W.updateCoins(dt, rdt);
    FX.update(dt, rdt);
    if (W.banner) { W.banner.t += rdt; if (W.banner.t > W.banner.life) W.banner = null; }
    if (W.comboPop) { W.comboPop.t += rdt; if (W.comboPop.t > 1.2) W.comboPop = null; }
    W.updateCam(rdt);
  };
  W.idlePlayer = (p, dt) => {
    const st = p.stick; st.x = p.x; st.y = 0; st.f = 1; p.f = 1;
    const sc = W.scene;
    if (W.mode === 'menu' && sc && sc.script) {
      const s = sc.script; s.t += dt;
      st.play('crouch'); p.crouch = true;
      p.mouseW = { x: 400, y: -62 };
      if (!s.fired && s.t > 0.42) {
        s.fired = true; p.onGround = true; p.state = 'normal';
        const keepFight = W.fight; W.fight = { state: 'fight', onKill() { }, n: 0 }; // let the shot count
        p.ammo.sniper = 5; p.weapon = 'sniper'; p.fire();
        W.fight = keepFight;
      }
      if (s.t > 1.7 && !s.done) { s.done = true; s.cb && s.cb(); }
    } else if (W.mode === 'menu') { st.play('idle'); p.mouseW = { x: 300, y: -40 }; }
    else { st.play('idle'); p.mouseW = { x: 300, y: -40 }; }
    p.lastShot += dt; p.recoil = G.damp(p.recoil, 0, 14, dt); p.leapT = 9;
    if (p.boltT > 0) { p.boltT -= dt; if (p.boltT <= 0) { A.play('bolt', { vol: 0.6 }); FX.shell(p.gripW.x, p.gripW.y - 4, 1, true); } }
    p.computeAim(dt); st.update(dt);
    if (p.weapon === 'bat' || p.weapon === 'katana') { const q = st.pose; q.h2x = q.h1x + Math.cos(q.w) * 7; q.h2y = q.h1y + Math.sin(q.w) * 7; }
    st.solve();
  };
  W.updateMenu = dt => { };

  W.updateBullets = dt => {
    const p = W.player;
    for (let i = W.bullets.length - 1; i >= 0; i--) {
      const b = W.bullets[i];
      const x0 = b.x, y0 = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let hit = false;
      // meat shield first
      if (p && p.grabbed && p.grabbed.alive()) {
        const h = segBody(x0, y0, b.x, b.y, p.grabbed.stick.W, p.grabbed.s);
        if (h) {
          hit = true; const L = Math.hypot(b.x - x0, b.y - y0) || 1; const hx = x0 + (b.x - x0) * h.t / L, hy = y0 + (b.y - y0) * h.t / L;
          p.grabbed.hp -= b.dmg; FX.blood(hx, hy, sign(b.vx), -0.2, 8, 360, 0.6); A.play('splat', { vol: 0.5 });
          if (p.grabbed.hp <= 0) { const g = p.grabbed; p.grabbed = null; p.state = 'normal'; g.hp = 1; g.hurt(10, { dirx: sign(b.vx), knock: 400, x: hx, y: hy, kind: 'bullet' }); }
        }
      }
      if (!hit && p && !p.dead && p.invuln <= 0) {
        const h = segBody(x0, y0, b.x, b.y, p.stick.W, 1);
        if (h) { hit = true; p.hurt(b.dmg, sign(b.vx), b.from); if (b.big) { FX.burst(p.chest().x, p.chest().y, sign(b.vx), 0, 0.5); } }
      }
      if (!hit && b.y > -1) { hit = true; FX.smoke(b.x, -2, 0, -30, 1, 0.4); }
      if (hit || b.life <= 0) W.bullets.splice(i, 1);
    }
  };
  W.updateCoins = (dt, rdt) => {
    const p = W.player;
    const mag = 95 + 55 * lv('magnet');
    for (let i = W.coins.length - 1; i >= 0; i--) {
      const c = W.coins[i]; c.t += dt; c.spin += dt * 9;
      if (p && !p.dead && W.mode === 'fight') {
        const pc = p.chest(), dx = pc.x - c.x, dy = pc.y - c.y, d = Math.hypot(dx, dy);
        if ((d < mag && c.t > 0.35) || c.t > 2.2) c.magnet = true;
        if (c.magnet) {
          const sp = 900 + c.t * 300; c.vx = G.damp(c.vx, dx / (d || 1) * sp, 10, rdt); c.vy = G.damp(c.vy, dy / (d || 1) * sp, 10, rdt);
          c.x += c.vx * rdt; c.y += c.vy * rdt;
          if (d < 22) {
            G.save.coins += c.v; G.save.stats.coinsEarned += c.v; if (W.fight) W.fight.earned += c.v;
            W.coinStreak = (W.coinStreak || 0) + 1; W.coinStreakT = 0.6; A.coin(W.coinStreak % 12);
            W.coinFlash = 1; W.coins.splice(i, 1); continue;
          }
          continue;
        }
      }
      c.vy += GRAV * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.y > -4) { c.y = -4; if (Math.abs(c.vy) > 90) { c.vy *= -0.45; c.vx *= 0.6; A.play('shell2', { vol: 0.08, rate: 2, gap: 0.05 }); } else { c.vy = 0; c.vx *= 0.85; } }
      c.x = clamp(c.x, -ARENA - 30, ARENA + 30);
    }
    if (W.coinStreakT > 0) { W.coinStreakT -= rdt; if (W.coinStreakT <= 0) W.coinStreak = 0; }
    if (W.coinFlash > 0) W.coinFlash -= rdt * 3;
  };

  // shadow pass at quarter resolution, blurred, then laid on the floor
  let shA = null, shB = null;
  function drawShadows(ctx, cw, ch, s, c) {
    const q = 4, w = Math.ceil(cw / q), h = Math.ceil(ch / q);
    if (!shA || shA.width !== w || shA.height !== h) { shA = document.createElement('canvas'); shB = document.createElement('canvas'); shA.width = shB.width = w; shA.height = shB.height = h; }
    const a = shA.getContext('2d'), b = shB.getContext('2d');
    a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, w, h);
    a.setTransform(s / q, 0, 0, s / q, c.ox / q, c.oy / q);
    a.strokeStyle = '#000'; a.fillStyle = '#000'; a.lineCap = 'round'; a.lineJoin = 'round';
    let DZ = 0; const pr = (P) => ({ x: P.x + P.y * 0.18, y: 4 + DZ - P.y * 0.3 });
    const sk = (J, width, sc, headless) => {
      const Q = {}; for (const j of G.JN) Q[j] = pr(J[j]);
      a.lineWidth = width * 1.5 * sc; a.beginPath();
      for (const [m, n, o] of [['hip', 'k1', 'f1'], ['hip', 'k2', 'f2'], ['neck', 'e1', 'h1'], ['neck', 'e2', 'h2']]) { a.moveTo(Q[m].x, Q[m].y); a.lineTo(Q[n].x, Q[n].y); a.lineTo(Q[o].x, Q[o].y); }
      a.moveTo(Q.hip.x, Q.hip.y); a.lineTo(Q.neck.x, Q.neck.y); a.stroke();
      if (!headless) { a.beginPath(); a.ellipse(Q.head.x, Q.head.y, G.LEN.head * sc * 1.2, G.LEN.head * sc * 0.75, 0, 0, G.TAU); a.fill(); }
    };
    for (const bd of W.bodies) { a.globalAlpha = bd.fade; DZ = bd.dz || 0; sk(bd.pts, bd.width, bd.s, bd.headless); }
    DZ = 0;
    a.globalAlpha = 1;
    for (const e of W.enemies) { DZ = e.dz || 0; if (e.state === 'down') sk(e.rag.pts, e.stick.width, e.s); else sk(e.stick.W, e.stick.width, e.s, e.stick.headless); }
    DZ = 0;
    if (W.player && !W.player.dead) sk(W.player.stick.W, W.player.stick.width, 1);
    for (const pt of W.parts) { a.beginPath(); a.ellipse(pt.x, 3, pt.r * 1.2, pt.r * 0.5, 0, 0, G.TAU); a.fill(); }
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, w, h); b.filter = 'blur(2.5px)'; b.drawImage(shA, 0, 0); b.filter = 'none';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.42; ctx.imageSmoothingEnabled = true; ctx.drawImage(shB, 0, 0, w * q, h * q); ctx.restore();
  }

  W.updateCam = rdt => {
    if (W.camLock) { W.cam.x = W.camLock.x; W.cam.y = W.camLock.y; W.cam.punch = 0; return; }
    const c = W.cam, p = W.player;
    c.y = G.damp(c.y || 0, p && !p.dead ? Math.min(0, p.y * 0.6) : 0, 6, rdt);
    let tx = 0;
    if (p) {
      tx = p.dead && p.rag ? p.rag.x : p.x;
      if (W.mode === 'fight' && !p.dead) tx += clamp((p.mouseW.x - p.x) * 0.18, -120, 120);
    }
    if (W.mode === 'menu') tx = -70; if (W.mode === 'shop') tx = -90;
    const viewHalf = (c.W / c.s0 || 1000) / 2;
    const lim = Math.max(0, ARENA + 40 - viewHalf);
    c.x = G.damp(c.x, clamp(tx, -lim, lim), 5, rdt);
    c.punch = G.damp(c.punch, 0, 6, rdt);
  };

  // ---------------- render ----------------
  W.VIEW_H = 245;
  W.render = (ctx, cw, ch, bg) => {
    const c = W.cam;
    c.s0 = ch / W.VIEW_H; const s = c.s0 * (1 + c.punch); c.s = s;
    const tr = FX.trauma * FX.trauma, sh = 16 * tr;
    const t = performance.now() / 1000;
    const shx = sh * (Math.sin(t * 61.3) * 0.6 + Math.sin(t * 97.1) * 0.4) * c.s0, shy = sh * (Math.sin(t * 73.7) * 0.6 + Math.sin(t * 41.9) * 0.4) * c.s0;
    c.ox = cw / 2 - c.x * s + shx; c.oy = ch * 0.8 - (c.y || 0) * s + shy;
    // background (moves up/down with the camera)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, -(bg.top || 0) - (c.y || 0) * s + shy);
    ctx.setTransform(s, 0, 0, s, c.ox, c.oy);
    const view = { x0: (0 - c.ox) / s - 20, y0: (0 - c.oy) / s - 20, w: cw / s + 40, h: ch / s + 40 };
    FX.drawDecals(ctx);
    // big soft shadows like the clip: every body is projected onto the floor (toward the camera) and blurred
    const p = W.player;
    drawShadows(ctx, cw, ch, s, c);
    const shadow = (x, w, h, a) => { ctx.globalAlpha = a; ctx.drawImage(FX.shadowSprite, x - w / 2, -h / 2 + 1.5, w, h); };
    const stickShadow = (x, y, sc) => { const k = clamp(1 + y / 200, 0, 1); if (k > 0) shadow(x, 46 * sc, 9 * sc, 0.9 * k); };
    for (const e of W.enemies) if (e.state !== 'down') { ctx.save(); ctx.translate(0, e.dz || 0); stickShadow(e.x, e.y, e.s); ctx.restore(); }
    if (p && !p.dead) stickShadow(p.x, p.y, 1);
    ctx.globalAlpha = 1;
    FX.drawUnder(ctx);
    for (const pr of W.props) G.drawWeapon(ctx, pr.id, pr.x, pr.y, pr.rot, pr.f, 1);
    FX.drawGlow(ctx, view);
    for (const b of [...W.bodies].sort((a, c) => (a.dz || 0) - (c.dz || 0))) b.draw(ctx);
    for (const pt of W.parts) pt.draw(ctx);
    // standing enemies, then the player (player on top)
    for (const e of [...W.enemies].sort((a, c) => (a.dz || 0) - (c.dz || 0))) if (e.state !== 'held') e.draw(ctx, p ? p.dtLast : 0.016);
    if (p) p.draw(ctx);
    for (const e of W.enemies) if (e.state === 'held') e.draw(ctx, p ? p.dtLast : 0.016);
    // coins
    for (const cn of W.coins) {
      const wdt = Math.abs(Math.cos(cn.spin)) * 4.6 + 0.8;
      ctx.fillStyle = '#9b7414'; ctx.beginPath(); ctx.ellipse(cn.x, cn.y, wdt, 4.8, 0, 0, G.TAU); ctx.fill();
      ctx.fillStyle = '#f2c34a'; ctx.beginPath(); ctx.ellipse(cn.x - 0.4, cn.y - 0.3, Math.max(0.5, wdt - 1.1), 3.8, 0, 0, G.TAU); ctx.fill();
      ctx.fillStyle = '#fff1b8'; ctx.fillRect(cn.x - wdt * 0.4, cn.y - 2.6, Math.max(0.4, wdt * 0.3), 1.4);
    }
    // enemy bullets
    ctx.lineCap = 'round';
    for (const b of W.bullets) {
      const L = b.big ? 0.03 : 0.018;
      ctx.strokeStyle = b.big ? 'rgba(255,240,220,0.95)' : 'rgba(255,214,160,0.95)'; ctx.lineWidth = b.big ? 2.6 : 1.8;
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * L, b.y - b.vy * L); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    FX.drawTrails(ctx);
    FX.drawOver(ctx);
    FX.drawLight(ctx, view);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
})();
