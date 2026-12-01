const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1200, height: 675 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.evaluate(() => { localStorage.clear(); G.save = G.defaultSave(); for (const m in G.MOVES) G.save.moves[m] = 1; G.save.settings.hints = false; G.ui.startFight(1); });
  await pg.waitForTimeout(1600);
  await pg.evaluate(() => { G.world.fight.spawnT = 1e9; G.world.fight.total = 99; for (const x of [230, 330]) { const e = new G.Enemy(G.ENEMIES.grunt, G.world.fight.plan, 1); e.x = x; e.atkCd = 99; G.world.enemies.push(e); } });
  const shot = n => pg.screenshot({ path: `${out}/${n}.png`, clip: { x: 150, y: 120, width: 900, height: 506 } });
  await pg.mouse.move(1000, 380);
  for (let i = 0; i < 4; i++) { await shot('hunch-' + i); await pg.waitForTimeout(120); }
  await pg.keyboard.press('r'); for (let i = 0; i < 4; i++) { await pg.waitForTimeout(90); await shot('twirl-' + i); }
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { const e = new G.Enemy(G.ENEMIES.grunt, G.world.fight.plan, 1); e.x = G.world.player.x + 70; e.atkCd = 99; G.world.enemies.push(e); });
  await pg.waitForTimeout(200);
  await pg.mouse.down({ button: 'right' }); await pg.mouse.up({ button: 'right' });
  for (let i = 0; i < 4; i++) { await pg.waitForTimeout(25); await shot('kick-' + i); }
  await pg.waitForTimeout(1200);
  await pg.keyboard.down('d'); await pg.waitForTimeout(350); await pg.keyboard.press('Space');
  for (let i = 0; i < 4; i++) { await pg.waitForTimeout(70); await shot('flip-' + i); }
  await pg.keyboard.up('d');
  console.log('ERR', errs);
  await b.close();
})();
