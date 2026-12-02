'use strict';
// GRAYZONE data: weapons, upgrades, moves, enemies
(function () {
  // kind: melee | gun. grip = rear hand (local origin). sup = support hand point. muz = muzzle. hold = where grip sits from the shoulder.
  G.WEAPONS = {
    fists: { name: 'Fists', kind: 'melee', price: 0, dmg: 13, rate: 0.27, range: 44, knock: 260, desc: 'Jab, cross, uppercut. Always with you.', combo: ['jab', 'cross', 'upper'], sound: 'punch' },
    knife: { name: 'Knife', kind: 'melee', price: 120, dmg: 21, rate: 0.24, range: 50, knock: 170, bleed: true, desc: 'Fast slashes that make them bleed.', combo: ['slash', 'slash2'], sound: 'whoosh', hitSound: 'splat', len: 18 },
    bat: { name: 'Bat', kind: 'melee', price: 260, dmg: 36, rate: 0.5, range: 66, knock: 760, knockdown: true, desc: 'Slow, heavy swing that sends them flying.', combo: ['bat'], sound: 'whoosh', hitSound: 'bat', len: 50 },
    katana: { name: 'Katana', kind: 'melee', price: 950, dmg: 48, rate: 0.36, range: 78, knock: 380, sever: true, bleed: true, desc: 'Long blade. Can take limbs and heads off.', combo: ['slash', 'slash2'], sound: 'whoosh', hitSound: 'splat', len: 62 },
    pistol: { name: 'Pistol', kind: 'gun', price: 420, dmg: 30, rate: 0.15, mag: 12, reload: 1.0, spread: 0.018, knock: 300, pierce: 0, semi: true, desc: 'Quick and accurate. 12 rounds.', sound: 'pistol', hold: [26, 2], sup: [0, 0.5], muz: [18, -3.2], recoil: 5, art: 1.4 },
    smg: { name: 'SMG', kind: 'gun', price: 1150, dmg: 15, rate: 0.072, mag: 32, reload: 1.35, spread: 0.06, knock: 150, pierce: 0, desc: 'Hold the button. Bullet hose.', sound: 'smg', hold: [14, 5], sup: [12, 1], muz: [33.5, -1.9], recoil: 3, art: 1.3 },
    shotgun: { name: 'Shotgun', kind: 'gun', price: 1650, dmg: 17, pellets: 8, rate: 0.72, mag: 6, reload: 1.8, spread: 0.17, knock: 330, pierce: 0, semi: true, desc: 'Eight pellets. Point blank blows them away.', sound: 'shotgun', hold: [10, -1], sup: [18, 1], muz: [59, -2.2], recoil: 11, art: 1.3 },
    sniper: { name: 'Sniper Rifle', kind: 'gun', price: 0, dmg: 100, rate: 0.95, mag: 5, reload: 0.75, spread: 0.004, knock: 980, pierce: 2, semi: true, sniper: true, desc: 'Crouch (S) and fire for the big braced shot.', sound: 'sniper', hold: [8, 1.2], sup: [16, 0], muz: [77, -1.9], recoil: 14, art: 1.115 },
  };
  // melee art sizes; gun hold/sup/muz are in art units -> convert to body units
  Object.assign(G.WEAPONS.knife, { art: 1.4 }); Object.assign(G.WEAPONS.bat, { art: 1.3 }); Object.assign(G.WEAPONS.katana, { art: 1.3 });
  for (const id in G.WEAPONS) { const w = G.WEAPONS[id]; w.art = w.art || 1; for (const k of ['hold', 'sup', 'muz']) if (w[k]) w[k] = w[k].map(v => v * w.art); }
  G.WEAPON_ORDER = ['fists', 'knife', 'bat', 'katana', 'pistol', 'smg', 'shotgun', 'sniper'];
  G.WLVL_MAX = 5;
  G.wUpCost = (id, lvl) => Math.round((G.WEAPONS[id].price || 300) * 0.45 * Math.pow(lvl + 1, 1.35) + 60 * (lvl + 1));

  G.BODY = {
    health: { name: 'Health', max: 8, base: 90, desc: '+20 max health per level.' },
    speed: { name: 'Speed', max: 5, base: 140, desc: '+6% move speed per level.' },
    strength: { name: 'Strength', max: 8, base: 110, desc: '+12% punch, kick and melee damage.' },
    jump: { name: 'Jump', max: 4, base: 120, desc: '+6% jump height per level.' },
    reload: { name: 'Fast Hands', max: 5, base: 150, desc: '-8% reload and bolt time per level.' },
    armor: { name: 'Armor', max: 6, base: 180, desc: 'Take 6% less damage per level.' },
    magnet: { name: 'Coin Magnet', max: 4, base: 100, desc: 'Coins fly to you from further away.' },
    greed: { name: 'Greed', max: 6, base: 200, desc: '+10% coins from every kill.' },
    recovery: { name: 'Recovery', max: 5, base: 220, desc: 'Heal 0.7 health per second per level.' },
  };
  G.bodyCost = (id, lvl) => Math.round(G.BODY[id].base * Math.pow(1.55, lvl));

  G.MOVES = {
    flip: { name: 'Double Jump Flip', price: 300, desc: 'Press jump again in the air: front flip with your weapon.' },
    flykick: { name: 'Flying Kick', price: 450, desc: 'Kick in the air: dive forward foot first and launch whoever you hit.' },
    ironkick: { name: 'Iron Kick', price: 650, desc: 'Every kick knocks them down and hits twice as hard.' },
    slam: { name: 'Ground Slam', price: 750, desc: 'Press S in the air: smash down and blast everyone near you off their feet.' },
    bullettime: { name: 'Bullet Time', price: 950, desc: 'Press Q to slow everything down. Uses your Focus bar.' },
    piercing: { name: 'Line Breaker', price: 1300, desc: 'Braced sniper shots go through every enemy in the line.' },
    quickbolt: { name: 'Quick Bolt', price: 850, desc: 'The sniper cycles 40% faster.' },
  };

  // enemy types. fight = first fight they show up in
  G.ENEMIES = {
    grunt: { hp: 42, speed: 150, dmg: 9, range: 46, coins: 6, fight: 1, attack: 'ePunch', cd: [0.7, 1.4] },
    runner: { hp: 32, speed: 265, dmg: 11, range: 150, coins: 8, fight: 2, attack: 'eKick', cd: [1.0, 1.8] },
    blade: { hp: 48, speed: 170, dmg: 13, range: 52, coins: 10, fight: 3, attack: 'eSlash', cd: [0.6, 1.1], weapon: 'knife' },
    gunner: { hp: 44, speed: 125, dmg: 10, range: 380, coins: 13, fight: 4, gun: true, cd: [1.3, 2.1], weapon: 'pistol' },
    brute: { hp: 190, speed: 98, dmg: 22, range: 62, coins: 30, fight: 6, attack: 'eSmash', cd: [1.1, 1.8], scale: 1.3, width: 12, nograb: true },
    rifleman: { hp: 55, speed: 115, dmg: 8, range: 440, coins: 17, fight: 8, gun: true, burst: 3, cd: [1.7, 2.5], weapon: 'smg' },
  };
  G.BOSSES = [
    { id: 'slab', name: 'SLAB', hp: 900, speed: 120, dmg: 26, range: 76, coins: 260, attack: 'eBat', cd: [0.8, 1.3], scale: 1.5, width: 13, weapon: 'bat', nograb: true },
    { id: 'twin', name: 'TWIN', hp: 950, speed: 210, dmg: 8, range: 420, coins: 320, gun: true, burst: 4, cd: [1.2, 1.7], scale: 1.15, width: 11, weapon: 'pistol', nograb: true, dodge: true },
    { id: 'longshot', name: 'LONG SHOT', hp: 1050, speed: 140, dmg: 34, range: 900, coins: 400, gun: true, sniper: true, cd: [2.2, 2.8], scale: 1.2, width: 11, weapon: 'sniper', nograb: true },
  ];

  G.fightPlan = n => {
    const boss = n % 5 === 0;
    const total = boss ? Math.min(4 + n, 22) : Math.min(5 + n * 2, 42);
    const maxAlive = Math.min(3 + Math.floor(n / 2), 9);
    const pool = Object.keys(G.ENEMIES).filter(k => G.ENEMIES[k].fight <= n);
    return { boss, total, maxAlive, pool, hpMul: 1 + 0.11 * (n - 1), dmgMul: 1 + 0.055 * (n - 1), coinMul: 1 + 0.07 * (n - 1), bossDef: boss ? G.BOSSES[(n / 5 - 1) % 3] : null, bossTier: boss ? Math.floor((n / 5 - 1) / 3) : 0 };
  };
})();
