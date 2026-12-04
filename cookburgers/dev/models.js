// ================= COOK BURGERS: 3D models (all made in code) =================
let _seed = 11; const rnd = () => (_seed = (_seed*16807) % 2147483647) / 2147483647;
const rr = (a,b) => a + Math.random()*(b-a);
const GM = (() => { const t = new THREE.DataTexture(new Uint8Array([95,175,255]),3,1,THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const OLM = new THREE.MeshBasicMaterial({color:0x1a0b2b, side:THREE.BackSide});
const _mc = {};
function tm(c, o={}){ const k = c + JSON.stringify(o); if (!o.map && !o.nocache && _mc[k]) return _mc[k]; const m = new THREE.MeshToonMaterial(Object.assign({color:c, gradientMap:GM}, o)); delete m.nocache; if (!o.map) _mc[k] = m; return m; }
function ms(g, m, ol=1.06){ const me = new THREE.Mesh(g, m); if (ol){ const o = new THREE.Mesh(g, OLM); o.scale.setScalar(ol); o.userData.ol = 1; me.add(o); } return me; }
function canvasTex(w, h, fn){ const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const hex = c => '#' + c.toString(16).padStart(6, '0');
const SOFT = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.45,'rgba(255,255,255,.55)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,64,64); });
const STARTEX = canvasTex(64, 64, (x) => { x.fillStyle = '#fff'; x.beginPath(); for (let i=0;i<10;i++){ const a = i/10*Math.PI*2 - Math.PI/2, r = i%2 ? 12 : 30; x.lineTo(32+Math.cos(a)*r, 32+Math.sin(a)*r); } x.fill(); });
const FLAKE = canvasTex(64, 64, (q) => { q.strokeStyle = '#fff'; q.lineWidth = 5; q.lineCap = 'round'; for (let i=0;i<3;i++){ q.save(); q.translate(32,32); q.rotate(i*Math.PI/3); q.beginPath(); q.moveTo(0,-26); q.lineTo(0,26); q.moveTo(-8,-18); q.lineTo(0,-10); q.lineTo(8,-18); q.moveTo(-8,18); q.lineTo(0,10); q.lineTo(8,18); q.stroke(); q.restore(); } });
// bun textures
const _bt = {};
function bunTex(kind){
  if (_bt[kind]) return _bt[kind];
  let t;
  if (kind === 'galaxy') t = canvasTex(256, 256, (x,w,h) => { const g = x.createLinearGradient(0,0,w,h); g.addColorStop(0,'#1a0a4a'); g.addColorStop(.5,'#5a1a8a'); g.addColorStop(1,'#0a1a5a'); x.fillStyle = g; x.fillRect(0,0,w,h); for (let i=0;i<120;i++){ x.fillStyle = `rgba(255,255,255,${Math.random()})`; x.fillRect(Math.random()*w, Math.random()*h, 2, 2); } for (let i=0;i<5;i++){ const gg = x.createRadialGradient(Math.random()*w, Math.random()*h, 0, 128, 128, 90); gg.addColorStop(0,'rgba(255,120,240,.35)'); gg.addColorStop(1,'rgba(255,120,240,0)'); x.fillStyle = gg; x.fillRect(0,0,w,h); } });
  else if (kind === 'rainbow') t = canvasTex(256, 64, (x,w,h) => { ['#ff4a4a','#ffa03a','#ffe23b','#5aff6a','#3ad6ff','#7a5aff','#ff5ad6'].forEach((c,i,a) => { x.fillStyle = c; x.fillRect(i*w/a.length, 0, w/a.length+1, h); }); });
  else if (kind === 'web') t = canvasTex(256, 256, (x,w,h) => { x.fillStyle = '#d81a2a'; x.fillRect(0,0,w,h); x.strokeStyle = '#140608'; x.lineWidth = 4; for (let i=0;i<12;i++){ x.beginPath(); x.moveTo(i*w/12, 0); x.lineTo(i*w/12, h*.8); x.stroke(); } for (let k=0;k<6;k++){ const y = 8 + k*k*5.5; x.beginPath(); for (let i=0;i<=12;i++){ const px = i*w/12; if (i) x.quadraticCurveTo(px - w/24, y + 6 + k, px, y); else x.moveTo(px, y); } x.stroke(); } });
  else if (kind === 'checker') t = canvasTex(128, 128, (x,w,h) => { for (let i=0;i<4;i++) for (let j=0;j<4;j++){ x.fillStyle = (i+j)%2 ? '#1a1a1a' : '#2a8a6a'; x.fillRect(i*32, j*32, 32, 32); } });
  else { const c = kind; t = canvasTex(256, 256, (x,w,h) => { const col = new THREE.Color(c); const d = col.clone().multiplyScalar(.78), l = col.clone().lerp(new THREE.Color(1,1,1), .35); const g = x.createLinearGradient(0,0,0,h); g.addColorStop(0, '#'+d.getHexString()); g.addColorStop(.6, '#'+col.getHexString()); g.addColorStop(1, '#'+l.getHexString()); x.fillStyle = g; x.fillRect(0,0,w,h); for (let i=0;i<500;i++){ x.fillStyle = `rgba(${Math.random()<.5?'60,30,10':'255,240,210'},${Math.random()*.12})`; x.beginPath(); x.arc(Math.random()*w, Math.random()*h, Math.random()*3+1, 0, 7); x.fill(); } }); }
  _bt[kind] = t; return t;
}
const lathe = (pts, seg=32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const G = {}; // shared geometries
G.botBun = lathe([[0,0],[.5,0],[.62,.04],[.66,.12],[.65,.2],[0,.2]]);
G.topBun = lathe([[0,0],[.56,0],[.66,.02],[.68,.08],[.62,.18],[.48,.3],[.25,.38],[0,.4]]);
G.topBunTall = lathe([[0,0],[.56,0],[.66,.03],[.66,.18],[.56,.38],[.36,.52],[0,.58]]);
G.patty = lathe([[0,0],[.64,0],[.71,.04],[.73,.1],[.71,.16],[.64,.2],[0,.2]]);
G.cheese = (() => { const g = new THREE.BoxGeometry(1.22,.07,1.22,16,1,16); const p = g.attributes.position;
  for (let i=0;i<p.count;i++){ const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > .55){ const k = r - .55; p.setY(i, p.getY(i) - k*k*2.4 - k*.25); } } g.computeVertexNormals(); return g; })();
G.cheeseOL = (() => { const g = G.cheese.clone(); const p = g.attributes.position, n = g.attributes.normal; for (let i=0;i<p.count;i++) p.setXYZ(i, p.getX(i) + n.getX(i)*.022, p.getY(i) + n.getY(i)*.022, p.getZ(i) + n.getZ(i)*.022); return g; })();
const PATTY_TEX = canvasTex(256, 256, (x,w,h) => { x.fillStyle = '#6a341c'; x.fillRect(0,0,w,h); for (let i=0;i<900;i++){ const r = Math.random(); x.fillStyle = r < .45 ? 'rgba(40,16,6,.55)' : r < .8 ? 'rgba(140,76,40,.45)' : 'rgba(200,120,70,.35)'; x.beginPath(); x.arc(Math.random()*w, Math.random()*h, 1 + Math.random()*3.5, 0, 7); x.fill(); } });
G.lettuce = (() => { const g = new THREE.RingGeometry(.2,.8,48,2); g.rotateX(-Math.PI/2); const p = g.attributes.position; for (let i=0;i<p.count;i++){ const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x,z), a = Math.atan2(z,x); p.setY(i, Math.sin(a*13)*.05*(r-.2)/.6 - (r-.2)*.12); } g.computeVertexNormals(); return g; })();
G.disc = r => new THREE.CylinderGeometry(r, r, .06, 20);
G.seed = new THREE.SphereGeometry(.03, 6, 4);
G.sph = new THREE.SphereGeometry(1, 16, 12);
G.cone = new THREE.ConeGeometry(1, 1, 12);
G.box = new THREE.BoxGeometry(1,1,1);
G.tor = new THREE.TorusGeometry(.5, .14, 8, 20);

// ---------- layers ----------
const LAYH = {P:.2, C:.04, L:.07, T:.07, O:.08, K:.05, B:.06, E:.1, S:.04, H:.22, F:.18, M:.12, V:.2, N:.12, Z:.06, W:.32};
function addLayer(g, ch, y, look, blocky){
  const pat = blocky ? new THREE.BoxGeometry(1.4,.2,1.4) : G.patty;
  switch (ch){
    case 'P': { const m = ms(pat, tm(0xffffff, {map:PATTY_TEX})); m.position.y = y; g.add(m); for (let i=0;i<8;i++){ const s = new THREE.Mesh(G.box, tm(0x3a1a0a)); s.scale.set(.12,.02,.04); const a = i/8*6.28; s.position.set(Math.cos(a)*.5, y+.2, Math.sin(a)*.5); s.rotation.y = -a; g.add(s); } break; }
    case 'V': { const m = ms(pat, tm(0x6a9a3a)); m.position.y = y; g.add(m); break; }
    case 'H': { const m = ms(lathe([[0,0],[.7,0],[.78,.06],[.76,.16],[.66,.22],[0,.22]]), tm(0xd8902a)); m.position.y = y; m.scale.set(1.05,1,.85); g.add(m); for (let i=0;i<10;i++){ const b = new THREE.Mesh(G.sph, tm(0xb8701a)); b.scale.setScalar(.07); const a = rnd()*6.28; b.position.set(Math.cos(a)*.7, y+.12, Math.sin(a)*.6); g.add(b); } break; }
    case 'F': { const m = ms(lathe([[0,0],[.72,0],[.76,.08],[.7,.18],[0,.18]]), tm(0xe8b070)); m.position.y = y; m.scale.set(1.15,1,.8); g.add(m); break; }
    case 'C': { const m = ms(blocky ? new THREE.BoxGeometry(1.5,.05,1.5) : G.cheese, tm(look.cheese || 0xffc21f), blocky ? 1.03 : 0); if (!blocky){ const o = new THREE.Mesh(G.cheeseOL, OLM); o.userData.ol = 1; m.add(o); } m.position.y = y + .02; m.rotation.y = .5 + rnd(); g.add(m); break; }
    case 'L': { const m = new THREE.Mesh(G.lettuce, tm(0x5ac83a, {side:THREE.DoubleSide})); m.position.y = y + .05; m.rotation.y = rnd()*6; g.add(m); break; }
    case 'T': for (const a of [0, 2.1, 4.2]){ const m = ms(G.disc(.3), tm(0xe8302a), 1.08); m.position.set(Math.cos(a+.3)*.28, y+.03, Math.sin(a+.3)*.28); g.add(m); } break;
    case 'O': for (const a of [0, 1.6, 3.2, 4.8]){ const m = new THREE.Mesh(G.tor, tm(0xf0e6f8)); m.scale.set(.45,.45,.3); m.rotation.x = Math.PI/2; m.position.set(Math.cos(a)*.36, y+.04, Math.sin(a)*.36); g.add(m); } break;
    case 'K': for (let i=0;i<5;i++){ const a = i/5*6.28; const m = ms(G.disc(.15), tm(0x6a9a2a), 1.1); m.position.set(Math.cos(a)*.42, y+.03, Math.sin(a)*.42); g.add(m); } break;
    case 'B': for (const z of [-.25, .1, .4]){ const sg = new THREE.PlaneGeometry(1.5,.18,16,1); const p = sg.attributes.position; for (let i=0;i<p.count;i++) p.setZ(i, Math.sin(p.getX(i)*9)*.04); sg.computeVertexNormals(); sg.rotateX(-Math.PI/2); const m = new THREE.Mesh(sg, tm(0xc84a3a, {side:THREE.DoubleSide})); m.position.set(0, y+.03, z); m.rotation.y = .2; g.add(m); } break;
    case 'E': { const w = ms(new THREE.CylinderGeometry(.62,.66,.06,24), tm(0xffffff)); w.position.y = y+.03; w.scale.z = .9; g.add(w); const yk = ms(G.sph, tm(0xffb81f)); yk.scale.set(.22,.1,.22); yk.position.y = y+.08; g.add(yk); break; }
    case 'S': { const m = new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,.04,24), tm(look.sauce || 0xd81a1a)); m.position.y = y+.02; g.add(m); break; }
    case 'M': for (let i=0;i<6;i++){ const a = i/6*6.28; const m = ms(new THREE.SphereGeometry(.16,10,6,0,6.3,0,1.6), tm(0xc8a080)); m.scale.y = .6; m.position.set(Math.cos(a)*.38, y, Math.sin(a)*.38); g.add(m); } break;
    case 'N': for (let i=0;i<7;i++){ const m = new THREE.Mesh(new THREE.TorusGeometry(.5-i*.05,.03,6,24), tm(0xf0d070)); m.rotation.x = Math.PI/2 + rr(-.2,.2); m.position.y = y+.05; m.rotation.z = rnd(); g.add(m); } break;
    case 'Z': { const m = ms(new THREE.CylinderGeometry(.68,.68,.05,24), tm(0xffd060)); m.position.y = y+.02; g.add(m); for (let i=0;i<5;i++){ const p = ms(G.disc(.12), tm(0xc8261a), 1.1); const a = i*1.25; p.position.set(Math.cos(a)*.38, y+.05, Math.sin(a)*.38); g.add(p); } break; }
    case 'W': { const m = ms(G.sph, tm(0xffc0e0)); m.scale.set(.6,.3,.6); m.position.y = y+.16; g.add(m); break; }
  }
}
// ---------- decorations ----------
function sprite(map, color, add, op=1){ return new THREE.Sprite(new THREE.SpriteMaterial({map, color, transparent:true, opacity:op, depthWrite:false, blending:add ? THREE.AdditiveBlending : THREE.NormalBlending})); }
const DEC = {
  rings(g,c){ for (let i=0;i<3;i++){ const m = ms(G.tor, tm(0xe8a040)); m.scale.setScalar(.5); m.position.set(.75, c.mid - .1 + i*.12, 0); m.rotation.set(Math.PI/2, 0, .3*i); g.add(m); } },
  drip(g,c,l){ const col = l.sauce || 0xd81a1a; for (let i=0;i<7;i++){ const a = i/7*6.28 + .3; const d = ms(new THREE.CapsuleGeometry(.05, .12+rnd()*.15, 4, 8), tm(col), 1.12); d.position.set(Math.cos(a)*.66, c.top - .08, Math.sin(a)*.66); g.add(d); } },
  drip2(g,c,l){ DEC.drip(g, {top:c.mid+.1}, l); },
  pickles(g,c){ for (let i=0;i<6;i++){ const a = i/6*6.28; const p = ms(new THREE.CapsuleGeometry(.09,.3,4,8), tm(0x5a8a2a)); p.position.set(Math.cos(a)*.7, c.mid, Math.sin(a)*.7); p.rotation.z = Math.PI/2 + .3; p.rotation.y = -a; g.add(p); } },
  hotdog(g,c){ const s = ms(new THREE.CapsuleGeometry(.12,.9,6,10), tm(0xb0503a)); s.rotation.z = Math.PI/2; s.position.y = c.peak + .1; g.add(s); const k = new THREE.Mesh(new THREE.TorusGeometry(.3,.025,6,20,Math.PI*2), tm(0xffd21f)); k.rotation.x = Math.PI/2; k.scale.set(1.2,.3,1); k.position.y = c.peak+.22; g.add(k); },
  pepperoni(g,c){ for (let i=0;i<6;i++){ const a = i/6*6.28; const p = ms(G.disc(.11), tm(0xb81a1a), 1.1); p.position.set(Math.cos(a)*.35, c.peak - .08 - .05*Math.abs(Math.cos(a)), Math.sin(a)*.35); p.rotation.set(Math.sin(a)*.5, 0, -Math.cos(a)*.5); g.add(p); } },
  meatball(g,c){ for (let i=0;i<3;i++){ const m = ms(G.sph, tm(0x6a2a1a)); m.scale.setScalar(.15); m.position.set(Math.cos(i*2.1)*.3, c.peak+.05, Math.sin(i*2.1)*.3); g.add(m); } },
  sprinkles(g,c){ const cols = [0xff4a4a,0x3ad6ff,0xffe23b,0x5aff6a,0xffffff]; for (let i=0;i<26;i++){ const a = rnd()*6.28, r = Math.sqrt(rnd())*.5; const s = new THREE.Mesh(G.box, tm(cols[i%5])); s.scale.set(.1,.025,.025); s.position.set(Math.cos(a)*r, c.peak - r*r*.6 + .01, Math.sin(a)*r); s.rotation.y = rnd()*3; g.add(s); } },
  syrup(g,c){ const s = new THREE.Mesh(new THREE.CylinderGeometry(.5,.55,.03,24), tm(0x8a4a10, {transparent:true, opacity:.85})); s.position.y = c.peak+.01; g.add(s); const b = ms(G.box, tm(0xfff2a0)); b.scale.set(.2,.08,.2); b.position.y = c.peak+.06; g.add(b); DEC.drip(g, c, {sauce:0x8a4a10}); },
  tacoshell(g,c){ const sh = ms(new THREE.CylinderGeometry(.8,.8,.15,24,1,true,0,Math.PI), tm(0xf0c050, {side:THREE.DoubleSide})); sh.rotation.z = Math.PI/2; sh.position.y = c.mid; g.add(sh); },
  lollipop(g,c){ const st = ms(new THREE.CylinderGeometry(.025,.025,.6,6), tm(0xffffff)); st.position.y = c.peak+.25; g.add(st); const p = ms(new THREE.CylinderGeometry(.2,.2,.06,20), tm(0xff3a8a)); p.rotation.x = Math.PI/2; p.position.y = c.peak+.6; g.add(p); },
  nori(g,c){ const n = new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,.25,24,1,true), tm(0x1a3a2a, {side:THREE.DoubleSide})); n.position.y = c.mid; g.add(n); },
  shell(g,c){ const s = ms(new THREE.SphereGeometry(.2,10,6,0,Math.PI), tm(0xffb0c0)); s.position.set(.2, c.peak+.02, 0); s.rotation.x = -Math.PI/2; g.add(s); },
  bubbles(g,c){ for (let i=0;i<5;i++){ const b = sprite(SOFT, 0xbff0ff, 0, .7); b.scale.setScalar(.15); b.userData.o = i; g.add(b); c.anim.push(t => { const u = (t*.4 + i*.2)%1; b.position.set(Math.cos(i*2)*.4, c.peak + u, Math.sin(i*2)*.4); b.material.opacity = 1-u; }); } },
  peppers(g,c){ for (let i=0;i<3;i++){ const p = ms(new THREE.ConeGeometry(.08,.4,8), tm(0xff2a1a)); p.position.set(-.3+i*.3, c.peak+.05, 0); p.rotation.z = 1.2 + i*.3; g.add(p); } },
  icecubes(g,c){ for (let i=0;i<4;i++){ const m = ms(G.box, tm(0xd8f6ff, {transparent:true, opacity:.85})); m.scale.setScalar(.2); m.position.set(Math.cos(i*1.6)*.3, c.peak + .03, Math.sin(i*1.6)*.3); m.rotation.set(rnd(), rnd(), rnd()); g.add(m); } },
  leaves(g,c){ for (let i=0;i<5;i++){ const l = ms(new THREE.SphereGeometry(.25,8,6), tm(0x3a9a2a)); l.scale.set(1,.15,.4); const a = i*1.25; l.position.set(Math.cos(a)*.5, c.peak - .05, Math.sin(a)*.5); l.rotation.y = -a; l.rotation.z = .5; g.add(l); } },
  cactus(g,c){ const k = ms(new THREE.CapsuleGeometry(.08,.35,4,8), tm(0x3a9a4a)); k.position.y = c.peak+.2; g.add(k); const a = ms(new THREE.CapsuleGeometry(.05,.15,4,8), tm(0x3a9a4a)); a.position.set(.12, c.peak+.25, 0); a.rotation.z = -.8; g.add(a); },
  web(g,c){ for (let i=0;i<3;i++){ const s = new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,.9,4), tm(0xffffff)); s.position.set(.75, c.mid - .1 + i*.05, 0); s.rotation.z = .3 - i*.3; s.rotation.x = 1; g.add(s); } },
  ninjaband(g,c){ const b = ms(new THREE.CylinderGeometry(.665,.665,.1,32,1,true), tm(0xd8261a), 1.03); b.position.y = c.topY + .12; g.add(b); for (const s of [-1,1]){ const t = ms(G.box, tm(0xd8261a)); t.scale.set(.06,.35,.04); t.position.set(s*.08, c.topY+.0, -.7); t.rotation.z = s*.4; g.add(t); } },
  stars4(g,c){ for (let i=0;i<2;i++){ const s = ms(new THREE.CylinderGeometry(.12,.12,.02,4), tm(0x9aa8b8)); s.position.set(-.3+i*.6, c.peak+.03, .1); s.rotation.y = i; g.add(s); } },
  piratehat(g,c){ const h = ms(new THREE.CylinderGeometry(.35,.55,.12,24), tm(0x1a1a1a)); h.scale.x = 1.6; h.position.y = c.peak+.02; g.add(h); const t = ms(new THREE.SphereGeometry(.32,16,8,0,6.3,0,1.6), tm(0x1a1a1a)); t.scale.x = 1.3; t.position.y = c.peak+.06; g.add(t); const sk = new THREE.Mesh(G.sph, tm(0xffffff)); sk.scale.setScalar(.07); sk.position.set(0, c.peak+.2, .3); g.add(sk); },
  bolts(g,c){ for (let i=0;i<6;i++){ const a = i/6*6.28; const b = ms(new THREE.CylinderGeometry(.06,.06,.06,6), tm(0x6a7888)); b.rotation.z = Math.PI/2; b.rotation.y = -a; b.position.set(Math.cos(a)*.62, c.topY+.12, Math.sin(a)*.62); g.add(b); } },
  antenna(g,c){ const s = ms(new THREE.CylinderGeometry(.02,.02,.4,6), tm(0x6a7888)); s.position.y = c.peak+.2; g.add(s); const b = ms(G.sph, tm(0xff3a3a, {emissive:0x8a0a0a})); b.scale.setScalar(.07); b.position.y = c.peak+.42; g.add(b); },
  stitches(g,c){ for (let i=0;i<5;i++){ const s = new THREE.Mesh(G.box, tm(0x1a1a1a)); s.scale.set(.02,.02,.14); s.position.set(-.2+i*.1, c.peak - .02 - Math.abs(-.2+i*.1)*.3, 0); g.add(s); } const l = new THREE.Mesh(G.box, tm(0x1a1a1a)); l.scale.set(.5,.02,.02); l.position.y = c.peak - .01; g.add(l); },
  arm(g,c){ const a = ms(new THREE.CapsuleGeometry(.07,.4,4,8), tm(0x7aa05a)); a.position.set(.7, c.mid, 0); a.rotation.z = -1.2; g.add(a); },
  ghosttail(g,c){ const t = ms(new THREE.ConeGeometry(.5,.6,16), tm(0xf4f4ff, {transparent:true, opacity:.7})); t.rotation.x = Math.PI; t.position.y = -.25; g.add(t); },
  snowman(g,c){ const h = ms(G.sph, tm(0xffffff)); h.scale.setScalar(.28); h.position.y = c.peak+.22; g.add(h); const n = ms(new THREE.ConeGeometry(.05,.25,8), tm(0xff8a1a)); n.rotation.x = Math.PI/2; n.position.set(0, c.peak+.22, .35); g.add(n); const hat = ms(new THREE.CylinderGeometry(.16,.16,.22,12), tm(0x1a1a1a)); hat.position.y = c.peak+.55; g.add(hat); },
  crater(g,c){ const cr = new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.04,16), tm(0xff5a1a, {emissive:0xaa2a00})); cr.position.y = c.peak - .01; g.add(cr); DEC.smoke(g,c); },
  smoke(g,c){ for (let i=0;i<6;i++){ const s = sprite(SOFT, 0x4a4a4a, 0, .6); g.add(s); c.anim.push(t => { const u = (t*.5 + i/6)%1; s.position.set(Math.sin(i+t)*.15, c.peak + .1 + u*1.1, 0); s.scale.setScalar(.25 + u*.4); s.material.opacity = .6*(1-u); }); } },
  dinospikes(g,c){ for (let i=0;i<5;i++){ const s = ms(G.cone, tm(0xffd21f)); s.scale.set(.1,.22,.1); const a = -.9 + i*.45; s.position.set(Math.sin(a)*.48, c.topY + .18 + Math.cos(a)*.22, -.05); s.rotation.z = -a*.6; g.add(s); } },
  cherry(g,c){ const ch = ms(G.sph, tm(0xd8001a)); ch.scale.setScalar(.12); ch.position.y = c.peak+.1; g.add(ch); },
  glitchcubes(g,c){ for (let i=0;i<7;i++){ const m = new THREE.Mesh(G.box, tm([0xff3af0,0x3affff,0x7a3aff][i%3], {emissive:[0x8a0a7a,0x0a7a7a,0x3a0a8a][i%3]})); m.scale.setScalar(.1+rnd()*.08); g.add(m); const o = rnd()*6; c.anim.push(t => { const k = Math.floor(t*6 + o); m.position.set(Math.sin(k*7.3)*.8, c.mid + Math.cos(k*3.1)*.5, Math.cos(k*5.7)*.5); }); } },
  orbitstars(g,c){ for (let i=0;i<5;i++){ const s = sprite(STARTEX, 0xffe23b, 1); s.scale.setScalar(.22); g.add(s); c.anim.push(t => { const a = t*1.5 + i*1.256; s.position.set(Math.cos(a)*.95, c.mid + Math.sin(a*2)*.15, Math.sin(a)*.95); }); } },
  bolts3(g,c){ for (let i=0;i<3;i++){ const b = ms(new THREE.ConeGeometry(.08,.4,4), tm(0xffe23b, {emissive:0x8a7a00})); b.position.set(-.35+i*.35, c.peak+.18, 0); b.rotation.z = (i-1)*.5 + Math.PI; g.add(b); } },
  cloud(g,c){ const cg = new THREE.Group(); for (let i=0;i<4;i++){ const s = ms(G.sph, tm(0x8a8aa0)); s.scale.setScalar(.22); s.position.set(-.3+i*.2, Math.sin(i)*.06, 0); cg.add(s); } cg.position.y = c.peak + .55; g.add(cg); c.anim.push(t => cg.position.x = Math.sin(t*1.2)*.1); },
  firewings(g,c){ for (const s of [-1,1]){ const w = new THREE.Group(); for (let i=0;i<4;i++){ const f = ms(new THREE.ConeGeometry(.12,.7-i*.1,6), tm([0xff4a1a,0xffa01a,0xffe23b][i%3], {emissive:0x8a2a00})); f.position.set(s*(.2+i*.15), .2+i*.08, 0); f.rotation.z = -s*(1.1+i*.15); w.add(f); } w.position.set(s*.5, c.mid, 0); g.add(w); c.anim.push(t => w.rotation.z = s*Math.sin(t*6)*.2); } },
  flames(g,c){ for (let i=0;i<10;i++){ const s = sprite(SOFT, [0xff4a1a,0xffa01a,0xffe23b][i%3], 1); g.add(s); c.anim.push(t => { const u = (t*1.2 + i/10)%1; const a = i*.63; s.position.set(Math.cos(a)*.6*(1-u*.5), c.mid + u*1.1, Math.sin(a)*.6*(1-u*.5)); s.scale.setScalar(.4*(1-u)+.05); }); } },
  tentacles(g,c){ for (let i=0;i<6;i++){ const a = i/6*6.28; const tg = new THREE.Group(); tg.position.set(Math.cos(a)*.55, .08, Math.sin(a)*.55); tg.rotation.y = -a; g.add(tg); let prev = tg; for (let k=0;k<4;k++){ const s = ms(G.sph, tm(0x9a4ab0)); s.scale.setScalar(.1-k*.018); s.position.x = k ? .13 : .05; const seg = new THREE.Group(); seg.position.x = k ? .13 : 0; seg.add(s); prev.add(seg); prev = seg; c.anim.push(t => seg.rotation.z = Math.sin(t*3 + i + k)*.35 - .2); } } },
  sword(g,c){ const bl = ms(G.box, tm(0xe8eef8)); bl.scale.set(.06,.9,.02); bl.position.set(.25, c.peak+.4, 0); bl.rotation.z = -.25; g.add(bl); const gd = ms(G.box, tm(0xd8b04a)); gd.scale.set(.25,.05,.06); gd.position.set(.15, c.peak+.0, 0); gd.rotation.z = -.25; g.add(gd); },
  topknot(g,c){ const k = ms(G.sph, tm(0x1a1a1a)); k.scale.set(.12,.16,.12); k.position.y = c.peak+.12; g.add(k); },
  cape(g,c){ const cg = new THREE.PlaneGeometry(1.4,1,8,4); const p = cg.attributes.position; for (let i=0;i<p.count;i++) p.setZ(i, Math.sin(p.getX(i)*4)*.06); cg.computeVertexNormals(); const cp = new THREE.Mesh(cg, tm(0x6a0a1a, {side:THREE.DoubleSide})); cp.position.set(0, c.mid - .15, -.68); cp.rotation.x = .15; g.add(cp); const col = ms(new THREE.CylinderGeometry(.72,.72,.12,24,1,true,Math.PI*.5,Math.PI), tm(0x1a0a0a, {side:THREE.DoubleSide})); col.position.y = c.topY+.05; g.add(col); },
  fangs(g,c){ for (const s of [-1,1]){ const f = ms(G.cone, tm(0xffffff)); f.scale.set(.06,.16,.06); f.rotation.x = Math.PI; f.position.set(s*.15, c.topY - .04, .62); g.add(f); } },
  dragonwings(g,c){ for (const s of [-1,1]){ const sh = new THREE.Shape(); sh.moveTo(0,0); sh.lineTo(.9,.5); sh.lineTo(.75,.15); sh.lineTo(1.1,.05); sh.lineTo(.7,-.15); sh.lineTo(.8,-.4); sh.lineTo(0,-.1); const w = ms(new THREE.ShapeGeometry(sh), tm(0x1a6a3a, {side:THREE.DoubleSide}), 0); w.scale.x = s; w.position.set(s*.55, c.mid+.15, -.1); g.add(w); c.anim.push(t => w.rotation.y = s*Math.sin(t*5)*.4); } },
  tornado(g,c){ for (let i=0;i<4;i++){ const r = new THREE.Mesh(new THREE.TorusGeometry(.3+i*.15,.03,6,24), tm(0xc8d0e0, {transparent:true, opacity:.7})); r.rotation.x = Math.PI/2; r.position.y = c.peak + .1 + i*.18; g.add(r); c.anim.push(t => r.rotation.z = t*(4+i)); } },
  craters(g,c){ for (let i=0;i<6;i++){ const a = rnd()*6.28, r = rnd()*.45; const k = new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,.02,10), tm(0x8a8a9a)); k.position.set(Math.cos(a)*r, c.peak - r*r*.6 + .005, Math.sin(a)*r); g.add(k); } },
  sunrays(g,c){ const rays = new THREE.Group(); for (let i=0;i<12;i++){ const r = ms(G.cone, tm(0xffd21f, {emissive:0x8a5a00})); r.scale.set(.08,.3,.08); const a = i/12*6.28; r.position.set(Math.cos(a)*.95, 0, Math.sin(a)*.95); r.rotation.set(0,0,0); r.lookAt(Math.cos(a)*2, 0, Math.sin(a)*2); r.rotateX(Math.PI/2); rays.add(r); } rays.position.y = c.mid; g.add(rays); c.anim.push(t => rays.rotation.y = t); },
  crown(g,c){ const cr = ms(new THREE.CylinderGeometry(.34,.3,.2,8,1,true), tm(0xffc81f, {side:THREE.DoubleSide, emissive:0x5a3a00})); cr.position.y = c.peak+.08; g.add(cr); for (let i=0;i<8;i++){ const a = i/8*6.28; const p = ms(G.cone, tm(0xffc81f, {emissive:0x5a3a00})); p.scale.set(.06,.15,.06); p.position.set(Math.cos(a)*.33, c.peak+.25, Math.sin(a)*.33); g.add(p); const j = new THREE.Mesh(G.sph, tm(i%2 ? 0xe0263f : 0x3a8aff)); j.scale.setScalar(.04); j.position.set(Math.cos(a)*.34, c.peak+.1, Math.sin(a)*.34); g.add(j); } },
  diacrown(g,c){ DEC.crown(g,c); const d = ms(new THREE.OctahedronGeometry(.16), tm(0x8af0ff, {emissive:0x2a6a8a})); d.position.y = c.peak+.42; g.add(d); c.anim.push(t => d.rotation.y = t*2); },
  errorx(g,c){ for (const s of [-1,1]){ const b = ms(G.box, tm(0xffffff)); b.scale.set(.5,.08,.08); b.position.set(0, c.peak+.03, 0); b.rotation.y = s*.78; g.add(b); } },
  batwings(g,c){ DEC.dragonwings(g,c); },
  blackhole(g,c){ const d = new THREE.Mesh(new THREE.RingGeometry(.75,1.3,48), new THREE.MeshBasicMaterial({map:canvasTex(128,128,(x)=>{ const gg = x.createRadialGradient(64,64,20,64,64,64); gg.addColorStop(0,'#ff9a3a'); gg.addColorStop(.5,'#b03aff'); gg.addColorStop(1,'rgba(40,0,80,0)'); x.fillStyle = gg; x.fillRect(0,0,128,128); }), transparent:true, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false})); d.rotation.x = Math.PI/2 - .3; d.position.y = c.mid; g.add(d); c.anim.push(t => d.rotation.z = t*2); },
  antennae(g,c){ for (const s of [-1,1]){ const a = ms(new THREE.CylinderGeometry(.02,.02,.4,6), tm(0x3aff6a)); a.position.set(s*.15, c.peak+.18, 0); a.rotation.z = -s*.3; g.add(a); const b = ms(G.sph, tm(0x3aff6a, {emissive:0x0a5a2a})); b.scale.setScalar(.07); b.position.set(s*.22, c.peak+.38, 0); g.add(b); } },
  ufo(g,c){ const u = new THREE.Group(); const d = ms(new THREE.CylinderGeometry(.3,.4,.08,20), tm(0xb8c4d0)); u.add(d); const dm = ms(new THREE.SphereGeometry(.15,12,8,0,6.3,0,1.6), tm(0x8af0ff, {transparent:true, opacity:.8})); dm.position.y = .04; u.add(dm); u.position.set(.6, c.peak+.6, 0); g.add(u); c.anim.push(t => { u.position.x = Math.cos(t*2)*.6; u.position.z = Math.sin(t*2)*.6; }); },
  crystals(g,c){ for (let i=0;i<7;i++){ const k = ms(new THREE.OctahedronGeometry(.14), tm(0x8ae8ff, {emissive:0x1a5a7a})); k.scale.y = 2; const a = i/7*6.28; k.position.set(Math.cos(a)*.45, c.peak - .05, Math.sin(a)*.45); k.rotation.set(Math.cos(a)*.5, 0, -Math.sin(a)*.5); g.add(k); } },
  voidedge(g,c){ const r = new THREE.Mesh(new THREE.TorusGeometry(.72,.04,8,40), new THREE.MeshBasicMaterial({color:0xb06aff, transparent:true, opacity:.9, blending:THREE.AdditiveBlending})); r.rotation.x = Math.PI/2; r.position.y = c.topY+.05; g.add(r); const r2 = r.clone(); r2.position.y = .1; g.add(r2); c.anim.push(t => { r.material.opacity = .6 + Math.sin(t*5)*.3; }); },
  clock(g,c){ const f = ms(new THREE.CylinderGeometry(.3,.3,.04,24), tm(0xfff6e0)); f.position.y = c.peak+.02; g.add(f); const h1 = new THREE.Mesh(G.box, tm(0x1a1a1a)); h1.scale.set(.02,.02,.22); h1.geometry = new THREE.BoxGeometry(1,1,1).translate(0,0,.5); h1.position.y = c.peak+.05; g.add(h1); const h2 = h1.clone(); h2.scale.z = .15; g.add(h2); c.anim.push(t => { h1.rotation.y = -t*3; h2.rotation.y = -t*.4; }); for (let i=0;i<4;i++){ const gr = ms(new THREE.CylinderGeometry(.12,.12,.05,8), tm(0xd8b04a)); gr.rotation.x = Math.PI/2; const a = i*1.57; gr.position.set(Math.cos(a)*.72, c.mid, Math.sin(a)*.72); gr.rotation.y = -a + Math.PI/2; g.add(gr); c.anim.push(t => gr.rotation.z = t*(i%2?2:-2)); } },
  cloudpuffs(g,c){ for (let i=0;i<5;i++){ const s = ms(G.sph, tm(0xffffff)); s.scale.setScalar(.15); const a = i*1.25; s.position.set(Math.cos(a)*.78, .1, Math.sin(a)*.78); g.add(s); } },
  minis(g,c){ for (let i=0;i<3;i++){ const m = buildBurger('classic', {mini:1}); m.scale.setScalar(.4); m.position.set(Math.cos(i*2.1)*.22, c.peak - .05 + i*.05, Math.sin(i*2.1)*.22); g.add(m); } },
  gojohair(g,c){ // big spiky white hair, swept up and out like the real one
    const hm = tm(0xf4f6ff), hs = tm(0xd8deef);
    const rings = [[0,1,.0],[.17,6,.35],[.33,9,.7],[.5,13,1.05],[.64,15,1.35]];
    for (const [r,n,tilt] of rings) for (let i=0;i<n;i++){ const a = i/n*6.28 + r*3;
      const s = ms(G.cone, i%3 ? hm : hs, 1.07); const h = .75 - r*.45 + rnd()*.2; s.scale.set(.2 - r*.08, h, .2 - r*.08);
      const y = c.peak - r*r*.75 - .02 + h*.32; s.position.set(Math.cos(a)*r, y, Math.sin(a)*r - .04);
      s.rotation.set(Math.sin(a)*tilt*.9 - .2, 0, -Math.cos(a)*tilt*.9); g.add(s); }
    // bangs flopping over the blindfold in front
    for (let i=0;i<5;i++){ const s = ms(G.cone, hm, 1.07); s.scale.set(.16,.42,.12); s.position.set(-.3 + i*.15, c.topY + .26, .55); s.rotation.set(2.3, 0, (i-2)*.2); g.add(s); }
  },
  blindfold(g,c){ const b = ms(new THREE.CylinderGeometry(.672,.68,.2,40,1,true), tm(0x16161e), 1.03); b.position.y = c.topY + .13; g.add(b); for (const s of [-1,1]){ const t = ms(G.box, tm(0x16161e)); t.scale.set(.09,.45,.03); t.position.set(s*.12, c.topY - .04, -.69); t.rotation.z = s*.35; t.rotation.x = .3; g.add(t); } },
  cursemarks(g,c){ for (let i=0;i<4;i++){ const a = -.5 + i*.33; const m = new THREE.Mesh(G.box, tm(0x1a0a10)); m.scale.set(.03,.03,.2); m.position.set(Math.sin(a)*.66, c.topY + .15, Math.cos(a)*.66); m.rotation.y = a; g.add(m); } for (let i=0;i<2;i++){ const l = new THREE.Mesh(G.box, tm(0x1a0a10)); l.scale.set(.25,.03,.03); l.position.set(-.2+i*.4, c.peak - .05, .25); g.add(l); } },
  pinkhair(g,c){ for (let i=0;i<10;i++){ const a = i/10*6.28; const s = ms(G.cone, tm(0xff8ab0), 1.08); s.scale.set(.1,.28,.1); s.position.set(Math.cos(a)*.3, c.peak - .02, Math.sin(a)*.3); s.rotation.set(Math.sin(a)*.4, 0, -Math.cos(a)*.4); g.add(s); } },
  sparkles(g,c){ for (let i=0;i<8;i++){ const s = sprite(STARTEX, 0xffffff, 1); g.add(s); c.anim.push(t => { const u = (t*.8 + i/8)%1; s.position.set(Math.cos(i*.8)*.8, c.mid + Math.sin(i*1.3)*.4, Math.sin(i*.8)*.8); s.scale.setScalar(.25*Math.sin(u*Math.PI)); s.material.color.setHSL((t*.3 + i/8)%1, 1, .7); }); } },
  katana(g,c){ const bl = ms(G.box, tm(0x2a2a30)); bl.scale.set(.05,1.1,.02); bl.position.set(-.5, c.mid+.3, -.4); bl.rotation.z = .6; g.add(bl); const gd = ms(new THREE.CylinderGeometry(.08,.08,.03,12), tm(0xd8b04a)); gd.position.set(-.33, c.mid+.05, -.4); gd.rotation.z = .6; g.add(gd); },
  checker(g,c){},
  planets(g,c){ const cols = [0xff8a3a,0x3a8aff,0xd8b070]; for (let i=0;i<3;i++){ const p = ms(G.sph, tm(cols[i])); p.scale.setScalar(.1 + i*.03); g.add(p); c.anim.push(t => { const a = t*(1.2 - i*.25) + i*2; p.position.set(Math.cos(a)*(.9+i*.15), c.mid + Math.sin(a*1.5)*.2, Math.sin(a)*(.9+i*.15)); }); } },
};
// ---------- merge every part that never moves into a few meshes (phone speed) ----------
function mergeStatic(g, c){
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const rel = o => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
  const snap = new Map(); g.traverse(o => { if (o !== g) snap.set(o, rel(o).elements.slice()); });
  c.anim.forEach(f => f(1.37)); g.updateMatrixWorld(true);
  const dyn = new Set();
  g.traverse(o => { if (o === g || dyn.has(o)) return; const a = snap.get(o), b = rel(o).elements; if (a.some((v,i) => Math.abs(v - b[i]) > 1e-5)) o.traverse(x => dyn.add(x)); });
  const groups = new Map(), kill = [];
  g.traverse(o => { if (!o.isMesh || dyn.has(o) || o.isSprite) return; const m = rel(o); if (m.determinant() < 0) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); geo.applyMatrix4(m);
    const k = o.material.uuid; if (!groups.has(k)) groups.set(k, {mat:o.material, geos:[]}); groups.get(k).geos.push(geo); kill.push(o); });
  for (const o of kill) if (o.parent && !kill.includes(o.parent)) o.parent.remove(o);
  for (const {mat, geos} of groups.values()){
    let n = 0; geos.forEach(q => n += q.attributes.position.count);
    const P = new Float32Array(n*3), N = new Float32Array(n*3), U = new Float32Array(n*2); let off = 0;
    for (const q of geos){ const cnt = q.attributes.position.count; P.set(q.attributes.position.array, off*3); if (q.attributes.normal) N.set(q.attributes.normal.array, off*3); if (q.attributes.uv) U.set(q.attributes.uv.array, off*2); off += cnt; q.dispose(); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(P,3)); mg.setAttribute('normal', new THREE.BufferAttribute(N,3)); mg.setAttribute('uv', new THREE.BufferAttribute(U,2));
    const me = new THREE.Mesh(mg, mat); if (mat === OLM) me.userData.ol = 1; g.add(me);
  }
}
// ---------- burger builder ----------
function bunMat(look, top){
  const k = top ? look.bun : (look.botbun ?? look.bun);
  if (k === 'gold') return tm(0xffc81f, {emissive:0x5a3a00});
  if (k === 'diamond') return tm(0x9af4ff, {emissive:0x1a5a7a});
  if (k === 'galaxy' || k === 'rainbow') return tm(0xffffff, {map:bunTex(k)});
  if (look.d && look.d.includes('web') && top) return tm(0xffffff, {map:bunTex('web')});
  if (look.d && look.d.includes('checker') && top) return tm(0xffffff, {map:bunTex('checker')});
  const c = k ?? 0xe8a04a;
  return tm(0xffffff, {map:bunTex(c), transparent:!!look.ghost, opacity:look.ghost ? .75 : 1});
}
function buildBurger(id, o={}){
  const def = BID[id], look = def.look;
  _seed = 11 + id.length*31;
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const c = {anim:[]};
  if (look.eternal) return buildEternal(root, g, c, o);
  const blocky = look.blocky;
  // bottom bun
  let botG = G.botBun, topG = look.shape === 'cone' ? G.topBunTall : G.topBun;
  if (look.shape === 'donut'){ botG = new THREE.TorusGeometry(.5,.2,12,28).rotateX(Math.PI/2).translate(0,.1,0); topG = new THREE.TorusGeometry(.5,.22,12,28).rotateX(Math.PI/2).translate(0,.14,0); }
  if (look.shape === 'pancake' || look.shape === 'cookie'){ botG = lathe([[0,0],[.66,0],[.72,.08],[.66,.16],[0,.16]]); topG = botG; }
  if (look.shape === 'rice'){ botG = lathe([[0,0],[.62,0],[.68,.1],[.62,.22],[0,.22]]); topG = botG; }
  if (blocky){ botG = new THREE.BoxGeometry(1.3,.2,1.3).translate(0,.1,0); topG = new THREE.BoxGeometry(1.3,.36,1.3).translate(0,.18,0); }
  const bot = ms(botG, bunMat(look, false)); g.add(bot);
  let y = look.shape === 'pancake' || look.shape === 'cookie' ? .16 : .2;
  const lay = (look.flip ? look.lay.split('').reverse().join('') : look.lay);
  for (const ch of lay){ addLayer(g, ch, y, look, blocky); y += LAYH[ch] || .1; }
  c.mid = y*.55;
  const top = ms(topG, bunMat(look, true)); top.position.y = y; g.add(top);
  c.topY = y;
  const th = look.shape === 'cone' ? .58 : look.shape === 'donut' ? .3 : (look.shape==='pancake'||look.shape==='cookie') ? .16 : look.shape === 'rice' ? .22 : blocky ? .36 : .4;
  c.peak = y + th; c.top = y + th*.6;
  if (look.shape === 'cookie'){ for (let i=0;i<10;i++){ const ch = ms(G.box, tm(0x3a1a0a)); ch.scale.setScalar(.08); const a = rnd()*6.28, r = rnd()*.55; ch.position.set(Math.cos(a)*r, c.peak, Math.sin(a)*r); g.add(ch); } }
  if (look.seeds !== 0 && !look.shape && !blocky && typeof look.bun !== 'string'){ const sm = tm(0xfff2d0); for (let i=0;i<28;i++){ const a = rnd()*6.28, r = Math.sqrt(rnd())*.5; const s = new THREE.Mesh(G.seed, sm); s.position.set(Math.cos(a)*r, y + .4 - r*r*.7 - .005, Math.sin(a)*r); s.scale.set(1,.5,1.8); s.rotation.y = rnd()*3; g.add(s); } }
  if (look.flip){ g.rotation.z = 0; }
  for (const d of (look.d || [])) if (DEC[d]) DEC[d](g, c, look);
  mergeStatic(g, c);
  if (look.glitch){ c.anim.push(t => { const k = Math.floor(t*10); g.position.x = (k % 7 === 0) ? .08 : (k % 11 === 0 ? -.06 : 0); }); }
  if (look.scale) g.scale.setScalar(look.scale);
  if (look.aura && !o.mini) addAura(root, c, look.aura, 1);
  root.userData = {g, top, c, id, h:c.peak*(look.scale||1)};
  if (o.mut) applyMut(root, o.mut);
  if (o.level > 1) addLevelBadge(root, o.level);
  return root;
}
function addAura(root, c, cols, size){
  const rain = cols === 'rainbow'; const colors = rain ? [0xffffff] : cols;
  const n = 22, list = [];
  for (let i=0;i<n;i++){ const s = sprite(SOFT, colors[i%colors.length], 1, .8); s.userData.o = Math.random(); s.userData.a = Math.random()*6.28; root.add(s); list.push(s); }
  const glow = sprite(SOFT, colors[0], 1, .4); glow.scale.setScalar(2.6*size); glow.position.y = .5; root.add(glow);
  c.anim.push(t => { for (const s of list){ const u = (s.userData.o + t*.7)%1, a = s.userData.a + t*1.3; s.position.set(Math.cos(a)*.85*size*(1-u*.4), u*1.9*size, Math.sin(a)*.85*size*(1-u*.4)); s.scale.setScalar((.5*(1-u)+.1)*size); s.material.opacity = (1-u)*.85; if (rain) s.material.color.setHSL((u + t*.3 + s.userData.o)%1, 1, .6); } if (rain) glow.material.color.setHSL((t*.3)%1, 1, .6); });
}
function buildEternal(root, g, c, o){
  const layers = [];
  const ids = ['gojo','cursed','lightning','shadow','rainaura'];
  for (let i=0;i<5;i++){ const b = buildBurger(ids[i], {mini:1}); b.scale.setScalar(.62); g.add(b); layers.push(b); }
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(.25), tm(0xfff2a0, {emissive:0xaa8a20})); g.add(core);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.9,.04,8,48), new THREE.MeshBasicMaterial({color:0xfff2a0, transparent:true, opacity:.9, blending:THREE.AdditiveBlending})); halo.rotation.x = Math.PI/2; g.add(halo);
  const stage = o.stage || 0, lv = o.layers || 1;
  c.anim.push(t => { layers.forEach((b,i) => { b.position.set(Math.cos(t*1.3+i)*.12, i*.5 + .05 + Math.sin(t*2+i)*.04, Math.sin(t*1.3+i)*.12); b.rotation.y = t*(i%2 ? 1.4 : -1.4); b.userData.c.anim.forEach(f => f(t)); }); core.position.y = 2.75 + Math.sin(t*3)*.05; core.rotation.y = t*2; halo.position.y = 3.05; halo.rotation.z = t; });
  if (stage >= 1){ for (const s of [-1,1]){ const w = new THREE.Group(); for (let i=0;i<5;i++){ const f = ms(G.sph, tm(0xfff6d0, {emissive:0x8a7a3a})); f.scale.set(.1, .5 - i*.06, .08); f.position.set(s*(.4 + i*.18), 1.5 + i*.08, -.2); f.rotation.z = -s*(.9 + i*.15); w.add(f); } g.add(w); c.anim.push(t => w.rotation.z = s*Math.sin(t*3)*.12); } }
  if (stage >= 2){ const gx = new THREE.Mesh(new THREE.RingGeometry(1,1.6,48), new THREE.MeshBasicMaterial({map:bunTex('galaxy'), transparent:true, opacity:.7, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false})); gx.rotation.x = Math.PI/2; gx.position.y = 1.2; g.add(gx); c.anim.push(t => gx.rotation.z = -t*.6); }
  addAura(root, c, [0xfff2b0,0xffd06a,0xffffff], 1.4 + lv*.06 + stage*.3);
  root.userData = {g, c, id:'eternal', h:3.2};
  return root;
}
function applyMut(root, mut){
  const c = root.userData.c;
  root.userData.mut = mut;
  if (mut === 'gold' || mut === 'diamond' || mut === 'galaxy' || mut === 'frozen'){
    const col = {gold:0xffc81f, diamond:0x9af4ff, galaxy:0x8a4aff, frozen:0xcff6ff}[mut], em = {gold:0x5a3a00, diamond:0x1a5a7a, galaxy:0x2a0a5a, frozen:0x2a5a7a}[mut];
    root.traverse(o => { if (o.isMesh && !o.userData.ol && o.material.isMeshToonMaterial){ const m = o.material.clone(); m.color.lerp(new THREE.Color(col), mut === 'frozen' ? .5 : .75); m.emissive = new THREE.Color(em); if (mut === 'galaxy'){ m.map = bunTex('galaxy'); m.color.set(0xffffff); } o.material = m; } });
  }
  const fx = {wet:[0x6ac8ff,0], frozen:[0xffffff,1], fire:[0xff7a1a,1], electric:[0xffe23b,1], gold:[0xffe27a,1], diamond:[0xffffff,1], galaxy:[0xd0a0ff,1], glitch:[0xff3af0,1], rainbow:[0xffffff,1]}[mut];
  const parts = [];
  for (let i=0;i<10;i++){ const s = sprite(mut === 'frozen' ? FLAKE : (mut === 'wet' || mut === 'fire') ? SOFT : STARTEX, fx[0], fx[1]); s.userData.o = Math.random(); root.add(s); parts.push(s); }
  c.anim.push(t => { parts.forEach((s,i) => { const u = (s.userData.o + t*(mut === 'fire' ? 1.2 : .6))%1; const a = i*.63 + t*.5;
    if (mut === 'wet'){ s.position.set(Math.cos(a)*.6, 1 - u*1.1, Math.sin(a)*.6); s.scale.set(.06,.12,1); }
    else if (mut === 'fire'){ s.position.set(Math.cos(a)*.55*(1-u*.4), .2 + u*1.2, Math.sin(a)*.55*(1-u*.4)); s.scale.setScalar(.45*(1-u)+.05); }
    else if (mut === 'electric'){ const k = Math.floor(t*12 + i*3); s.position.set(Math.sin(k*3.7)*.8, .1 + Math.abs(Math.cos(k*2.3))*.9, Math.cos(k*5.1)*.6); s.scale.setScalar((k%3) ? .25 : 0); }
    else { s.position.set(Math.cos(a*1.3)*.8, .2 + Math.sin(i*1.7)*.4 + .3, Math.sin(a*1.3)*.8); s.scale.setScalar(.22*Math.sin(u*Math.PI)); if (mut === 'rainbow') s.material.color.setHSL((u + t*.4)%1, 1, .65); }
  }); });
  if (mut === 'rainbow'){ const mats = []; root.traverse(o => { if (o.isMesh && !o.userData.ol && o.material.isMeshToonMaterial){ o.material = o.material.clone(); mats.push(o.material); } }); c.anim.push(t => mats.forEach((m,i) => m.emissive.setHSL((t*.4 + i*.03)%1, 1, .22))); }
  if (mut === 'glitch'){ c.anim.push(t => { const k = Math.floor(t*14); root.userData.g.position.x = k%5 === 0 ? .1 : k%7 === 0 ? -.1 : 0; root.userData.g.scale.x = k%9 === 0 ? 1.15 : 1; }); }
  if (mut === 'electric'){ root.traverse(o => { if (o.isMesh && !o.userData.ol && o.material.isMeshToonMaterial){ o.material = o.material.clone(); o.material.emissive = new THREE.Color(0x3a3a00); } }); }
}
function addLevelBadge(root, lv){
  const t = canvasTex(64, 64, (x) => { x.fillStyle = '#2a1440'; x.beginPath(); x.arc(32,32,30,0,7); x.fill(); x.strokeStyle = '#ffe23b'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#ffe23b'; x.font = 'bold 30px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lv, 32, 34); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:t, depthTest:false})); s.scale.setScalar(.38); s.position.set(.7, root.userData.h + .1, 0); s.renderOrder = 5; root.add(s);
}
function animBurger(b, t){ for (const f of b.userData.c.anim) f(t); }
// ---------- ingredient icon ----------
function ingMesh(id){
  const d = ING[id]; const m = tm(d.c, d.eclipse ? {emissive:0xaa8a20} : (d.s === 'crystal' ? {emissive:new THREE.Color(d.c).multiplyScalar(.3).getHex()} : {}));
  let me;
  switch (d.s){
    case 'disc': me = ms(new THREE.CylinderGeometry(.28,.28,.08,20), m, 1.1); me.rotation.x = 1.1; break;
    case 'square': me = ms(new THREE.BoxGeometry(.45,.05,.45), m, 1.1); me.rotation.set(1,.6,0); break;
    case 'ruffle': me = new THREE.Mesh(G.lettuce, tm(d.c, {side:THREE.DoubleSide})); me.scale.setScalar(.4); me.rotation.x = 1; break;
    case 'ring': me = ms(new THREE.TorusGeometry(.2,.07,8,20), m, 1.1); break;
    case 'egg': me = ms(G.sph, m); me.scale.set(.22,.27,.22); break;
    case 'mush': me = ms(new THREE.SphereGeometry(.25,12,8,0,6.3,0,1.6), m); break;
    case 'nug': me = ms(new THREE.CapsuleGeometry(.12,.22,4,8), m); me.rotation.z = 1; break;
    case 'strip': me = ms(new THREE.BoxGeometry(.5,.06,.14), m, 1.1); me.rotation.z = .4; break;
    case 'drop': me = ms(G.sph, m); me.scale.set(.18,.25,.18); break;
    case 'star': me = sprite(STARTEX, d.c, 0); me.scale.setScalar(.55); break;
    case 'cube': me = ms(G.box, m, 1.1); me.scale.setScalar(.3); me.rotation.set(.5,.5,0); break;
    case 'crystal': me = ms(new THREE.OctahedronGeometry(.22), m, 1.1); me.scale.y = 1.5; break;
    case 'tri': me = ms(new THREE.ConeGeometry(.25,.06,3), m, 1.1); me.rotation.x = 1.2; break;
    default: me = ms(G.sph, m); me.scale.setScalar(.2);
  }
  return me;
}
// ---------- person (no face) ----------
const HATS = ['cap','beanie','chef','crown','headband','none'];
function buildPerson(o){
  const g = new THREE.Group(); const skin = tm(o.skin ?? 0xffd2a8), cloth = tm(o.shirt ?? 0x2a6ad0), pants = tm(o.pants ?? 0x3a2a5a), shoe = tm(o.shoes ?? 0xffffff), hatm = tm(o.hat ?? 0xe8c020), hair = tm(o.hair ?? 0x4a2a1a), white = tm(0xffffff), dark = tm(0x1a0b2b);
  const hip = new THREE.Group(); hip.position.y = .55; g.add(hip);
  // body: chunky shirt + apron + belt
  const tor = ms(lathe([[0,0],[.3,0],[.4,.12],[.43,.4],[.4,.62],[.3,.74],[0,.78]]), cloth); tor.position.y = .02; hip.add(tor);
  const apron = ms(new THREE.CylinderGeometry(.442,.435,.5,24,1,true,-1.05,2.1), tm(0xfffaf0, {side:THREE.DoubleSide}), 1.02); apron.position.y = .3; hip.add(apron);
  const pocket = ms(G.box, tm(0xf0e6d8)); pocket.scale.set(.26,.12,.04); pocket.position.set(0,.22,.43); hip.add(pocket);
  const belt = ms(new THREE.CylinderGeometry(.43,.43,.07,24), tm(0x3a2416), 1.03); belt.position.y = .06; hip.add(belt);
  for (const sx of [-1,1]){ const st = ms(G.box, tm(0xfffaf0)); st.scale.set(.05,.32,.03); st.position.set(sx*.17,.62,.33); st.rotation.x = -.35; hip.add(st); }
  // head with hair + simple happy face
  const headG = new THREE.Group(); headG.position.y = 1.12; hip.add(headG);
  const head = ms(new THREE.SphereGeometry(.4,28,20), skin); head.scale.set(1,.95,.95); headG.add(head);
  for (const sx of [-1,1]){ const e = new THREE.Mesh(G.sph, dark); e.scale.set(.045,.075,.03); e.position.set(sx*.13,.03,.37); headG.add(e); const sh = new THREE.Mesh(G.sph, white); sh.scale.setScalar(.016); sh.position.set(sx*.13 + .012,.06,.395); headG.add(sh);
    const ck = new THREE.Mesh(G.sph, tm(0xff8a8a, {transparent:true, opacity:.55})); ck.scale.set(.07,.04,.02); ck.position.set(sx*.22,-.07,.33); headG.add(ck);
    const ear = ms(G.sph, skin); ear.scale.set(.06,.1,.06); ear.position.set(sx*.39,0,0); headG.add(ear); }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(.08,.018,6,16,Math.PI), dark); smile.rotation.z = Math.PI; smile.position.set(0,-.08,.37); headG.add(smile);
  const ht = o.hatType || 'cap';
  // hair: a cap of curls, back + sides (hidden under big hats)
  const hairCap = ms(new THREE.SphereGeometry(.425,24,14,0,6.3,0,1.45), hair, 1.04); hairCap.rotation.x = -.35; hairCap.position.set(0,.03,-.03); headG.add(hairCap);
  for (let i=0;i<9;i++){ const a = -1.9 + i*.475; const c = ms(G.sph, hair, 1.06); c.scale.setScalar(.12); c.position.set(Math.sin(a)*.36, .08 + Math.cos(i)*.04, Math.cos(a)*.36 - .02); if (Math.cos(a) > .35) c.position.y = .27; headG.add(c); }
  if (ht === 'cap'){ const cap = ms(new THREE.SphereGeometry(.43,20,10,0,6.3,0,1.5), hatm); cap.position.y = .06; headG.add(cap); const bill = ms(new THREE.CylinderGeometry(.34,.34,.05,20,1,false,-Math.PI/2,Math.PI), hatm); bill.position.set(0,.12,.2); bill.rotation.x = .12; headG.add(bill); const bt = ms(G.sph, hatm); bt.scale.setScalar(.06); bt.position.y = .5; headG.add(bt); }
  if (ht === 'beanie'){ const b2 = ms(new THREE.SphereGeometry(.44,20,10,0,6.3,0,1.6), hatm); b2.position.y = .04; headG.add(b2); const rim = ms(new THREE.TorusGeometry(.42,.07,8,24), hatm); rim.rotation.x = Math.PI/2; rim.position.y = .1; headG.add(rim); const p = ms(G.sph, white); p.scale.setScalar(.13); p.position.y = .52; headG.add(p); }
  if (ht === 'chef'){ const band = ms(new THREE.CylinderGeometry(.38,.36,.2,20), white); band.position.y = .32; headG.add(band); for (let i=0;i<5;i++){ const puff = ms(G.sph, white); puff.scale.setScalar(.24); const a = i*1.25; puff.position.set(Math.cos(a)*.18,.58,Math.sin(a)*.18); headG.add(puff); } const top = ms(G.sph, white); top.scale.setScalar(.27); top.position.y = .66; headG.add(top); }
  if (ht === 'crown'){ const cr = ms(new THREE.CylinderGeometry(.3,.27,.2,8,1,true), tm(0xffc81f, {side:THREE.DoubleSide, emissive:0x5a3a00})); cr.position.y = .42; headG.add(cr); for (let i=0;i<8;i++){ const a = i/8*6.28; const p = ms(G.cone, tm(0xffc81f)); p.scale.set(.06,.14,.06); p.position.set(Math.cos(a)*.29,.58,Math.sin(a)*.29); headG.add(p); const j = new THREE.Mesh(G.sph, tm(i%2 ? 0xe0263f : 0x3a8aff)); j.scale.setScalar(.035); j.position.set(Math.cos(a)*.3,.42,Math.sin(a)*.3); headG.add(j); } }
  if (ht === 'headband'){ const b3 = ms(new THREE.CylinderGeometry(.415,.415,.1,24,1,true), hatm, 1.04); b3.position.y = .16; headG.add(b3); for (const sx of [-1,1]){ const t2 = ms(G.box, hatm); t2.scale.set(.05,.28,.03); t2.position.set(sx*.07,.05,-.42); t2.rotation.z = sx*.4; headG.add(t2); } }
  const legs = [], arms = [];
  for (const s of [-1,1]){
    const L = new THREE.Group(); L.position.set(s*.17, .02, 0); hip.add(L);
    const th = ms(new THREE.CapsuleGeometry(.13,.2,6,10), pants); th.position.y = -.2; L.add(th);
    const f = ms(new THREE.CapsuleGeometry(.13,.16,6,10), shoe); f.rotation.x = Math.PI/2; f.position.set(0,-.45,.06); L.add(f);
    const sole = ms(G.box, white); sole.scale.set(.27,.06,.44); sole.position.set(0,-.55,.06); L.add(sole); legs.push(L);
    const A = new THREE.Group(); A.position.set(s*.46, .6, 0); hip.add(A);
    const sl = ms(G.sph, cloth); sl.scale.setScalar(.15); A.add(sl);
    const ar = ms(new THREE.CapsuleGeometry(.09,.24,6,10), skin); ar.position.y = -.2; A.add(ar);
    const hd = ms(new THREE.SphereGeometry(.12,12,10), skin); hd.position.y = -.43; A.add(hd); A.userData.hand = hd; arms.push(A);
  }
  g.userData = {hip, legs, arms, head:headG, tor};
  return g;
}
function animPerson(p, t, moving, speed=1){
  const u = p.userData, k = Math.sin(t*12*speed);
  if (moving){ u.legs[0].rotation.x = k*.8; u.legs[1].rotation.x = -k*.8; u.arms[0].rotation.x = -k*.7; u.hip.position.y = .55 + Math.abs(Math.cos(t*12*speed))*.08;
    const sq = Math.abs(Math.cos(t*12*speed)); u.hip.scale.set(1 + (1-sq)*.06, 1 - (1-sq)*.08, 1 + (1-sq)*.06); }
  else { u.legs[0].rotation.x = u.legs[1].rotation.x = 0; u.arms[0].rotation.x = 0; const b = Math.sin(t*3); u.hip.position.y = .55; u.hip.scale.set(1 + b*.015, 1 - b*.02, 1 + b*.015); }
}
const NETTEX = canvasTex(256, 256, (x,w,h) => { x.clearRect(0,0,w,h); const n = 7;
  for (const [col, lw] of [['#1a0b2b', 15], ['#fff4dc', 8]]){ x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round';
    for (let i=0;i<=n;i++){ const p = i*w/n; x.beginPath(); x.moveTo(p,0); x.lineTo(p,h); x.stroke(); x.beginPath(); x.moveTo(0,p); x.lineTo(w,p); x.stroke(); } } });
NETTEX.colorSpace = THREE.SRGBColorSpace;
function buildNet(){ // big butterfly net: wooden handle, metal hoop, deep rope bag
  const g = new THREE.Group();
  const h = ms(new THREE.CylinderGeometry(.045,.05,1.5,10), tm(0xc8884a)); h.position.y = -.55; g.add(h);
  const grip = ms(new THREE.CylinderGeometry(.065,.065,.42,10), tm(0xd8263a)); grip.position.y = .05; g.add(grip);
  const cap = ms(G.sph, tm(0xd8263a)); cap.scale.setScalar(.075); cap.position.y = .27; g.add(cap);
  const fer = ms(new THREE.CylinderGeometry(.065,.065,.14,10), tm(0xd8dde8)); fer.position.y = -1.27; g.add(fer);
  const hoop = ms(new THREE.TorusGeometry(.48,.045,10,36), tm(0xffc81f, {emissive:0x3a2a00})); hoop.position.y = -1.82; g.add(hoop);
  const bagG = lathe([[.47,0],[.45,.2],[.38,.42],[.26,.62],[.12,.74],[0,.77]], 24); bagG.rotateX(Math.PI/2);
  const uv = bagG.attributes.uv; for (let i=0;i<uv.count;i++) uv.setXY(i, uv.getX(i)*4, uv.getY(i)*1.6);
  const bag = new THREE.Mesh(bagG, new THREE.MeshToonMaterial({map:NETTEX, gradientMap:GM, transparent:true, alphaTest:.4, side:THREE.DoubleSide}));
  NETTEX.wrapS = NETTEX.wrapT = THREE.RepeatWrapping; bag.position.y = -1.82; g.add(bag); g.userData.bag = bag;
  return g; }
function buildBat(){ const g = new THREE.Group(); const h = ms(new THREE.CylinderGeometry(.04,.06,.9,10), tm(0x9a5a2a)); h.position.y = -.45; g.add(h);
  const grip = ms(new THREE.CylinderGeometry(.06,.06,.25,10), tm(0x2a1440)); grip.position.y = -.05; g.add(grip);
  const b = buildBurger('classic', {mini:1}); b.scale.setScalar(.48); b.position.y = -.95; b.rotation.x = Math.PI/2; g.add(b); return g; }
