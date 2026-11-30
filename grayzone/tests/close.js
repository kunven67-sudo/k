const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.evaluate(() => { localStorage.clear(); G.save = G.defaultSave(); G.save.coins = 99999; for (const id of G.WEAPON_ORDER) G.save.owned[id] = 1; for (const m in G.MOVES) G.save.moves[m] = 1; G.ui.startFight(3); });
  await pg.waitForTimeout(1700);
  const spawn = (type, x) => pg.evaluate(([t, x]) => { const W = G.world; W.fight.spawnT = 1e9; const e = new G.Enemy(G.ENEMIES[t], W.fight.plan, 1); e.x = x; e.stick.x = x; e.atkCd = 0.2; W.enemies.push(e); W.fight.total = 999; return W.enemies.length; }, [type, x]);
  const shot = n => pg.screenshot({ path: out + '/' + n + '.png' });
  const info = () => pg.evaluate(() => ({ hp: Math.round(G.world.player.hp), en: G.world.enemies.map(e => e.state + ':' + Math.round(e.x)).join(','), bodies: G.world.bodies.length, err: String(G.lastError || ''), w: G.world.player.weapon, ps: G.world.player.state }));
  // player at 0 facing right
  await pg.mouse.move(1150, 560);
  await spawn('grunt', 95);
  await pg.waitForTimeout(450); await shot('a1-enemy-windup');
  await pg.waitForTimeout(500); await shot('a2-enemy-hit'); console.log('after punch', await info());
  // kick
  await pg.mouse.down({ button: 'right' }); await pg.mouse.up({ button: 'right' });
  await pg.waitForTimeout(110); await shot('b1-kick'); await pg.waitForTimeout(350); await shot('b2-kick-flop'); console.log('after kick', await info());
  await pg.waitForTimeout(1500);
  // grab + point blank
  await spawn('grunt', 60); await pg.evaluate(() => { G.world.enemies.at(-1).atkCd = 5; });
  await pg.waitForTimeout(300);
  await pg.keyboard.press('e'); await pg.waitForTimeout(350); await shot('c1-grab'); console.log('grab', await info());
  await pg.mouse.down(); await pg.mouse.up(); await pg.waitForTimeout(50); await shot('c2-pointblank'); await pg.waitForTimeout(500); await shot('c3-after'); console.log('pb', await info());
  // weapons
  const ids = await pg.evaluate(() => G.ownedWeapons());
  for (let i = 0; i < ids.length; i++) {
    await spawn('grunt', 110); await pg.evaluate(() => { G.world.enemies.at(-1).atkCd = 5; });
    await pg.keyboard.press('Digit' + (i + 1)); await pg.waitForTimeout(300);
    for (let k = 0; k < 3; k++) { await pg.mouse.down(); await pg.waitForTimeout(ids[i] === 'smg' ? 250 : 30); await pg.mouse.up(); await pg.waitForTimeout(ids[i] === 'fists' ? 200 : 330); if (k === 0) await shot('d-' + ids[i]); }
    console.log(ids[i], await info());
    await pg.waitForTimeout(500);
  }
  // moves: flip, fly kick, slam, bullet time
  await spawn('grunt', 200); await pg.evaluate(() => { G.world.enemies.at(-1).atkCd = 5; });
  await pg.keyboard.press('Digit8');
  await pg.keyboard.press('Space'); await pg.waitForTimeout(250); await pg.keyboard.press('Space'); await pg.waitForTimeout(160); await shot('e1-flip');
  await pg.waitForTimeout(150); await pg.mouse.down({ button: 'right' }); await pg.mouse.up({ button: 'right' }); await pg.waitForTimeout(120); await shot('e2-flykick'); await pg.waitForTimeout(900); console.log('flykick', await info());
  await spawn('grunt', 120); await spawn('blade', 170); await pg.evaluate(() => { for (const e of G.world.enemies) e.atkCd = 5; });
  await pg.keyboard.press('Space'); await pg.waitForTimeout(260); await pg.keyboard.down('s'); await pg.waitForTimeout(30); await pg.keyboard.up('s'); await pg.waitForTimeout(140); await shot('e3-slam'); await pg.waitForTimeout(600); console.log('slam', await info());
  await pg.evaluate(() => { G.world.player.focus = 100; });
  await pg.keyboard.press('q'); await pg.waitForTimeout(300); await spawn('gunner', 400); await pg.waitForTimeout(1500); await shot('e4-bullettime'); console.log('bt', await pg.evaluate(() => [G.world.bulletTime, G.world.ts.toFixed(2)]));
  await pg.waitForTimeout(2500); await shot('f-floor');
  // big crowd perf
  await pg.evaluate(() => { for (let i = 0; i < 9; i++) { const e = new G.Enemy(G.ENEMIES[['grunt','runner','blade','gunner','brute','rifleman'][i % 6]], G.world.fight.plan, i % 2 ? 1 : -1); G.world.enemies.push(e); } });
  const t0 = Date.now(); let frames = await pg.evaluate(() => new Promise(r => { let n = 0; const s = performance.now(); (function f() { n++; if (performance.now() - s < 3000) requestAnimationFrame(f); else r(n); })(); }));
  console.log('fps with crowd', frames / 3, await info());
  await shot('g-crowd');
  console.log('ERRORS', errs);
  await b.close();
})();
