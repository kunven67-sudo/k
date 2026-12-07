// MOUSE REVENGE: the gym panel (muscles, cheese-wheel skill tree, gear + sword, magic enchants)
import { Save } from './core.js';
import { WEDGES, NODE_COST, has, nodeInfo, canUnlock, spFree, GEAR, wearing, SWORDS, SWORD_MAXLV, swordCost, ENCH, ENCH_MAX, enchCost } from './skills.js';
const D = () => Save.d;
const $ = id => document.getElementById(id);
export const UPS = [
  { id: 'arms', name: 'ARMS', ds: 'Punch harder. Biceps get HUGE (veins at LV 3 and 6).', col: '#ff6b6b' },
  { id: 'chest', name: 'CHEST', ds: 'More health. Pecs, abs, six pack at LV 4.', col: '#6bb8ff' },
  { id: 'legs', name: 'LEGS', ds: 'Run faster.', col: '#7dff7a' },
  { id: 'jaws', name: 'JAWS', ds: 'Bigger bites, eat faster, more protein.', col: '#ffd23b' },
];
export const MAXLV = 10;
export const cost = lv => Math.round(12 * Math.pow(1.5, lv));
let tab = 'muscles', sel = null, api = null;
export function initGym(a) {
  api = a;
  document.querySelectorAll('#gymTabs button').forEach(b => b.onclick = () => { api.click(); tab = b.dataset.tab; buildGym(); });
}
export function setTab(t) { tab = t; }
const pips = (lv, max) => `<div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>`;
const pbtn = (c, ok, label) => `<button ${ok ? '' : 'disabled'}><span class="pi"></span>${c}${label ? ' ' + label : ''}</button>`;
export function buildGym() {
  const box = $('ups'); box.innerHTML = '';
  document.querySelectorAll('#gymTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('gym').classList.toggle('wide', tab === 'skills');
  $('spDot').textContent = spFree() > 0 ? spFree() : '';
  $('protN2').textContent = D().protein;
  if (tab === 'muscles') muscles(box);
  else if (tab === 'skills') skills(box);
  else if (tab === 'gear') gear(box);
  else magic(box);
}
function row(box, icon, col, name, lv, max, ds, right) {
  const el = document.createElement('div'); el.className = 'up';
  el.innerHTML = `<div class="ic" style="background:${col}">${icon}</div><div class="tx"><div class="nm o">${name}${lv != null ? ` <span style="font-size:14px">LV ${lv}</span>` : ''}</div><div class="ds">${ds}</div>${max ? pips(lv, max) : ''}</div>` + right;
  box.appendChild(el); return el;
}
function muscles(box) {
  for (const u of UPS) {
    const lv = D().up[u.id];
    const el = row(box, gymIcon(u.id), u.col, u.name, lv, MAXLV, u.ds, lv >= MAXLV ? '<button disabled>MAX</button>' : pbtn(cost(lv), D().protein >= cost(lv)));
    if (lv < MAXLV) el.querySelector('button').onclick = () => api.buyMuscle(u);
  }
}
// ---------------------------------------------------------------- the cheese wheel
function skills(box) {
  const wrap = document.createElement('div'); wrap.id = 'tree';
  const R = [30, 50, 70, 90], N = WEDGES.length;
  let svg = `<svg viewBox="-112 -112 224 224" id="wheel"><defs><radialGradient id="ch" cx="40%" cy="35%"><stop offset="0" stop-color="#ffe680"/><stop offset="1" stop-color="#f5b81e"/></radialGradient></defs>`;
  svg += `<circle r="106" fill="#d99a12" stroke="#22101a" stroke-width="5"/><circle r="100" fill="url(#ch)"/>`;
  const holes = [[-60, -30, 9], [40, 62, 7], [70, -50, 6], [-30, 75, 8], [10, -82, 5], [-84, 20, 5], [55, 10, 4], [-15, 30, 4], [25, -40, 5]];
  for (const [x, y, r] of holes) svg += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" fill="#e0a20f" opacity=".7"/>`;
  WEDGES.forEach((w, wi) => {
    const a0 = (wi / N) * Math.PI * 2 - Math.PI / 2, a1 = ((wi + 1) / N) * Math.PI * 2 - Math.PI / 2, am = (a0 + a1) / 2;
    svg += `<line x1="0" y1="0" x2="${Math.cos(a0) * 100}" y2="${Math.sin(a0) * 100}" stroke="#b07a0a" stroke-width="2"/>`;
    const lr = 102, lx = Math.cos(am) * lr, ly = Math.sin(am) * lr;
    let rot = am * 180 / Math.PI + 90; if (rot > 90 && rot < 270) rot += 180;
    svg += `<text x="${lx}" y="${ly}" transform="rotate(${rot} ${lx} ${ly})" class="wl" fill="${w.col}">${w.name}</text>`;
    let prev = null;
    w.nodes.forEach((n, i) => {
      const x = Math.cos(am) * R[i], y = Math.sin(am) * R[i];
      if (prev) svg += `<line x1="${prev[0]}" y1="${prev[1]}" x2="${x}" y2="${y}" stroke="${has(n.id) ? w.col : '#8a6a20'}" stroke-width="4" stroke-linecap="round"/>`;
      prev = [x, y];
    });
    w.nodes.forEach((n, i) => {
      const x = Math.cos(am) * R[i], y = Math.sin(am) * R[i], on = has(n.id), can = canUnlock(n.id).ok;
      svg += `<g class="node${on ? ' on' : can ? ' can' : ''}${sel === n.id ? ' sel' : ''}" data-id="${n.id}"><circle cx="${x}" cy="${y}" r="10.5" fill="${on ? w.col : can ? '#fff8dc' : '#9a8a64'}" stroke="#22101a" stroke-width="2.5"/>` +
        `<text x="${x}" y="${y + 3.5}" class="nl">${NODE_COST[i]}</text></g>`;
    });
  });
  svg += `<circle r="17" fill="#22101a"/><text y="2" class="sp">${spFree()}</text><text y="11" class="sp2">POINTS</text></svg>`;
  wrap.innerHTML = svg + `<div id="treeInfo"></div>`;
  box.appendChild(wrap);
  wrap.querySelectorAll('.node').forEach(g => g.onclick = () => { api.click(); sel = g.dataset.id; buildGym(); });
  const info = $('treeInfo');
  if (!sel) {
    info.innerHTML = `<div class="nm o">CHEESE WHEEL</div><div class="ds">Tap a dot to see what it does. You get 1 skill point every 0.25 size, and 3 for every boss.<br><br>Dots unlock from the middle out. Numbers = cost.</div>` +
      `<button id="treeReset" style="margin-top:10px;font-size:13px">RESET (get points back)</button>`;
  } else {
    const ni = nodeInfo(sel), c = canUnlock(sel);
    info.innerHTML = `<div class="nm o" style="color:${ni.w.col}">${ni.n.name}</div><div class="ds">${ni.n.ds}</div><div class="ds" style="margin-top:6px;opacity:.7">${ni.w.name} wedge, dot ${ni.i + 1} of 4</div>` +
      (has(sel) ? '<button disabled style="margin-top:10px">UNLOCKED</button>' : c.ok ? `<button id="treeBuy" style="margin-top:10px">UNLOCK (${ni.cost} point${ni.cost > 1 ? 's' : ''})</button>` : `<button disabled style="margin-top:10px">${c.why}</button>`) +
      `<button id="treeReset" style="margin-top:8px;font-size:13px">RESET (get points back)</button>`;
    const b = $('treeBuy'); if (b) b.onclick = () => api.unlockSkill(sel);
  }
  $('treeReset').onclick = () => { api.click(); D().sk = {}; Save.save(); api.changed(); buildGym(); };
}
// ---------------------------------------------------------------- gear + sword
function gear(box) {
  const g = D().gear;
  if (D().sword) {
    const lv = D().swLv, S = SWORDS[D().sword];
    const el = row(box, swordIcon(), '#c8d6ff', S.name, lv + 1, SWORD_MAXLV, S.ds + ` Damage +${Math.round(18 * lv)}%.`,
      lv + 1 >= SWORD_MAXLV ? '<button disabled>MAX</button>' : pbtn(swordCost(lv), D().protein >= swordCost(lv), 'SHARPEN'));
    if (lv + 1 < SWORD_MAXLV) el.querySelector('button').onclick = () => api.sharpen();
  } else row(box, '<b style="font-size:30px;line-height:48px;display:block;text-align:center">?</b>', '#555', '??? SWORD', null, 0, 'Something sharp is stuck in a web in the bathroom. You need strong arms (ARMS LV 4) to rip it out.', '');
  for (const [id, G] of Object.entries(GEAR)) {
    const own = g.own.includes(id);
    const el = row(box, gearIcon(id), own ? '#ffd23b' : '#555', own ? G.name : '???', null, 0, own ? G.ds + ` (${G.slot.toUpperCase()})` : G.where,
      own ? `<button>${wearing(id) ? 'TAKE OFF' : 'WEAR'}</button>` : '');
    if (own) el.querySelector('button').onclick = () => api.toggleGear(id);
  }
}
// ---------------------------------------------------------------- magic (enchants)
function magic(box) {
  const e = D().ench;
  for (const E of ENCH) {
    const lv = e[E.id], elem = E.id !== 'steal';
    const active = elem && D().el === E.id;
    let right = '';
    if (lv < ENCH_MAX) right += pbtn(enchCost(E.id, lv), D().protein >= enchCost(E.id, lv), lv ? 'UP' : 'GET');
    else right += '<button disabled>MAX</button>';
    if (elem && lv > 0) right += `<button class="use${active ? ' on' : ''}" style="margin-left:4px">${active ? 'ON' : 'USE'}</button>`;
    const el = row(box, `<div class="orb" style="background:radial-gradient(circle at 35% 30%,#fff,${E.col} 55%,#22101a)"></div>`, E.col, E.name, lv, ENCH_MAX, E.ds + (elem ? ' Only one element at a time.' : ''), `<div style="display:flex">${right}</div>`);
    const bs = el.querySelectorAll('button');
    if (lv < ENCH_MAX) bs[0].onclick = () => api.buyEnch(E);
    if (elem && lv > 0) bs[bs.length - 1].onclick = () => api.useEnch(E.id);
  }
}
// ---------------------------------------------------------------- icons
export function gymIcon(id) {
  const s = 'position:absolute;background:#fff;border:2px solid #22101a;';
  if (id === 'arms') return `<i style="${s}left:8px;top:22px;width:34px;height:14px;border-radius:8px"></i><i style="${s}left:22px;top:8px;width:18px;height:22px;border-radius:50%"></i>`;
  if (id === 'chest') return `<i style="${s}left:6px;top:14px;width:19px;height:16px;border-radius:50%"></i><i style="${s}left:24px;top:14px;width:19px;height:16px;border-radius:50%"></i><i style="${s}left:17px;top:32px;width:14px;height:8px;border-radius:4px"></i>`;
  if (id === 'legs') return `<i style="${s}left:16px;top:6px;width:16px;height:26px;border-radius:8px"></i><i style="${s}left:12px;top:30px;width:26px;height:10px;border-radius:6px"></i>`;
  return `<i style="${s}left:8px;top:10px;width:32px;height:24px;border-radius:50% 50% 30% 30%"></i><i style="${s}left:16px;top:28px;width:7px;height:12px;border-radius:2px"></i><i style="${s}left:25px;top:28px;width:7px;height:12px;border-radius:2px"></i>`;
}
function swordIcon() { const s = 'position:absolute;border:2px solid #22101a;'; return `<i style="${s}left:22px;top:2px;width:6px;height:36px;background:#eef2f8;border-radius:3px 3px 1px 1px;transform:rotate(35deg)"></i><i style="${s}left:12px;top:30px;width:20px;height:7px;background:#2f6fd8;border-radius:4px;transform:rotate(35deg)"></i>`; }
function gearIcon(id) {
  const s = 'position:absolute;border:2px solid #22101a;';
  if (id === 'cap') return `<i style="${s}left:8px;top:16px;width:34px;height:16px;background:#e8b828;border-radius:4px"></i><i style="${s}left:15px;top:12px;width:20px;height:6px;background:#2f6fd8;border-radius:3px"></i>`;
  if (id === 'sock') return `<i style="${s}left:16px;top:4px;width:16px;height:30px;background:repeating-linear-gradient(#fff 0 5px,#d8343c 5px 10px);border-radius:4px"></i><i style="${s}left:16px;top:28px;width:26px;height:14px;background:#fff;border-radius:8px"></i>`;
  return `<i style="${s}left:12px;top:8px;width:26px;height:32px;background:#c9ced8;border-radius:12px 12px 6px 6px"></i>`;
}
