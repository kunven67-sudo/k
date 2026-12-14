// FNF 2 - VS BLUE MATT (+ RED MATT): the mod pack 'bluematt' (tools/own/bluematt.py) holds the songs, stages and
// characters. Here only what its Psych scripts did beyond that:
//   * Duo of Chaos: Blue Matt stands in GF's spot and sings the 'GF Sing' notes, Red Matt the rest
//   * every Blue Matt song: the health icons swing on each beat (the mod's iconbop.lua: +20 / -20 degrees, back in 0.2 s)
(function () {
  G.SongFX = G.SongFX || {};
  const bop = {
    beat(P, beat) { P._bmBop = { t: 0, a: beat % 2 === 0 ? -20 : 20 }; },
    update(P, dt) {
      const b = P._bmBop; if (!b) return;
      b.t += dt; const k = G.clamp(b.t / 0.2, 0, 1), a = b.a * Math.pow(1 - k, 3);     // (cubicOut back to 0)
      if (P.iconP1) P.iconP1.angle = a; if (P.iconP2) P.iconP2.angle = a;
    },
    leave(P) { if (P.iconP1) P.iconP1.angle = 0; if (P.iconP2) P.iconP2.angle = 0; },
  };
  const FX = Object.assign({}, bop);
  G.SongFX['bm-causin-ruckus'] = G.SongFX['bm-kurutta'] = G.SongFX['bm-burkhan'] = G.SongFX['bm-red'] = G.SongFX['bm-hull'] = G.SongFX['bm-machigai'] = FX;
  G.SongFX['bm-duo-of-chaos'] = Object.assign({}, bop, {
    oppSingers(P, n) { return n.kind === 'gfsing' && P.gf ? [P.gf] : [P.dad]; },
  });
})();
