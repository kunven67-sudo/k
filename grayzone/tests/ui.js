const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.evaluate(() => { localStorage.clear(); G.save = G.defaultSave(); G.save.coins = 1500; G.writeSave(); G.ui.showMenu(); });
  await pg.waitForTimeout(800);
  await pg.hover('#bShop'); await pg.waitForTimeout(250); await pg.screenshot({ path: out + '/m1-menu-hover.png' });
  await pg.click('#bShop'); await pg.waitForTimeout(500); await pg.screenshot({ path: out + '/m2-shop.png' });
  // buy pistol with a real click, then upgrade body
  await pg.click('button[data-act="buyw:pistol"]'); await pg.waitForTimeout(300); await pg.screenshot({ path: out + '/m3-bought.png' });
  await pg.click('.tabs button[data-tab="body"]'); await pg.waitForTimeout(200);
  await pg.click('button[data-act="upb:health"]'); await pg.waitForTimeout(200); await pg.screenshot({ path: out + '/m4-body.png' });
  await pg.click('.tabs button[data-tab="moves"]'); await pg.waitForTimeout(200); await pg.screenshot({ path: out + '/m5-moves.png' });
  console.log('coins', await pg.evaluate(() => [G.save.coins, JSON.stringify(G.save.owned), JSON.stringify(G.save.body)]));
  await pg.click('#bShopBack'); await pg.waitForTimeout(300);
  await pg.click('#bSettings'); await pg.waitForTimeout(200); await pg.screenshot({ path: out + '/m6-settings.png' });
  await pg.click('#sBlood button[data-v="1.8"]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
  await pg.click('#bControls'); await pg.waitForTimeout(200); await pg.screenshot({ path: out + '/m7-controls.png' }); await pg.keyboard.press('Escape');
  await pg.click('#bCredits'); await pg.waitForTimeout(200); await pg.screenshot({ path: out + '/m8-credits.png' }); await pg.keyboard.press('Escape');
  // fight, pause, lose, results
  await pg.click('#bFight'); await pg.waitForTimeout(3500);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); await pg.screenshot({ path: out + '/m9-pause.png' });
  await pg.click('#bResume'); await pg.waitForTimeout(200);
  await pg.evaluate(() => G.world.player.hurt(9999, 1)); await pg.waitForTimeout(3200); await pg.screenshot({ path: out + '/m10-results.png' });
  await pg.click('#bNext'); await pg.waitForTimeout(500);
  console.log('after retry', await pg.evaluate(() => [G.world.mode, G.world.fight.n, G.ui.screen]));
  // bosses: run each boss fight with a simple bot (shoot + kick) for 25s
  for (const n of [5, 10, 15]) {
    await pg.evaluate(n => { G.save.owned.shotgun = 1; G.save.body.health = 8; G.ui.startFight(n); }, n);
    await pg.waitForTimeout(1600);
    for (let i = 0; i < 60; i++) {
      const s = await pg.evaluate(() => { const p = G.world.player, f = G.world.fight; const b = f.boss; return { dead: p.dead, st: f.state, bx: b ? (b.x - G.world.cam.x) * G.world.cam.s + 800 : 1200, by: b ? (b.stick.W.neck.y * G.world.cam.s + G.world.cam.oy) : 500 }; });
      if (s.dead || s.st !== 'fight') break;
      await pg.mouse.move(s.bx, s.by + 20);
      await pg.mouse.down(); await pg.waitForTimeout(30); await pg.mouse.up();
      if (i % 5 === 2) await pg.keyboard.press('ShiftLeft');
      if (i === 20) await pg.screenshot({ path: out + '/boss' + n + '.png' });
      await pg.waitForTimeout(220);
    }
    console.log('boss', n, await pg.evaluate(() => [G.world.fight.state, G.world.fight.boss && Math.round(G.world.fight.boss.hp), Math.round(G.world.player.hp), String(G.lastError || '')]));
  }
  console.log('ERRORS', errs);
  await b.close();
})();
