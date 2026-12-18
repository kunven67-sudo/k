'use strict';
// GRAYZONE screens (DOM) + HUD (canvas)
(function () {
  const W = G.world, A = G.audio, S = () => G.save;
  const $ = s => document.querySelector(s);
  const UI = G.ui = { screen: 'menu', paused: false, tab: 'weapons' };
  const screens = ['menu', 'shop', 'settings', 'controls', 'credits', 'pause', 'results', 'confirm'];
  let backTo = 'menu';

  function show(name) {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    for (const s of screens) $('#' + s).classList.toggle('show', s === name);
    UI.screen = name;
    document.body.classList.toggle('playing', name === null);
  }
  UI.show = show;
  const click = () => A.play('click', { vol: 0.5, noSlow: true });
  document.addEventListener('mouseover', e => { if (e.target.closest && e.target.closest('button:not([disabled])')) A.play('switch', { vol: 0.12, rate: 1.6, noSlow: true, gap: 0.05 }); });

  // ---------- menu ----------
  UI.showMenu = () => {
    UI.paused = false; W.startScene('menu'); show('menu');
    $('#menuCoins').textContent = G.fmt(S().coins);
    $('#menuFight').textContent = 'NEXT: FIGHT ' + S().fight;
  };
  $('#bFight').onclick = () => {
    click(); show(null); document.body.classList.add('playing');
    W.menuShot(() => UI.startFight(S().fight));
  };
  $('#bShop').onclick = () => { click(); UI.showShop(); };
  $('#bSettings').onclick = () => { click(); backTo = 'menu'; UI.showSettings(); };
  $('#bControls').onclick = () => { click(); backTo = 'menu'; show('controls'); };
  $('#bCredits').onclick = () => { click(); show('credits'); };
  $('#bQuit').onclick = () => { click(); G.writeSave(); if (window.gzApp) window.gzApp.quit(); else window.close(); };
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { click(); if (backTo === 'pause') show('pause'); else UI.showMenu(); });

  // ---------- fight flow ----------
  UI.startFight = n => {
    UI.paused = false; show(null); W.startFight(n);
    UI.hintT = S().settings.hints ? 14 : 0;
  };
  UI.pause = () => {
    if (W.mode !== 'fight' || UI.screen !== null || !W.fight || W.fight.state === 'won' || W.fight.state === 'lost') return;
    UI.paused = true; show('pause'); backTo = 'pause';
  };
  UI.resume = () => { UI.paused = false; show(null); G.input.consumeMouse(); };
  $('#bResume').onclick = () => { click(); UI.resume(); };
  $('#bPControls').onclick = () => { click(); backTo = 'pause'; show('controls'); };
  $('#bPSettings').onclick = () => { click(); backTo = 'pause'; UI.showSettings(); };
  $('#bPQuit').onclick = () => { click(); G.writeSave(); UI.showMenu(); };
  G.onBlur = () => UI.pause();

  UI.showResults = f => {
    UI.paused = true; show('results');
    const won = f.state === 'won';
    $('#rTitle').textContent = won ? 'FIGHT ' + f.n + ' CLEARED' : 'YOU DROPPED';
    $('#rSub').textContent = won ? 'Coins in the bag.' : 'Fight ' + f.n + ' is still waiting. You keep every coin you picked up.';
    $('#rStats').innerHTML = [
      ['Kills', f.kills], ['Headshots', f.headshots], ['Point blank', f.execs], ['Best combo', f.bestCombo + 'x'],
      ...(won ? [['Clear bonus', '+' + G.fmt(f.bonus)]] : []), ['Coins this fight', '+' + G.fmt(f.earned)],
    ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    $('#rCoins').textContent = G.fmt(S().coins);
    $('#bNext').textContent = won ? 'NEXT FIGHT' : 'RETRY';
    $('#bNext').onclick = () => { click(); UI.startFight(won ? S().fight : f.n); };
    G.writeSave();
  };
  $('#bRShop').onclick = () => { click(); UI.showShop(); };
  $('#bRMenu').onclick = () => { click(); UI.showMenu(); };

  // ---------- shop ----------
  UI.showShop = () => { UI.paused = false; W.startScene('shop'); show('shop'); UI.renderShop(); };
  document.querySelectorAll('#shop .tabs button').forEach(b => b.onclick = () => { click(); UI.tab = b.dataset.tab; UI.renderShop(); });
  $('#bShopFight').onclick = () => { click(); UI.startFight(S().fight); };
  $('#bShopBack').onclick = () => { click(); UI.showMenu(); };
  const pips = (l, m) => '<span class="pips">' + Array.from({ length: m }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('') + '</span>';
  const btn = (label, cost, act, extra = '') => `<button class="buy ${extra}" data-act="${act}" ${cost != null && cost > S().coins ? 'disabled' : ''}>${label}${cost != null ? ` <em>${G.fmt(cost)}</em>` : ''}</button>`;
  UI.renderShop = () => {
    const s = S();
    $('#shopCoins').textContent = G.fmt(s.coins);
    $('#bShopFight').textContent = 'FIGHT ' + s.fight;
    document.querySelectorAll('#shop .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
    let html = '';
    if (UI.tab === 'weapons') {
      for (const id of G.WEAPON_ORDER) {
        const w = G.WEAPONS[id], owned = !!s.owned[id], l = s.wlvl[id] || 0, st = G.wstat(id);
        const stat = w.kind === 'gun' ? `DMG ${Math.round(st.dmg)}${w.pellets ? 'x' + w.pellets : ''} · MAG ${st.mag} · RELOAD ${st.reload.toFixed(1)}s` : `DMG ${Math.round(st.dmg)} · REACH ${w.range}`;
        let act = '';
        if (!owned) act = btn('BUY', w.price, 'buyw:' + id);
        else {
          act = (s.equipped === id ? '<span class="tag">IN HAND</span>' : btn('HOLD', null, 'equip:' + id, 'ghost'));
          if (id !== 'fists') act += l < G.WLVL_MAX ? btn('UPGRADE', G.wUpCost(id, l), 'upw:' + id) : '<span class="tag">MAX</span>';
        }
        html += `<div class="row ${owned ? 'owned' : ''}"><div class="info"><h3>${w.name} ${owned && id !== 'fists' ? pips(l, G.WLVL_MAX) : ''}</h3><p>${w.desc}</p><small>${stat}</small></div><div class="acts">${act}</div></div>`;
      }
    } else if (UI.tab === 'body') {
      for (const id in G.BODY) {
        const b = G.BODY[id], l = s.body[id] || 0;
        html += `<div class="row"><div class="info"><h3>${b.name} ${pips(l, b.max)}</h3><p>${b.desc}</p></div><div class="acts">${l < b.max ? btn('UPGRADE', G.bodyCost(id, l), 'upb:' + id) : '<span class="tag">MAX</span>'}</div></div>`;
      }
    } else {
      for (const id in G.MOVES) {
        const m = G.MOVES[id], has = !!s.moves[id];
        html += `<div class="row ${has ? 'owned' : ''}"><div class="info"><h3>${m.name}</h3><p>${m.desc}</p></div><div class="acts">${has ? '<span class="tag">LEARNED</span>' : btn('LEARN', m.price, 'move:' + id)}</div></div>`;
      }
      html += `<div class="row base"><div class="info"><h3>Already yours</h3><p>Crouch sniper shot (hold S + click) · Jump with the rifle · Kick (right click) · Grab + point blank (E, then click) · Throw (right click while holding) · Roll (Shift)</p></div></div>`;
    }
    $('#shopList').innerHTML = html;
    $('#shopList').querySelectorAll('button[data-act]').forEach(b => b.onclick = () => UI.shopAct(b.dataset.act));
  };
  UI.shopAct = act => {
    const s = S(), [k, id] = act.split(':');
    const pay = c => { if (s.coins < c) return false; s.coins -= c; A.buy(); return true; };
    if (k === 'buyw' && pay(G.WEAPONS[id].price)) { s.owned[id] = 1; s.equipped = id; }
    else if (k === 'upw' && pay(G.wUpCost(id, s.wlvl[id] || 0))) s.wlvl[id] = (s.wlvl[id] || 0) + 1;
    else if (k === 'upb' && pay(G.bodyCost(id, s.body[id] || 0))) s.body[id] = (s.body[id] || 0) + 1;
    else if (k === 'move' && pay(G.MOVES[id].price)) s.moves[id] = 1;
    else if (k === 'equip') { s.equipped = id; A.play('switch', { vol: 0.5 }); }
    if (W.player && s.owned[s.equipped]) { W.player.weapon = s.equipped; }
    G.writeSave(); UI.renderShop();
  };

  // ---------- settings ----------
  UI.showSettings = () => {
    const st = S().settings;
    $('#sMaster').value = st.master; $('#sSfx').value = st.sfx;
    const seg = (id, val) => document.querySelectorAll(`#${id} button`).forEach(b => b.classList.toggle('on', b.dataset.v === String(val)));
    seg('sShake', st.shake); seg('sBlood', st.blood); seg('sBlur', st.blur); seg('sQuality', st.quality); seg('sHints', st.hints); seg('sFps', st.fps);
    show('settings');
  };
  $('#sMaster').oninput = e => { S().settings.master = +e.target.value; A.applyVolume(); G.writeSave(); };
  $('#sSfx').oninput = e => { S().settings.sfx = +e.target.value; A.applyVolume(); G.writeSave(); };
  $('#sSfx').onchange = () => A.play('kick', { vol: 0.8, noSlow: true });
  const parse = v => v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
  const segMap = { sShake: 'shake', sBlood: 'blood', sBlur: 'blur', sQuality: 'quality', sHints: 'hints', sFps: 'fps' };
  for (const id in segMap) document.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => {
    click(); S().settings[segMap[id]] = parse(b.dataset.v); G.writeSave(); UI.showSettings();
    if (id === 'sQuality') G.applyQuality && G.applyQuality();
  });
  $('#bFull').onclick = () => { click(); if (window.gzApp) window.gzApp.toggleFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); };
  $('#bReset').onclick = () => { click(); show('confirm'); };
  $('#bResetYes').onclick = () => { click(); const keep = S().settings; G.save = G.defaultSave(); G.save.settings = keep; G.writeSave(); UI.showMenu(); };
  $('#bResetNo').onclick = () => { click(); UI.showSettings(); };

  // ---------- keys ----------
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape') {
      if (UI.screen === null && W.mode === 'fight') UI.pause();
      else if (UI.screen === 'pause') UI.resume();
      else if (['settings', 'controls'].includes(UI.screen)) { if (backTo === 'pause') show('pause'); else UI.showMenu(); }
      else if (['credits', 'shop'].includes(UI.screen)) UI.showMenu();
    }
    if (e.code === 'F11') { e.preventDefault(); if (window.gzApp) window.gzApp.toggleFullscreen(); }
  });

  // ======================= HUD (canvas) =======================
  let hpShown = 100, hpLag = 100;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  UI.drawHUD = (ctx, cw, ch, rdt, fps) => {
    if (G.hideHUD) return;
    const u = ch / 1080, p = W.player, f = W.fight, s = S();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // vignettes
    if (p && W.mode === 'fight') {
      const hurtK = Math.max(0, 1 - p.hurtT / 0.45), low = p.dead ? 0 : Math.max(0, 1 - p.hp / (p.maxHp * 0.3));
      const k = Math.max(hurtK * 0.7, low * (0.35 + 0.15 * Math.sin(performance.now() / 180)));
      if (k > 0.01) {
        const g = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, ch * 0.95);
        g.addColorStop(0, 'rgba(150,0,0,0)'); g.addColorStop(1, `rgba(150,0,0,${0.55 * k})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
      }
      if (W.bulletTime || W.ts < 0.6) {
        const g = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.35, cw / 2, ch / 2, ch);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
      }
    }
    if (W.mode !== 'fight' || !p) { drawBanner(ctx, cw, ch, u); if (s.settings.fps) drawFps(ctx, u, fps); return; }
    ctx.textBaseline = 'alphabetic';
    // health
    const x0 = 44 * u, y0 = 48 * u, bw = 340 * u, bh = 13 * u;
    hpShown = G.damp(hpShown, p.hp, 20, rdt); hpLag = p.hp < hpLag ? G.damp(hpLag, p.hp, 3, rdt) : p.hp;
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x0, y0, bw, bh);
    ctx.fillStyle = '#a51212'; ctx.fillRect(x0, y0, bw * Math.max(0, hpLag / p.maxHp), bh);
    ctx.fillStyle = '#0c0c0c'; ctx.fillRect(x0, y0, bw * Math.max(0, hpShown / p.maxHp), bh);
    ctx.font = `${22 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111'; ctx.textAlign = 'left';
    ctx.fillText('HEALTH  ' + Math.ceil(Math.max(0, p.hp)) + ' / ' + p.maxHp, x0, y0 - 8 * u);
    if (G.hasMove('bullettime')) {
      const fy = y0 + bh + 12 * u, fw = 240 * u;
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x0, fy, fw, 7 * u);
      ctx.fillStyle = p.focus >= 25 ? (W.bulletTime ? '#ffffff' : '#f4f4f4') : '#cfcfcf'; ctx.fillRect(x0, fy, fw * p.focus / 100, 7 * u);
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2 * u; ctx.strokeRect(x0, fy, fw, 7 * u);
      ctx.font = `${17 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111'; ctx.fillText(W.bulletTime ? 'BULLET TIME' : 'FOCUS  (Q)', x0 + fw + 10 * u, fy + 8 * u);
    }
    // coins
    const cx = cw - 44 * u, cyy = 70 * u, pulse = 1 + Math.max(0, W.coinFlash || 0) * 0.12;
    ctx.textAlign = 'right'; ctx.font = `${46 * u * pulse}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111';
    const txt = G.fmt(s.coins); ctx.fillText(txt, cx, cyy);
    const tw = ctx.measureText(txt).width;
    drawCoinIcon(ctx, cx - tw - 22 * u, cyy - 16 * u, 13 * u);
    // fight + enemies left
    if (f) {
      ctx.textAlign = 'center'; ctx.font = `${34 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111';
      ctx.fillText('FIGHT ' + f.n, cw / 2, 56 * u);
      ctx.font = `${19 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText('ENEMIES LEFT  ' + Math.max(0, f.total - f.killed), cw / 2, 80 * u);
      if (f.boss && f.boss.alive()) {
        const bw2 = 620 * u, bx = cw / 2 - bw2 / 2, by = 100 * u;
        ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(bx, by, bw2, 10 * u);
        ctx.fillStyle = '#f2f2f0'; ctx.fillRect(bx, by, bw2 * Math.max(0, f.boss.hp / f.boss.maxHp), 10 * u);
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5 * u; ctx.strokeRect(bx, by, bw2, 10 * u);
        ctx.font = `${22 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111'; ctx.fillText(f.boss.def.name, cw / 2, by + 34 * u);
      }
    }
    // weapon + ammo
    const wd = G.WEAPONS[p.weapon], w = G.wstat(p.weapon);
    ctx.textAlign = 'right'; ctx.fillStyle = '#111';
    if (wd.kind === 'gun') {
      ctx.font = `${74 * u}px Bebas, Impact, sans-serif`;
      const am = String(p.ammo[p.weapon] != null ? p.ammo[p.weapon] : w.mag);
      ctx.fillText(am, cw - 120 * u, ch - 52 * u);
      ctx.font = `${34 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText('/ ' + w.mag, cw - 44 * u, ch - 54 * u);
      if (p.reloadT > 0) {
        const k = 1 - p.reloadT / (p.reloadTotal || 1);
        ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(cw - 264 * u, ch - 40 * u, 220 * u, 5 * u);
        ctx.fillStyle = '#111'; ctx.fillRect(cw - 264 * u, ch - 40 * u, 220 * u * k, 5 * u);
        ctx.font = `${18 * u}px Bebas, Impact, sans-serif`; ctx.fillText('RELOADING', cw - 44 * u, ch - 18 * u);
      }
    }
    ctx.font = `${30 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111';
    ctx.fillText(wd.name.toUpperCase(), cw - 44 * u, ch - (wd.kind === 'gun' ? 128 : 56) * u);
    // owned weapons strip
    const owned = G.ownedWeapons(); ctx.font = `${17 * u}px Bebas, Impact, sans-serif`;
    ctx.globalAlpha = clamp01(2.6 - (p.switchT || 0));
    let xx = cw - 44 * u;
    for (let i = owned.length - 1; i >= 0; i--) {
      const id = owned[i], label = (i + 1) + ' ' + G.WEAPONS[id].name.toUpperCase();
      ctx.fillStyle = id === p.weapon ? '#111' : 'rgba(0,0,0,0.38)';
      ctx.fillText(label, xx, ch - (wd.kind === 'gun' ? 168 : 96) * u); xx -= ctx.measureText(label).width + 18 * u;
    }
    ctx.globalAlpha = 1;
    // combo
    if (f && f.combo >= 2 && f.comboT > 0) {
      const k = W.comboPop ? 1 + 0.25 * Math.max(0, 1 - W.comboPop.t * 5) : 1;
      ctx.textAlign = 'right'; ctx.font = `${64 * u * k}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111';
      ctx.fillText(f.combo + 'X', cw - 44 * u, ch * 0.42);
      ctx.font = `${20 * u}px Bebas, Impact, sans-serif`; ctx.fillText('COMBO  +' + Math.round(Math.min(f.combo - 1, 10) * 10) + '% COINS', cw - 44 * u, ch * 0.42 + 26 * u);
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(cw - 224 * u, ch * 0.42 + 36 * u, 180 * u, 4 * u);
      ctx.fillStyle = '#111'; ctx.fillRect(cw - 224 * u, ch * 0.42 + 36 * u, 180 * u * (f.comboT / 3), 4 * u);
    }
    // hints
    if (UI.hintT > 0 && !p.dead) {
      UI.hintT -= rdt;
      ctx.globalAlpha = Math.min(1, UI.hintT / 1.5) * 0.85;
      ctx.textAlign = 'left'; ctx.font = `${19 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111';
      const lines = ['A / D  MOVE     W / SPACE  JUMP     S  CROUCH     SHIFT  ROLL', 'MOUSE  AIM     LEFT CLICK  SHOOT / HIT     RIGHT CLICK  KICK', 'HOLD S + CLICK WITH THE SNIPER  =  BRACED SHOT', 'E  GRAB  >  CLICK  POINT BLANK     R  RELOAD     1-8  WEAPONS     ESC  PAUSE'];
      lines.forEach((l, i) => ctx.fillText(l, 44 * u, ch - (40 + (lines.length - 1 - i) * 26) * u));
      ctx.globalAlpha = 1;
    }
    drawBanner(ctx, cw, ch, u);
    if (s.settings.fps) drawFps(ctx, u, fps);
  };
  function drawFps(ctx, u, fps) { ctx.textAlign = 'left'; ctx.font = `${16 * u}px Bebas, Impact, sans-serif`; ctx.fillStyle = '#111'; ctx.fillText(Math.round(fps) + ' FPS', 12 * u, 22 * u); }
  function drawCoinIcon(ctx, x, y, r) {
    ctx.fillStyle = '#9b7414'; ctx.beginPath(); ctx.arc(x, y, r, 0, G.TAU); ctx.fill();
    ctx.fillStyle = '#f2c34a'; ctx.beginPath(); ctx.arc(x - r * 0.08, y - r * 0.08, r * 0.8, 0, G.TAU); ctx.fill();
    ctx.fillStyle = '#fff1b8'; ctx.fillRect(x - r * 0.45, y - r * 0.5, r * 0.25, r * 0.6);
  }
  function drawBanner(ctx, cw, ch, u) {
    const b = W.banner; if (!b) return;
    const k = b.t / b.life, inK = G.easeOut(Math.min(1, b.t / 0.18)), outK = 1 - G.easeIn(Math.max(0, (b.t - b.life + 0.35) / 0.35));
    ctx.globalAlpha = Math.max(0, outK);
    ctx.textAlign = 'center';
    const sc = 1.25 - 0.25 * inK;
    ctx.font = `${120 * u * sc}px Bebas, Impact, sans-serif`; ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillText(b.text, cw / 2 + 3 * u, ch * 0.34 + 3 * u);
    ctx.fillStyle = '#0d0d0d'; ctx.fillText(b.text, cw / 2, ch * 0.34);
    if (b.sub) { ctx.font = `${30 * u}px Bebas, Impact, sans-serif`; ctx.fillText(b.sub, cw / 2, ch * 0.34 + 46 * u); }
    ctx.globalAlpha = 1;
  }
  // crosshair (screen space)
  UI.drawCursor = (ctx, cw, ch) => {
    if (G.hideHUD) return;
    const p = W.player; if (W.mode !== 'fight' || !p || p.dead || UI.screen !== null) return;
    const u = ch / 1080, x = G.input.mx * (cw / innerWidth), y = G.input.my * (ch / innerHeight);
    const wd = G.WEAPONS[p.weapon], sniper = wd.sniper;
    const gap = (sniper ? (p.crouch ? 5 : 9) : wd.kind === 'gun' ? 8 + (wd.spread || 0) * 120 : 6) * u + p.recoil * 0.6 * u, L = 9 * u;
    ctx.strokeStyle = '#0c0c0c'; ctx.lineWidth = 2.2 * u; ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(x - gap - L, y); ctx.lineTo(x - gap, y); ctx.moveTo(x + gap, y); ctx.lineTo(x + gap + L, y);
    ctx.moveTo(x, y - gap - L); ctx.lineTo(x, y - gap); ctx.moveTo(x, y + gap); ctx.lineTo(x, y + gap + L);
    ctx.stroke();
    if (sniper) { ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.arc(x, y, gap + L + 6 * u, 0, G.TAU); ctx.stroke(); }
    ctx.fillStyle = '#0c0c0c'; ctx.fillRect(x - 1.5 * u, y - 1.5 * u, 3 * u, 3 * u);
    if (p.reloadT > 0) {
      const k = 1 - p.reloadT / (p.reloadTotal || 1);
      ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(x, y, 26 * u, -Math.PI / 2, -Math.PI / 2 + G.TAU * k); ctx.stroke();
    }
  };
})();
