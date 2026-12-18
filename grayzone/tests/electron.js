// Runs the packaged desktop build (Linux copy of the same app) and checks: window, fullscreen, sounds, save survives restart.
const { _electron } = require('playwright'); const path = require('path');
(async () => {
  const exe = path.resolve(__dirname, '../dist-linux/GRAYZONE/electron');
  const app = path.resolve(__dirname, '../dist-linux/GRAYZONE/resources/app');
  const run = async (fn) => { const e = await _electron.launch({ executablePath: exe, args: [app, '--no-sandbox'] }); const w = await e.firstWindow(); w.on('pageerror', x => console.log('ERR', x.message)); await w.waitForTimeout(2500); const r = await fn(e, w); await e.close(); return r; };
  console.log('run1', await run(async (e, w) => {
    const fs1 = await e.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    await w.evaluate(() => window.gzApp.toggleFullscreen()); await w.waitForTimeout(800);
    const fs2 = await e.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    await w.mouse.click(300, 300);
    const snd = await w.evaluate(() => Object.keys(G.audio.buf).length);
    await w.evaluate(() => { G.save.coins = 4321; G.writeSave(); });
    await w.screenshot({ path: '/tmp/claude-0/-home-user/26140f37-71f1-52e3-9c33-e2a86aa34cb9/scratchpad/electron.png' });
    return { fullscreenAtStart: fs1, afterToggle: fs2, soundsDecoded: snd, hasBridge: await w.evaluate(() => !!window.gzApp) };
  }));
  console.log('run2', await run(async (e, w) => ({ coinsAfterRestart: await w.evaluate(() => G.save.coins) })));
})();
