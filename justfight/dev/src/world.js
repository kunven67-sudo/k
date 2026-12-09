// The city block: two streets crossing, raised sidewalks, buildings with windows and shop fronts, street stuff.
import * as THREE from 'three';

export const ROAD = 7, WALK = 12, LIMIT = 58, CURB = 0.15;
const rnd = (a, b) => a + Math.random() * (b - a);

export class World {
  constructor(scene, renderer, tex) {
    this.scene = scene; this.boxes = []; this.props = []; this.tex = tex;
    this.makeSky(renderer);
    this.makeGround();
    this.makeBuildings();
    this.makeProps();
  }
  // --- helpers used by everything ---
  onRoad(x, z) { return Math.abs(z) < ROAD || Math.abs(x) < ROAD; }
  groundY(x, z) { return this.onRoad(x, z) ? 0 : CURB; }
  hitWall(p) { for (const b of this.boxes) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y < b.h) return true; return false; }
  // push a circle (x,z,r) out of every box; returns true if it touched
  push(p, r, h = 2) {
    let hit = false;
    for (const b of this.boxes) {
      if (p.y > b.h || p.y + h < (b.y0 || 0)) continue;
      const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
      let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        hit = true;
        if (d2 < 1e-8) { // inside: leave by the nearest side
          const o = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...o), i = o.indexOf(m);
          if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r;
        } else { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      }
    }
    const L = LIMIT + 10;
    p.x = Math.max(-L, Math.min(L, p.x)); p.z = Math.max(-L, Math.min(L, p.z));
    return hit;
  }
  // how far a ray can go before a box (for the camera)
  rayDist(o, d, max) {
    let best = max;
    for (const b of this.boxes) {
      let t0 = 0, t1 = best; const lo = [b.x0, b.y0 || -1, b.z0], hi = [b.x1, b.h, b.z1], oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z]; let ok = true;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(dd[a]) < 1e-6) { if (oo[a] < lo[a] || oo[a] > hi[a]) { ok = false; break; } continue; }
        let ta = (lo[a] - oo[a]) / dd[a], tb = (hi[a] - oo[a]) / dd[a]; if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < best) best = t0;
    }
    return best;
  }
  addBox(x0, z0, x1, z1, h, y0 = 0) { const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), h, y0 }; this.boxes.push(b); return b; }

  makeSky(renderer) {
    const top = new THREE.Color(0x4f7fb8), hor = new THREE.Color(0xc9d6df), bot = new THREE.Color(0x8a8f92);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: top }, hor: { value: hor }, bot: { value: bot }, sun: { value: new THREE.Vector3(0.45, 0.62, 0.35).normalize() } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 top, hor, bot, sun; varying vec3 vD;
        void main(){ float y = vD.y; vec3 c = y > 0.0 ? mix(hor, top, pow(clamp(y,0.0,1.0), 0.6)) : mix(hor, bot, clamp(-y*4.0,0.0,1.0));
          float s = max(dot(normalize(vD), sun), 0.0); c += vec3(1.0,0.9,0.7) * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.25);
          // soft clouds
          vec2 p = vD.xz / max(0.12, vD.y) * 1.3; float n = sin(p.x*1.7+sin(p.y*1.3))*sin(p.y*1.9+sin(p.x*0.7)); c = mix(c, vec3(0.95), smoothstep(0.35, 0.9, n) * 0.35 * smoothstep(0.02, 0.2, y));
          gl_FragColor = vec4(c, 1.0); }` }));
    sky.renderOrder = -1; sky.frustumCulled = false; this.scene.add(sky); this.sky = sky;
    this.scene.fog = new THREE.Fog(0xb8c4cc, 45, 160);
    // environment light for shiny stuff (glass, wet blood)
    const pm = new THREE.PMREMGenerator(renderer); const es = new THREE.Scene(); es.add(sky.clone());
    const gnd = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x55595c })); gnd.position.y = -2; es.add(gnd);
    this.scene.environment = pm.fromScene(es, 0.02).texture; this.scene.environmentIntensity = 0.6;
    const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x5b5148, 0.9); this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(45, 62, 35); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = sc.bottom = -22; sc.right = sc.top = 22; sc.near = 1; sc.far = 160;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; this.scene.add(sun, sun.target); this.sun = sun;
  }
  follow(p) { // shadows stay around the player
    const s = this.sun; s.target.position.set(Math.round(p.x), 0, Math.round(p.z)); s.position.copy(s.target.position).add(new THREE.Vector3(45, 62, 35)); }

  mat(name, rep, opts = {}) {
    const T = this.tex, set = t => { if (!t) return t; t = t.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.needsUpdate = true; return t; };
    const m = new THREE.MeshStandardMaterial({ map: set(T[name + '_d']), normalMap: set(T[name + '_n']), roughnessMap: set(T[name + '_r']), ...opts });
    if (m.map) m.map.colorSpace = THREE.SRGBColorSpace; return m;
  }
  makeGround() {
    const S = 140;
    // road: asphalt with painted lines drawn in the shader from world position
    const road = this.mat('asphalt_02', 1, { roughness: 1 });
    road.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nfloat paint=0.0;')
        .replace('#include <map_fragment>', `
          vec4 sampledDiffuseColor = texture2D(map, vWP.xz / 4.0); diffuseColor *= sampledDiffuseColor;
          vec3 pc = vec3(0.0); float ax = abs(vWP.x), az = abs(vWP.z);
          bool inX = az < ${ROAD.toFixed(1)} && ax > ${(ROAD + 3).toFixed(1)}; bool inZ = ax < ${ROAD.toFixed(1)} && az > ${(ROAD + 3).toFixed(1)};
          // double yellow middle line
          if (inX && abs(az - 0.0) < 0.22 && abs(az) > 0.08) { paint = 1.0; pc = vec3(0.85,0.65,0.1); }
          if (inZ && abs(ax - 0.0) < 0.22 && abs(ax) > 0.08) { paint = 1.0; pc = vec3(0.85,0.65,0.1); }
          // white edge + dashed lane lines
          if (inX && (abs(az - 3.5) < 0.07 && fract(vWP.x/6.0) < 0.5)) { paint = 1.0; pc = vec3(0.9); }
          if (inZ && (abs(ax - 3.5) < 0.07 && fract(vWP.z/6.0) < 0.5)) { paint = 1.0; pc = vec3(0.9); }
          if (inX && abs(az - 6.6) < 0.08) { paint = 1.0; pc = vec3(0.9); }
          if (inZ && abs(ax - 6.6) < 0.08) { paint = 1.0; pc = vec3(0.9); }
          // crosswalks
          if (az < 6.6 && ax > 7.6 && ax < 10.4 && fract(vWP.z/1.2) < 0.5) { paint = 1.0; pc = vec3(0.92); }
          if (ax < 6.6 && az > 7.6 && az < 10.4 && fract(vWP.x/1.2) < 0.5) { paint = 1.0; pc = vec3(0.92); }
          if ((inX && ax > 10.6 && ax < 10.9) || (inZ && az > 10.6 && az < 10.9)) { paint = 1.0; pc = vec3(0.92); }
          float wear = smoothstep(0.25, 0.75, sampledDiffuseColor.g * 1.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, pc * (0.7 + 0.3 * wear), paint * 0.9);`)
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, vWP.xz / 4.0).xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize(tbn * mapN);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * texture2D(roughnessMap, vWP.xz/4.0).g; roughnessFactor = mix(roughnessFactor, 0.55, paint);');
    };
    const rg = new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2);
    const r = new THREE.Mesh(rg, road); r.receiveShadow = true; this.scene.add(r);
    // sidewalks: 4 corner slabs with curbs
    const walk = this.mat('concrete_pavement', 1, { roughness: 1 });
    walk.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
        .replace('#include <map_fragment>', `vec2 wuv = abs(vWN.y) > 0.5 ? vWP.xz / 2.5 : (abs(vWN.x) > 0.5 ? vec2(vWP.z, vWP.y) : vec2(vWP.x, vWP.y)) / 2.5;
          vec4 sampledDiffuseColor = texture2D(map, wuv); diffuseColor *= sampledDiffuseColor; if (abs(vWN.y) < 0.5) diffuseColor.rgb *= 0.8;`)
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, wuv).xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize(tbn * mapN);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * texture2D(roughnessMap, wuv).g;');
    };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = LIMIT + 12 - ROAD; const g = new THREE.BoxGeometry(w, CURB, w);
      const m = new THREE.Mesh(g, walk); m.position.set(sx * (ROAD + w / 2), CURB / 2, sz * (ROAD + w / 2)); m.receiveShadow = true; this.scene.add(m);
    }
  }
  makeBuildings() {
    const wallMats = ['red_brick_03', 'brick_wall_02', 'plastered_wall_02', 'concrete_wall_008'].map(n => this.facade(n));
    const tints = [0xffffff, 0xe8d9c8, 0xc9d4dc, 0xd9c9b0, 0xb8a89a, 0xf0e6d2];
    const awn = [0x7a1f1f, 0x1f4a2a, 0x23364f, 0x4a3a1f, 0x333333];
    const build = (x0, z0, x1, z1, faceAxis, faceSign) => {
      const h = rnd(9, 26), w = x1 - x0, d = z1 - z0;
      const mat = wallMats[(Math.random() * wallMats.length) | 0].clone(); mat.color.set(tints[(Math.random() * tints.length) | 0]);
      mat.userData = { seed: Math.random() * 100 }; mat.onBeforeCompile = this.facadeHook(mat.userData.seed, faceAxis, faceSign);
      mat.customProgramCacheKey = () => 'facade' + faceAxis + faceSign;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set((x0 + x1) / 2, h / 2 + CURB, (z0 + z1) / 2);
      m.castShadow = true; m.receiveShadow = true; this.scene.add(m); this.addBox(x0, z0, x1, z1, h + CURB);
      // cornice on top
      const c = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5), new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.9 }));
      c.position.set(m.position.x, h + CURB - 0.3, m.position.z); this.scene.add(c);
      // awning over the shop
      if (Math.random() < 0.6) {
        const along = faceAxis === 'z' ? w : d, aw = Math.min(along - 1, rnd(4, 9));
        const a = new THREE.Mesh(new THREE.BoxGeometry(faceAxis === 'z' ? aw : 1.4, 0.12, faceAxis === 'z' ? 1.4 : aw), new THREE.MeshStandardMaterial({ color: awn[(Math.random() * awn.length) | 0], roughness: 0.8 }));
        a.rotation[faceAxis === 'z' ? 'x' : 'z'] = 0.25 * faceSign * (faceAxis === 'z' ? 1 : -1);
        if (faceAxis === 'z') a.position.set(m.position.x + rnd(-1, 1) * (w - aw) / 2, 3.3 + CURB, (faceSign > 0 ? z1 : z0) + 0.65 * faceSign);
        else a.position.set((faceSign > 0 ? x1 : x0) + 0.65 * faceSign, 3.3 + CURB, m.position.z + rnd(-1, 1) * (d - aw) / 2);
        a.castShadow = true; this.scene.add(a);
      }
    };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      // row facing the X street (front at |z| = WALK)
      let x = WALK;
      while (x < LIMIT) { const w = Math.min(rnd(8, 15), LIMIT + 2 - x); if (w < 4) break; const a = sx * x, b = sx * (x + w); build(Math.min(a, b), sz > 0 ? WALK : -WALK - 14, Math.max(a, b), sz > 0 ? WALK + 14 : -WALK, 'z', -sz); x += w; }
      // row facing the Z street (front at |x| = WALK), behind the first row
      let z = WALK + 14;
      while (z < LIMIT) { const w = Math.min(rnd(8, 15), LIMIT + 2 - z); if (w < 4) break; const a = sz * z, b = sz * (z + w); build(sx > 0 ? WALK : -WALK - 14, Math.min(a, b), sx > 0 ? WALK + 14 : -WALK, Math.max(a, b), 'x', -sx); z += w; }
    }
    // the far ends of both streets are closed by buildings
    for (const s of [-1, 1]) { build(s > 0 ? LIMIT + 2 : -LIMIT - 16, -WALK - 2, s > 0 ? LIMIT + 16 : -LIMIT - 2, WALK + 2, 'x', -s); build(-WALK - 2, s > 0 ? LIMIT + 2 : -LIMIT - 16, WALK + 2, s > 0 ? LIMIT + 16 : -LIMIT - 2, 'z', -s); }
  }
  facade(name) { return this.mat(name, 1, { roughness: 1 }); }
  // windows, shop glass, doors and floor lines drawn in the wall shader
  facadeHook(seed, axis, sign) {
    return sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; varying vec3 vWN; float glass = 0.0; float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)) + ${seed.toFixed(2)}) * 43758.5); }`)
        .replace('#include <map_fragment>', `
          bool side = abs(vWN.x) > 0.5; float u = side ? vWP.z : vWP.x; float y = vWP.y - ${CURB.toFixed(2)};
          vec2 wuv = abs(vWN.y) > 0.5 ? vWP.xz/3.0 : vec2(u, y) / 3.0;
          vec4 sampledDiffuseColor = texture2D(map, wuv); diffuseColor *= sampledDiffuseColor;
          bool front = abs(vWN.y) < 0.5;
          if (front) {
            float fl = floor(y / 3.4); float fy = fract(y / 3.4); float cu = floor(u / 2.8); float fu = fract(u / 2.8);
            vec3 sky = mix(vec3(0.25,0.32,0.4), vec3(0.62,0.72,0.8), clamp(fy,0.0,1.0));
            if (fl >= 1.0) {
              float win = step(0.2, fu) * step(fu, 0.8) * step(0.22, fy) * step(fy, 0.86);
              float frame = win * (1.0 - step(0.23, fu) * step(fu, 0.77) * step(0.25, fy) * step(fy, 0.83));
              float bar = win * (1.0 - step(0.015, abs(fu - 0.5)));
              float lit = h1(vec2(cu, fl));
              vec3 g = mix(sky * 0.55, vec3(0.08,0.07,0.06) + lit*vec3(0.18,0.15,0.1), 0.35 + 0.3 * lit);
              if (lit > 0.82) g = mix(g, vec3(0.5,0.45,0.35), 0.4); // curtains
              diffuseColor.rgb = mix(diffuseColor.rgb, g, win); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85,0.84,0.8), max(frame, bar));
              glass = win * (1.0 - max(frame, bar));
              // sill
              if (fy > 0.18 && fy < 0.22 && fu > 0.17 && fu < 0.83) diffuseColor.rgb *= 0.55;
            } else {
              // ground floor: shop glass + a door every few bays
              float door = step(0.9, h1(vec2(cu, 7.0)));
              float sh = step(0.08, fu) * step(fu, 0.92) * step(0.15, y) * step(y, door > 0.5 ? 2.5 : 2.7);
              float fr = sh * (1.0 - step(0.1, fu) * step(fu, 0.9) * step(0.2, y) * step(y, door > 0.5 ? 2.45 : 2.62));
              vec3 inside = mix(vec3(0.05,0.05,0.06), vec3(0.3,0.26,0.2), h1(vec2(cu, 3.0)) * step(0.4, y) * 0.6);
              vec3 g = mix(inside, sky * 0.7, 0.35 + 0.2 * y / 2.7);
              if (door > 0.5) g = mix(vec3(0.16,0.1,0.07), g, step(0.25, fu) * step(fu, 0.75) * step(1.0, y) * 0.8);
              diffuseColor.rgb = mix(diffuseColor.rgb, g, sh); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12), fr);
              glass = sh * (1.0 - fr) * (1.0 - door * 0.7);
              if (y < 0.15 || (y > 2.75 && y < 3.0)) diffuseColor.rgb *= 0.6; // base + sign band
            }
            // floor line
            if (fy < 0.03 && fl >= 1.0) diffuseColor.rgb *= 0.75;
            // dirt toward the bottom
            diffuseColor.rgb *= 0.82 + 0.18 * smoothstep(0.0, 3.0, y);
          }`)
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, wuv).xyz * 2.0 - 1.0; mapN.xy *= normalScale * (1.0 - glass); normal = normalize(tbn * mapN);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness * texture2D(roughnessMap, wuv).g, 0.04, glass);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, 0.85, glass);');
    };
  }
  makeProps() {
    const metal = new THREE.MeshStandardMaterial({ color: 0x2c3033, roughness: 0.5, metalness: 0.7 });
    const green = new THREE.MeshStandardMaterial({ color: 0x24402c, roughness: 0.6, metalness: 0.4 });
    const red = new THREE.MeshStandardMaterial({ color: 0xa01c14, roughness: 0.5, metalness: 0.3 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 });
    const lampG = new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffe9b0, emissiveIntensity: 0.4 });
    const add = (o, x, z, r, h, y = CURB) => { o.position.set(x, y, z); o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); this.scene.add(o); if (r) this.addBox(x - r, z - r, x + r, z + r, h + y); this.props.push(o); return o; };
    const lamp = () => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 6.5, 8), metal); p.position.y = 3.25; g.add(p);
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), metal); a.rotation.z = Math.PI / 2; a.position.set(0.75, 6.3, 0); g.add(a);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.3), metal); hd.position.set(1.45, 6.25, 0); g.add(hd);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.22), lampG); gl.position.set(1.45, 6.17, 0); g.add(gl); return g; };
    const can = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.9, 12), green); b.position.y = 0.45; g.add(b);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12), metal); l.position.y = 0.93; g.add(l); return g; };
    const hydrant = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.6, 10), red); b.position.y = 0.3; g.add(b);
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 6, 0, 6.3, 0, 1.6), red); t.position.y = 0.6; g.add(t);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), red); s.rotation.z = Math.PI / 2; s.position.y = 0.42; g.add(s); return g; };
    const bench = () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.12), wood); s.position.set(0, 0.45, -0.15 + i * 0.15); g.add(s); }
      for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.04), wood); s.position.set(0, 0.65 + i * 0.16, 0.2); s.rotation.x = -0.15; g.add(s); }
      for (const x of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.45), metal); l.position.set(x, 0.22, 0); g.add(l); } return g; };
    const light = () => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 8), metal); p.position.y = 1.7; g.add(p);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.28), new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.6 })); box.position.y = 3.6; g.add(box);
      [0xff2a1a, 0xffb21a, 0x2aff6a].forEach((c, i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i === 2 ? 1.2 : 0.05 })); l.position.set(0, 3.9 - i * 0.29, 0.145); g.add(l); });
      return g; };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      for (let d = 16; d < LIMIT; d += 16) {
        const l1 = add(lamp(), sx * d, sz * (ROAD + 0.6), 0.12, 6.5); l1.rotation.y = sz > 0 ? Math.PI / 2 : -Math.PI / 2;
        const l2 = add(lamp(), sx * (ROAD + 0.6), sz * (d + 6), 0.12, 6.5); l2.rotation.y = sx > 0 ? Math.PI : 0;
      }
      for (let d = 22; d < LIMIT; d += 19) {
        add(can(), sx * (d + rnd(-2, 2)), sz * (ROAD + 1.1), 0.3, 1);
        const b = add(bench(), sx * (d + 6), sz * (WALK - 0.9), 0, 0); b.rotation.y = sz > 0 ? Math.PI : 0; this.addBox(sx * (d + 6) - 0.9, sz * (WALK - 0.9) - 0.3, sx * (d + 6) + 0.9, sz * (WALK - 0.9) + 0.3, 0.9 + CURB);
      }
      add(hydrant(), sx * (ROAD + 2.4 + rnd(4, 20)), sz * (ROAD + 0.8), 0.15, 0.7);
      const t = add(light(), sx * (ROAD + 0.5), sz * (ROAD + 0.5), 0.1, 3.4); t.rotation.y = Math.atan2(-sx, -sz) + (sx * sz > 0 ? Math.PI / 4 : -Math.PI / 4);
    }
  }
}
