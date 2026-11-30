const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1600, height: 900 } });
  pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.evaluate(() => { localStorage.clear(); G.save = G.defaultSave(); G.ui.startFight(1); });
  await pg.waitForTimeout(1700);
  await pg.evaluate(() => { const W = G.world; W.fight.spawnT = 1e9; W.fight.total = 99; const e = new G.Enemy(G.ENEMIES.grunt, W.fight.plan, 1); e.x = 70; e.atkCd = 9; W.enemies.push(e); window.E = e; });
  await pg.mouse.move(1150, 560); await pg.waitForTimeout(300);
  await pg.mouse.down({ button: 'right' }); await pg.mouse.up({ button: 'right' });
  for (let i = 0; i < 8; i++) { await pg.waitForTimeout(60); console.log(await pg.evaluate(() => [G.world.player.state, G.world.player.stick.clipName, G.world.player.stick.t.toFixed(2), E.state, Math.round(E.x), Math.round(E.hp)].join(' '))); }
  await b.close();
})();
