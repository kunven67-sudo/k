// Every clip move with REAL keyboard + mouse input. Checks what each move does and saves pictures.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1030, height: 576 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.evaluate(() => { localStorage.clear(); G.save = G.defaultSave(); G.save.settings.hints = false; G.ui.startFight(1); G.hideHUD = true; });
  await pg.waitForTimeout(1600);
  const S = () => pg.evaluate(() => { const p = G.world.player; return { st: p.state, mv: p.move && p.move.name, clip: p.stick.clipName, ammo: p.ammo.sniper, x: Math.round(p.x), en: G.world.enemies.map(e => e.state + (e.stick.clipName ? '/' + e.stick.clipName : '')).join(',') }; });
  const spawn = (x, t = 'grunt') => pg.evaluate(([x, t]) => { const W = G.world; W.fight.spawnT = 1e9; W.fight.total = 999; for (const e of W.enemies) if (e.alive()) { e.hp = 0; e.state = 'dead'; } W.enemies = []; const e = new G.Enemy(G.ENEMIES[t], W.fight.plan, 1); e.x = G.world.player.x + x; e.atkCd = 99; e.stick.x = e.x; W.enemies.push(e); }, [x, t]);
  const shot = n => pg.screenshot({ path: `${out}/${n}.png` });
  const wait = ms => pg.waitForTimeout(ms);
  const res = {};
  await pg.mouse.move(900, 330);
  // 1) F combo: butt strike > swing > smash
  await spawn(60); await wait(200);
  await pg.keyboard.press('f'); await wait(290); await shot('m01-butt'); res.butt = await S();
  await pg.keyboard.press('f'); await wait(220); await shot('m02-swing'); res.swing = await S();
  await pg.keyboard.press('f'); await wait(620); await shot('m03-smash'); res.smash = await S();
  await wait(700);
  // 2) backward butt (guy behind)
  await spawn(-55); await wait(150); await pg.keyboard.press('f'); await wait(120); await shot('m04-backbutt'); res.backButt = await S(); await wait(500);
  // 3) kicks
  await spawn(65); await wait(200);
  await pg.mouse.down({ button: 'right' }); await pg.mouse.up({ button: 'right' }); await wait(100); await shot('m05-frontkick'); res.frontKick = await S();
  await pg.mouse.down({ button: 'right' }); await pg.mouse.up({ button: 'right' }); await wait(330); await shot('m06-highkick'); res.highKick = await S(); await wait(600);
  // 4) sumo + braced shot + recoil
  await spawn(260); await wait(150);
  await pg.keyboard.down('s'); await wait(250); res.sumo = await S(); await shot('m07-sumo');
  await pg.mouse.down(); await pg.mouse.up(); await wait(34); await shot('m08-sumoshot'); await wait(140); res.recoil = await S(); await shot('m09-recoil');
  await wait(600); await pg.keyboard.up('s'); await wait(200);
  // 5) toss reload
  await pg.keyboard.press('r'); await wait(240); await shot('m10-toss'); res.toss = await S(); await wait(700); res.afterToss = await S();
  // 6) pole vault > hang > shot down > land
  await spawn(140); await pg.evaluate(() => { const e = G.world.enemies[0]; e.knockdown({ dirx: 1, knock: 50, up: 0 }); });
  await wait(400); await pg.mouse.move(700, 520);
  await pg.keyboard.down('s'); await pg.keyboard.press('Space'); await pg.keyboard.up('s');
  await wait(380); await shot('m11-vault'); res.vault = await S();
  await wait(330); res.hang = await S(); await shot('m12-hang');
  await pg.mouse.down(); await pg.mouse.up(); await wait(34); await shot('m13-downshot'); await wait(500); res.afterVault = await S();
  // 7) over-vault into the human shield, shoot past him, smack + shove
  await pg.mouse.move(950, 330); await spawn(60); await wait(250);
  await pg.keyboard.press('e'); await wait(330); await shot('m14-overvault'); res.overVault = await S();
  await wait(450); res.shield = await S(); await shot('m15-shield');
  await pg.mouse.down(); await pg.mouse.up(); await wait(40); await shot('m16-shieldshot'); await wait(900);
  await pg.keyboard.press('e'); await wait(160); await shot('m17-smack'); await wait(900); res.afterShield = await S();
  // 8) magazine throw
  await pg.keyboard.press('r'); await wait(900);
  await spawn(260); await wait(200);
  await pg.keyboard.press('g'); await wait(120); await shot('m18-throw'); await wait(330); await shot('m19-maghit'); res.throwMag = await S();
  // 9) wave
  await wait(700); await pg.keyboard.press('t'); await wait(200); await shot('m20-wave'); res.wave = await S();
  console.log(JSON.stringify(res, null, 0).replace(/},"/g, '},\n"'));
  console.log('ERRORS', errs);
  await b.close();
})();
