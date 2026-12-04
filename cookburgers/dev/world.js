// ================= COOK BURGERS: world (scene, sky, bases, zones, runners, player) =================
const W = {};
const MAXLV = 5;
const ZONE_POS = new THREE.Vector3(0, 0, -400);
const BASES = [{x:0, z:0, owner:-1}, {x:-30, z:0, owner:0}, {x:30, z:0, owner:1}];
function initRenderer(){
  const R = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(innerWidth, innerHeight);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('game').appendChild(R.domElement);
  W.R = R; W.scene = new THREE.Scene();
  W.cam = new THREE.PerspectiveCamera(46, innerWidth/innerHeight, .5, 400);
  const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x8a7a5a, 1.15); W.scene.add(hemi); W.hemi = hemi;
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 60; sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
  W.scene.add(sun); W.scene.add(sun.target); W.sun = sun;
  W.scene.fog = new THREE.Fog(0xcfeeff, 55, 150);
  // sky dome
  const skyMat = new THREE.ShaderMaterial({uniforms:{top:{value:new THREE.Color(0x3a9aff)}, bot:{value:new THREE.Color(0xd8f2ff)}}, side:THREE.BackSide, depthWrite:false, fog:false,
    vertexShader:'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h = clamp(vP.y*1.8 + .1, 0., 1.); gl_FragColor = vec4(mix(bot, top, h), 1.); \n#include <colorspace_fragment>\n }'});
  W.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat); W.sky.renderOrder = -10; W.scene.add(W.sky);
  W.clouds = new THREE.Group(); W.scene.add(W.clouds);
  for (let i=0;i<14;i++){ const c = staticGroup((g) => { const n = 4 + Math.floor(Math.random()*4); for (let k=0;k<n;k++){ const s = ms(G.sph, tm(0xffffff, {emissive:0x404850}), 0); s.scale.set(2.2 + Math.random()*1.6, 1.6 + Math.random(), 1.8); s.position.set(k*2.2 - n, Math.random()*1.2, Math.random()*1.4); g.add(s); } });
    c.position.set((Math.random()-.5)*220, 28 + Math.random()*16, -60 - Math.random()*120); c.userData.v = .4 + Math.random()*.6; W.clouds.add(c); }
  const fit = () => { R.setSize(innerWidth, innerHeight); const a = innerWidth/innerHeight; W.cam.aspect = a; W.cam.fov = a < .8 ? 54 : 44; W.camK = a < .8 ? 1.2 : 1; W.cam.updateProjectionMatrix(); }; fit(); addEventListener('resize', fit);
}
function updateWorldFx(dt){
  const p = W.pl.pos; W.sun.position.set(p.x + 9, 22, p.z + 12); W.sun.target.position.set(p.x, 0, p.z); W.sky.position.copy(W.cam.position);
  W.clouds.position.set(p.x*.6, 0, p.z); W.clouds.children.forEach(c => { c.position.x += c.userData.v*dt; if (c.position.x > 130) c.position.x = -130; });
}
function shadowify(o, cast=true){ o.traverse(m => { if (m.isMesh && !m.userData.ol){ m.castShadow = cast && !(m.material && m.material.transparent); m.receiveShadow = true; } }); return o; }
const BLOB = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(0,0,0,.3)'); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0,0,64,64); });
const BLOBM = new THREE.MeshBasicMaterial({map:BLOB, transparent:true, depthWrite:false});
const BLOBG = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
function blob(s){ const m = new THREE.Mesh(BLOBG, BLOBM); m.scale.setScalar(s*.8); m.position.y = .03; m.renderOrder = -1; return m; }
// ---------- painted textures ----------
function grassTex(c1, c2){ return canvasTex(512, 512, (x,w,h) => { x.fillStyle = hex(c1); x.fillRect(0,0,w,h);
  for (let i=0;i<40;i++){ const g = x.createRadialGradient(Math.random()*w, Math.random()*h, 0, 0, 0, 0); } // (kept simple)
  for (let i=0;i<60;i++){ const px = Math.random()*w, py = Math.random()*h, r = 30 + Math.random()*70; const g = x.createRadialGradient(px,py,0,px,py,r); g.addColorStop(0, hex(c2) + '88'); g.addColorStop(1, hex(c2) + '00'); x.fillStyle = g; x.fillRect(px-r,py-r,r*2,r*2); }
  x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 2; for (let i=0;i<900;i++){ const px = Math.random()*w, py = Math.random()*h; x.beginPath(); x.moveTo(px,py); x.lineTo(px + (Math.random()-.5)*4, py - 6 - Math.random()*6); x.stroke(); }
  x.strokeStyle = 'rgba(0,40,0,.08)'; for (let i=0;i<700;i++){ const px = Math.random()*w, py = Math.random()*h; x.beginPath(); x.moveTo(px,py); x.lineTo(px + (Math.random()-.5)*4, py - 5 - Math.random()*5); x.stroke(); } }); }
function plankTex(c){ return canvasTex(512, 512, (x,w,h) => { const col = new THREE.Color(c); for (let r=0;r<8;r++){ const k = .9 + Math.random()*.18; x.fillStyle = '#' + col.clone().multiplyScalar(k).getHexString(); x.fillRect(0, r*64, w, 64);
    x.strokeStyle = 'rgba(60,30,10,.18)'; x.lineWidth = 2; for (let i=0;i<7;i++){ x.beginPath(); const y = r*64 + 8 + Math.random()*48; x.moveTo(0,y); for (let px=0; px<=w; px+=32) x.lineTo(px, y + Math.sin(px*.02 + i)*3); x.stroke(); }
    x.fillStyle = 'rgba(40,20,5,.55)'; x.fillRect(0, r*64, w, 4); const off = (r%2)*128 + 64; for (let px=off; px<w; px+=256){ x.fillRect(px, r*64, 4, 64); x.beginPath(); x.arc(px-10, r*64+14, 3, 0, 7); x.arc(px-10, r*64+50, 3, 0, 7); x.fill(); } } }); }
function stripeTex(a, b, n=8){ return canvasTex(256, 64, (x,w,h) => { for (let i=0;i<n;i++){ x.fillStyle = i%2 ? b : a; x.fillRect(i*w/n, 0, w/n + 1, h); } }); }
function checkTex(a, b){ return canvasTex(128, 128, (x) => { for (let i=0;i<8;i++) for (let j=0;j<8;j++){ x.fillStyle = (i+j)%2 ? a : b; x.fillRect(i*16, j*16, 16, 16); } }); }
function zoneTex(kind, Z){
  if (kind === 'farm' || kind === 'beach' && false) return grassTex(Z.ground, Z.ground2);
  return canvasTex(512, 512, (x,w,h) => {
    x.fillStyle = hex(Z.ground); x.fillRect(0,0,w,h);
    const blot = (c, n, r0, r1) => { for (let i=0;i<n;i++){ const px = Math.random()*w, py = Math.random()*h, r = r0 + Math.random()*(r1-r0); const g = x.createRadialGradient(px,py,0,px,py,r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px-r,py-r,r*2,r*2); } };
    if (kind === 'city'){ x.fillStyle = '#6a6a74'; x.fillRect(0,0,w,h); blot('rgba(40,40,50,.25)', 40, 20, 60); x.fillStyle = '#b8b8c4'; for (let i=0;i<4;i++) for (let j=0;j<4;j++){ x.fillRect(i*128+3, j*128+3, 122, 122); } x.fillStyle = '#a8a8b4'; for (let i=0;i<16;i++) for (let j=0;j<16;j++) if ((i+j)%2) x.fillRect(i*32+3, j*32+3, 28, 28); }
    if (kind === 'beach'){ blot(hex(Z.ground2) + 'aa', 50, 30, 80); x.strokeStyle = 'rgba(200,160,90,.35)'; x.lineWidth = 3; for (let i=0;i<30;i++){ x.beginPath(); const y = Math.random()*h; for (let px=0; px<=w; px+=16) x.lineTo(px, y + Math.sin(px*.05 + i)*5); x.stroke(); } for (let i=0;i<40;i++){ x.fillStyle = ['#fff','#ffc0d0','#f0e0c0'][i%3]; x.beginPath(); x.arc(Math.random()*w, Math.random()*h, 3, 0, 7); x.fill(); } }
    if (kind === 'volcano'){ blot('rgba(20,10,10,.5)', 40, 30, 90); x.lineWidth = 5; for (let i=0;i<14;i++){ let px = Math.random()*w, py = Math.random()*h; x.strokeStyle = '#ff6a1a'; x.shadowColor = '#ffb01a'; x.shadowBlur = 12; x.beginPath(); x.moveTo(px,py); for (let k=0;k<6;k++){ px += (Math.random()-.5)*70; py += (Math.random()-.5)*70; x.lineTo(px,py); } x.stroke(); } x.shadowBlur = 0; }
    if (kind === 'snow'){ blot('rgba(180,210,255,.5)', 50, 30, 90); for (let i=0;i<300;i++){ x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(Math.random()*w, Math.random()*h, 2, 2); } }
    if (kind === 'space'){ blot('rgba(30,30,50,.4)', 40, 30, 80); for (let i=0;i<26;i++){ const px = Math.random()*w, py = Math.random()*h, r = 6 + Math.random()*22; x.fillStyle = 'rgba(20,20,40,.35)'; x.beginPath(); x.arc(px,py,r,0,7); x.fill(); x.strokeStyle = 'rgba(200,200,230,.35)'; x.lineWidth = 3; x.beginPath(); x.arc(px-1,py-1,r,3.4,5.8); x.stroke(); } }
    if (kind === 'glitch'){ x.strokeStyle = '#ff3af0'; x.lineWidth = 3; x.shadowColor = '#ff3af0'; x.shadowBlur = 10; for (let i=0;i<=8;i++){ x.beginPath(); x.moveTo(i*64,0); x.lineTo(i*64,h); x.stroke(); x.beginPath(); x.moveTo(0,i*64); x.lineTo(w,i*64); x.stroke(); } x.shadowBlur = 0; for (let i=0;i<20;i++){ x.fillStyle = ['#3affff','#ff3af0','#7a3aff'][i%3]; x.fillRect(Math.floor(Math.random()*8)*64+4, Math.floor(Math.random()*8)*64+4, 56, 56); } }
  });
}
function texPlane(w, h, tex, rep, mat={}){ tex.repeat.set(rep, rep*h/w); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial(Object.assign({map:tex, gradientMap:GM}, mat))); m.rotation.x = -Math.PI/2; m.receiveShadow = true; return m; }
// merge a list of positioned meshes into one geometry (for instanced bits)
function mergedGeo(build){ const g = new THREE.Group(); build(g); g.updateMatrixWorld(true); const geos = []; g.traverse(o => { if (o.isMesh){ const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); q.applyMatrix4(o.matrixWorld); geos.push(q); } });
  let n = 0; geos.forEach(q => n += q.attributes.position.count); const P = new Float32Array(n*3), N = new Float32Array(n*3); let off = 0; geos.forEach(q => { P.set(q.attributes.position.array, off*3); N.set(q.attributes.normal.array, off*3); off += q.attributes.position.count; });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P,3)); out.setAttribute('normal', new THREE.BufferAttribute(N,3)); return out; }
const TUFT = mergedGeo(g => { for (let i=0;i<5;i++){ const c = new THREE.Mesh(new THREE.ConeGeometry(.05,.42 + (i%2)*.15,4)); c.position.set((i-2)*.06, .2, (i%2)*.05); c.rotation.z = (i-2)*.22; g.add(c); } });
const FLOWER = mergedGeo(g => { const st = new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,.3,4)); st.position.y = .15; g.add(st); for (let i=0;i<5;i++){ const p = new THREE.Mesh(new THREE.SphereGeometry(.06,6,4)); const a = i*1.256; p.position.set(Math.cos(a)*.07, .32, Math.sin(a)*.07); p.scale.y = .5; g.add(p); } });
function scatter(parent, geo, mat, n, place, cols){
  const im = new THREE.InstancedMesh(geo, mat, n); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
  let k = 0; for (let tries=0; k<n && tries<n*4; tries++){ const r = place(); if (!r) continue; p.set(r[0], 0, r[1]); e.set(0, Math.random()*6.28, 0); q.setFromEuler(e); const sc = .7 + Math.random()*.7; s.set(sc, sc*(.8 + Math.random()*.5), sc); m.compose(p, q, s); im.setMatrixAt(k, m); if (cols){ c.set(cols[Math.floor(Math.random()*cols.length)]); c.offsetHSL(0, 0, (Math.random()-.5)*.08); im.setColorAt(k, c); } k++; }
  im.count = k; im.receiveShadow = true; parent.add(im); return im;
}
function staticGroup(build){ const g = new THREE.Group(); const c = {anim:[]}; build(g, c); mergeStatic(g, c); return shadowify(g); }
// ---------- wooden sign with painted letters ----------
function woodSign(text, col='#fff', w=5, posts=true){
  const t = canvasTex(512, 128, (x,W2,H) => { const pt = plankTex(0xb8783a).image; x.drawImage(pt, 0, 0, 512, 128, 0, 0, 512, 128); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0,0,W2,8); x.fillRect(0,H-8,W2,8);
    x.font = '76px LO, Arial Black, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 14; x.strokeStyle = '#1a0b2b'; x.lineJoin = 'round'; x.strokeText(text, W2/2, H/2+6); x.fillStyle = col; x.fillText(text, W2/2, H/2+6); });
  const g = new THREE.Group(); const board = ms(new THREE.BoxGeometry(w, w/4, .16), [tm(0x8a5a2a),tm(0x8a5a2a),tm(0x8a5a2a),tm(0x8a5a2a), new THREE.MeshToonMaterial({map:t, gradientMap:GM}), tm(0x8a5a2a)]); g.add(board);
  if (posts) for (const s of [-1,1]){ const p = ms(new THREE.CylinderGeometry(.1,.12,2.4,8), tm(0x7a4a22)); p.position.set(s*(w/2 - .3), -1.3, -.05); g.add(p); }
  return shadowify(g);
}
// ---------- home field with 3 bases ----------
function buildHome(){
  const home = new THREE.Group(); W.home = home; W.scene.add(home);
  home.add(texPlane(120, 60, grassTex(0x62c844, 0x4fae3a), 6));
  // mowing stripes
  for (let i=0;i<12;i++){ const st = new THREE.Mesh(new THREE.PlaneGeometry(10, 52), new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.035, depthWrite:false})); st.rotation.x = -Math.PI/2; st.position.set(-55 + i*10, .01, 0); if (i%2) home.add(st); }
  // dirt path with stepping stones
  const path = texPlane(84, 3.4, canvasTex(256,64,(x,w,h) => { x.fillStyle = '#d8b880'; x.fillRect(0,0,w,h); for (let i=0;i<200;i++){ x.fillStyle = `rgba(${Math.random()<.5?'150,110,60':'240,220,170'},.5)`; x.beginPath(); x.arc(Math.random()*w, Math.random()*h, 1 + Math.random()*2.5, 0, 7); x.fill(); } }), 10); path.position.set(0, .015, 9.6); home.add(path);
  home.add(staticGroup((g) => {
    for (let x=-40; x<=40; x+=2.3){ const s = ms(new THREE.CylinderGeometry(.55,.6,.12,8), tm(0xb8b0a8)); s.position.set(x + Math.random()*.4, .06, 9.6 + (Math.random()-.5)*.6); s.scale.z = .8; g.add(s); }
    // fence around the field
    for (let x=-56; x<=56; x+=2.8){ for (const z of [-27, 27]){ const p = ms(G.box, tm(0xfff6e6)); p.scale.set(.22,1.2,.22); p.position.set(x,.6,z); g.add(p); const tip = ms(new THREE.ConeGeometry(.16,.25,4), tm(0xfff6e6)); tip.position.set(x,1.32,z); tip.rotation.y = Math.PI/4; g.add(tip); } }
    for (let z=-27; z<=27; z+=2.8){ for (const x of [-56, 56]){ const p = ms(G.box, tm(0xfff6e6)); p.scale.set(.22,1.2,.22); p.position.set(x,.6,z); g.add(p); } }
    for (const z of [-27, 27]) for (const y of [.45, .9]){ const r = ms(G.box, tm(0xfff6e6)); r.scale.set(112,.12,.1); r.position.set(0,y,z); g.add(r); }
    for (const x of [-56, 56]) for (const y of [.45, .9]){ const r = ms(G.box, tm(0xfff6e6)); r.scale.set(.1,.12,54); r.position.set(x,y,0); g.add(r); }
    // trees, bushes, rocks
    for (let i=0;i<34;i++){ const x = (Math.random()-.5)*108, z = Math.random() < .5 ? -24 + Math.random()*5 : 15 + Math.random()*10; if (Math.abs(x) < 12 && z > 12 && z < 18) continue; if (BASES.some(b => Math.abs(x - b.x) < 11 && z > -12 && z < 12)) continue; tree(g, x, z, Math.random() < .3 ? 1 : 0); }
    for (let i=0;i<30;i++){ const x = (Math.random()-.5)*108, z = (Math.random()-.5)*50; if (BASES.some(b => Math.abs(x - b.x) < 11 && Math.abs(z - b.z) < 10) || Math.abs(z - 9.6) < 2.5) continue; bush(g, x, z); }
    for (let i=0;i<16;i++){ const x = (Math.random()-.5)*108, z = (Math.random()-.5)*50; if (BASES.some(b => Math.abs(x - b.x) < 11 && Math.abs(z - b.z) < 10) || Math.abs(z - 9.6) < 2.5) continue; rock(g, x, z, .4 + Math.random()*.6, 0xa8a8b0); }
  }));
  const awayFromStuff = () => { const x = (Math.random()-.5)*110, z = (Math.random()-.5)*52; if (BASES.some(b => Math.abs(x - b.x) < 9.6 && Math.abs(z - b.z) < 8.6) || Math.abs(z - 9.6) < 2) return null; return [x, z]; };
  scatter(home, TUFT, tm(0xffffff), 2600, awayFromStuff, [0x58c03a, 0x6ad04a, 0x4aa834, 0x7ad85a]);
  scatter(home, FLOWER, tm(0xffffff), 320, awayFromStuff, [0xffffff, 0xffe23b, 0xff8ab0, 0xb08aff, 0xff6a5a]);
  W.bases = BASES.map((b, i) => buildBase(home, b, i));
}
function tree(g, x, z, kind){
  const s = .9 + Math.random()*.5;
  const trunk = ms(new THREE.CylinderGeometry(.22*s,.32*s,1.6*s,8), tm(kind === 2 ? 0xb08a5a : 0x8a5a2a)); trunk.position.set(x,.8*s,z); g.add(trunk);
  if (kind === 2){ trunk.scale.y = 1.8; trunk.position.y = 1.4*s; trunk.rotation.z = .12; for (let i=0;i<7;i++){ const l = ms(G.sph, tm(i%2 ? 0x3ab04a : 0x2a9a3a)); l.scale.set(1.3*s,.1,.38*s); const a = i*.9; l.position.set(x + Math.cos(a)*.9*s + .3, 2.85*s, z + Math.sin(a)*.9*s); l.rotation.y = -a; l.rotation.z = -.45; g.add(l); } for (let i=0;i<3;i++){ const co = ms(G.sph, tm(0x7a4a2a)); co.scale.setScalar(.16); co.position.set(x + .3 + (i-1)*.18, 2.7*s, z + .1); g.add(co); } return; }
  if (kind === 4){ for (let i=0;i<4;i++){ const c = ms(G.cone, tm(0x2a7a4a)); c.scale.set((1.5-i*.3)*s, 1.2*s, (1.5-i*.3)*s); c.position.set(x, (1.6 + i*.75)*s, z); g.add(c); const sn = ms(G.cone, tm(0xffffff)); sn.scale.set((1.0-i*.22)*s, .5*s, (1.0-i*.22)*s); sn.position.set(x, (1.95 + i*.75)*s, z); g.add(sn); } return; }
  if (kind === 3){ trunk.material = tm(0x2a1a1a); for (let i=0;i<3;i++){ const b = ms(new THREE.CylinderGeometry(.05,.1,1,6), tm(0x2a1a1a)); b.position.set(x + (i-1)*.4, 1.9*s, z); b.rotation.z = (i-1)*.7; g.add(b); } return; }
  const cols = kind === 1 ? [0xe8783a, 0xf0a03a, 0xd8582a] : [0x3ab84a, 0x4ac85a, 0x2aa03a];
  const blobs = [[0,2.3,0,1.1],[.7,1.9,.2,.8],[-.7,1.95,-.1,.85],[.1,2.9,-.1,.8],[-.2,2.1,.6,.7]];
  blobs.forEach(([bx,by,bz,r],i) => { const l = ms(new THREE.IcosahedronGeometry(1,1), tm(cols[i%3])); l.scale.setScalar(r*s); l.position.set(x + bx*s, by*s, z + bz*s); g.add(l); });
  if (kind === 0 && Math.random() < .4) for (let i=0;i<4;i++){ const ap = ms(G.sph, tm(0xe8263a)); ap.scale.setScalar(.13); const a = i*1.6; ap.position.set(x + Math.cos(a)*.9*s, 2.1*s, z + Math.sin(a)*.9*s); g.add(ap); }
}
function bush(g, x, z){ const c = [0x3aa83a, 0x4ab84a][Math.floor(Math.random()*2)]; for (let i=0;i<3;i++){ const b = ms(new THREE.IcosahedronGeometry(1,1), tm(c)); b.scale.setScalar(.45 + Math.random()*.25); b.position.set(x + (i-1)*.45, .35, z + Math.random()*.3); g.add(b); } if (Math.random() < .5) for (let i=0;i<3;i++){ const f = ms(G.sph, tm(0xff6a8a), 0); f.scale.setScalar(.08); f.position.set(x + (i-1)*.4, .75, z + .3); g.add(f); } }
function rock(g, x, z, s, c){ const r = ms(new THREE.DodecahedronGeometry(1, 0), tm(c)); r.scale.set(s*1.2, s*.8, s); r.position.set(x, s*.4, z); r.rotation.set(Math.random(), Math.random()*3, 0); g.add(r); }
// one base: wooden kitchen with pot on a fire pit, dice table, display shelves (owner -1 = you)
function buildBase(home, b, i){
  const base = {i, owner:b.owner, x:b.x, z:b.z, slots:[], items:[]};
  const g = new THREE.Group(); g.position.set(b.x, 0, b.z); home.add(g); base.g = g;
  const mine = b.owner < 0, accent = mine ? 0xe0263f : (b.owner === 0 ? 0x2ab05a : 0xff8a1a);
  const deck = texPlane(18, 16, plankTex(mine ? 0xd89a5a : 0xc8905a), 2); deck.position.y = .2; g.add(deck);
  g.add(staticGroup((s) => {
    // deck edge + steps
    const edge = ms(G.box, tm(0x9a6234)); edge.scale.set(18.2,.2,16.2); edge.position.y = .1; s.add(edge);
    for (let k=0;k<2;k++){ const st = ms(G.box, tm(0xb8783a)); st.scale.set(4,.1,.5); st.position.set(0,.05 + k*.0, 8.3 + k*.0); s.add(st); }
    // back wall + display shelves (front tier low, back tier high)
    const wall = ms(G.box, tm(0xc8884a)); wall.scale.set(17.6, 3, .3); wall.position.set(0, 1.7, -7.7); s.add(wall);
    for (let k=0;k<9;k++){ const ln = new THREE.Mesh(G.box, tm(0xa86a34)); ln.scale.set(.06, 3, .32); ln.position.set(-8 + k*2, 1.7, -7.68); s.add(ln); }
    const front = ms(G.box, tm(0xa86a34)); front.scale.set(16.4,.5,1.5); front.position.set(0,.45,-4.7); s.add(front);
    const back = ms(G.box, tm(0xa86a34)); back.scale.set(16.4,1.4,1.5); back.position.set(0,.9,-6.6); s.add(back);
    const trim1 = ms(G.box, tm(accent)); trim1.scale.set(16.5,.12,1.55); trim1.position.set(0,.66,-4.7); s.add(trim1);
    const trim2 = ms(G.box, tm(accent)); trim2.scale.set(16.5,.12,1.55); trim2.position.set(0,1.56,-6.6); s.add(trim2);
    // plates on every slot
    for (let k=0;k<18;k++){ const row = k < 9 ? 0 : 1, col = k % 9; const pl = ms(new THREE.CylinderGeometry(.6,.5,.07,20), tm(0xffffff)); pl.position.set(-7 + col*1.75, row ? 1.66 : .76, row ? -6.6 : -4.7); s.add(pl); }
    // awning on posts over the back wall
    for (const sx of [-8.6, 8.6]){ const p = ms(new THREE.CylinderGeometry(.16,.18,4.2,8), tm(0x8a5a2a)); p.position.set(sx, 2.3, -7.4); s.add(p); }
    const aw = new THREE.Mesh(new THREE.BoxGeometry(18, .1, 2.4), new THREE.MeshToonMaterial({map:stripeTex(hex(accent), '#ffffff', 18), gradientMap:GM})); aw.position.set(0, 4.25, -6.9); aw.rotation.x = .32; s.add(aw);
    for (let k=0;k<18;k++){ const sc = ms(new THREE.CylinderGeometry(.5,.5,.1,12,1,false,0,Math.PI), tm(k%2 ? 0xffffff : accent)); sc.rotation.z = Math.PI/2; sc.rotation.y = Math.PI/2; sc.position.set(-8.5 + k + .5, 3.85, -5.75); s.add(sc); }
    // fire pit: stones + logs
    for (let k=0;k<9;k++){ const a = k/9*6.28; rock(s, -4.2 + Math.cos(a)*1.45, 2 + Math.sin(a)*1.45, .38, k%2 ? 0x8a8a94 : 0x9a9aa4); }
    for (let k=0;k<3;k++){ const lg = ms(new THREE.CylinderGeometry(.15,.15,1.9,8), tm(0x6a3a1a)); lg.rotation.z = Math.PI/2; lg.rotation.y = k*1.05; lg.position.set(-4.2, .38, 2); s.add(lg); }
    for (let k=0;k<3;k++){ const st = ms(new THREE.CylinderGeometry(.08,.08,1.3,8), tm(0x3a3a44)); const a = k/3*6.28 + .5; st.position.set(-4.2 + Math.cos(a)*1.05, .85, 2 + Math.sin(a)*1.05); st.rotation.set(Math.sin(a)*.25, 0, -Math.cos(a)*.25); s.add(st); }
    // dice table with checkered cloth
    const top = ms(new THREE.CylinderGeometry(1.45,1.45,.16,28), tm(0xffffff, {map:checkTex('#e0263f','#ffffff')})); top.position.set(4.2, 1.15, 2); s.add(top);
    const cloth = ms(new THREE.CylinderGeometry(1.48,1.6,.45,28,1,true), tm(0xffffff, {map:checkTex('#e0263f','#ffffff'), side:THREE.DoubleSide})); cloth.position.set(4.2, .9, 2); s.add(cloth);
    const leg = ms(new THREE.CylinderGeometry(.22,.4,.9,12), tm(0x7a4a2a)); leg.position.set(4.2,.6,2); s.add(leg);
    // corner barrels + crates
    for (const [cx, cz] of [[-8.2, 6.8],[8.2, 6.8]]){ const br = ms(lathe([[0,0],[.45,0],[.55,.45],[.45,.9],[0,.9]], 14), tm(0x9a5a2a)); br.position.set(cx,.2,cz); s.add(br); for (const y of [.15,.75]){ const hp = ms(new THREE.TorusGeometry(.5,.035,6,16), tm(0x5a5a64)); hp.rotation.x = Math.PI/2; hp.position.set(cx,.2 + y,cz); hp.scale.setScalar(y < .5 ? .97 : .93); s.add(hp); } }
    const cr = ms(G.box, tm(0xc8904a)); cr.scale.setScalar(.9); cr.position.set(-8, .65, 5.6); cr.rotation.y = .3; s.add(cr);
  }));
  const sign = woodSign(mine ? 'YOUR KITCHEN' : BOTS[b.owner].name, mine ? '#ffe23b' : '#fff', 6, false); sign.position.set(0, 4.75, -5.55); sign.rotation.x = -.25; g.add(sign); base.sign = sign;
  // pot (own mesh so it can change)
  const pot = new THREE.Group(); pot.position.set(-4.2, .55, 2); g.add(pot); base.pot = pot;
  const dice = new THREE.Group(); dice.position.set(4.2, 1.75, 2); g.add(dice); base.dice = dice;
  // fire: toon flame cones + glow
  base.flames = [];
  for (let k=0;k<5;k++){ const f = new THREE.Mesh(G.cone, new THREE.MeshBasicMaterial({color:[0xff5a1a,0xff9a1a,0xffd23b][k%3]})); const a = k*1.25; f.userData = {x:-4.2 + Math.cos(a)*.45, z:2 + Math.sin(a)*.45, o:Math.random()*6}; g.add(f); base.flames.push(f); }
  const glow = sprite(SOFT, 0xff8a2a, 1, .5); glow.scale.setScalar(4); glow.position.set(-4.2, .8, 2); g.add(glow); base.glow = glow;
  for (let k=0;k<18;k++){ const row = k < 9 ? 0 : 1, col = k % 9; base.slots.push(new THREE.Vector3(-7 + col*1.75, row ? 1.7 : .8, row ? -6.6 : -4.7)); }
  if (mine){ // portal to the zones
    const pg = portalPad('#7afff0', '#2a5aff', 0x7afff0, 'ZONES'); pg.position.set(0, .2, 6.4); g.add(pg); base.portal = pg.userData.swirl; base.portalG = pg;
  }
  return base;
}
function potMesh(potId){
  const P = POTS.find(p => p.id === potId);
  const g = new THREE.Group();
  const col = potId === 'rusty' ? 0x5a4a44 : P.col;
  const body = ms(lathe([[0,0],[.7,0],[1.15,.25],[1.32,.7],[1.22,1.12],[1.36,1.2],[1.4,1.32],[1.15,1.3],[1.06,1.15],[0,1.15]], 32), potId === 'rainp' ? tm(0xffffff, {map:bunTex('rainbow')}) : tm(col, potId === 'rusty' ? {} : {emissive:new THREE.Color(P.col).multiplyScalar(.12)}));
  g.add(body);
  if (potId === 'rusty') for (let i=0;i<6;i++){ const r = new THREE.Mesh(G.sph, tm(0x9a5a2a)); r.scale.set(.18,.12,.05); const a = i*1.1; r.position.set(Math.cos(a)*1.27, .5 + (i%3)*.2, Math.sin(a)*1.27); r.lookAt(0, r.position.y, 0); g.add(r); }
  const band = ms(new THREE.TorusGeometry(1.3,.06,8,32), tm(0x2a2a34)); band.rotation.x = Math.PI/2; band.position.y = .7; band.scale.setScalar(1.01); g.add(band);
  for (const s of [-1,1]){ const h = ms(new THREE.TorusGeometry(.26,.07,8,16), tm(0x2a2a34)); h.position.set(s*1.42, 1.05, 0); h.rotation.y = Math.PI/2; g.add(h); }
  const soup = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), tm(0xff9a3a, {emissive:0x5a2a00})); soup.rotation.x = -Math.PI/2; soup.position.y = 1.18; g.add(soup);
  const ladle = ms(new THREE.CylinderGeometry(.04,.04,1.6,6), tm(0xc8c8d0)); ladle.position.set(.5, 1.6, -.2); ladle.rotation.z = -.5; g.add(ladle);
  g.userData.soup = soup;
  return shadowify(g);
}
const DICE_TEX = {};
function diceMesh(id){
  const D = DICE.find(d => d.id === id);
  if (!DICE_TEX[id]) DICE_TEX[id] = [1,2,3,4,5,6].map(n => canvasTex(128,128,(x)=>{ x.fillStyle = D.col; x.fillRect(0,0,128,128); const g = x.createRadialGradient(64,64,30,64,64,90); g.addColorStop(0,'rgba(255,255,255,0)'); g.addColorStop(1,'rgba(0,0,0,.2)'); x.fillStyle = g; x.fillRect(0,0,128,128); x.fillStyle = id === 'basic' ? '#3a1a0a' : '#1a0b2b'; const P = {1:[[64,64]],2:[[34,34],[94,94]],3:[[30,30],[64,64],[98,98]],4:[[34,34],[94,34],[34,94],[94,94]],5:[[30,30],[98,30],[64,64],[30,98],[98,98]],6:[[34,28],[94,28],[34,64],[94,64],[34,100],[94,100]]}[n]; for (const [a,b] of P){ x.beginPath(); x.arc(a,b,12,0,7); x.fill(); } }));
  const mats = DICE_TEX[id].map(t => new THREE.MeshToonMaterial({map:t, gradientMap:GM, emissive: id === 'basic' ? 0 : new THREE.Color(D.col).multiplyScalar(.12)}));
  const geo = new THREE.BoxGeometry(1,1,1,4,4,4); const p = geo.attributes.position, v = new THREE.Vector3(); for (let i=0;i<p.count;i++){ v.fromBufferAttribute(p, i); const c = v.clone().clampScalar(-.36,.36); const d = v.clone().sub(c); if (d.length() > 0) d.setLength(.14); p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z); } geo.computeVertexNormals();
  return shadowify(ms(geo, mats, 1.06));
}
// flat magic pad you step on
function portalPad(c1, c2, glowCol, label){
  const pg = new THREE.Group();
  pg.add(staticGroup((s) => { const ped = ms(new THREE.CylinderGeometry(1.75,1.95,.22,32), tm(0xa8a8b4)); ped.position.y = .11; s.add(ped);
    for (let k=0;k<12;k++){ const a = k/12*6.28; const st = ms(G.box, tm(k%2 ? 0x8a8a98 : 0xb8b8c4)); st.scale.set(.7,.16,.45); st.position.set(Math.cos(a)*1.72, .26, Math.sin(a)*1.72); st.rotation.y = -a + Math.PI/2; s.add(st); }
    for (let k=0;k<4;k++){ const a = k/4*6.28 + .78; const pl = ms(new THREE.CylinderGeometry(.13,.16,1,8), tm(0xb8b8c4)); pl.position.set(Math.cos(a)*1.95, .6, Math.sin(a)*1.95); s.add(pl); } }));
  const sw = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshBasicMaterial({map:canvasTex(256,256,(x)=>{ const gg = x.createRadialGradient(128,128,0,128,128,128); gg.addColorStop(0,'#ffffff'); gg.addColorStop(.45,c1); gg.addColorStop(1,c2); x.fillStyle = gg; x.fillRect(0,0,256,256); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 9; x.lineCap = 'round'; for (let a=0;a<10;a++){ x.beginPath(); x.arc(128,128,22+a*10,a*1.3,a*1.3+2.4); x.stroke(); } }), transparent:true, opacity:.95}));
  sw.rotation.x = -Math.PI/2; sw.position.y = .24; pg.add(sw); pg.userData.swirl = sw;
  pg.userData.orbs = []; for (let k=0;k<4;k++){ const o = sprite(SOFT, glowCol, 1, .9); o.scale.setScalar(.7); const a = k/4*6.28 + .78; o.position.set(Math.cos(a)*1.95, 1.2, Math.sin(a)*1.95); pg.add(o); }
  const sp = []; for (let k=0;k<14;k++){ const s = sprite(STARTEX, glowCol, 1, .9); s.userData.o = Math.random(); s.userData.a = Math.random()*6.28; pg.add(s); sp.push(s); } pg.userData.sparks = sp;
  const sg = woodSign(label, c1, 2.4); sg.position.set(3.1, 1.9, -.4); sg.rotation.y = -.35; pg.add(sg);
  return pg;
}
function animPortal(pg, t, dt){ if (!pg) return; pg.userData.swirl.rotation.z -= dt*1.6; pg.userData.sparks.forEach(s => { const u = (s.userData.o + t*.5)%1; s.position.set(Math.cos(s.userData.a + t)*1.2*(1-u*.5), .3 + u*2.4, Math.sin(s.userData.a + t)*1.2*(1-u*.5)); s.scale.setScalar(.3*Math.sin(u*Math.PI)); }); }
// ---------- zones ----------
function buildZone(zi){
  if (W.zone){ W.scene.remove(W.zone); }
  const Z = ZONES[zi]; const zg = new THREE.Group(); zg.position.copy(ZONE_POS); W.zone = zg; W.scene.add(zg); W.zoneI = zi;
  const kind = Z.props;
  zg.add(texPlane(80, 80, zoneTex(kind, Z), kind === 'city' ? 5 : 4, kind === 'glitch' ? {emissive:0x1a0a2a} : {}));
  zg.add(staticGroup((g) => {
    // fence ring (fits the theme)
    const fc = {farm:0x8a5a2a, city:0x5a5a66, beach:0xb88a5a, volcano:0x3a2222, snow:0xe8f0ff, space:0x8a8aa8, glitch:0xff3af0}[kind];
    for (let a=0;a<48;a++){ const ang = a/48*6.28; const p = ms(G.box, tm(fc)); p.scale.set(.3, 1.3, .3); p.position.set(Math.cos(ang)*26, .65, Math.sin(ang)*26); g.add(p); const r = ms(G.box, tm(fc)); r.scale.set(3.5, .14, .12); r.position.set(Math.cos(ang + .065)*26, .9, Math.sin(ang + .065)*26); r.rotation.y = -ang - .065 + Math.PI/2; g.add(r); const r2 = r.clone(); r2.position.y = .45; g.add(r2); }
    for (let i=0;i<46;i++){ const a = Math.random()*6.28, r = 18 + Math.random()*16; const x = Math.cos(a)*r, z = Math.sin(a)*r; if (z > 13 && Math.abs(x) < 6) continue; prop(g, kind, x, z); }
    for (let i=0;i<26;i++){ const a = Math.random()*6.28, r = 5 + Math.random()*13; const x = Math.cos(a)*r, z = Math.sin(a)*r; if (z > 12 && Math.abs(x) < 5) continue; smallProp(g, kind, x, z); }
  }));
  const free = () => { const a = Math.random()*6.28, r = Math.random()*25; const x = Math.cos(a)*r, z = Math.sin(a)*r; return z > 15 && Math.abs(x) < 3 ? null : [x, z]; };
  if (kind === 'farm' || kind === 'beach') scatter(zg, TUFT, tm(0xffffff), 1400, free, kind === 'farm' ? [0x58c03a, 0x6ad04a, 0x4aa834] : [0x9ac85a, 0xb8d87a]);
  if (kind === 'farm') scatter(zg, FLOWER, tm(0xffffff), 220, free, [0xffffff, 0xffe23b, 0xff8ab0, 0xb08aff]);
  if (kind === 'snow') scatter(zg, TUFT, tm(0xffffff), 500, free, [0xffffff, 0xe0f0ff]);
  if (kind === 'volcano') scatter(zg, TUFT, tm(0xffffff, {emissive:0x5a1a00}), 300, free, [0xff5a1a, 0xffa01a]);
  const pg = portalPad('#fff2a0', '#ff9a1a', 0xffc81f, 'HOME'); pg.position.set(0, 0, 19); zg.add(pg); W.zonePortal = pg.userData.swirl; W.zonePortalG = pg;
  const zs = woodSign(Z.n.toUpperCase(), '#fff', 6); zs.position.set(0, 3.2, -27); zg.add(zs);
  W.runners = []; W.zoneSpawnT = 0;
}
function prop(g, kind, x, z){
  const R = Math.random();
  switch (kind){
    case 'farm': if (R < .18){ barn(g, x, z); } else if (R < .35){ for (let i=0;i<2;i++){ const h = ms(new THREE.CylinderGeometry(.6,.6,1.1,14), tm(0xe8c860)); h.rotation.z = Math.PI/2; h.position.set(x + i*1.3, .6, z); g.add(h); } } else tree(g, x, z, R < .5 ? 1 : 0); break;
    case 'city': if (R < .7){ const h = 4 + Math.random()*9, w = 3 + Math.random()*1.5; const c = [0x6a8ab8,0xd8c8b8,0xd8a070,0x8a6ab8,0x5ab0a0][Math.floor(Math.random()*5)]; const b = ms(G.box, tm(c)); b.scale.set(w, h, w); b.position.set(x, h/2, z); g.add(b); const rf = ms(G.box, tm(new THREE.Color(c).multiplyScalar(.7).getHex())); rf.scale.set(w + .3, .3, w + .3); rf.position.set(x, h, z); g.add(rf);
        for (let k=1.2;k<h-.6;k+=1.3) for (let q=-1;q<=1;q++){ for (const side of [0, 1, 2, 3]){ const wd = new THREE.Mesh(G.box, tm(Math.random() < .4 ? 0xfff2a0 : 0x8ab8e8, {emissive:0x202030})); const a = side*Math.PI/2; wd.scale.set(.55,.7,.06); wd.position.set(x + Math.sin(a)*(w/2 + .02) + Math.cos(a)*q*w*.28, k, z + Math.cos(a)*(w/2 + .02) - Math.sin(a)*q*w*.28); wd.rotation.y = a; g.add(wd); } } }
      else { const p = ms(new THREE.CylinderGeometry(.08,.1,3.4,8), tm(0x3a3a44)); p.position.set(x,1.7,z); g.add(p); const l = ms(G.sph, tm(0xfff2a0, {emissive:0x8a7a3a})); l.scale.setScalar(.3); l.position.set(x,3.45,z); g.add(l); car(g, x + 2, z); } break;
    case 'beach': if (R < .5) tree(g, x, z, 2); else if (R < .7){ const p = ms(new THREE.CylinderGeometry(.05,.05,2.4,6), tm(0xffffff)); p.position.set(x,1.2,z); g.add(p); const u = ms(new THREE.ConeGeometry(1.5,.6,12), tm(0xffffff, {map:stripeTex('#ff5a8a','#ffffff',12)})); u.position.set(x,2.4,z); g.add(u); const tw = ms(G.box, tm(0x3ab0ff)); tw.scale.set(1.8,.05,.9); tw.position.set(x + 1, .03, z + .5); g.add(tw); } else { for (let i=0;i<3;i++){ const c = ms(new THREE.CylinderGeometry(.4 - i*.1,.5 - i*.1,.5,8), tm(0xe8cc88)); c.position.set(x, .25 + i*.5, z); g.add(c); } } break;
    case 'volcano': if (R < .22){ const v = ms(new THREE.CylinderGeometry(1,3.6,4.5,14,1,true), tm(0x4a2a2a, {side:THREE.DoubleSide})); v.position.set(x,2.2,z); g.add(v); const l = new THREE.Mesh(new THREE.CircleGeometry(1.05,16), tm(0xff5a1a, {emissive:0xcc4400})); l.rotation.x = -Math.PI/2; l.position.set(x,4.2,z); g.add(l); } else if (R < .45){ const l = new THREE.Mesh(new THREE.CircleGeometry(1.4 + Math.random(),18), tm(0xff6a1a, {emissive:0xcc4400})); l.rotation.x = -Math.PI/2; l.position.set(x,.03,z); g.add(l); } else if (R < .6) tree(g, x, z, 3); else rock(g, x, z, .8 + Math.random(), 0x3a2626); break;
    case 'snow': if (R < .65) tree(g, x, z, 4); else if (R < .8){ for (let i=0;i<3;i++){ const b = ms(G.sph, tm(0xffffff)); b.scale.setScalar(.6 - i*.15); b.position.set(x, .5 + i*.85 - i*i*.1, z); g.add(b); } const n = ms(new THREE.ConeGeometry(.08,.4,8), tm(0xff8a1a)); n.rotation.x = Math.PI/2; n.position.set(x, 1.85, z + .4); g.add(n); } else rock(g, x, z, .8, 0xc8e8ff); break;
    case 'space': if (R < .5) rock(g, x, z, .6 + Math.random(), 0x8a8aa8); else if (R < .75){ const cr = ms(new THREE.TorusGeometry(1.4,.35,6,20), tm(0x7a7a98)); cr.rotation.x = Math.PI/2; cr.position.set(x,.1,z); cr.scale.z = .5; g.add(cr); } else { const k = ms(new THREE.OctahedronGeometry(.7), tm(0x8af0ff, {emissive:0x1a5a7a})); k.scale.y = 1.8; k.position.set(x, 1.1, z); g.add(k); } if (R < .08){ const p = ms(G.sph, tm([0xff8a3a,0x6ab0ff,0xd8b070][Math.floor(Math.random()*3)])); p.scale.setScalar(4); p.position.set(x*2, 24, z*2 - 40); g.add(p); } break;
    case 'glitch': { const b = ms(G.box, tm([0xff3af0,0x3affff,0x7a3aff][Math.floor(Math.random()*3)], {emissive:0x3a0a4a})); const s = .8 + Math.random()*2; b.scale.setScalar(s); b.position.set(x, s/2 + Math.random()*2.5, z); b.rotation.set(Math.random(), Math.random(), 0); g.add(b); break; }
  }
}
function barn(g, x, z){ const h = ms(G.box, tm(0xd8261a)); h.scale.set(4,3,3.2); h.position.set(x,1.5,z); g.add(h); const r = ms(new THREE.CylinderGeometry(2.2,2.2,3.4,3,1), tm(0x7a2a1a)); r.rotation.z = Math.PI/2; r.rotation.x = Math.PI/2; r.scale.set(1, 1, .45); r.position.set(x,3.5,z); r.rotation.y = 0; g.add(r);
  const d = ms(G.box, tm(0xffffff)); d.scale.set(1.6,2,.1); d.position.set(x, 1, z + 1.62); g.add(d); for (const s of [-1,1]){ const xb = new THREE.Mesh(G.box, tm(0xd8261a)); xb.scale.set(.12,2.4,.05); xb.position.set(x, 1, z + 1.68); xb.rotation.z = s*.68; g.add(xb); } }
function car(g, x, z){ const c = [0xe0263f,0x2a6ad0,0xffd21f][Math.floor(Math.random()*3)]; const b = ms(G.box, tm(c)); b.scale.set(1.2,.6,2.4); b.position.set(x,.55,z); g.add(b); const t = ms(G.box, tm(0x8ab8e8)); t.scale.set(1.1,.5,1.3); t.position.set(x,1.05,z - .1); g.add(t); for (const [wx,wz] of [[-.6,-.8],[.6,-.8],[-.6,.8],[.6,.8]]){ const w = ms(new THREE.CylinderGeometry(.28,.28,.2,12), tm(0x1a1a1a)); w.rotation.z = Math.PI/2; w.position.set(x + wx, .28, z + wz); g.add(w); } }
function smallProp(g, kind, x, z){
  if (kind === 'farm') return Math.random() < .5 ? bush(g, x, z) : rock(g, x, z, .35, 0xa8a8b0);
  if (kind === 'city'){ const h = ms(new THREE.CylinderGeometry(.18,.22,.6,10), tm(0xe0263f)); h.position.set(x,.3,z); g.add(h); return; }
  if (kind === 'beach'){ const s = ms(new THREE.SphereGeometry(.25,10,6,0,6.3,0,1.6), tm(0xffb0c0)); s.position.set(x,0,z); g.add(s); return; }
  if (kind === 'volcano') return rock(g, x, z, .4, 0x4a2a2a);
  if (kind === 'snow') return rock(g, x, z, .45, 0xffffff);
  if (kind === 'space') return rock(g, x, z, .35, 0xa8a8c0);
  const b = ms(G.box, tm(0x3affff, {emissive:0x0a4a4a})); b.scale.setScalar(.35); b.position.set(x,.2,z); g.add(b);
}
// ---------- runners: little jiggly burgers carrying an ingredient ----------
const RUNNER_TPL = {};
const BUBBLE = canvasTex(128, 128, (x) => { x.fillStyle = '#1a0b2b'; x.beginPath(); x.arc(64,58,56,0,7); x.fill(); x.beginPath(); x.moveTo(50,108); x.lineTo(64,127); x.lineTo(78,108); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(64,58,48,0,7); x.fill(); x.beginPath(); x.moveTo(54,100); x.lineTo(64,116); x.lineTo(74,100); x.fill(); });
function runnerBurgerFor(ing){ const list = B.filter(b => b.ing.includes(ing) && !b.look.eternal); list.sort((a,b) => RORDER.indexOf(a.r) - RORDER.indexOf(b.r)); return (list[0] || BID.classic).id; }
function makeRunner(ing){
  if (!RUNNER_TPL[ing]){
    const g = new THREE.Group();
    const bb = buildBurger(runnerBurgerFor(ing)); bb.scale.setScalar(.9); bb.position.y = .5; g.add(bb); g.userData.bb = bb;
    for (const s of [-1,1]){ const l = ms(new THREE.CapsuleGeometry(.085,.26,4,8), tm(0xffd2a8)); l.position.set(s*.24,.25,0); g.add(l); const f = ms(new THREE.CapsuleGeometry(.1,.12,4,8), tm(0xffffff)); f.rotation.x = Math.PI/2; f.position.set(s*.24,.05,.07); l.add(f); f.position.set(0,-.2,.07); }
    for (const s of [-1,1]){ const a = ms(new THREE.CapsuleGeometry(.06,.22,4,8), tm(0xffd2a8)); a.position.set(s*.7,.75,0); a.rotation.z = s*.9; g.add(a); }
    shadowify(g);
    RUNNER_TPL[ing] = g;
  }
  const r = RUNNER_TPL[ing].clone(true);
  const holder = new THREE.Group(); const bub = new THREE.Sprite(new THREE.SpriteMaterial({map:BUBBLE, depthWrite:false})); bub.scale.setScalar(1.15); holder.add(bub);
  const icon = ingMesh(ing); icon.scale.multiplyScalar(1.35); icon.position.set(0, .05, .4); holder.add(icon); holder.position.y = 2.25; r.add(holder);
  const glow = sprite(SOFT, 0xfff2a0, 1, 0); glow.scale.setScalar(2.6); glow.position.y = .9; r.add(glow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.6,.82,28).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0xffe23b, transparent:true, opacity:0})); ring.position.y = .05; r.add(ring);
  r.userData = {ing, holder, icon, glow, ring, legs:r.children.filter(c => c.isMesh && c.geometry.type === 'CapsuleGeometry' && c.position.y < .5), vel:new THREE.Vector3(), t:Math.random()*10, slow:0, dir:Math.random()*6.28, think:0, stamina:1, tired:0};
  return r;
}
// ---------- player ----------
function buildPlayer(){
  if (W.player) W.scene.remove(W.player);
  const p = buildPerson(S.look); p.scale.setScalar(.85); W.scene.add(p);
  const net = buildNet(); net.position.y = -.42; p.userData.arms[1].add(net); p.userData.net = net;
  const bat = buildBat(); bat.rotation.x = Math.PI; bat.position.y = -.4; bat.visible = false; p.userData.arms[1].add(bat); p.userData.bat = bat;
  // swing trail
  const tr = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.7, 24, 1, 1.4, 2.0), new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false})); tr.rotation.set(0, Math.PI/2, 0); tr.position.set(.46, 1.15, 0); p.add(tr); p.userData.trail = tr;
  shadowify(p);
  if (W.pl) p.position.copy(W.pl.pos);
  W.player = p;
}
// name above a player's head: just outlined letters, no box
function nameTag(text, col='#fff'){ const t = canvasTex(512, 128, (x,W2,H) => { x.font = '64px LO, Arial Black, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#1a0b2b'; x.strokeText(text, W2/2, H/2); x.fillStyle = col; x.fillText(text, W2/2, H/2); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:t, depthWrite:false, transparent:true})); s.scale.set(3, .75, 1); return s; }
