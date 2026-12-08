/* RUBBLE controls + menus */
const TOOLS = { cur: 'grab', xray: false, recent: [] };
const GRAB = { joint: null, body: null, local: null, target: null, thing: null };
const ITEMS = [
  // tab, id, label, kind(place|now|tool), hint
  ['TOOLS', 'grab', 'GRAB', 'tool', 'Drag stuff and people around. Fling them. Drag empty space to move the camera'],
  ['TOOLS', 'fire', 'FIRE', 'place', 'Tap to set something on fire'],
  ['TOOLS', 'freeze', 'FREEZE', 'place', 'Tap a person or thing to freeze it. Tap again to unfreeze'],
  ['TOOLS', 'grow', 'GROW / SHRINK', 'place', 'Tap a person: normal, then giant, then tiny'],
  ['TOOLS', 'rocketman', 'ROCKET STRAP', 'place', 'Tap a person to strap a rocket on them'],
  ['TOOLS', 'follow', 'FOLLOW CAM', 'place', 'Tap something to ride along with it. Tap empty space to stop'],
  ['TOOLS', 'erase', 'DELETE', 'place', 'Tap anything to delete it'],
  ['BOOM', 'grenade', 'GRENADE', 'place', 'Tap to drop. 3 second fuse. Grab it to throw'],
  ['BOOM', 'dynamite', 'DYNAMITE', 'place', 'Tap to drop. 4 second fuse'],
  ['BOOM', 'c4', 'C4', 'place', 'Tap to stick it on stuff, then hit DETONATE'],
  ['BOOM', 'rocket', 'ROCKET', 'place', 'Tap where the rocket hits'],
  ['BOOM', 'barrel', 'GAS BARREL', 'place', 'Blows up when it gets hit hard, burns or gets blasted'],
  ['BOOM', 'nuke', 'NUKE', 'place', 'Tap where it drops. Run.'],
  ['SPAWN', 'house', 'HOUSE', 'place', 'Tap to build a house'],
  ['SPAWN', 'shop', 'SHOP', 'place', 'Tap to build a shop'],
  ['SPAWN', 'apartment', 'APARTMENTS', 'place', 'Tap to build apartments'],
  ['SPAWN', 'tower', 'SKYSCRAPER', 'place', 'Tap to build a skyscraper'],
  ['SPAWN', 'gas', 'GAS STATION', 'place', 'Tap to build a gas station (the pumps blow up)'],
  ['SPAWN', 'car', 'CAR', 'place', 'Tap to spawn a car (it drives)'],
  ['SPAWN', 'bus', 'BUS', 'place', 'Tap to spawn a bus'],
  ['SPAWN', 'truck', 'FUEL TRUCK', 'place', 'Tap to spawn a fuel truck. It blows up when it crashes'],
  ['SPAWN', 'crane', 'WRECKING BALL', 'place', 'Tap to put a crane with a wrecking ball. It swings by itself, or grab the ball'],
  ['SPAWN', 'boulder', 'BOULDER', 'place', 'Tap to drop a giant boulder from the sky'],
  ['SPAWN', 'beam', 'STEEL BEAM', 'place', 'Tap to drop a steel beam'],
  ['SPAWN', 'crate', 'CRATE', 'place', 'Tap to drop a wooden crate'],
  ['SPAWN', 'glasspane', 'GLASS', 'place', 'Tap to put a glass pane'],
  ['SPAWN', 'wall', 'BRICK WALL', 'place', 'Tap to put a brick wall'],
  ['PEOPLE', 'person', 'PERSON', 'place', 'Tap to spawn a person'],
  ['PEOPLE', 'crowd', 'CROWD', 'place', 'Tap to spawn a crowd of 8'],
  ['PEOPLE', 'giant', 'GIANT', 'place', 'Tap to spawn a giant person'],
  ['PEOPLE', 'tiny', 'TINY', 'place', 'Tap to spawn a tiny person'],
  ['PEOPLE', 'zombie', 'ZOMBIE', 'place', 'Tap to spawn a zombie'],
  ['HEROES', 'sonic', 'SONIC', 'place', 'Tap to spawn Sonic. Tap him with GRAB and he taps his foot'],
  ['HEROES', 'shadow', 'SHADOW', 'place', 'Tap to spawn Shadow. Chaos Control stops time, then Chaos Blast'],
  ['HEROES', 'tails', 'TAILS', 'place', 'Tap to spawn Tails. He carries people up high and drops them'],
  ['HEROES', 'knuckles', 'KNUCKLES', 'place', 'Tap to spawn Knuckles. He punches buildings down'],
  ['HEROES', 'mario', 'MARIO', 'place', 'Tap to spawn Mario. He stomps heads and ground pounds'],
  ['HEROES', 'monster', 'GIANT MONSTER', 'place', 'Tap to spawn the giant monster. It stomps, smashes and eats people'],
  ['FUNNY', 'banana', 'BANANA PEEL', 'place', 'People who step on it slip and fly'],
  ['FUNNY', 'tramp', 'TRAMPOLINE', 'place', 'Bounce people onto the roofs'],
  ['FUNNY', 'fan', 'LEAF BLOWER', 'place', 'Blows everything down the street (points at the middle of the screen)'],
  ['FUNNY', 'magnet', 'MAGNET', 'place', 'Sucks up cars, metal and people into one big ball'],
  ['FUNNY', 'blackhole', 'BLACK HOLE', 'place', 'Everything spirals in... then BOOM, it spits it all back out'],
  ['CHAOS', 'meteors', 'METEOR SHOWER', 'now', 'Meteors rain down for 11 seconds'],
  ['CHAOS', 'tornado', 'TORNADO', 'place', 'Tap to start a tornado'],
  ['CHAOS', 'tsunami', 'TSUNAMI', 'now', 'A giant wave floods the street'],
  ['CHAOS', 'lava', 'LAVA', 'place', 'Tap to pour lava. It melts everything'],
  ['CHAOS', 'quake', 'EARTHQUAKE', 'now', 'The whole city shakes'],
  ['CHAOS', 'zombies', 'ZOMBIE BUTTON', 'now', 'Some people turn into zombies and chase the rest'],
  ['CHAOS', 'lightning', 'LIGHTNING', 'place', 'Tap to strike lightning'],
  ['WORLD', 'time', 'DAY / NIGHT', 'now', 'Day, sunset, night'],
  ['WORLD', 'weather', 'WEATHER', 'now', 'Clear, rain, storm (lightning hits random spots)'],
  ['WORLD', 'cleanup', 'CLEAN BLOOD', 'now', 'Wipe the blood and guts, keep everything else'],
  ['WORLD', 'clearall', 'CLEAR ALL', 'now', 'Remove all people, cars and stuff'],
  ['WORLD', 'reset', 'RESET MAP', 'now', 'Rebuild the whole map'],
];
const IT = {}; for (const i of ITEMS) IT[i[1]] = { tab: i[0], id: i[1], label: i[2], kind: i[3], hint: i[4] };
const TABS = ['TOOLS', 'BOOM', 'SPAWN', 'PEOPLE', 'HEROES', 'FUNNY', 'CHAOS', 'WORLD'];
let curTab = 'BOOM';

/* ---------- icons ---------- */
function iconCanvas(id) {
  const c = document.createElement('canvas'); c.width = 120; c.height = 92; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const sprite = (name, f = 0, sc = 1.6) => { const img = IMG[name], s = SPR[name]; if (!img || !s) return; const w = s[0] * sc, h = s[1] * sc; g.drawImage(img, f * s[0], 0, s[0], s[1], 60 - w / 2, 88 - h, w, h); };
  const P = (col, fn) => { g.fillStyle = col; g.beginPath(); fn(); g.fill(); };
  const person = (x, y, s, col = '#f2f1ec') => { g.fillStyle = col; g.beginPath(); g.arc(x, y - 52 * s, 7 * s, 0, TAU); g.fill(); g.fillRect(x - 7 * s, y - 44 * s, 14 * s, 22 * s); g.fillRect(x - 6 * s, y - 22 * s, 5 * s, 22 * s); g.fillRect(x + 1 * s, y - 22 * s, 5 * s, 22 * s); g.fillRect(x - 11 * s, y - 43 * s, 4 * s, 18 * s); g.fillRect(x + 7 * s, y - 43 * s, 4 * s, 18 * s); };
  switch (id) {
    case 'grab': P('#f2f1ec', () => { g.arc(60, 52, 16, 0, TAU); }); g.fillStyle = '#f2f1ec'; for (let i = 0; i < 4; i++) g.fillRect(44 + i * 8, 22, 6, 28); g.fillRect(30, 44, 14, 6); break;
    case 'fire': for (let i = 0; i < 3; i++) { P(['#ff5a1f', '#ff9b1a', '#ffe066'][i], () => { g.moveTo(60, 14 + i * 14); g.quadraticCurveTo(86 - i * 6, 50, 60, 86); g.quadraticCurveTo(34 + i * 6, 50, 60, 14 + i * 14); }); } break;
    case 'freeze': g.strokeStyle = '#a8dcff'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.moveTo(60 + Math.cos(a) * 32, 48 + Math.sin(a) * 32); g.lineTo(60 - Math.cos(a) * 32, 48 - Math.sin(a) * 32); } g.stroke(); break;
    case 'grow': person(38, 86, 0.5); person(76, 86, 1.0); break;
    case 'rocketman': person(52, 86, 0.95); g.fillStyle = '#5b6650'; g.fillRect(64, 30, 12, 34); g.fillStyle = '#ff9b1a'; P('#ff9b1a', () => { g.moveTo(64, 66); g.lineTo(76, 66); g.lineTo(70, 88); }); break;
    case 'follow': g.strokeStyle = '#f2b705'; g.lineWidth = 6; g.strokeRect(30, 24, 60, 44); g.beginPath(); g.arc(60, 46, 10, 0, TAU); g.stroke(); break;
    case 'erase': g.strokeStyle = '#ff4040'; g.lineWidth = 9; g.beginPath(); g.moveTo(36, 22); g.lineTo(84, 70); g.moveTo(84, 22); g.lineTo(36, 70); g.stroke(); break;
    case 'grenade': P('#3f5a2a', () => g.ellipse(60, 54, 20, 25, 0, 0, TAU)); g.fillStyle = '#9a9a92'; g.fillRect(54, 22, 14, 10); g.strokeStyle = '#ccc'; g.lineWidth = 3; g.beginPath(); g.arc(76, 26, 7, 0, TAU); g.stroke(); break;
    case 'dynamite': g.fillStyle = '#c0281f'; for (let i = 0; i < 3; i++) g.fillRect(36 + i * 17, 36, 14, 46); g.fillStyle = '#e8dcc0'; g.fillRect(34, 52, 52, 8); g.strokeStyle = '#d8c59a'; g.lineWidth = 3; g.beginPath(); g.moveTo(60, 36); g.quadraticCurveTo(70, 14, 84, 18); g.stroke(); P('#ffd23a', () => g.arc(84, 18, 4, 0, TAU)); break;
    case 'c4': g.fillStyle = '#7d7a66'; g.fillRect(26, 34, 68, 36); g.fillStyle = '#222'; g.fillRect(48, 40, 24, 18); P('#ff2020', () => g.arc(60, 49, 4, 0, TAU)); break;
    case 'rocket': g.save(); g.translate(60, 48); g.rotate(-0.5); g.fillStyle = '#5b6650'; g.fillRect(-36, -7, 56, 14); P('#a82a22', () => { g.moveTo(20, -7); g.lineTo(36, 0); g.lineTo(20, 7); }); g.fillStyle = '#ff9b1a'; P('#ff9b1a', () => { g.moveTo(-36, -6); g.lineTo(-52, 0); g.lineTo(-36, 6); }); g.restore(); break;
    case 'barrel': g.fillStyle = '#b3221c'; g.fillRect(40, 20, 40, 64); g.fillStyle = '#7d1712'; g.fillRect(40, 38, 40, 5); g.fillRect(40, 62, 40, 5); P('#f2b705', () => { g.moveTo(60, 44); g.lineTo(70, 60); g.lineTo(50, 60); }); break;
    case 'nuke': P('#4b5541', () => g.ellipse(60, 50, 20, 32, 0, 0, TAU)); P('#f2c405', () => g.arc(60, 54, 11, 0, TAU)); g.fillStyle = '#111'; for (let i = 0; i < 3; i++) { const a = i * TAU / 3 - Math.PI / 2; P('#111', () => { g.moveTo(60, 54); g.arc(60, 54, 10, a - 0.5, a + 0.5); }); } break;
    case 'house': g.fillStyle = '#7a5a3c'; g.fillRect(32, 44, 56, 42); P('#5b3a24', () => { g.moveTo(26, 46); g.lineTo(60, 16); g.lineTo(94, 46); }); g.fillStyle = '#9ccbe8'; g.fillRect(40, 54, 12, 12); g.fillStyle = '#4a3020'; g.fillRect(64, 60, 14, 26); break;
    case 'shop': g.fillStyle = '#cfc4ad'; g.fillRect(24, 36, 72, 50); g.fillStyle = '#9ccbe8'; g.fillRect(30, 56, 60, 26); g.fillStyle = '#c1121f'; g.fillRect(24, 44, 72, 10); break;
    case 'apartment': g.fillStyle = '#9b5444'; g.fillRect(34, 10, 52, 78); g.fillStyle = '#9ccbe8'; for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) g.fillRect(39 + x * 16, 15 + y * 14, 10, 8); break;
    case 'tower': g.fillStyle = '#5d6a76'; g.fillRect(42, 4, 36, 84); g.fillStyle = '#8fb8d0'; for (let y = 0; y < 9; y++) g.fillRect(45, 8 + y * 9, 30, 6); break;
    case 'gas': g.fillStyle = '#ddd'; g.fillRect(14, 28, 70, 8); g.fillStyle = '#888'; g.fillRect(20, 36, 5, 50); g.fillRect(72, 36, 5, 50); g.fillStyle = '#c1121f'; g.fillRect(40, 60, 14, 26); g.fillStyle = '#cfc4ad'; g.fillRect(84, 50, 30, 36); break;
    case 'car': case 'bus': case 'truck': { const L = id === 'bus' ? 96 : id === 'truck' ? 88 : 72; g.fillStyle = id === 'bus' ? '#e2a50f' : id === 'truck' ? '#d7d7d2' : '#b3202a'; g.fillRect(60 - L / 2, 46, L, 26); if (id === 'car') { P('#b3202a', () => { g.moveTo(40, 46); g.lineTo(50, 30); g.lineTo(74, 30); g.lineTo(84, 46); }); g.fillStyle = '#9ccbe8'; g.fillRect(52, 34, 20, 10); } if (id === 'bus') { g.fillStyle = '#9ccbe8'; for (let i = 0; i < 5; i++) g.fillRect(18 + i * 17, 50, 12, 10); } g.fillStyle = '#111'; g.beginPath(); g.arc(60 - L / 3, 74, 9, 0, TAU); g.arc(60 + L / 3, 74, 9, 0, TAU); g.fill(); break; }
    case 'crane': g.fillStyle = '#e0a10b'; g.fillRect(30, 10, 8, 78); g.fillRect(30, 10, 70, 6); g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(92, 16); g.lineTo(92, 56); g.stroke(); P('#333', () => g.arc(92, 66, 12, 0, TAU)); break;
    case 'boulder': P('#6b655d', () => { g.moveTo(30, 80); g.lineTo(26, 50); g.lineTo(48, 22); g.lineTo(80, 26); g.lineTo(96, 56); g.lineTo(84, 82); }); break;
    case 'beam': g.save(); g.translate(60, 50); g.rotate(-0.3); g.fillStyle = '#6f7378'; g.fillRect(-48, -6, 96, 12); g.restore(); break;
    case 'crate': g.fillStyle = '#9a6b3c'; g.fillRect(34, 30, 52, 52); g.strokeStyle = '#5e3f20'; g.lineWidth = 5; g.strokeRect(36, 32, 48, 48); g.beginPath(); g.moveTo(36, 32); g.lineTo(84, 80); g.stroke(); break;
    case 'glasspane': g.fillStyle = 'rgba(160,205,230,.7)'; g.fillRect(50, 14, 20, 72); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(52, 14, 5, 72); break;
    case 'wall': g.fillStyle = '#9b5444'; g.fillRect(44, 12, 32, 76); g.strokeStyle = '#6a3a30'; g.lineWidth = 2; for (let y = 16; y < 88; y += 8) { g.beginPath(); g.moveTo(44, y); g.lineTo(76, y); g.stroke(); } break;
    case 'person': person(60, 86, 1); break;
    case 'crowd': for (let i = 0; i < 5; i++) person(24 + i * 18, 86, 0.75 + (i % 2) * 0.15); break;
    case 'giant': person(60, 88, 1.3); break;
    case 'tiny': person(60, 86, 0.45); break;
    case 'zombie': person(60, 86, 1, '#b8c6a6'); g.fillStyle = '#ff2a2a'; g.fillRect(60, 30, 4, 3); g.fillRect(65, 30, 3, 3); break;
    case 'sonic': sprite('s1_stand'); break; case 'shadow': sprite('p_s_stand', 0, 1.6); break; case 'tails': sprite('p_t_stand', 0, 1.8); break; case 'knuckles': sprite('p_k_stand', 0, 1.8); break;
    case 'mario': if (IMG.mario) g.drawImage(IMG.mario, 112, 88, 16, 32, 44, 12, 32, 64 + 12); break;
    case 'monster': P('#2f3a2c', () => { g.moveTo(30, 90); g.bezierCurveTo(20, 40, 50, 8, 80, 20); g.bezierCurveTo(98, 30, 96, 70, 84, 90); }); P('#ffd23a', () => g.ellipse(82, 30, 5, 3, 0, 0, TAU)); g.fillStyle = '#e4dcc2'; for (let i = 0; i < 4; i++) P('#e4dcc2', () => { g.moveTo(74 + i * 5, 40); g.lineTo(76 + i * 5, 46); g.lineTo(78 + i * 5, 40); }); break;
    case 'banana': g.strokeStyle = '#f5d33b'; g.lineWidth = 12; g.beginPath(); g.arc(60, 20, 46, 0.6, 2.5); g.stroke(); break;
    case 'tramp': g.fillStyle = '#2f73c0'; g.fillRect(20, 60, 80, 8); g.fillStyle = '#111'; g.fillRect(24, 54, 72, 7); g.fillStyle = '#999'; for (let i = 0; i < 5; i++) g.fillRect(24 + i * 17, 68, 4, 18); break;
    case 'fan': P('#3a3e44', () => g.arc(54, 42, 26, 0, TAU)); g.fillStyle = '#9aa1a8'; for (let i = 0; i < 4; i++) { g.save(); g.translate(54, 42); g.rotate(i * Math.PI / 2 + 0.3); g.fillRect(-4, 4, 8, 18); g.restore(); } g.fillStyle = '#5c6168'; g.fillRect(50, 66, 8, 22); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(84, 30 + i * 12); g.lineTo(112, 30 + i * 12); g.stroke(); } break;
    case 'magnet': g.strokeStyle = '#c1121f'; g.lineWidth = 16; g.beginPath(); g.arc(60, 44, 22, Math.PI, 0); g.moveTo(38, 44); g.lineTo(38, 74); g.moveTo(82, 44); g.lineTo(82, 74); g.stroke(); g.fillStyle = '#d8dde2'; g.fillRect(30, 70, 16, 14); g.fillRect(74, 70, 16, 14); break;
    case 'blackhole': { const gr = g.createRadialGradient(60, 48, 8, 60, 48, 42); gr.addColorStop(0, '#000'); gr.addColorStop(0.35, '#000'); gr.addColorStop(0.5, '#a06cff'); gr.addColorStop(0.7, '#ff8c3c'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 120, 92); break; }
    case 'meteors': for (let i = 0; i < 3; i++) { const x = 34 + i * 26, y = 30 + i * 18; g.strokeStyle = '#ff9b1a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 20, y - 22); g.lineTo(x, y); g.stroke(); P('#6b3d22', () => g.arc(x, y, 8, 0, TAU)); } break;
    case 'tornado': g.fillStyle = '#8a8378'; for (let i = 0; i < 7; i++) g.fillRect(60 - (32 - i * 4) + Math.sin(i) * 6, 10 + i * 11, (32 - i * 4) * 2, 8); break;
    case 'tsunami': P('#2f6b86', () => { g.moveTo(0, 92); g.lineTo(0, 50); g.bezierCurveTo(30, 10, 80, 0, 100, 30); g.bezierCurveTo(80, 22, 70, 40, 82, 50); g.lineTo(120, 92); }); P('#e8f4f8', () => g.ellipse(94, 32, 10, 6, 0, 0, TAU)); break;
    case 'lava': P('#ff7b00', () => { g.moveTo(0, 92); g.lineTo(0, 66); g.quadraticCurveTo(60, 50, 120, 66); g.lineTo(120, 92); }); P('#ffd23f', () => g.ellipse(50, 70, 20, 5, 0, 0, TAU)); g.fillStyle = '#ff9b1a'; g.fillRect(56, 10, 8, 52); break;
    case 'quake': g.fillStyle = '#7a7064'; g.fillRect(10, 60, 100, 28); g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 60); g.lineTo(40, 72); g.lineTo(54, 64); g.lineTo(70, 82); g.lineTo(84, 70); g.lineTo(102, 88); g.stroke(); break;
    case 'zombies': person(42, 86, 0.9, '#b8c6a6'); person(82, 86, 0.9); break;
    case 'lightning': P('#e8ecff', () => { g.moveTo(66, 4); g.lineTo(40, 50); g.lineTo(58, 50); g.lineTo(46, 90); g.lineTo(82, 38); g.lineTo(62, 38); }); break;
    case 'time': P('#ffe07a', () => g.arc(44, 46, 20, 0, TAU)); P('#2b3550', () => g.arc(84, 46, 20, 0, TAU)); P('#dfe3ee', () => g.arc(90, 40, 16, 0, TAU)); break;
    case 'weather': P('#9aa4b2', () => { g.arc(50, 40, 18, 0, TAU); g.arc(72, 36, 20, 0, TAU); }); g.strokeStyle = '#a8c8ff'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40 + i * 10, 62); g.lineTo(34 + i * 10, 80); g.stroke(); } break;
    case 'cleanup': g.fillStyle = '#9ad0ff'; g.fillRect(40, 30, 40, 50); g.fillStyle = '#7d0a0f'; g.beginPath(); g.arc(46, 80, 8, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(44, 20, 32, 12); break;
    case 'clearall': g.strokeStyle = '#ddd'; g.lineWidth = 6; g.strokeRect(36, 26, 48, 58); g.beginPath(); g.moveTo(30, 26); g.lineTo(90, 26); g.moveTo(52, 18); g.lineTo(68, 18); g.stroke(); break;
    case 'reset': g.strokeStyle = '#f2b705'; g.lineWidth = 7; g.beginPath(); g.arc(60, 48, 26, 0.4, Math.PI * 1.8); g.stroke(); P('#f2b705', () => { g.moveTo(86, 30); g.lineTo(90, 52); g.lineTo(70, 44); }); break;
  }
  return c;
}

/* ---------- HUD build ---------- */
function buildHUD() {
  const tabs = $('tabs'); tabs.innerHTML = '';
  for (const t of TABS) { const b = document.createElement('button'); b.className = 'tab' + (t === curTab ? ' on' : ''); b.textContent = t; b.onclick = () => { curTab = t; $('dock').classList.remove('mini'); buildHUD(); }; tabs.appendChild(b); }
  { const hb = document.createElement('button'); hb.className = 'tab hideBtn'; hb.textContent = $('dock').classList.contains('mini') ? 'SHOW ▲' : 'HIDE ▼'; hb.onclick = () => { $('dock').classList.toggle('mini'); buildHUD(); }; tabs.appendChild(hb); }
  const items = $('items'); items.innerHTML = '';
  for (const i of ITEMS) {
    if (i[0] !== curTab) continue; const id = i[1];
    const d = document.createElement('div'); d.className = 'it' + (TOOLS.cur === id ? ' on' : ''); d.appendChild(iconCanvas(id)); const sp = document.createElement('span'); sp.textContent = itemLabel(id); d.appendChild(sp);
    d.onclick = () => pickItem(id); items.appendChild(d);
  }
  const tr = $('topRight'); tr.innerHTML = '';
  const mk = (txt, on, fn) => { const b = document.createElement('button'); b.className = 'btn' + (on ? ' on' : ''); b.textContent = txt; b.onclick = fn; tr.appendChild(b); };
  mk('SLOW-MO', TIME.slow, () => { TIME.slow = !TIME.slow; sfx('s_ccfx', 0.3, TIME.slow ? 0.6 : 1.4); buildHUD(); });
  mk(TIME.paused ? 'PLAY' : 'PAUSE', TIME.paused, () => { TIME.paused = !TIME.paused; buildHUD(); });
  mk('X-RAY', TOOLS.xray, () => { TOOLS.xray = !TOOLS.xray; buildHUD(); });
  mk('UNDO', false, undo);
  if (CAM.follow) mk('STOP FOLLOW', true, () => { CAM.follow = null; buildHUD(); });
  buildQuick();
}
function itemLabel(id) {
  if (id === 'time') return ENV.night ? 'NIGHT' : ENV.dusk ? 'SUNSET' : 'DAY';
  if (id === 'weather') return ENV.weather === 'clear' ? 'CLEAR' : ENV.weather === 'rain' ? 'RAIN' : 'STORM';
  return IT[id].label;
}
function buildQuick() {
  const q = $('quick'); q.innerHTML = '';
  for (const id of TOOLS.recent) { const d = document.createElement('div'); d.className = 'q'; d.appendChild(iconCanvas(id)); d.onclick = () => { curTab = IT[id].tab; pickItem(id); }; q.appendChild(d); }
}
function pickItem(id) {
  const it = IT[id]; unlockAudio();
  if (it.kind === 'now') { doNow(id); buildHUD(); return; }
  TOOLS.cur = id; showHint(it.hint);
  if (id !== 'grab') { TOOLS.recent = [id, ...TOOLS.recent.filter(x => x !== id)].slice(0, 5); }
  buildHUD();
}
let hintT = 0;
function showHint(t) { $('hint').textContent = t; $('hint').style.opacity = 0.95; hintT = 3.5; }
function doNow(id) {
  switch (id) {
    case 'meteors': startMeteors(); break;
    case 'tsunami': startTsunami(CAM.x > 0); break;
    case 'quake': startQuake(); break;
    case 'zombies': zombieOutbreak(); break;
    case 'time': if (!ENV.night && !ENV.dusk) ENV.dusk = true; else if (ENV.dusk) { ENV.dusk = false; ENV.night = true; } else ENV.night = false; break;
    case 'weather': ENV.weather = ENV.weather === 'clear' ? 'rain' : ENV.weather === 'rain' ? 'storm' : 'clear'; break;
    case 'cleanup': cleanBlood(); break;
    case 'clearall': clearStuff(); break;
    case 'reset': buildMap(SET.map); break;
  }
  showHint(IT[id].hint);
}
function cleanBlood() {
  GDECALS.length = 0; for (const p of PIECES) p.decals = null; for (const o of PROPS) o.decals = null; for (const c of CARS) c.decals = null;
  for (const p of PEOPLE) p.decalMap = {}; for (const o of [...ORGANS]) o.remove();
  for (let i = P.length - 1; i >= 0; i--) if (P[i].type === 'blood') P.splice(i, 1);
  for (const p of [...PEOPLE]) if (p.dead) p.remove();
  sfx('splash', 0.4, 1.3);
}
function clearStuff() {
  for (const p of [...PEOPLE]) p.remove(); for (const o of [...PROPS]) o.remove(); for (const c of [...CARS]) c.remove(); for (const h of [...HEROES]) h.remove(); for (const o of [...ORGANS]) o.remove();
  for (const p of [...PIECES]) if (p.loose) p.remove(); for (const f of FIRES) f.dead = true; FIRES.clear(); C4S.clear(); updDetonate();
  CHAOS.tornados.length = 0; CHAOS.holes.length = 0; CHAOS.waves.length = 0; CHAOS.quake = 0; CHAOS.meteorT = 0; if (LAVA) LAVA.fill(0);
  if (GRAB.joint) releaseGrab();
}
function undo() {
  while (UNDO.length) { const o = UNDO.pop(); if (o && !o.dead && !o.removed) { if (o.remove) o.remove(); sfx('hit', 0.3, 1.5); return; } }
}

/* ---------- doing things in the world ---------- */
function freeSpot(x, w) {
  for (let k = 0; k < 60; k++) { for (const s of [1, -1]) { const x0 = x - w / 2 + s * k * 2; let ok = x0 > WORLD_L + 4 && x0 + w < WORLD_R - 4; if (ok) for (const B of BUILDINGS) { if (B.pieces.length === 0) continue; if (x0 < B.x1 + 2 && x0 + w > B.x0 - 2) { ok = false; break; } } if (ok) return x0; } }
  return null;
}
function placeBuilding(type, x) {
  const T = BTYPES[type]; const bays = type === 'gas' ? 0 : rndi(T.bays[0], T.bays[1]); const w = type === 'gas' ? 22 : bays * T.bw;
  const x0 = freeSpot(x, w); if (x0 === null) { showHint('No room here. Clear some space first'); return; }
  const B = type === 'gas' ? makeGasStation(x0) : makeBuilding(type, x0, { bays });
  B.remove = () => { B.removed = true; for (const p of B.pieces) p.remove(); B.pieces = []; for (const bay of B.bays) bay.broken = true; };
  UNDO.push(B); sfx('rock', 0.8, 0.7, x, 5); dustBurst(B.cx, 1, w, 2, MAT.concrete, 2);
  for (const bay of B.bays) if (bay.f > 0 && Math.random() < 0.25) { const p = spawnPerson((bay.x0 + bay.x1) / 2, bay.y0 + 0.08); if (p) UNDO.push(p); }
}
function useTool(id, x, y) {
  unlockAudio();
  const gy = groundYAt(x, y + 0.5);
  const dropY = Math.max(y, gy + 0.3);
  let made = null;
  switch (id) {
    case 'fire': igniteAt(x, y, 22); break;
    case 'freeze': { const b = bodyAt(x, y, 0.5); if (!b) break; const u = udata(b); if (u.t === 'part') u.o.setFrozen(!u.o.frozen); else if (u.t !== 'ground') { if (b.isStatic() && u.frozen) { b.setType('dynamic'); u.frozen = false; b.setAwake(true); } else if (!b.isStatic()) { b.setType('static'); u.frozen = true; } sfx('glass', 0.4, 1.6, x, y); } break; }
    case 'grow': { const b = bodyAt(x, y, 0.6); if (!b) break; const u = udata(b); if (u.t === 'part' || u.t === 'hero') { const o = u.o; if (o.kind === 'monster') break; const ns = o.s < 0.9 ? 1 : o.s > 1.5 ? 0.35 : 3.2; if (o.resize(ns)) { sfx('m_power-up-consume', 0.8, ns > 1 ? 0.7 : ns < 1 ? 1.6 : 1, x, y); sfx('m_pipe', 0.5, 1, x, y); } } break; }
    case 'rocketman': { const b = bodyAt(x, y, 0.6); if (!b) break; const u = udata(b); if (u.t === 'part' && !u.o.rocket && u.o.parts.chest) { u.o.rocket = { t: 2.8 }; u.o.goLimp(5, true); u.o.scream(1, true); sfx('s_boost', 0.8, 0.7, x, y); } break; }
    case 'follow': { const b = bodyAt(x, y, 0.6); if (b && udata(b).t !== 'piece') { const u = udata(b); CAM.follow = u.t === 'part' ? (u.o.parts.chest || b) : b; } else CAM.follow = null; buildHUD(); break; }
    case 'erase': { const b = bodyAt(x, y, 0.4); if (!b) break; const u = udata(b); if (u.o && u.o.remove) { if (u.t === 'piece' && u.o.build) u.o.build.dirty = true; u.o.remove(); sfx('hit', 0.4, 1.4, x, y); } break; }
    case 'grenade': case 'dynamite': case 'c4': case 'barrel': made = spawnProp(id, x, id === 'c4' ? y : dropY); break;
    case 'rocket': case 'nuke': made = spawnProp(id, x, y); break;
    case 'house': case 'shop': case 'apartment': case 'tower': case 'gas': placeBuilding(id, x); break;
    case 'car': case 'bus': case 'truck': made = spawnCar(id, x); break;
    case 'crane': case 'boulder': case 'beam': case 'crate': case 'glasspane': case 'wall': case 'banana': case 'tramp': case 'fan': case 'magnet': made = spawnProp(id, x, dropY); break;
    case 'person': made = spawnPerson(x, dropY); break;
    case 'crowd': for (let i = 0; i < 8; i++) { const p = spawnPerson(x + (i - 3.5) * 0.9, dropY + (i % 2) * 0.1); if (p) UNDO.push(p); } break;
    case 'giant': made = spawnPerson(x, dropY, 3.2); break;
    case 'tiny': made = spawnPerson(x, dropY, 0.35); break;
    case 'zombie': { const p = spawnPerson(x, dropY); if (p) { p.turnZombie(); made = p; } break; }
    case 'sonic': case 'shadow': case 'tails': case 'knuckles': case 'mario': made = spawnHero(id, x, dropY); break;
    case 'monster': spawnMonster(x); break;
    case 'blackhole': startHole(x, y); break;
    case 'tornado': startTornado(x); break;
    case 'lava': startLava(x, y); break;
    case 'lightning': lightningStrike(x); break;
  }
  if (made && made instanceof Person) UNDO.push(made);
}

/* ---------- touch / mouse ---------- */
const PTR = new Map(); let gesture = null;
function grabAt(x, y) {
  let b = bodyAt(x, y, Math.max(0.25, 18 / CAM.z));
  if (!b) return false;
  const u = udata(b);
  if (u.t === 'ground') return false;
  if (b.isStatic()) {
    if (u.t === 'piece') { u.o.loosen(); } else if (u.frozen) return false; else return false;
  }
  if (u.t === 'hero' && u.o.kind === 'monster') return false;
  if (u.t === 'prop' && u.o.kind === 'crane') { b = u.o.ball; if (!b) return false; }
  let mass = bodyMass(b); if (u.t === 'part') mass = u.o.M; if (u.t === 'car') mass = bodyMass(u.o.body) * 1.6;
  GRAB.body = b; GRAB.local = b.getLocalPoint(V(x, y)); GRAB.target = V(x, y); GRAB.thing = u;
  GRAB.joint = world.createJoint(pl.MouseJoint({ maxForce: mass * 420, frequencyHz: 4, dampingRatio: 0.7 }, groundBody, b, V(x, y)));
  b.setAwake(true);
  if (u.t === 'part' && !u.o.dead) { u.o.state = 'held'; u.o.ctl = 0; u.o.setLegFric(0.8); u.o.scream(1, true); }
  GRAB.t0 = TIME.t; GRAB.moved = 0;
  return true;
}
function moveGrab(x, y) { if (!GRAB.joint) return; GRAB.moved += Math.hypot(x - GRAB.target.x, y - GRAB.target.y); GRAB.target = V(x, y); GRAB.joint.setTarget(GRAB.target); }
function releaseGrab() {
  if (!GRAB.joint) return;
  try { world.destroyJoint(GRAB.joint); } catch (e) { }
  const u = GRAB.thing, b = GRAB.body;
  if (u && u.t === 'part' && !u.o.dead) u.o.goLimp(rnd(2, 3.5), true);
  // quick tap on a hero = his move
  if (u && u.t === 'hero' && GRAB.moved < 0.3 && TIME.t - GRAB.t0 < 0.35) heroTap(u.o);
  const v = b.getLinearVelocity(); const sp = Math.hypot(v.x, v.y); if (sp > 55) b.setLinearVelocity(V(v.x / sp * 55, v.y / sp * 55));
  GRAB.joint = null; GRAB.body = null; GRAB.thing = null;
}
function heroTap(h) {
  if (h.kind === 'sonic') { h.state = 'wait'; h.stateT = 2.6; h.anim = 0; }
  else if (h.kind === 'shadow' && h.state !== 'cc') h.chaosControl();
  else if (h.kind === 'tails' && h.carry) h.drop();
  else if (h.kind === 'mario') { h.state = 'pound'; h.stateT = 0.9; h.body.setLinearVelocity(V(0, 16)); }
  else if (h.kind === 'knuckles') { h.goal = null; h.dir *= -1; }
}
function onDown(e) {
  unlockAudio();
  cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
  PTR.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), btn: e.button });
  if (PTR.size === 2) { if (GRAB.joint) releaseGrab(); gesture = pinchStart(); return; }
  if (PTR.size > 2) return;
  const [wx, wy] = s2w(e.clientX, e.clientY);
  if (e.button === 2 || e.button === 1) { gesture = { pan: true }; return; }
  if (TOOLS.cur === 'grab') { if (grabAt(wx, wy)) gesture = { grab: true }; else gesture = { pan: true }; }
  else gesture = { tap: true };
}
function onMove(e) {
  const p = PTR.get(e.pointerId); if (!p) { if (!IS_TOUCH) { const [wx, wy] = s2w(e.clientX, e.clientY); MOUSE.x = wx; MOUSE.y = wy; } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (PTR.size >= 2 && gesture && gesture.pinch) { pinchMove(); return; }
  if (!gesture) return;
  if (gesture.grab) { const [wx, wy] = s2w(e.clientX, e.clientY); moveGrab(wx, wy); }
  else if (gesture.pan || (gesture.tap && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 14)) { gesture.tap = false; gesture.pan = true; CAM.x -= dx / CAM.z; CAM.y += dy / CAM.z; CAM.follow = null; }
}
function onUp(e) {
  const p = PTR.get(e.pointerId); PTR.delete(e.pointerId);
  if (gesture && gesture.pinch) { if (PTR.size < 2) gesture = PTR.size === 1 ? { pan: true } : null; return; }
  if (!gesture) return;
  if (gesture.grab) releaseGrab();
  else if (gesture.tap && p) { const [wx, wy] = s2w(p.x, p.y); useTool(TOOLS.cur, wx, wy); }
  if (PTR.size === 0) gesture = null;
}
function pinchStart() { const [a, b] = [...PTR.values()]; return { pinch: true, d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, z: CAM.z }; }
function pinchMove() {
  const [a, b] = [...PTR.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  const [wx, wy] = s2w(gesture.cx, gesture.cy);
  CAM.z = clamp(gesture.z * d / gesture.d, 2.5, 80);
  const [nx, ny] = s2w(cx, cy); CAM.x += wx - nx; CAM.y += wy - ny; gesture.cx = cx; gesture.cy = cy; gesture.z = CAM.z; gesture.d = d;
  CAM.follow = null;
}
const MOUSE = { x: 0, y: 0 };
function onWheel(e) { e.preventDefault(); const [wx, wy] = s2w(e.clientX, e.clientY); CAM.z = clamp(CAM.z * Math.pow(1.0015, -e.deltaY), 2.5, 80); const [nx, ny] = s2w(e.clientX, e.clientY); CAM.x += wx - nx; CAM.y += wy - ny; }
function hookInput() {
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('wheel', onWheel, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
  $('detonate').onclick = detonateAll;
  addEventListener('keydown', e => { if (e.key === ' ') { TIME.paused = !TIME.paused; buildHUD(); } if (e.key === 'z' && (e.ctrlKey || e.metaKey)) undo(); });
}

/* ---------- menus ---------- */
function showScreen(id) { for (const s of ['title', 'mapScreen', 'settings', 'pause']) $(s).classList.toggle('hide', s !== id); $('hud').classList.toggle('hide', !!id); GAME.menu = id; }
let setReturn = 'title';
function buildSettings() {
  const r = $('setRows'); r.innerHTML = '';
  const row = (label, el) => { const d = document.createElement('div'); d.className = 'row'; const s = document.createElement('span'); s.textContent = label; d.appendChild(s); d.appendChild(el); r.appendChild(d); };
  const vol = document.createElement('input'); vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = SET.vol; vol.oninput = () => { SET.vol = +vol.value; if (AU.master) AU.master.gain.value = SET.vol; saveSet(); }; row('Sound', vol);
  const seg = (label, key, opts) => { const d = document.createElement('div'); d.className = 'seg'; for (const [v, t] of opts) { const b = document.createElement('button'); b.className = 'btn' + (SET[key] === v ? ' on' : ''); b.textContent = t; b.onclick = () => { SET[key] = v; saveSet(); applyQuality(); buildSettings(); }; d.appendChild(b); } row(label, d); };
  seg('Graphics', 'quality', [['auto', 'AUTO'], ['high', 'HIGH'], ['low', 'SMOOTH']]);
  seg('Screen shake', 'shake', [[true, 'ON'], [false, 'OFF']]);
  seg('Show FPS', 'fps', [[true, 'ON'], [false, 'OFF']]);
}
function buildMaps() {
  const m = $('maps'); m.innerHTML = '';
  for (const [id, M] of Object.entries(MAPS)) {
    const d = document.createElement('div'); d.className = 'map' + (SET.map === id ? ' on' : '');
    const c = document.createElement('canvas'); c.width = 272; c.height = 140; const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 140); sky.addColorStop(0, id === 'downtown' ? '#22264f' : '#3f78c4'); sky.addColorStop(1, id === 'downtown' ? '#ee8b4c' : '#d5e7f2'); g.fillStyle = sky; g.fillRect(0, 0, 272, 140);
    g.fillStyle = '#3b3a36'; g.fillRect(0, 118, 272, 22);
    if (id !== 'lot') { let x = 6; let k = 0; while (x < 260) { const hh = id === 'downtown' ? 50 + ((k * 37) % 60) : 20 + ((k * 23) % 50); g.fillStyle = ['#9b5444', '#5d6a76', '#cfc4ad', '#7a5a3c'][k % 4]; g.fillRect(x, 118 - hh, 26, hh); x += 32; k++; } }
    else { g.fillStyle = '#9a6b3c'; g.fillRect(60, 104, 14, 14); g.fillRect(150, 108, 10, 10); g.fillStyle = '#b3221c'; g.fillRect(200, 100, 10, 18); }
    d.appendChild(c); const s = document.createElement('div'); s.textContent = M.name; d.appendChild(s);
    d.onclick = () => { SET.map = id; saveSet(); buildMaps(); }; m.appendChild(d);
  }
}
function hookMenus() {
  $('playBtn').onclick = () => { unlockAudio(); startGame(); };
  $('mapBtn').onclick = () => { unlockAudio(); buildMaps(); showScreen('mapScreen'); };
  $('setBtn').onclick = () => { unlockAudio(); setReturn = 'title'; buildSettings(); showScreen('settings'); };
  $('mapPlay').onclick = () => startGame();
  $('mapBack').onclick = () => showScreen('title');
  $('setBack').onclick = () => showScreen(setReturn);
  $('menuBtn').onclick = () => { TIME.wasPaused = TIME.paused; TIME.paused = true; showScreen('pause'); };
  $('resumeBtn').onclick = () => { TIME.paused = !!TIME.wasPaused; showScreen(null); buildHUD(); };
  $('resetBtn').onclick = () => { buildMap(SET.map); TIME.paused = false; showScreen(null); buildHUD(); };
  $('clearBtn').onclick = () => { clearStuff(); TIME.paused = false; showScreen(null); buildHUD(); };
  $('pSetBtn').onclick = () => { setReturn = 'pause'; buildSettings(); showScreen('settings'); };
  $('quitBtn').onclick = () => { TIME.paused = false; goTitle(); };
}
