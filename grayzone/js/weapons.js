'use strict';
// GRAYZONE weapon art. Local space: origin = rear (trigger) hand, +x = forward along barrel, +y = down.
(function () {
  const D = '#23241f', D2 = '#3a3c34', D3 = '#55574c', STEEL = '#dcdcdc', STEEL2 = '#a9a9a9';
  const poly = (ctx, pts, fill) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const rect = (ctx, x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); };
  const ART = G.WEAPON_ART = {};

  ART.sniper = ctx => {
    poly(ctx, [-21, -3.2, -2, -3.6, -2, 2.2, -6, 3, -10, 7.4, -21, 7.6, -21.8, 3], D2);       // stock
    rect(ctx, -21.9, -3.2, 1.6, 10.8, D);                                                    // butt pad
    poly(ctx, [-12, 0.5, -6, 0, -8, 3.5, -12, 4], D3);                                        // cheek cut
    poly(ctx, [-2, -4.2, 29, -4.2, 29, 1.8, -2, 2.2], D);                                     // receiver
    poly(ctx, [-1, 1.5, 3.4, 1.5, 1.6, 8.6, -2.8, 8.2], D);                                   // grip
    ctx.strokeStyle = D; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(4.4, 3.2, 2.6, 0, Math.PI); ctx.stroke(); // trigger guard
    poly(ctx, [8, 1.6, 14, 1.6, 13.2, 8.4, 8.6, 8.4], D2);                                    // magazine
    rect(ctx, 28.5, -2.7, 37, 2.1, D);                                                       // barrel
    rect(ctx, 64, -3.5, 7, 3.6, D2); rect(ctx, 65.3, -3.5, 0.8, 3.6, D3); rect(ctx, 67.6, -3.5, 0.8, 3.6, D3); // muzzle brake
    rect(ctx, 6.5, -7.5, 2.2, 3.4, D2); rect(ctx, 17, -7.5, 2.2, 3.4, D2);                   // scope rings
    rect(ctx, 3, -10.4, 19, 3.2, D);                                                         // scope tube
    poly(ctx, [20.5, -10.2, 27.5, -12.2, 27.5, -5.6, 20.5, -7.4], D);                         // front bell
    poly(ctx, [-1.6, -11.2, 4, -10.4, 4, -7.2, -1.6, -6.6], D);                               // rear bell
    rect(ctx, 26.6, -11.6, 1, 5.4, D3);                                                      // lens rim
    rect(ctx, 11, -11.6, 2.6, 1.4, D2);                                                      // turret
    ctx.strokeStyle = D2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(1, -4.2); ctx.lineTo(-1.5, -0.6); ctx.stroke(); // bolt
    ctx.fillStyle = D2; ctx.beginPath(); ctx.arc(-1.8, -0.2, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = D2; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(33, 1.4); ctx.lineTo(46, 2.6); ctx.stroke(); // folded bipod
    rect(ctx, 0, -4.2, 28, 0.7, D3);                                                         // top highlight
  };
  ART.shotgun = ctx => {
    poly(ctx, [-19, -2.6, -2, -3, -2, 2, -6, 2.6, -10, 6.6, -19, 6.8], D2); rect(ctx, -19.8, -2.6, 1.4, 9.4, D);
    poly(ctx, [-2, -3.6, 15, -3.6, 15, 1.8, -2, 2], D);
    poly(ctx, [-1, 1.4, 3, 1.4, 1.4, 7.6, -2.6, 7.2], D);
    ctx.strokeStyle = D; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(4, 2.6, 2.3, 0, Math.PI); ctx.stroke();
    rect(ctx, 15, -3.2, 44, 2.2, D); rect(ctx, 15, -0.7, 37, 2.2, D2);
    poly(ctx, [25, -1.4, 38, -1.4, 38, 3.8, 25, 3.8], D3); for (let x = 26.5; x < 37; x += 2.2) rect(ctx, x, -1.4, 0.6, 5.2, D);
    rect(ctx, 57, -4, 1.4, 1, D3); rect(ctx, -2, -3.6, 17, 0.6, D3);
  };
  ART.smg = ctx => {
    ctx.strokeStyle = D2; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-3, -2.5); ctx.lineTo(-15, -2); ctx.lineTo(-15, 4); ctx.lineTo(-4, 1.5); ctx.stroke();
    poly(ctx, [-4, -4, 25, -4, 26, 2, -4, 2], D);
    poly(ctx, [-1, 1.5, 3, 1.5, 1.6, 8, -2.4, 7.6], D);
    poly(ctx, [7, 1.8, 11, 1.8, 11, 13, 7.4, 13], D2);
    rect(ctx, 25, -2.8, 8.5, 1.8, D); rect(ctx, 14, -6, 1.8, 2, D2); rect(ctx, 0, -6, 2.4, 2, D2);
    poly(ctx, [15, 1.8, 19, 1.8, 18.4, 6.4, 15.6, 6.4], D2); rect(ctx, -4, -4, 29, 0.6, D3);
  };
  ART.pistol = ctx => {
    poly(ctx, [-3.5, -5, 17.5, -5, 17.5, -1.1, -3.5, -1.1], D);
    for (let x = -2.5; x < 3; x += 1.3) rect(ctx, x, -4.6, 0.5, 3, D3);
    poly(ctx, [-2.6, -1.2, 12, -1.2, 12, 1.2, 3.4, 1.2, 3, 2.6, -2.6, 1.6], D2);
    poly(ctx, [-3, 0, 2.2, 0, 1.2, 8.4, -3.6, 8], D);
    ctx.strokeStyle = D; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(4.4, 1.2, 2.1, 0, Math.PI); ctx.stroke();
    rect(ctx, 16, -6, 1, 1.1, D); rect(ctx, -3.5, -5, 21, 0.6, D3);
  };
  ART.knife = ctx => {
    poly(ctx, [-5, -1.6, 4, -1.8, 4, 1.8, -5, 1.6], D); rect(ctx, 3.6, -3, 1.4, 6, D2);
    poly(ctx, [5, -1.6, 15, -1.6, 20, 0.2, 15, 1.6, 5, 1.6], STEEL);
    poly(ctx, [5, -1.6, 15, -1.6, 20, 0.2, 5, -0.4], '#f4f4f4'); ctx.strokeStyle = STEEL2; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(5, 1.6); ctx.lineTo(15, 1.6); ctx.lineTo(20, 0.2); ctx.stroke();
  };
  ART.bat = ctx => {
    ctx.fillStyle = D; ctx.beginPath(); ctx.arc(-8, 0, 1.9, 0, Math.PI * 2); ctx.fill();
    poly(ctx, [-8, -1.3, 12, -1.5, 46, -3.4, 50, -2.4, 51, 0, 50, 2.4, 46, 3.4, 12, 1.5, -8, 1.3], D2);
    poly(ctx, [12, -1.5, 46, -3.4, 50, -2.4, 46, -1.6, 12, -0.6], D3);
    for (let x = -7; x < 3; x += 2) rect(ctx, x, -1.4, 0.8, 2.8, D);
  };
  ART.katana = ctx => {
    poly(ctx, [-9, -1.7, 8, -1.8, 8, 1.8, -9, 1.7], D);
    for (let x = -8; x < 7; x += 2.6) { poly(ctx, [x, -1.7, x + 1.3, 0, x, 1.7, x + 1, 1.7, x + 2.3, 0, x + 1, -1.7], D3); }
    ctx.fillStyle = D2; ctx.beginPath(); ctx.ellipse(8.6, 0, 1.2, 3.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9.5, -1.4); ctx.quadraticCurveTo(40, -2.8, 68, -4.6); ctx.lineTo(64, -2); ctx.quadraticCurveTo(40, 0.6, 9.5, 1.4); ctx.closePath();
    ctx.fillStyle = STEEL; ctx.fill();
    ctx.beginPath(); ctx.moveTo(9.5, -1.4); ctx.quadraticCurveTo(40, -2.8, 68, -4.6); ctx.lineTo(66, -3.6); ctx.quadraticCurveTo(40, -1.6, 9.5, -0.3); ctx.closePath(); ctx.fillStyle = '#f7f7f7'; ctx.fill();
    ctx.strokeStyle = STEEL2; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(10, 0.4); ctx.quadraticCurveTo(40, -0.6, 63, -2.6); ctx.stroke();
  };

  // draw a weapon at world point (x,y) with LOCAL angle a for a stick facing f
  G.drawWeapon = (ctx, id, x, y, a, f, scale = 1, recoil = 0) => {
    const art = ART[id]; if (!art) return; scale *= (G.WEAPONS[id] && G.WEAPONS[id].art) || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(f * scale, scale); ctx.rotate(a);
    if (recoil) ctx.translate(-recoil, 0);
    art(ctx); ctx.restore();
  };
  // offsets in local weapon space -> local body space
  G.wPoint = (gx, gy, a, px, py) => ({ x: gx + Math.cos(a) * px - Math.sin(a) * py, y: gy + Math.sin(a) * px + Math.cos(a) * py });
})();
