// Draws the app icon with the game's own rig (black stickman, crouch sniper shot) -> icon.png + assets/icon.ico
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  const data = await pg.evaluate(() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#a8a8a7'); g.addColorStop(1, '#7c7c7b');
    x.fillStyle = g; x.beginPath(); x.roundRect(8, 8, 240, 240, 44); x.fill();
    x.save(); x.beginPath(); x.roundRect(8, 8, 240, 240, 44); x.clip();
    const st = new G.Stick({ color: '#0b0b0c' }); st.play('crouch', { blend: 0.01 }); st.update(0.3);
    const S = st.shoulderLocal(), wd = G.WEAPONS.sniper, a = -0.05;
    const gx = S.x + Math.cos(a) * wd.hold[0] - Math.sin(a) * wd.hold[1], gy = S.y + Math.sin(a) * wd.hold[0] + Math.cos(a) * wd.hold[1];
    const sp = G.wPoint(gx, gy, a, wd.sup[0], wd.sup[1]);
    st.pose.h1x = gx; st.pose.h1y = gy; st.pose.h2x = sp.x; st.pose.h2y = sp.y; st.solve();
    x.setTransform(1.95, 0, 0, 1.95, 62, 200);
    // flash
    const m = G.wPoint(gx, gy, a, wd.muz[0], wd.muz[1]);
    const fg = x.createRadialGradient(m.x, m.y, 0, m.x, m.y, 40); fg.addColorStop(0, 'rgba(255,250,230,1)'); fg.addColorStop(0.3, 'rgba(255,240,200,0.6)'); fg.addColorStop(1, 'rgba(255,240,200,0)');
    x.fillStyle = fg; x.fillRect(m.x - 40, m.y - 40, 80, 80);
    x.fillStyle = 'rgba(255,255,245,0.95)'; x.fillRect(m.x, m.y - 1.2, 120, 2.4);
    x.globalAlpha = 0.35; x.drawImage(G.fx.shadowSprite, -30, -4, 60, 9); x.globalAlpha = 1;
    G.drawSkeleton(x, st.W, st.color, 7.6, 1);
    G.drawWeapon(x, 'sniper', gx, gy, a, 1, 1);
    x.restore();
    return c.toDataURL('image/png');
  });
  fs.writeFileSync(path.join(__dirname, '..', 'icon.png'), Buffer.from(data.split(',')[1], 'base64'));
  await b.close();
})();
