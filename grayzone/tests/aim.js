// checks aim lands where the mouse is at several render scales
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch();
  for (const dpr of [1, 1.25, 1.5]) {
    const pg = await b.newPage({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: dpr });
    await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
    await pg.evaluate(() => { G.ui.startFight(1); });
    await pg.waitForTimeout(400);
    for (const sc of [null, 0.6]) {
      if (sc) await pg.evaluate(sc => { G.save.settings.quality = 'low'; G.applyQuality(); }, sc);
      await pg.mouse.move(1200, 300); await pg.waitForTimeout(100);
      const r = await pg.evaluate(() => { const m = G.world.player.mouseW, c = G.world.cam; const k = c.W / innerWidth; return { mouseW: [Math.round(m.x), Math.round(m.y)], back: [Math.round((m.x * c.s + c.ox) / k), Math.round((m.y * c.s + c.oy) / k)], canvas: c.W }; });
      console.log('dpr', dpr, 'low', !!sc, JSON.stringify(r));
    }
    await pg.close();
  }
  await b.close();
})();
