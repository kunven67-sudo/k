'use strict';
// GRAYZONE weapon art. Local space: origin = rear (trigger) hand, +x = forward along barrel, +y = down.
(function () {
  const D = '#1c1d19', D2 = '#30322b', D3 = '#474940', STEEL = '#dcdcdc', STEEL2 = '#a9a9a9';
  const poly = (ctx, pts, fill) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const rect = (ctx, x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); };
  const ART = G.WEAPON_ART = {};

  ART.sniper = ctx => {
    ctx.scale(1, 0.74);   // the clip's rifle is long and slender
    const og = ctx.createLinearGradient(0, -5, 0, 9); og.addColorStop(0, '#666a57'); og.addColorStop(0.45, '#4e5242'); og.addColorStop(1, '#30332a');
    const bk = ctx.createLinearGradient(0, -13, 0, 2); bk.addColorStop(0, '#3a3b37'); bk.addColorStop(0.5, '#1d1e1b'); bk.addColorStop(1, '#121311');
    // thumbhole stock + forend (olive), with the thumbhole cut out
    ctx.beginPath();
    const st = [-23, -4.2, -6, -4.6, -1, -3.8, 31, -3.8, 31, 1.4, 6, 2.2, 3.6, 2.6, 2.2, 8.8, -2.6, 9, -4.2, 3.8, -9, 4.4, -14.5, 8.6, -23, 8.8];
    ctx.moveTo(st[0], st[1]); for (let i = 2; i < st.length; i += 2) ctx.lineTo(st[i], st[i + 1]); ctx.closePath();
    ctx.moveTo(-10, 0.6); ctx.lineTo(-4.6, 0.4); ctx.lineTo(-5.4, 3.2); ctx.lineTo(-9.6, 3.6); ctx.closePath();
    ctx.fillStyle = og; ctx.fill('evenodd');
    poly(ctx, [-17, -6.4, -6, -6, -6, -4.4, -17, -4.3], '#62674f');             // cheek riser
    rect(ctx, -24.4, -4.4, 1.8, 13.4, '#141412');                               // butt pad
    poly(ctx, [-1, -6.2, 15, -6.2, 15, -3.6, -1, -3.6], bk);                   // receiver
    poly(ctx, [6, 1.8, 12.4, 1.8, 11.8, 8.4, 6.6, 8.4], '#1a1b18');             // magazine
    ctx.strokeStyle = '#1a1b18'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(3.2, 3.2, 2.4, 0, Math.PI); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2.4, -4.6); ctx.lineTo(0.6, 0.8); ctx.stroke();  // bolt
    ctx.fillStyle = '#1a1b18'; ctx.beginPath(); ctx.arc(0.4, 1.2, 1.4, 0, Math.PI * 2); ctx.fill();
    poly(ctx, [30, -3.2, 72, -2.7, 72, -1.1, 30, -0.6], bk);                   // fluted barrel
    rect(ctx, 31, -2.3, 40, 0.35, '#4b4c46');
    poly(ctx, [71.5, -3.6, 77.5, -3.6, 77.5, -0.2, 71.5, -0.2], '#151613');   // muzzle brake
    rect(ctx, 73.4, -3.6, 0.7, 3.4, '#3a3b37'); rect(ctx, 75.4, -3.6, 0.7, 3.4, '#3a3b37');
    rect(ctx, 3.6, -8.6, 2.4, 2.6, '#1a1b18'); rect(ctx, 17, -8.6, 2.4, 2.6, '#1a1b18');   // rings
    const sg = ctx.createLinearGradient(0, -12, 0, -8); sg.addColorStop(0, '#4a4b46'); sg.addColorStop(0.35, '#22231f'); sg.addColorStop(1, '#0f100e');
    poly(ctx, [0, -11.4, 23, -11.4, 23, -8.2, 0, -8.2], sg);                   // scope tube
    poly(ctx, [21.5, -11.2, 30.5, -13.8, 30.5, -5.6, 21.5, -8.4], sg);         // objective bell
    poly(ctx, [-5.5, -12.6, 1, -11.4, 1, -8.2, -5.5, -7], sg);                // eyepiece
    rect(ctx, 30, -13.6, 0.9, 7.8, '#5a5c55');                                  // lens rim
    rect(ctx, 10.4, -13.4, 3.4, 2, '#22231f'); rect(ctx, 11.2, -14.2, 1.8, 0.8, '#3a3b37');  // turret
    ctx.strokeStyle = '#121311'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(34, 1.6); ctx.lineTo(49, 2.2); ctx.stroke();  // folded bipod
    rect(ctx, -1, -6.2, 16, 0.5, 'rgba(255,255,255,0.12)'); rect(ctx, -22, -4.2, 52, 0.6, 'rgba(255,255,255,0.10)');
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
  G.drawWeapon = (ctx, id, x, y, a, f, scale = 1, recoil = 0, flipY = false) => {
    const art = ART[id]; if (!art) return; scale *= (G.WEAPONS[id] && G.WEAPONS[id].art) || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(f * scale, scale); ctx.rotate(a); if (flipY) ctx.scale(1, -1);
    if (recoil) ctx.translate(-recoil, 0);
    art(ctx); ctx.restore();
  };
  // offsets in local weapon space -> local body space
  G.wPoint = (gx, gy, a, px, py) => ({ x: gx + Math.cos(a) * px - Math.sin(a) * py, y: gy + Math.sin(a) * px + Math.cos(a) * py });
})();
