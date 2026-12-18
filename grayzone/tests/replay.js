// The game acts out the reference clip by itself (same camera, same timing), one picture every 0.1 s.
// node tests/replay.js <outDir> [from] [to] [every]
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const from = +(process.argv[3] || 0), to = +(process.argv[4] || 299), every = +(process.argv[5] || 3);
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1030, height: 576 }, deviceScaleFactor: 1 });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.addScriptTag({ path: path.resolve(__dirname, 'replay-director.js') });
  await pg.evaluate(() => DIRECTOR.setup());
  for (let f = 0; f <= to; f++) {
    await pg.evaluate(f => DIRECTOR.step(f), f);
    if (f >= from && (f - from) % every === 0) await pg.screenshot({ path: `${out}/g${String(f).padStart(3, '0')}.png` });
  }
  console.log('ERRORS', errs.slice(0, 10));
  await b.close();
})();
