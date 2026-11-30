// frame strips of moves (real input) to review the keyframed animation
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1200, height: 675 } });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.evaluate(() => { localStorage.clear(); G.save = G.defaultSave(); for (const m in G.MOVES) G.save.moves[m] = 1; G.save.settings.hints = false; G.ui.startFight(1); });
  await pg.waitForTimeout(1600);
  await pg.evaluate(() => { G.world.fight.spawnT = 1e9; G.world.fight.total = 99; });
  const clipShot = async (name) => pg.screenshot({ path: `${out}/${name}.png`, clip: { x: 300, y: 250, width: 600, height: 300 } });
  const strip = async (name, action, n, gap) => { await action(); for (let i = 0; i < n; i++) { await clipShot(name + '-' + i); await pg.waitForTimeout(gap); } };
  await pg.mouse.move(1000, 380);
  await strip('run', async () => { await pg.keyboard.down('d'); await pg.waitForTimeout(300); }, 8, 40); await pg.keyboard.up('d'); await pg.waitForTimeout(500);
  await pg.evaluate(() => { const e = new G.Enemy(G.ENEMIES.grunt, G.world.fight.plan, 1); e.x = G.world.player.x + 70; e.atkCd = 99; G.world.enemies.push(e); });
  await pg.waitForTimeout(300);
  await strip('kick', async () => { await pg.mouse.down({ button: 'right' }); await pg.mouse.up({ button: 'right' }); }, 8, 35);
  await pg.waitForTimeout(1500);
  await strip('jump', async () => { await pg.keyboard.press('Space'); }, 8, 60);
  await pg.waitForTimeout(800);
  await pg.evaluate(() => { const e = new G.Enemy(G.ENEMIES.grunt, G.world.fight.plan, 1); e.x = G.world.player.x + 90; e.atkCd = 0; G.world.enemies.push(e); });
  await strip('enemy', async () => { await pg.waitForTimeout(100); }, 8, 70);
  await b.close();
})();
