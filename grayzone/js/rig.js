'use strict';
// GRAYZONE stick rig: hand-keyed poses + clips, 2-bone IK, smear, ragdolls.
// All poses are LOCAL (facing right, feet origin at 0,0, y up is negative).
(function () {
  const { clamp, lerp } = G;
  const LEN = { torso: 33.4, neck: 1.6, head: 12.1, upper: 16.2, fore: 16.2, thigh: 27, shin: 27 };
  G.LEN = LEN;
  const FIELDS = ['hx', 'hy', 'ta', 'hd', 'f1x', 'f1y', 'f2x', 'f2y', 'h1x', 'h1y', 'h2x', 'h2y', 'w', 'sp'];

  const EASE = {
    linear: t => t,
    out: t => 1 - Math.pow(1 - t, 3),
    snap: t => 1 - Math.pow(1 - t, 5),          // fast pop then settle (stick animator "snap")
    in: t => t * t * t,
    inout: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    hold: t => 0,                               // stay on previous key until next
    over: t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, // slight overshoot
  };

  // ---------------- hand-keyed poses ----------------
  const P = G.POSES = {};
  const def = (name, base, o) => { P[name] = Object.assign({}, base ? P[base] : {}, o); };
  def('stand', null, { hx: 0, hy: -48, ta: 0.05, hd: 0, f1x: 9, f1y: 0, f2x: -9, f2y: 0, h1x: 12, h1y: -50, h2x: -7, h2y: -51, w: 0.9, sp: 0 });
  def('breathe', 'stand', { hy: -47, ta: 0.08, h1x: 13, h1y: -49, h2x: -6, h2y: -50, hd: 0.6 });
  def('guard', 'stand', { hy: -45, ta: 0.14, f1x: 15, f2x: -14, h1x: 19, h1y: -83, h2x: 9, h2y: -87, w: -0.4 });
  def('guard2', 'guard', { hy: -44, ta: 0.17, h1x: 20, h1y: -81, h2x: 10, h2y: -85 });
  // deep squat (the crouch from the clip: knees wide, butt low, back forward)
  def('crouch', 'stand', { hx: -3, hy: -25, ta: 0.42, f1x: 19, f2x: -17, h1x: 22, h1y: -40, h2x: 14, h2y: -44, hd: 1 });
  def('crouchDeep', 'crouch', { hy: -22, ta: 0.5 });
  // run cycle, 8 hand-keyed drawings (contact, down, pass, up, then mirrored)
  def('runA1', 'stand', { hy: -45, ta: 0.26, f1x: 23, f1y: 0, f2x: -19, f2y: -11, h1x: -10, h1y: -58, h2x: 18, h2y: -70 });
  def('runA2', 'stand', { hy: -40, ta: 0.3, f1x: 10, f1y: 0, f2x: -23, f2y: -17, h1x: -4, h1y: -56, h2x: 12, h2y: -66 });
  def('runA3', 'stand', { hy: -46, ta: 0.28, f1x: -5, f1y: 0, f2x: -2, f2y: -25, h1x: 6, h1y: -54, h2x: 2, h2y: -60 });
  def('runA4', 'stand', { hy: -51, ta: 0.25, f1x: -22, f1y: -3, f2x: 17, f2y: -17, h1x: 16, h1y: -66, h2x: -10, h2y: -58 });
  const mirrorRun = (src, dst) => { const s = P[src]; def(dst, src, { f1x: s.f2x, f1y: s.f2y, f2x: s.f1x, f2y: s.f1y, h1x: s.h2x, h1y: s.h2y, h2x: s.h1x, h2y: s.h1y }); };
  mirrorRun('runA1', 'runB1'); mirrorRun('runA2', 'runB2'); mirrorRun('runA3', 'runB3'); mirrorRun('runA4', 'runB4');
  // slow walk (enemies sneaking in / crouch walk)
  def('walkA1', 'stand', { hy: -47, ta: 0.1, f1x: 15, f2x: -13, f2y: -2, h1x: 2, h1y: -50, h2x: 6, h2y: -52 });
  def('walkA2', 'stand', { hy: -45, ta: 0.1, f1x: 6, f2x: -9, f2y: -7 });
  def('walkA3', 'stand', { hy: -48, ta: 0.08, f1x: -2, f2x: 3, f2y: -10 });
  def('walkA4', 'stand', { hy: -49, ta: 0.08, f1x: -12, f1y: -1, f2x: 12, f2y: -4, h1x: 12, h1y: -52, h2x: -4, h2y: -50 });
  mirrorRun('walkA1', 'walkB1'); mirrorRun('walkA2', 'walkB2'); mirrorRun('walkA3', 'walkB3'); mirrorRun('walkA4', 'walkB4');
  // gray guys from the clip: stand straight with short arms out, upright sprint, folded over in pain, head snap
  def('tstand', 'stand', { hy: -49, ta: 0, hd: 0, f1x: 14, f1y: 0, f2x: -14, f2y: 0, h1x: 17, h1y: -84, h2x: -17, h2y: -84 });
  def('tstand2', 'tstand', { hy: -48.5, h1y: -83, h2y: -83 });
  def('sA1', 'stand', { hy: -46, ta: 0.17, f1x: 27, f1y: 0, f2x: -21, f2y: -15, h1x: -13, h1y: -58, h2x: 16, h2y: -77 });
  def('sA2', 'stand', { hy: -42, ta: 0.2, f1x: 12, f1y: 0, f2x: -26, f2y: -22, h1x: -10, h1y: -60, h2x: 12, h2y: -73 });
  def('sA3', 'stand', { hy: -48, ta: 0.17, f1x: -6, f1y: 0, f2x: 1, f2y: -28, h1x: 3, h1y: -62, h2x: 3, h2y: -64 });
  def('sA4', 'stand', { hy: -54, ta: 0.15, f1x: -27, f1y: -4, f2x: 23, f2y: -21, h1x: 16, h1y: -77, h2x: -13, h2y: -58 });
  mirrorRun('sA1', 'sB1'); mirrorRun('sA2', 'sB2'); mirrorRun('sA3', 'sB3'); mirrorRun('sA4', 'sB4');
  def('doubled', 'stand', { hx: -7, hy: -38, ta: 1.62, hd: 3, f1x: 14, f1y: 0, f2x: -7, f2y: 0, h1x: 17, h1y: -14, h2x: 9, h2y: -12 });
  def('doubled2', 'doubled', { hy: -39, ta: 1.56, h1y: -16, h2y: -14 });
  def('slump1', 'stand', { hx: -6, hy: -40, ta: -0.42, hd: -3, f1x: 16, f1y: 0, f2x: 6, f2y: 0, h1x: -6, h1y: -46, h2x: 4, h2y: -44 });
  def('slump2', 'stand', { hx: -10, hy: -20, ta: -0.55, hd: -3, f1x: 26, f1y: 0, f2x: 18, f2y: 0, h1x: -10, h1y: -24, h2x: 2, h2y: -24 });
  def('headSnap', 'stand', { hx: -3, hy: -48, ta: -0.42, hd: -4, f1x: 15, f1y: 0, f2x: -11, f2y: 0, h1x: -6, h1y: -72, h2x: -15, h2y: -76 });
  // the gray guys' creepy hunched walk from the clip
  def('hunchA1', 'stand', { hy: -41, ta: 0.82, hd: 3, f1x: 17, f2x: -13, f2y: -2, h1x: 30, h1y: -42, h2x: 18, h2y: -38 });
  def('hunchA2', 'hunchA1', { hy: -38, f1x: 7, f2x: -11, f2y: -9, h1x: 27, h1y: -40, h2x: 21, h2y: -40 });
  def('hunchA3', 'hunchA1', { hy: -42, f1x: -3, f1y: 0, f2x: 4, f2y: -13, h1x: 24, h1y: -40, h2x: 24, h2y: -41 });
  def('hunchA4', 'hunchA1', { hy: -43, f1x: -13, f1y: -1, f2x: 14, f2y: -5, h1x: 20, h1y: -41, h2x: 28, h2y: -42 });
  mirrorRun('hunchA1', 'hunchB1'); mirrorRun('hunchA2', 'hunchB2'); mirrorRun('hunchA3', 'hunchB3'); mirrorRun('hunchA4', 'hunchB4');
  def('hunchIdle', 'hunchA1', { hy: -42, ta: 0.7, f1x: 12, f1y: 0, f2x: -12, f2y: 0, h1x: 24, h1y: -44, h2x: 16, h2y: -42 });
  def('hunchIdle2', 'hunchIdle', { hy: -41, ta: 0.75, h1y: -42, h2y: -40 });
  // air
  def('leap', 'stand', { hy: -54, ta: -0.06, f1x: 12, f1y: -16, f2x: -12, f2y: -5, h1x: 4, h1y: -104, h2x: 0, h2y: -116, w: -1.5 });
  def('tuck', 'stand', { hy: -50, ta: 0.22, f1x: 15, f1y: -24, f2x: -5, f2y: -21, h1x: 18, h1y: -78, h2x: 10, h2y: -82 });
  def('fall', 'stand', { hy: -51, ta: 0.04, f1x: 13, f1y: -9, f2x: -13, f2y: -2, h1x: 20, h1y: -76, h2x: -18, h2y: -80 });
  def('land', 'stand', { hy: -30, ta: 0.38, f1x: 17, f2x: -15, h1x: 22, h1y: -44, h2x: 12, h2y: -46, hd: 1.2 });
  // kick (front kick, the one from the clip)
  def('kChamber', 'stand', { hy: -50, ta: -0.12, f1x: 17, f1y: -36, f2x: -4, f2y: 0, h1x: -6, h1y: -74, h2x: 4, h2y: -80 });
  def('kExtend', 'stand', { hx: 4, hy: -53, ta: -0.38, f1x: 62, f1y: -52, f2x: -6, f2y: 0, h1x: -18, h1y: -78, h2x: -6, h2y: -84, hd: -1.5 });
  def('kRecoil', 'kExtend', { f1x: 56, f1y: -49, ta: -0.33 });
  def('kRetract', 'stand', { hy: -49, ta: -0.08, f1x: 20, f1y: -28, f2x: -6, f2y: 0, h1x: 2, h1y: -70, h2x: 8, h2y: -76 });
  def('airKick', 'stand', { hy: -50, ta: -0.45, f1x: 64, f1y: -28, f2x: -8, f2y: -28, h1x: -16, h1y: -78, h2x: -4, h2y: -86, hd: -2 });
  // punches
  def('jabWind', 'guard', { ta: 0.06, h1x: 12, h1y: -82 });
  def('jabHit', 'guard', { hx: 3, ta: 0.26, h1x: 44, h1y: -82, h2x: 8, h2y: -86, f2x: -16 });
  def('crossWind', 'guard', { ta: 0.0, h2x: 2, h2y: -84 });
  def('crossHit', 'guard', { hx: 5, ta: 0.32, h2x: 45, h2y: -84, h1x: 14, h1y: -80, f2x: -18, f2y: -2 });
  def('upWind', 'guard', { hy: -40, ta: 0.32, h1x: 14, h1y: -56 });
  def('upHit', 'guard', { hy: -50, ta: -0.12, h1x: 26, h1y: -112, h2x: 8, h2y: -84, f2y: -2, hd: -1 });
  // melee swings: w = weapon angle (0 forward, negative points up)
  def('slashWind', 'guard', { ta: 0.0, h1x: 0, h1y: -90, w: -1.3 });
  def('slashHit', 'guard', { hx: 4, ta: 0.32, h1x: 40, h1y: -66, w: 0.5 });
  def('slashFollow', 'guard', { hx: 3, ta: 0.36, h1x: 26, h1y: -54, w: 1.25 });
  def('batWind', 'stand', { hy: -46, ta: -0.22, f1x: 14, f2x: -16, h1x: -18, h1y: -92, h2x: -14, h2y: -88, w: -2.35 });
  def('batHit', 'stand', { hx: 5, hy: -44, ta: 0.34, f1x: 18, f2x: -18, f2y: -2, h1x: 34, h1y: -70, h2x: 28, h2y: -72, w: 0.05 });
  def('batFollow', 'stand', { hx: 4, hy: -44, ta: 0.42, f1x: 18, f2x: -18, f2y: -3, h1x: 18, h1y: -56, h2x: 14, h2y: -58, w: 1.4 });
  // roll (tucked ball, the clip spins it)
  def('roll', 'stand', { hy: -26, ta: 0.95, f1x: 10, f1y: -15, f2x: -3, f2y: -11, h1x: 14, h1y: -32, h2x: 6, h2y: -36, hd: 2 });
  // grab hold (support hand on the guy's neck)
  def('grab', 'stand', { hy: -46, ta: 0.16, f1x: 15, f2x: -16, h2x: 36, h2y: -88, h1x: 20, h1y: -74 });
  // being held: leaning back, flailing
  def('heldA', 'stand', { hy: -47, ta: -0.3, f1x: 6, f2x: -14, h1x: 22, h1y: -92, h2x: 14, h2y: -100, hd: -2 });
  def('heldB', 'heldA', { ta: -0.24, h1x: 26, h1y: -84, h2x: 8, h2y: -94, f1x: 10, f2x: -10 });
  // hit react
  def('flinch', 'stand', { hx: -4, hy: -46, ta: -0.34, hd: -2.5, f1x: 12, f2x: -14, h1x: -2, h1y: -70, h2x: -14, h2y: -76 });
  def('flinch2', 'flinch', { ta: -0.2, hd: -1, h1x: 6, h1y: -64 });
  // ground slam
  def('slamDive', 'stand', { hy: -52, ta: 0.55, f1x: 14, f1y: -6, f2x: -10, f2y: -6, h1x: 34, h1y: -42, h2x: 28, h2y: -46, w: 0.45 });
  def('slamHit', 'crouchDeep', { hy: -20, ta: 0.62, h1x: 36, h1y: -10, h2x: 28, h2y: -14, f1x: 24, f2x: -22, w: 0.1 });
  // enemy pistol aim (one hand)
  def('aim1', 'stand', { hy: -47, ta: 0.02, f1x: 13, f2x: -12, h1x: 44, h1y: -84, h2x: 2, h2y: -60 });
  // dead-man posture used for menu idle (rifle on shoulder)
  def('shoulder', 'stand', { hy: -48, ta: 0.02, h1x: 14, h1y: -82, h2x: -4, h2y: -54, w: -0.95 });
  def('shoulderB', 'shoulder', { hy: -47, ta: 0.05, h1y: -81 });
  // brute overhead smash
  def('smashWind', 'stand', { hy: -50, ta: -0.25, f1x: 14, f2x: -14, h1x: 4, h1y: -122, h2x: -4, h2y: -120, w: -1.6, hd: -1 });
  def('smashHit', 'stand', { hx: 6, hy: -34, ta: 0.6, f1x: 20, f2x: -18, h1x: 42, h1y: -14, h2x: 34, h2y: -18, w: 0.9, hd: 1 });

  // ---------------- clips (timing, like an animator's exposure sheet) ----------------
  // keys: [time, pose, ease-into-this-key]; events: [time, name]
  const C = G.CLIPS = {
    idle: { len: 1.6, loop: true, keys: [[0, 'stand', 'inout'], [0.8, 'breathe', 'inout'], [1.6, 'stand', 'inout']] },
    guard: { len: 1.1, loop: true, keys: [[0, 'guard', 'inout'], [0.55, 'guard2', 'inout'], [1.1, 'guard', 'inout']] },
    crouch: { len: 1.4, loop: true, keys: [[0, 'crouch', 'inout'], [0.7, 'crouchDeep', 'inout'], [1.4, 'crouch', 'inout']] },
    run: { len: 0.4, loop: true, keys: [[0, 'runA1'], [0.05, 'runA2'], [0.1, 'runA3'], [0.15, 'runA4'], [0.2, 'runB1'], [0.25, 'runB2'], [0.3, 'runB3'], [0.35, 'runB4'], [0.4, 'runA1']].map(k => [k[0], k[1], 'linear']), events: [[0.0, 'step'], [0.2, 'step']] },
    tstand: { len: 2.2, loop: true, keys: [[0, 'tstand', 'inout'], [1.1, 'tstand2', 'inout'], [2.2, 'tstand', 'inout']] },
    sprint: { len: 0.36, loop: true, keys: [[0, 'sA1'], [0.045, 'sA2'], [0.09, 'sA3'], [0.135, 'sA4'], [0.18, 'sB1'], [0.225, 'sB2'], [0.27, 'sB3'], [0.315, 'sB4'], [0.36, 'sA1']].map(k => [k[0], k[1], 'linear']) },
    doubled: { len: 1.2, loop: true, keys: [[0, 'doubled', 'inout'], [0.6, 'doubled2', 'inout'], [1.2, 'doubled', 'inout']] },
    slump: { len: 0.34, keys: [[0, 'slump1', 'out'], [0.1, 'slump1', 'hold'], [0.34, 'slump2', 'inout']] },
    headSnap: { len: 0.34, keys: [[0, 'headSnap', 'snap'], [0.1, 'headSnap', 'hold'], [0.34, 'guard', 'inout']] },
    hunch: { len: 0.9, loop: true, keys: [[0, 'hunchA1'], [0.11, 'hunchA2'], [0.22, 'hunchA3'], [0.34, 'hunchA4'], [0.45, 'hunchB1'], [0.56, 'hunchB2'], [0.67, 'hunchB3'], [0.79, 'hunchB4'], [0.9, 'hunchA1']].map(k => [k[0], k[1], 'inout']) },
    hunchIdle: { len: 1.6, loop: true, keys: [[0, 'hunchIdle', 'inout'], [0.8, 'hunchIdle2', 'inout'], [1.6, 'hunchIdle', 'inout']] },
    walk: { len: 0.8, loop: true, keys: [[0, 'walkA1'], [0.1, 'walkA2'], [0.2, 'walkA3'], [0.3, 'walkA4'], [0.4, 'walkB1'], [0.5, 'walkB2'], [0.6, 'walkB3'], [0.7, 'walkB4'], [0.8, 'walkA1']].map(k => [k[0], k[1], 'inout']) },
    leap: { len: 0.5, keys: [[0, 'land', 'snap'], [0.08, 'leap', 'snap'], [0.38, 'leap', 'hold'], [0.5, 'fall', 'inout']] },
    tuck: { len: 0.2, keys: [[0, 'tuck', 'out'], [0.2, 'tuck', 'hold']] },
    fall: { len: 0.3, keys: [[0, 'fall', 'inout'], [0.3, 'fall', 'hold']] },
    land: { len: 0.22, keys: [[0, 'land', 'snap'], [0.08, 'land', 'hold'], [0.22, 'stand', 'out']] },
    flip: { len: 0.46, keys: [[0, Object.assign({}, P.tuck, { sp: 0 }), 'snap'], [0.4, Object.assign({}, P.tuck, { sp: G.TAU }), 'out'], [0.46, Object.assign({}, P.fall, { sp: G.TAU }), 'out']] },
    kick: {
      len: 0.4, keys: [[0, 'kChamber', 'snap'], [0.07, 'kChamber', 'hold'], [0.1, 'kExtend', 'snap'], [0.15, 'kRecoil', 'out'], [0.22, 'kRecoil', 'hold'], [0.3, 'kRetract', 'inout'], [0.4, 'stand', 'out']],
      events: [[0.1, 'hit']]
    },
    airKick: { len: 0.55, keys: [[0, 'tuck', 'snap'], [0.06, 'airKick', 'snap'], [0.45, 'airKick', 'hold'], [0.55, 'fall', 'out']], events: [[0.06, 'hit']] },
    jab: { len: 0.26, keys: [[0, 'jabWind', 'snap'], [0.05, 'jabHit', 'snap'], [0.12, 'jabHit', 'hold'], [0.26, 'guard', 'out']], events: [[0.05, 'hit']] },
    cross: { len: 0.3, keys: [[0, 'crossWind', 'snap'], [0.06, 'crossHit', 'snap'], [0.14, 'crossHit', 'hold'], [0.3, 'guard', 'out']], events: [[0.06, 'hit']] },
    upper: { len: 0.4, keys: [[0, 'upWind', 'snap'], [0.09, 'upWind', 'hold'], [0.13, 'upHit', 'snap'], [0.24, 'upHit', 'hold'], [0.4, 'guard', 'out']], events: [[0.13, 'hit']] },
    slash: { len: 0.3, keys: [[0, 'slashWind', 'snap'], [0.06, 'slashWind', 'hold'], [0.09, 'slashHit', 'snap'], [0.15, 'slashFollow', 'out'], [0.3, 'guard', 'inout']], events: [[0.09, 'hit']] },
    slash2: { len: 0.3, keys: [[0, 'slashFollow', 'snap'], [0.05, 'slashFollow', 'hold'], [0.09, 'slashWind', 'snap'], [0.16, 'slashWind', 'hold'], [0.3, 'guard', 'inout']], events: [[0.09, 'hit']] },
    bat: { len: 0.56, keys: [[0, 'batWind', 'snap'], [0.16, 'batWind', 'hold'], [0.21, 'batHit', 'snap'], [0.3, 'batFollow', 'out'], [0.4, 'batFollow', 'hold'], [0.56, 'guard', 'inout']], events: [[0.21, 'hit']] },
    roll: { len: 0.42, keys: [[0, Object.assign({}, P.roll, { sp: 0 }), 'snap'], [0.38, Object.assign({}, P.roll, { sp: G.TAU }), 'linear'], [0.42, Object.assign({}, P.crouch, { sp: G.TAU }), 'out']] },
    grab: { len: 0.6, loop: true, keys: [[0, 'grab', 'inout'], [0.3, Object.assign({}, P.grab, { ta: 0.2, hy: -45 }), 'inout'], [0.6, 'grab', 'inout']] },
    held: { len: 0.36, loop: true, keys: [[0, 'heldA', 'inout'], [0.18, 'heldB', 'inout'], [0.36, 'heldA', 'inout']] },
    flinch: { len: 0.3, keys: [[0, 'flinch', 'snap'], [0.08, 'flinch', 'hold'], [0.18, 'flinch2', 'out'], [0.3, 'stand', 'inout']] },
    slamDive: { len: 0.2, keys: [[0, 'slamDive', 'snap'], [0.2, 'slamDive', 'hold']] },
    slamHit: { len: 0.45, keys: [[0, 'slamHit', 'snap'], [0.25, 'slamHit', 'hold'], [0.45, 'crouch', 'inout']] },
    aim1: { len: 1, loop: true, keys: [[0, 'aim1', 'inout'], [0.5, Object.assign({}, P.aim1, { hy: -46 }), 'inout'], [1, 'aim1', 'inout']] },
    shoulder: { len: 2, loop: true, keys: [[0, 'shoulder', 'inout'], [1, 'shoulderB', 'inout'], [2, 'shoulder', 'inout']] },
    // enemy attacks with long readable wind-ups (telegraph)
    ePunch: { len: 0.72, keys: [[0, 'guard', 'out'], [0.1, Object.assign({}, P.jabWind, { ta: -0.16, h1x: -8, h1y: -84 }), 'out'], [0.38, Object.assign({}, P.jabWind, { ta: -0.2, h1x: -12, h1y: -84 }), 'hold'], [0.43, 'jabHit', 'snap'], [0.54, 'jabHit', 'hold'], [0.72, 'guard', 'inout']], events: [[0.43, 'hit']] },
    eSlash: { len: 0.66, keys: [[0, 'guard', 'out'], [0.1, 'slashWind', 'out'], [0.32, 'slashWind', 'hold'], [0.36, 'slashHit', 'snap'], [0.44, 'slashFollow', 'out'], [0.66, 'guard', 'inout']], events: [[0.36, 'hit']] },
    eKick: { len: 0.7, keys: [[0, 'tuck', 'out'], [0.16, 'tuck', 'hold'], [0.2, 'airKick', 'snap'], [0.5, 'airKick', 'hold'], [0.7, 'fall', 'out']], events: [[0.2, 'hit']] },
    eSmash: { len: 1.05, keys: [[0, 'stand', 'out'], [0.15, 'smashWind', 'out'], [0.55, 'smashWind', 'hold'], [0.62, 'smashHit', 'snap'], [0.8, 'smashHit', 'hold'], [1.05, 'guard', 'inout']], events: [[0.62, 'hit']] },
    eBat: { len: 0.85, keys: [[0, 'guard', 'out'], [0.15, 'batWind', 'out'], [0.45, 'batWind', 'hold'], [0.51, 'batHit', 'snap'], [0.62, 'batFollow', 'out'], [0.85, 'guard', 'inout']], events: [[0.51, 'hit']] },
  };
  // resolve pose names
  for (const k in C) for (const key of C[k].keys) if (typeof key[1] === 'string') {
    if (!P[key[1]]) throw new Error('missing pose ' + key[1]);
    key[1] = P[key[1]];
  }
  const fill = p => { const o = {}; for (const f of FIELDS) o[f] = p[f] != null ? p[f] : P.stand[f]; return o; };
  for (const k in C) for (const key of C[k].keys) key[1] = fill(key[1]);

  function evalClip(clip, t, out) {
    const keys = clip.keys;
    if (t <= keys[0][0]) { for (const f of FIELDS) out[f] = keys[0][1][f]; return out; }
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const a = keys[i - 1], b = keys[i];
        const u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        const e = (EASE[b[2]] || EASE.inout)(clamp(u, 0, 1));
        for (const f of FIELDS) out[f] = a[1][f] + (b[1][f] - a[1][f]) * e;
        return out;
      }
    }
    const last = keys[keys.length - 1][1]; for (const f of FIELDS) out[f] = last[f];
    return out;
  }

  // 2-bone IK in local space. bend: +1 elbow/knee rotates clockwise from the hip->target line (screen coords)
  function ik(ax, ay, tx, ty, l1, l2, bend) {
    let dx = tx - ax, dy = ty - ay, d = Math.sqrt(dx * dx + dy * dy);
    const maxD = l1 + l2 - 0.01, minD = Math.abs(l1 - l2) + 0.01;
    if (d < 1e-4) { dx = 0; dy = 1; d = minD; }
    const dc = clamp(d, minD, maxD);
    const a0 = Math.atan2(dy, dx);
    const cosA = clamp((l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc), -1, 1);
    const a1 = Math.acos(cosA);
    const ja = a0 + bend * a1;
    return { jx: ax + Math.cos(ja) * l1, jy: ay + Math.sin(ja) * l1, ex: ax + Math.cos(a0) * dc, ey: ay + Math.sin(a0) * dc };
  }
  G.ik = ik;

  const JN = ['head', 'neck', 'hip', 'e1', 'h1', 'e2', 'h2', 'k1', 'f1', 'k2', 'f2'];
  G.JN = JN;

  // ---------------- Stick figure ----------------
  class Stick {
    constructor(o = {}) {
      this.x = o.x || 0; this.y = o.y || 0; this.f = o.f || 1;
      this.s = o.scale || 1; this.color = o.color || '#000000'; this.width = o.width || 7.7;
      this.pose = fill(P.stand); this.from = fill(P.stand); this.tmp = fill(P.stand);
      this.clip = C.idle; this.clipName = 'idle'; this.t = 0; this.speed = 1; this.blend = 1; this.blendDur = 0.06;
      this.events = []; this.over = null; // {h1x,h1y,h2x,h2y,w, wt}
      this.L = {}; this.W = {}; this.prevW = null; this.ghost = null; this.ghostA = 0;
      for (const j of JN) { this.L[j] = { x: 0, y: 0 }; this.W[j] = { x: 0, y: 0 }; }
      this.headless = false; this.hidden = false;
      this.solve();
    }
    play(name, o = {}) {
      const clip = C[name]; if (!clip) return;
      if (this.roto) this.stopRoto(o.blend != null ? Math.max(o.blend, 0.06) : 0.08);
      if (this.clipName === name && !o.restart) { if (o.speed) this.speed = o.speed; return; }
      for (const f of FIELDS) this.from[f] = this.pose[f];
      this.clip = clip; this.clipName = name; this.t = o.t || 0; this.speed = o.speed || 1;
      this.blend = 0; this.blendDur = o.blend != null ? o.blend : 0.055;
      // carry spin continuity: start new clip spin relative
      if (Math.abs(this.from.sp) > 0.01 && !(clip.keys[0][1].sp)) this.from.sp = 0;
    }
    done() { return this.roto ? this.rotoDone() : (!this.clip.loop && this.t >= this.clip.len); }
    // ---- traced clips (G.ROTO): every frame = full joint set traced from the reference clip ----
    playRoto(name, o = {}) {
      const R = (G.ROTO && G.ROTO[name]) || (G.ROTO_EXTRA && G.ROTO_EXTRA[name]); if (!R) return false;
      if (this.rotoName === name && !o.restart) return true;
      this.startXfade(o.blend != null ? o.blend : 0.05);
      this.roto = R; this.rotoName = name; this.rt = o.t || 0; this.rspeed = o.speed || 1; this.rotoHold = !!o.hold;
      this.clipName = 'roto:' + name; this.rootPrev = this.rootAt(this.rt);
      this.updateRoto(0); this.acc = 0;   // show the first traced drawing right away
      return true;
    }
    stopRoto(blend = 0.08) { if (!this.roto) return; this.startXfade(blend); this.roto = null; this.rotoName = null; this.rw = null; this.clipName = ''; }
    rotoDone() { const R = this.roto; return !R.loop && this.rt >= (R.frames.length - 1) / R.fps; }
    rootAt(t) { const R = this.roto, n = R.frames.length, fi = G.clamp(t * R.fps, 0, n - 1), i0 = Math.floor(fi), i1 = Math.min(n - 1, i0 + 1), u = fi - i0; return R.frames[i0].rx + (R.frames[i1].rx - R.frames[i0].rx) * u; }
    startXfade(dur) { const F = {}; for (const j of JN) F[j] = { x: this.L[j].x, y: this.L[j].y }; this.xf = { F, t: 0, dur }; }
    updateRoto(dt) {
      const R = this.roto, prev = this.rt, n = R.frames.length, len = (n - 1) / R.fps;
      this.rt += dt * this.rspeed;
      if (R.loop) { if (this.rt > len) this.rt -= len; } else this.rt = Math.min(this.rt, len);
      if (R.events) for (const ev of R.events) if (prev <= ev[0] && this.rt > ev[0]) this.events.push(ev[1]);
      const fi = this.rt * R.fps, i0 = Math.min(n - 1, Math.floor(fi)), i1 = Math.min(n - 1, i0 + 1), u = fi - i0;
      const A = R.frames[i0], B = R.frames[i1];
      this.RL = this.RL || {};
      for (const j of JN) { const a = A.J[j], b = B.J[j]; this.RL[j] = { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u }; }
      if (A.w && B.w) {
        let da = B.w[2] - A.w[2]; while (da > Math.PI) da -= G.TAU; while (da < -Math.PI) da += G.TAU;
        this.rw = { x: A.w[0] + (B.w[0] - A.w[0]) * u, y: A.w[1] + (B.w[1] - A.w[1]) * u, a: A.w[2] + da * u, flip: (u < 0.5 ? A : B).w[3], len: A.w[4] + (B.w[4] - A.w[4]) * u };
      } else { const w = (u < 0.5 ? A : B).w; this.rw = w ? { x: w[0], y: w[1], a: w[2], flip: w[3], len: w[4] } : null; }
      // aiming inside a traced pose: arms re-solved so the rifle points where the owner wants (sumo aim, upside-down shot, shield aim)
      const ra = this.rotoAim;
      if (ra && ra.wt > 0.001) {
        const N = this.RL.neck, k = Math.min(1, ra.wt), sp = { x: ra.gx + Math.cos(ra.a) * ra.sx - Math.sin(ra.a) * ra.sy, y: ra.gy + Math.sin(ra.a) * ra.sx + Math.cos(ra.a) * ra.sy };
        const r1 = ik(N.x, N.y, ra.gx, ra.gy, LEN.upper, LEN.fore, 1), r2 = ik(N.x, N.y, sp.x, sp.y, LEN.upper, LEN.fore, 1);
        const mix = (j, x, y) => { this.RL[j].x += (x - this.RL[j].x) * k; this.RL[j].y += (y - this.RL[j].y) * k; };
        mix('e1', r1.jx, r1.jy); mix('h1', r1.ex, r1.ey); mix('e2', r2.jx, r2.jy); mix('h2', r2.ex, r2.ey);
        if (this.rw && k > 0.5) this.rw = { x: ra.gx, y: ra.gy, a: ra.a, flip: 0, len: ra.len || this.rw.len };
        else if (!this.rw) this.rw = { x: ra.gx, y: ra.gy, a: ra.a, flip: 0, len: ra.len || 113 };
      }
      // root motion (x travel baked into the clip) -> returned so the owner can move the body
      const r = this.rootAt(this.rt), d = r - this.rootPrev; this.rootPrev = r; return d;
    }
    update(dt) {
      if (G.save && G.save.settings.handDrawn !== false && !this.noStep) {   // clip-style timing: a new drawing every 1/20 s
        this.acc = (this.acc || 0) + dt;
        if (this.acc < 0.05 - 1e-6) { this.rootDelta = 0; this.held = true; return; }
        dt = this.acc; this.acc = 0; this.held = false;
      }
      if (this.xf) { this.xf.t += dt; if (this.xf.t >= this.xf.dur) this.xf = null; }
      if (this.roto) { this.rootDelta = this.updateRoto(dt); return; }
      const prevT = this.t;
      this.t += dt * this.speed;
      const clip = this.clip;
      // events
      if (clip.events) for (const ev of clip.events) {
        if (clip.loop) {
          const a = ((prevT % clip.len) + clip.len) % clip.len, b = ((this.t % clip.len) + clip.len) % clip.len;
          if ((a <= ev[0] && b > ev[0]) || (b < a && (ev[0] >= a || ev[0] < b))) this.events.push(ev[1]);
        } else if (prevT <= ev[0] && this.t > ev[0]) this.events.push(ev[1]);
      }
      const tt = clip.loop ? (((this.t % clip.len) + clip.len) % clip.len) : G.clamp(this.t, 0, clip.len);
      evalClip(clip, tt, this.tmp);
      this.blend = Math.min(1, this.blend + dt / Math.max(0.001, this.blendDur));
      const b = G.easeOut(this.blend);
      for (const f of FIELDS) this.pose[f] = this.from[f] + (this.tmp[f] - this.from[f]) * b;
      if (this.over && this.over.wt > 0) {
        const o = this.over, k = clamp(o.wt, 0, 1);
        if (o.h1x != null) { this.pose.h1x = lerp(this.pose.h1x, o.h1x, k); this.pose.h1y = lerp(this.pose.h1y, o.h1y, k); }
        if (o.h2x != null) { this.pose.h2x = lerp(this.pose.h2x, o.h2x, k); this.pose.h2y = lerp(this.pose.h2y, o.h2y, k); }
        if (o.w != null) this.pose.w = lerp(this.pose.w, o.w, k);
        if (o.ta != null) this.pose.ta = lerp(this.pose.ta, o.ta, k * 0.6);
      }
    }
    takeEvents() { const e = this.events; this.events = []; return e; }
    // shoulder position in local space for the current pose (used to aim)
    shoulderLocal() {
      if (this.roto && this.RL) return { x: this.RL.neck.x * this.s, y: this.RL.neck.y * this.s };
      const p = this.pose, s = this.s;
      return { x: p.hx * s + Math.sin(p.ta) * LEN.torso * s, y: (p.hy - 4) * s - Math.cos(p.ta) * LEN.torso * s };
    }
    solve() {
      if (this.roto && this.RL) { const s = this.s; for (const j of JN) { this.L[j].x = this.RL[j].x * s; this.L[j].y = this.RL[j].y * s; } this.finishSolve(); return; }
      this.solveIK(); this.finishSolve();
    }
    solveIK() {
      const p = this.pose, s = this.s, L = this.L, LIFT = 4;   // legs measured 4 units longer than the poses were drawn for
      const hx = p.hx * s, hy = (p.hy - LIFT) * s, dx = Math.sin(p.ta), dy = -Math.cos(p.ta);
      L.hip.x = hx; L.hip.y = hy;
      L.neck.x = hx + dx * LEN.torso * s; L.neck.y = hy + dy * LEN.torso * s;
      L.head.x = L.neck.x + dx * (LEN.neck + LEN.head) * s + p.hd * s; L.head.y = L.neck.y + dy * (LEN.neck + LEN.head) * s;
      let r = ik(hx, hy, p.f1x * s, p.f1y * s, LEN.thigh * s, LEN.shin * s, -1);
      L.k1.x = r.jx; L.k1.y = r.jy; L.f1.x = r.ex; L.f1.y = r.ey;
      r = ik(hx, hy, p.f2x * s, p.f2y * s, LEN.thigh * s, LEN.shin * s, -1);
      L.k2.x = r.jx; L.k2.y = r.jy; L.f2.x = r.ex; L.f2.y = r.ey;
      r = ik(L.neck.x, L.neck.y, p.h1x * s, (p.h1y - (this.over && this.over.wt > 0.5 && this.over.h1x != null ? 0 : LIFT)) * s, LEN.upper * s, LEN.fore * s, 1);
      L.e1.x = r.jx; L.e1.y = r.jy; L.h1.x = r.ex; L.h1.y = r.ey;
      r = ik(L.neck.x, L.neck.y, p.h2x * s, (p.h2y - (this.over && this.over.wt > 0.5 && this.over.h2x != null ? 0 : LIFT)) * s, LEN.upper * s, LEN.fore * s, 1);
      L.e2.x = r.jx; L.e2.y = r.jy; L.h2.x = r.ex; L.h2.y = r.ey;
      // spin (flips / rolls) around the body's middle
      if (Math.abs(p.sp % G.TAU) > 0.001) {
        const cx = hx, cy = hy - 14 * s, c = Math.cos(p.sp), sn = Math.sin(p.sp);
        for (const j of JN) { const q = L[j], x = q.x - cx, y = q.y - cy; q.x = cx + x * c - y * sn; q.y = cy + x * sn + y * c; }
      }
    }
    finishSolve() {
      const L = this.L;
      if (this.xf && this.xf.dur > 0) { const k = G.easeOut(this.xf.t / this.xf.dur); for (const j of JN) { const F = this.xf.F[j]; L[j].x = F.x + (L[j].x - F.x) * k; L[j].y = F.y + (L[j].y - F.y) * k; } }
      // to world
      if (!this.prevW) this.prevW = {};
      for (const j of JN) {
        const w = this.W[j];
        if (!this.prevW[j]) this.prevW[j] = { x: 0, y: 0 };
        this.prevW[j].x = w.x; this.prevW[j].y = w.y;
        w.x = this.x + this.f * L[j].x; w.y = this.y + L[j].y;
      }
    }
    // world-space angle for a local weapon angle
    worldAngle(a) { return this.f === 1 ? a : Math.PI - a; }
    localAngle(A) { return this.f === 1 ? A : Math.PI - A; }
    toLocal(wx, wy) { return { x: (wx - this.x) * this.f, y: wy - this.y }; }
    maxJointSpeed(dt) {
      if (!this.prevW || dt <= 0) return 0; let m = 0;
      for (const j of ['h1', 'h2', 'f1', 'f2', 'head']) { const a = this.W[j], b = this.prevW[j]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > m) m = d; }
      return m / dt;
    }
  }
  G.Stick = Stick;
  // gray guy's idle stance measured straight from the clip (frame 1): straight body, short straight arms out at the shoulders
  G.ROTO_EXTRA = {
    grayIdle: { fps: 15, loop: true, frames: [0, 1].map(k => ({ rx: 0, w: null, J: {
      head: [4.26, -99.6 + k * 0.4], neck: [3.83, -85.1 + k * 0.4], hip: [3.83, -53.6 + k * 0.2],
      e1: [11.5, -85.1 + k * 0.4], h1: [18.7, -84.8 + k * 0.6], e2: [-2.55, -85.1 + k * 0.4], h2: [-9.36, -84.8 + k * 0.6],
      k1: [8.5, -26.8], f1: [12.8, 0], k2: [-4.26, -26.8], f2: [-12.8, 0] } })) },
  };

  // draw a skeleton given world joints (shared by sticks and ragdolls)
  G.drawSkeleton = function (ctx, W, color, width, s, headless, cut) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    // limbs bend smoothly through the knee / elbow (curve, not a sharp corner) like the clip
    const seg = (a, b, c) => {
      const A = W[a], B = W[b]; ctx.moveTo(A.x, A.y);
      if (!c) { ctx.lineTo(B.x, B.y); return; }
      const C = W[c], mx = (A.x + C.x) / 2, my = (A.y + C.y) / 2;
      ctx.quadraticCurveTo(B.x + (B.x - mx) * 0.62, B.y + (B.y - my) * 0.62, C.x, C.y);
    };
    // legs
    if (!(cut && cut.l1)) seg('hip', 'k1', 'f1'); if (!(cut && cut.l2)) seg('hip', 'k2', 'f2');
    // torso
    seg('hip', 'neck');
    // arms
    if (!(cut && cut.a1)) seg('neck', 'e1', 'h1'); if (!(cut && cut.a2)) seg('neck', 'e2', 'h2');
    ctx.stroke();
    if (!headless) {
      // neck line + head
      const n = W.neck, h = W.head, dx = h.x - n.x, dy = h.y - n.y, d = Math.hypot(dx, dy) || 1;
      ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(h.x - dx / d * LEN.head * s * 0.6, h.y - dy / d * LEN.head * s * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(h.x, h.y, LEN.head * s, 0, G.TAU); ctx.fill();
    }
  };

  // ---------------- Ragdoll (verlet) ----------------
  class Ragdoll {
    constructor(stick, o = {}) {
      this.color = stick.color; this.width = stick.width; this.s = stick.s;
      this.pts = {}; this.dead = o.dead !== false; this.sleep = 0; this.asleep = false; this.age = 0;
      this.cut = {}; this.headless = !!stick.headless; this.landed = false; this.onLand = o.onLand; this.fade = 1;
      const dt = 1 / 60, s = this.s;
      for (const j of JN) {
        const w = stick.W[j], pw = (stick.prevW && stick.prevW[j]) || w;
        // inherit a bit of the animation's motion
        let vx = clamp((w.x - pw.x), -12, 12) * 0.3, vy = clamp((w.y - pw.y), -12, 12) * 0.3;
        this.pts[j] = { x: w.x, y: w.y, px: w.x - vx, py: w.y - vy, r: j === 'head' ? LEN.head * s : 3.5 * s, m: j === 'hip' || j === 'neck' ? 2 : 1 };
      }
      const L = (a, b) => Math.hypot(this.pts[a].x - this.pts[b].x, this.pts[a].y - this.pts[b].y);
      this.cons = [];
      const add = (a, b, len, stiff = 1, kind = 'eq', tag) => this.cons.push({ a, b, len: len != null ? len : L(a, b), stiff, kind, tag });
      add('head', 'neck', (LEN.neck + LEN.head) * s, 1, 'eq', 'head'); add('neck', 'hip', LEN.torso * s);
      add('neck', 'e1', LEN.upper * s, 1, 'eq', 'a1'); add('e1', 'h1', LEN.fore * s, 1, 'eq', 'a1');
      add('neck', 'e2', LEN.upper * s, 1, 'eq', 'a2'); add('e2', 'h2', LEN.fore * s, 1, 'eq', 'a2');
      add('hip', 'k1', LEN.thigh * s, 1, 'eq', 'l1'); add('k1', 'f1', LEN.shin * s, 1, 'eq', 'l1');
      add('hip', 'k2', LEN.thigh * s, 1, 'eq', 'l2'); add('k2', 'f2', LEN.shin * s, 1, 'eq', 'l2');
      add('head', 'hip', (LEN.torso + LEN.neck + LEN.head) * s * 0.97, 0.6, 'min', 'head');
      add('h1', 'neck', 12 * s, 1, 'min', 'a1'); add('h2', 'neck', 12 * s, 1, 'min', 'a2');
      add('e1', 'hip', 16 * s, 0.5, 'min', 'a1'); add('e2', 'hip', 16 * s, 0.5, 'min', 'a2');
      add('f1', 'hip', 16 * s, 1, 'min', 'l1'); add('f2', 'hip', 16 * s, 1, 'min', 'l2');
      add('k1', 'neck', 30 * s, 0.6, 'min', 'l1'); add('k2', 'neck', 30 * s, 0.6, 'min', 'l2');
      add('k1', 'k2', 4 * s, 0.4, 'min');
      if (this.headless) this.cut.head = true;
      this.W = {}; for (const j of JN) this.W[j] = this.pts[j];
    }
    get x() { return this.pts.hip.x; }
    // push the whole body; (x,y) = impact point, falloff makes parts near the hit fly more
    impulse(vx, vy, x, y, spread = 1) {
      this.asleep = false; this.sleep = 0; this.flat = null; this.age = Math.min(this.age, 0.5);
      const dt = this.h || 1 / 120; // verlet velocity is per substep
      for (const j of JN) {
        const p = this.pts[j];
        let k = 1;
        if (x != null) { const d = Math.hypot(p.x - x, p.y - y); k = clamp(1.5 - d / (70 * this.s) * spread, 0.35, 1.5); }
        p.px -= vx * dt * k; p.py -= vy * dt * k;
      }
    }
    detach(tag) {
      if (this.cut[tag]) return null;
      this.cut[tag] = true;
      this.cons = this.cons.filter(c => c.tag !== tag);
      if (tag === 'head') this.headless = true;
      const map = { head: 'head', a1: 'e1', a2: 'e2', l1: 'k1', l2: 'k2' };
      return this.pts[map[tag]];
    }
    flatLayout() {
      const P = this.pts, s = this.s, hx = P.hip.x, dir = Math.sign(P.neck.x - P.hip.x) || (Math.random() < 0.5 ? -1 : 1);
      const v = Math.floor(Math.random() * 3), y = -3.5 * s, X = d => hx + dir * d * s;
      // three lying shapes like the clip's bodies: knee up + arm over the head / both knees bent / arm across the chest
      const L = [
        { k1: [X(-24), -6], f1: [X(-50), -3.5], k2: [X(-17), -16], f2: [X(-39), -3.5], e1: [X(43), -15], h1: [X(58), -8], e2: [X(22), -9], h2: [X(9), -5] },
        { k1: [X(-18), -14], f1: [X(-41), -3.5], k2: [X(-21), -11], f2: [X(-46), -3.5], e1: [X(26), -12], h1: [X(14), -18], e2: [X(35), -4], h2: [X(48), -4] },
        { k1: [X(-25), -4], f1: [X(-51), -3.5], k2: [X(-24), -9], f2: [X(-49), -3.5], e1: [X(25), -13], h1: [X(14), -16], e2: [X(46), -12], h2: [X(60), -17] },
      ][v];
      const T = { hip: [hx, y], neck: [X(33), y], head: [X(46.5), -10.3 * s] };
      for (const j in L) T[j] = [L[j][0], L[j][1] * s];
      for (const k in this.cut) { if (k === 'head') delete T.head; }
      return T;
    }
    update(dt) {
      this.age += dt;
      if (this.flat) {   // easing into the flat lying pose
        const k = 1 - Math.exp(-5 * dt); let far = 0;
        for (const j in this.flat) { const p = this.pts[j], t = this.flat[j]; p.x += (t[0] - p.x) * k; p.y += (t[1] - p.y) * k; p.px = p.x; p.py = p.y; far = Math.max(far, Math.abs(t[0] - p.x) + Math.abs(t[1] - p.y)); }
        if (far < 0.4) this.asleep = true;
        return;
      }
      if (this.dead && this.age > 0.9 && (this.sleep > 0.2 || this.age > 2.4) && this.pts.hip.y > -30 * this.s) { this.flat = this.flatLayout(); this.asleep = false; return; }
      if (this.asleep) return;
      const g = 1900, sub = 2, h = dt / sub; if (h > 0) this.h = h;
      for (let s = 0; s < sub; s++) {
        let motion = 0;
        for (const j of JN) {
          const p = this.pts[j];
          const vx = (p.x - p.px) * 0.995, vy = (p.y - p.py) * 0.995;
          p.px = p.x; p.py = p.y;
          p.x += vx; p.y += vy + g * h * h;
          motion += Math.abs(vx) + Math.abs(vy);
          const wall = (G.ARENA || 820) + 140;
          if (p.x > wall) { p.x = wall; p.px = p.x + (p.x - p.px) * 0.3; } else if (p.x < -wall) { p.x = -wall; p.px = p.x + (p.x - p.px) * 0.3; }
          const floor = -p.r * 0.85;
          if (p.y > floor) {
            const impact = vy;
            p.y = floor;
            // floor friction + small bounce
            p.px = p.x - vx * 0.42; p.py = p.y + vy * 0.2;
            if (!this.landed && impact > 3 && (j === 'hip' || j === 'neck')) { this.landed = true; this.onLand && this.onLand(this, impact); }
          }
        }
        for (let it = 0; it < 4; it++) {
          for (const c of this.cons) {
            const a = this.pts[c.a], b = this.pts[c.b];
            let dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 0.001;
            if (c.kind === 'min' && d >= c.len) continue;
            const diff = (d - c.len) / d * 0.5 * c.stiff;
            const wa = b.m / (a.m + b.m) * 2, wb = a.m / (a.m + b.m) * 2;
            a.x += dx * diff * wa; a.y += dy * diff * wa; b.x -= dx * diff * wb; b.y -= dy * diff * wb;
          }
        }
        // lying on the floor: limbs slowly relax straight so bodies end up flat like the clip (no knees-up sitting)
        const P = this.pts;
        if (P.hip.y > -16 * this.s && P.neck.y > -20 * this.s) {
          for (const [root, mid, end, len] of [['hip', 'k1', 'f1', LEN.thigh + LEN.shin], ['hip', 'k2', 'f2', LEN.thigh + LEN.shin], ['neck', 'e1', 'h1', (LEN.upper + LEN.fore) * 0.9], ['neck', 'e2', 'h2', (LEN.upper + LEN.fore) * 0.9]]) {
            if (this.cut[root === 'hip' ? (end === 'f1' ? 'l1' : 'l2') : (end === 'h1' ? 'a1' : 'a2')]) continue;
            const R0 = P[root], E = P[end], M = P[mid], dx = E.x - R0.x, dy = E.y - R0.y, d = Math.hypot(dx, dy) || 1, want = len * this.s * 0.97;
            if (d < want) { const k = (want - d) * 0.035; E.x += dx / d * k; E.y += dy / d * k * 0.3; }
            M.x += ((R0.x + E.x) / 2 - M.x) * 0.02; M.y += ((R0.y + E.y) / 2 - M.y) * 0.02;
          }
        }
        const sitting = false;
        if (motion < 0.35 * JN.length * this.s && !sitting) this.sleep += h; else this.sleep = 0;
      }
      if (this.sleep > 0.6) this.asleep = true;
    }
    draw(ctx) {
      if (this.fade < 1) ctx.globalAlpha = this.fade;
      if (this.dz) { ctx.save(); ctx.translate(0, this.dz); }
      G.drawSkeleton(ctx, this.W, this.color, this.width, this.s, this.headless, this.cut);
      if (this.dz) ctx.restore();
      ctx.globalAlpha = 1;
    }
    bounds() { let a = 1e9, b = -1e9; for (const j of JN) { const p = this.pts[j]; if (p.x < a) a = p.x; if (p.x > b) b = p.x; } return [a, b]; }
  }
  G.Ragdoll = Ragdoll;

  // loose body part (severed head etc.)
  class Part {
    constructor(x, y, vx, vy, r, color, kind) { this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.r = r; this.color = color; this.kind = kind; this.rest = false; this.rot = 0; this.vr = G.rand(-12, 12); }
    update(dt) {
      if (this.rest) return;
      this.vy += 1900 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.vr * dt;
      if (this.y > -this.r) {
        this.y = -this.r;
        if (Math.abs(this.vy) > 120) { this.vy *= -0.35; this.vx *= 0.7; this.vr *= 0.6; G.fx && G.fx.bloodDrop(this.x, -2, 4); G.audio.play('fall', { vol: 0.35, rate: 1.4 }); }
        else { this.vy = 0; this.vx *= 0.8; if (Math.abs(this.vx) < 5) this.rest = true; }
      }
    }
    draw(ctx) {
      ctx.fillStyle = this.color; ctx.strokeStyle = this.color;
      if (this.kind === 'head') { ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, G.TAU); ctx.fill(); }
      else { ctx.lineWidth = this.r; ctx.lineCap = 'round'; ctx.beginPath(); const c = Math.cos(this.rot) * 18, s = Math.sin(this.rot) * 18; ctx.moveTo(this.x - c, this.y - s); ctx.lineTo(this.x + c, this.y + s); ctx.stroke(); }
    }
  }
  G.Part = Part;
})();
