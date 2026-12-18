const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.evaluate(() => { localStorage.clear(); G.save = G.defaultSave(); G.save.coins = 1240; G.save.settings.hints = false; G.save.settings.quality = 'high'; G.applyQuality(); G.ui.showMenu(); });
  await pg.waitForTimeout(1500); await pg.mouse.move(150, 30); await pg.screenshot({ path: out + '/1-menu.png' });
  await pg.evaluate(() => { G.ui.startFight(4); });
  await pg.waitForTimeout(1700);
  const add = (t, x, cd = 99) => pg.evaluate(([t, x, cd]) => { const W = G.world; W.fight.spawnT = 1e9; W.fight.total = 99; const e = new G.Enemy(G.ENEMIES[t], W.fight.plan, 1); e.x = x; e.f = -1; e.atkCd = cd; e.stick.x = x; W.enemies.push(e); }, [t, x, cd]);
  // some earlier carnage on the floor
  for (const x of [-260, -200, 330]) { await add('grunt', x); }
  await pg.evaluate(() => { for (const e of G.world.enemies) e.hurt(999, { dirx: e.x < 0 ? -1 : 1, knock: 500, kind: 'bullet', x: e.x, y: -70 }); });
  await pg.waitForTimeout(2600);
  // line of three for the braced shot
  await add('grunt', 230); await add('runner', 300); await add('gunner', 380);
  await pg.waitForTimeout(500);
  await pg.mouse.move(1180, 470);
  await pg.keyboard.down('s'); await pg.waitForTimeout(450);
  await pg.mouse.down(); await pg.mouse.up(); await pg.waitForTimeout(45);
  await pg.screenshot({ path: out + '/2-crouch-shot.png' });
  await pg.keyboard.up('s'); await pg.waitForTimeout(2500);
  await add('grunt', G = 75);
  await pg.waitForTimeout(400);
  await pg.mouse.down({ button: 'right' }); await pg.mouse.up({ button: 'right' }); await pg.waitForTimeout(115);
  await pg.screenshot({ path: out + '/3-kick.png' });
  await pg.waitForTimeout(2000);
  await pg.evaluate(() => { const p = G.world.player; p.x = 40; });
  await add('blade', 105); await pg.waitForTimeout(300);
  await pg.keyboard.press('e'); await pg.waitForTimeout(400);
  await pg.mouse.down(); await pg.mouse.up(); await pg.waitForTimeout(70);
  await pg.screenshot({ path: out + '/4-point-blank.png' });
  await b.close();
})();
