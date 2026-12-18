// Real-input smoke test: loads the game, plays with keyboard + mouse, saves screenshots, reports errors.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2] || '/tmp/gz';
  require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errs = [];
  pg.on('pageerror', e => errs.push('pageerror: ' + e.message));
  pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.waitForTimeout(1200);
  await pg.screenshot({ path: out + '/01-menu.png' });
  await pg.click('#bFight');
  await pg.waitForTimeout(600);
  await pg.screenshot({ path: out + '/02-menu-shot.png' });
  await pg.waitForTimeout(2600);
  await pg.screenshot({ path: out + '/03-fight-start.png' });
  const st = () => pg.evaluate(() => ({ mode: G.world.mode, fstate: G.world.fight && G.world.fight.state, en: G.world.enemies.length, hp: G.world.player && G.world.player.hp, coins: G.save.coins, killed: G.world.fight && G.world.fight.killed, err: String(G.lastError || '') }));
  console.log(await st());
  // aim right at chest height, crouch shot
  await pg.mouse.move(1300, 520);
  await pg.waitForTimeout(2500);
  await pg.keyboard.down('s'); await pg.waitForTimeout(300);
  await pg.mouse.down(); await pg.waitForTimeout(40); await pg.mouse.up();
  await pg.waitForTimeout(60);
  await pg.screenshot({ path: out + '/04-crouch-shot.png' });
  await pg.keyboard.up('s');
  console.log(await st());
  // jump with rifle
  await pg.keyboard.press('Space'); await pg.waitForTimeout(150);
  await pg.screenshot({ path: out + '/05-jump.png' });
  await pg.waitForTimeout(800);
  // play loop: move toward enemies, kick, grab, shoot
  for (let i = 0; i < 40; i++) {
    const s = await pg.evaluate(() => { const p = G.world.player, es = G.world.enemies.filter(e => e.alive()); let n = null, d = 1e9; for (const e of es) { const dd = Math.abs(e.x - p.x); if (dd < d) { d = dd; n = e; } } return { px: p.x, ex: n ? n.x : null, d, dead: p.dead, fs: G.world.fight.state, sx: n ? (n.x - G.world.cam.x) * G.world.cam.s + 800 : 0 }; });
    if (s.dead || s.fs !== 'fight') break;
    if (s.ex == null) { await pg.waitForTimeout(300); continue; }
    const dir = s.ex > s.px ? 1 : -1;
    await pg.mouse.move(800 + dir * 500, 520);
    if (s.d > 90) { const k = dir > 0 ? 'd' : 'a'; await pg.keyboard.down(k); await pg.waitForTimeout(160); await pg.keyboard.up(k); }
    const r = i % 4;
    if (r === 0) { await pg.mouse.down({ button: 'right' }); await pg.waitForTimeout(30); await pg.mouse.up({ button: 'right' }); await pg.waitForTimeout(120); if (i === 4) await pg.screenshot({ path: out + '/06-kick.png' }); }
    else if (r === 1) { await pg.keyboard.press('e'); await pg.waitForTimeout(200); await pg.mouse.down(); await pg.waitForTimeout(30); await pg.mouse.up(); await pg.waitForTimeout(60); if (i < 12) await pg.screenshot({ path: out + '/07-grab-' + i + '.png' }); }
    else { await pg.mouse.down(); await pg.waitForTimeout(30); await pg.mouse.up(); await pg.waitForTimeout(250); }
    await pg.waitForTimeout(150);
  }
  await pg.screenshot({ path: out + '/08-after.png' });
  console.log(await st());
  console.log('ERRORS', errs.slice(0, 20));
  await b.close();
})();
