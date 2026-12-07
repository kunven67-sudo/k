// MOUSE REVENGE: the cheese-wheel skill tree, junk gear, the sword and enchants (data + math only)
import { Save } from './core.js';
const D = () => Save.d;

// 6 wedges of the cheese wheel. Each wedge unlocks inside-out (node 1 first). Costs 1,1,2,2 skill points.
export const WEDGES = [
  { id: 'moves', name: 'MOVES', col: '#ffb02e', nodes: [
    { id: 'pound', name: 'Ground Pound', ds: 'Punch while in the air = slam down and hit everything around you.' },
    { id: 'upper', name: 'Uppercut', ds: 'Combo turns into JAB, JAB, UPPERCUT (launches bugs up), SLAM (spikes them down).' },
    { id: 'spin', name: 'Spin Punch', ds: 'Punch while dashing = spinning tornado punch that hits all around.' },
    { id: 'grab', name: 'Grab + Throw', ds: 'GRAB button: pick up a bug and throw it at other bugs.' },
  ] },
  { id: 'speed', name: 'SPEED', col: '#7dff7a', nodes: [
    { id: 'whip', name: 'Tail Whip', ds: 'Dashing whips your tail into every bug you roll past.' },
    { id: 'djump', name: 'Double Jump', ds: 'Jump again in the air (with a flip).' },
    { id: 'quick', name: 'Quick Fists', ds: 'Punch and slash 20% faster.' },
    { id: 'feet', name: 'Fast Feet', ds: 'Run 15% faster. Dash comes back way faster.' },
  ] },
  { id: 'power', name: 'POWER', col: '#ff5a5a', nodes: [
    { id: 'heavy', name: 'Heavy Hands', ds: '+15% damage on everything.' },
    { id: 'crit', name: 'Crit Hunter', ds: '+10% chance to land a double damage crit.' },
    { id: 'crush', name: 'Crushing Slam', ds: 'Slams and ground pounds hit 40% wider and 25% harder.' },
    { id: 'rage', name: 'Rage', ds: 'Below 30% health you hit 40% harder (and your eyes go red).' },
  ] },
  { id: 'tough', name: 'TOUGH', col: '#6bb8ff', nodes: [
    { id: 'fur', name: 'Thick Fur', ds: '+20% max health.' },
    { id: 'skin', name: 'Armor Skin', ds: 'Take 15% less damage.' },
    { id: 'heal', name: 'Fast Healing', ds: 'Health comes back twice as fast and starts sooner.' },
    { id: 'wind', name: 'Second Wind', ds: 'Once every 90 seconds, a hit that would knock you out leaves you at 30% instead.' },
  ] },
  { id: 'hunger', name: 'HUNGER', col: '#ff9fd0', nodes: [
    { id: 'mouth', name: 'Big Mouth', ds: '+1 bite size. Eat big stuff faster.' },
    { id: 'gains', name: 'Gains', ds: '+20% protein from everything.' },
    { id: 'snack', name: 'Snack Heal', ds: 'Eating heals twice as much.' },
    { id: 'magnet', name: 'Crumb Magnet', ds: 'Small food and knocked-out bugs slide over to you.' },
  ] },
  { id: 'blade', name: 'SWORD', col: '#c8d6ff', nodes: [
    { id: 'sharp', name: 'Sharp Edge', ds: '+20% sword damage.', sword: true },
    { id: 'long', name: 'Long Blade', ds: 'Sword reaches 25% farther.', sword: true },
    { id: 'whirl', name: 'Whirlwind', ds: 'Spin slash is bigger and hits twice.', sword: true },
    { id: 'master', name: 'Enchant Master', ds: 'Fire, lightning, ice and poison are 50% stronger.', sword: true },
  ] },
];
export const NODE_COST = [1, 1, 2, 2];
export const has = id => !!(D().sk && D().sk[id]);
export function nodeInfo(id) {
  for (const w of WEDGES) { const i = w.nodes.findIndex(n => n.id === id); if (i >= 0) return { w, i, n: w.nodes[i], cost: NODE_COST[i] }; }
  return null;
}
export function spSpent() { let s = 0; for (const id of Object.keys(D().sk || {})) { const n = nodeInfo(id); if (n && D().sk[id]) s += n.cost; } return s; }
export const spFree = () => D().spE - spSpent();
export function canUnlock(id) {
  const n = nodeInfo(id); if (!n || has(id)) return { ok: false, why: has(id) ? 'Unlocked' : '' };
  if (n.n.sword && !D().sword) return { ok: false, why: 'Find the sword first' };
  if (n.i > 0 && !has(n.w.nodes[n.i - 1].id)) return { ok: false, why: 'Unlock ' + n.w.nodes[n.i - 1].name + ' first' };
  if (spFree() < n.cost) return { ok: false, why: 'Need ' + n.cost + ' skill point' + (n.cost > 1 ? 's' : '') };
  return { ok: true };
}

// junk gear found around the house
export const GEAR = {
  cap: { slot: 'head', name: 'Bottle-Cap Helmet', ds: 'Take 15% less damage.', where: 'Somewhere in a kitchen corner...' },
  sock: { slot: 'body', name: 'Sock Armor', ds: '+30% max health.', where: 'Somewhere behind the sofa...' },
  thimble: { slot: 'hands', name: 'Thimble Gloves', ds: '+25% punch damage. Punches go CLANG.', where: 'The wasps are guarding them.' },
};
export const wearing = id => D().gear.on[GEAR[id].slot] === id;

// the sword: needle for now (more blades in later parts of the journey)
export const SWORDS = [null, { name: 'Needle Sword', ds: 'A sewing needle. Long, sharp, perfect for a mouse.' }, { name: 'Nail Sword', ds: 'A rusty steel nail from the basement. Heavy, brutal, +50% damage over the needle.' }];
export const SWORD_MAXLV = 5;
export const swordCost = lv => Math.round(60 * Math.pow(1.6, lv));

// enchants (one element at a time, life steal stacks on top)
export const ENCH = [
  { id: 'fire', name: 'FIRE', col: '#ff7a1a', ds: 'Hits set bugs on fire (burn damage over time).' },
  { id: 'zap', name: 'LIGHTNING', col: '#ffe95a', ds: 'Hits jump to nearby bugs and stun them.' },
  { id: 'ice', name: 'ICE', col: '#7ae0ff', ds: 'Hits slow bugs down. Slams freeze them solid.' },
  { id: 'poison', name: 'POISON', col: '#7dff5a', ds: 'Hits stack poison. Poisoned bugs pop in a toxic cloud.' },
  { id: 'steal', name: 'LIFE STEAL', col: '#ff3b6b', ds: 'Every hit heals you a little. Works with any element.' },
];
export const ENCH_MAX = 3;
export const enchCost = (id, lv) => (id === 'steal' ? 100 : 80) * Math.pow(2, lv);

// everything the tree + gear changes, in one place
export function mods() {
  const g = id => wearing(id) && D().gear.own.includes(id);
  return {
    dmg: (has('heavy') ? 1.15 : 1), fist: g('thimble') ? 1.25 : 1,
    sword: (has('sharp') ? 1.2 : 1) * (1 + 0.18 * (D().swLv || 0)) * (D().sword === 2 ? 1.5 : 1),
    hp: (has('fur') ? 1.2 : 1) * (g('sock') ? 1.3 : 1),
    armor: (has('skin') ? 0.15 : 0) + (g('cap') ? 0.15 : 0),
    speed: has('feet') ? 1.15 : 1, dashCd: has('feet') ? 0.45 : 0.75,
    atkSpeed: has('quick') ? 1.25 : 1, crit: 0.12 + (has('crit') ? 0.1 : 0),
    slamR: has('crush') ? 1.4 : 1, slamD: has('crush') ? 1.25 : 1,
    regen: has('heal') ? 2 : 1, regenDelay: has('heal') ? 2 : 4,
    bite: has('mouth') ? 1 : 0, prot: has('gains') ? 1.2 : 1, eatHeal: has('snack') ? 2 : 1,
    reach: has('long') ? 1.25 : 1, ench: has('master') ? 1.5 : 1,
  };
}
// skill points: 1 for every 0.25 of size, +3 for each boss
export function awardPoints(sz) {
  const d = D(); let got = 0;
  while (sz >= d.spAt + 0.25) { d.spAt += 0.25; d.spE++; got++; }
  if (d.queen && !d.spQ) { d.spQ = true; d.spE += 3; got += 3; }
  if (d.nest && !d.spN) { d.spN = true; d.spE += 3; got += 3; }
  return got;
}
