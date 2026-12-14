// FNF 2 - boot: wait for fonts + the decoded FNF assets, then open the first screen
Promise.all([G.fontsReady, G.assetsReady]).then(() => {
  // players that come in a mod pack that isn't there (or is switched off) aren't in character select
  for (const id in G.PLAYERS || {}) {
    const pk = G.PLAYERS[id].pack;
    if (pk && !G.Packs.has(pk)) {
      const fb = G.PLAYERS[id].fallback;
      if (G.PLAYER_IDS) G.PLAYER_IDS = G.PLAYER_IDS.filter(x => x !== id);
      if (fb) { G.PLAYERS[id] = fb; continue; }
      delete G.PLAYERS[id]; if (G.settings.player === id) G.settings.player = 'bf';
    }
  }
  const q = G.query;
  if (q.touch === '1') G.touchMode = true;      // (tests: as if the screen was touched)
  if (q.player) G.settings.player = q.player;
  if (q.dev === 'stage') return G.start('devStage', q);
  if (q.dev === 'char') return G.start('devChar', q);
  if (q.dev === 'atlas') return G.start('devAtlas', q);
  if (q.dev === 'screen' && G.screens[q.name]) return G.start(q.name, q);
  if (q.dev === 'results') {
    // fake stats for a rank: ?dev=results&rank=good|great|excellent|perfect|gold|loss&player=bf|pico
    const n = 200, mk = { gold: [200, 0, 0, 0, 0], perfect: [190, 10, 0, 0, 0], excellent: [170, 20, 5, 2, 3], great: [160, 20, 7, 3, 10], good: [130, 20, 20, 10, 20], loss: [60, 20, 30, 20, 70] }[q.rank || 'good'];
    return G.start('results', { mode: 'freeplay', diff: q.diff || 'hard', title: q.title || 'Bopeebo', player: q.player || 'bf', newBest: q.best === '1',
      stats: { score: +(q.score || 312840), maxCombo: mk[0] - 3, totalNotes: n, tally: { killer: 0, sick: mk[0], good: mk[1], bad: mk[2], shit: mk[3], miss: mk[4] } } });
  }
  if (q.bot) G.settings.botplay = q.bot === '1';
  if (q.down) G.settings.downscroll = q.down === '1';
  if (q.dev === 'song' && G.screens.play) return G.start('play', { mode: q.story === '1' ? 'story' : 'freeplay', songs: [q.id || 'tutorial'], diff: q.diff || 'normal', variation: q.variation || (G.DIFF_INFO[q.diff] || {}).variation || 'default', swap: q.swap === '1', week: null, noCutscene: q.cs === '0', pro: q.pro === '1', cover: q.cover === '1' });
  if (!G.HAS_FNF || G.dataMissing) { G.start('noAssets', {}); return; }
  G.start(G.screens.title ? 'title' : 'devStage', {});
});
// no FNF data: either a code-only build, or the game file was opened without its fnf2-data folder (a phone that
// downloaded just the game file). Then the zip it came in is picked once: everything is read out of it and kept
// in the browser (G.Packs.save), and the game starts again.
G.screens.noAssets = {
  // the game's own files, in 2 small zips on GitHub (you're logged in on your phone, so tapping downloads them).
  // (never the whole private folder's zip: that's every pack + the app too, way too big for a phone)
  BASE: 'https://github.com/kunven67-sudo/fnf2-private/raw/main/',
  ZIPS: ['fnf2-phone-data1.zip', 'fnf2-phone-data2.zip'],
  enter() {
    this.msg = null; this.busy = false;
    if (!G.dataMissing) return;
    // real page buttons (not drawn ones): a phone always lets a real link download and a real file box open
    const d = this.box = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;right:0;bottom:6%;display:flex;gap:3vw;justify-content:center;z-index:20;font:bold 5vmin monospace';
    const btn = (txt, bg) => { const e = document.createElement(bg ? 'a' : 'label'); e.textContent = txt;
      e.style.cssText = 'padding:3vmin 4vmin;border-radius:2vmin;color:#000;cursor:pointer;text-decoration:none;user-select:none;background:' + (bg || '#FFE45C'); return e; };
    const gets = this.ZIPS.map((z, i) => {
      const get = btn('GET PART ' + (i + 1), '#9CF'); get.href = this.BASE + z; get.target = '_blank'; get.rel = 'noopener';
      get.onclick = () => { this.msg = 'Downloading part ' + (i + 1) + '... get both parts, then tap PICK THEM and pick both'; };
      return get;
    });
    const pick = btn('PICK THEM');
    const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.style.display = 'none';
    inp.onchange = () => { this.got([...(inp.files || [])]); inp.value = ''; };
    pick.appendChild(inp);
    if (G.appGet.ok()) {
      // the FNF 2 app: ONE button downloads the game's files + every song pack by itself, then it starts
      const all = btn('DOWNLOAD EVERYTHING', '#9CF');
      all.onclick = async e => {
        e.preventDefault();
        if (G.appGet.busy) return;
        const data = this.ZIPS.filter((z, i) => !(G.Packs.dataGot || {})[i + 1]);
        const ok = await G.appGet.run(data.concat(G.phoneUpdate.zips()), t => { this.msg = t; });
        const have = Object.keys(G.Packs.dataGot || {}).length;
        if (have >= (window.__FNF_DATA_N || 1)) { this.msg = ok ? 'Done! Starting the game...' : 'Starting the game... (the rest comes from the box on the title screen)'; setTimeout(() => location.reload(), ok ? 800 : 2500); }
      };
      d.append(all);
    } else d.append(...gets, pick);
    document.body.appendChild(d);
  },
  leave() { if (this.box) this.box.remove(); this.box = null; },
  async got(files) {
    if (!files.length || this.busy) return;
    this.busy = true; this.msg = 'Taking everything out of the zip... (a minute or two, keep this open)';
    const got = await G.Packs.save(files);
    this.busy = false;
    const N = window.__FNF_DATA_N || 1, have = Object.keys(G.Packs.dataGot || {}).length;
    if (have >= N) { this.msg = 'Done! Starting the game... (' + got.length + ' mod files too)'; setTimeout(() => location.reload(), 800); }
    else if (have) this.msg = 'Got part ' + Object.keys(G.Packs.dataGot).join(' + ') + '. Now pick the other part too.';
    else this.msg = 'That\'s not an FNF 2 part. Tap GET PART 1 and GET PART 2, then PICK THEM.';
  },
  // (keyboard on PC: Enter opens the file box too)
  pick() { const inp = this.box && this.box.querySelector('input'); if (inp && !this.busy) inp.click(); },
  onAction(a, down) { if (down && a === 'accept') this.pick(); return true; },
  draw(ctx) {
    G.setScreenT(ctx); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, G.W, G.H);
    if (!G.dataMissing) {
      G.vcr(ctx, 'This build has no FNF assets packed in.', G.W / 2, 320, { align: 'center', size: 30 });
      G.vcr(ctx, 'Run tools/pack_assets.py, then tools/build.js', G.W / 2, 370, { align: 'center', size: 24 });
      return;
    }
    // (big: on a phone this is the only thing to read)
    G.vcr(ctx, 'FNF 2 needs its files one time.', G.W / 2, 170, { align: 'center', size: 48 });
    if (G.appGet.ok()) {
      G.vcr(ctx, 'Tap DOWNLOAD EVERYTHING', G.W / 2, 270, { align: 'center', size: 40, color: '#9CF' });
      G.vcr(ctx, 'about ' + G.appGet.about(this.ZIPS.concat(G.phoneUpdate.zips())) + ' megabytes: use wifi, keep the app open', G.W / 2, 330, { align: 'center', size: 30 });
    } else {
      G.vcr(ctx, '1. GET PART 1 + GET PART 2  (they download)', G.W / 2, 270, { align: 'center', size: 38, color: '#9CF' });
      G.vcr(ctx, '2. PICK THEM  (pick both, from Downloads)', G.W / 2, 330, { align: 'center', size: 38, color: '#FFE45C' });
      G.vcr(ctx, 'don\'t unzip them, just pick them', G.W / 2, 385, { align: 'center', size: 28 });
    }
    if (this.msg) G.vcr(ctx, this.msg, G.W / 2, 460, { align: 'center', size: 26, color: '#FFFFFF' });
  },
};
