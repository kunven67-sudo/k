import { THREE, renderer, scene, camera, resize } from './core.js';
import { itemMesh, MouseModel, makeAnt, makeRoach, makeSpider, makeBeetle, makeWasp, makeMosquito, makeFly, makeScorpion, makeCentipede, makeNest } from './chars.js';
scene.background = new THREE.Color(0x8a9aa8);
scene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 1.3)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(3, 6, 5); scene.add(sun);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xcfc4b0 })); fl.rotation.x = -Math.PI / 2; scene.add(fl);
const list = [['ant', makeAnt(), 1], ['roach', makeRoach(), 1], ['spider', makeSpider(false), 0.8], ['beetle', makeBeetle(), 0.8], ['wasp', makeWasp(false), 1.2], ['guard', makeWasp(true), 1.2], ['mosq', makeMosquito(), 1.2], ['fly', makeFly(), 1.4], ['scorp', makeScorpion(), 0.9], ['centi', makeCentipede(), 0.8]];
const mode = location.search.slice(1) || 'bugs';
let t = 0; const objs = [];
if (mode === 'bugs') {
  list.forEach(([n, b, s], i) => { const x = (i % 5) * 2.2 - 4.4, z = Math.floor(i / 5) * -2.6; b.root.position.set(x, b.fly ? 0.5 : 0, z); b.root.scale.setScalar(s); b.root.rotation.y = 0.5; scene.add(b.root); objs.push([b, s]); });
  camera.position.set(0, 3.2, 5.5); camera.lookAt(0, 0.3, -1.4);
} else if (mode.startsWith('one')) {
  const [n, b, s] = list[+mode.slice(3)]; b.root.scale.setScalar(1); b.root.rotation.y = 0.7; b.root.position.y = b.fly ? 0.4 : 0; scene.add(b.root); objs.push([b, 1]);
  b.update(0.016, { t: 0, move: 0, hurt: 0, pos: b.root.position, face: 0.7, sc: 1 }); b.update(0.016, { t: 0, move: 0, hurt: 0, pos: b.root.position, face: 0.7, sc: 1 });
  const bx = new THREE.Box3().setFromObject(b.root), c = bx.getCenter(new THREE.Vector3()), r = bx.getSize(new THREE.Vector3()).length() * 0.55;
  camera.position.set(c.x + r * 0.9, c.y + r * 0.8, c.z + r * 1.5); camera.lookAt(c);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
} else if (mode === 'sw') {
  const m = itemMesh('needle'); m.rotation.set(0, 0.5, -1.2); m.position.set(-0.2, 0.8, 0); scene.add(m); camera.position.set(-0.1, 0.95, 1.25); camera.lookAt(-0.1, 0.78, 0); renderer.toneMapping = THREE.ACESFilmicToneMapping;
} else if (mode === 'nest') {
  const n = makeNest(); n.root.scale.set(2, 2.6, 2); scene.add(n.root); camera.position.set(0, 1.6, 4); camera.lookAt(0, 1.3, 0); objs.push([n]);
} else {
  const up = { arms: 7, chest: 6, legs: 3, jaws: 3 };
  const M = new MouseModel({ up, band: true }); M.setUpgrades(up); M.setGear({ head: 'cap', body: 'sock', hands: 'thimble' }); M.setScars(['queen', 'nest']);
  M.setSword(mode === 'm2' ? 'back' : 'hand'); scene.add(M.root); objs.push([M]);
  camera.position.set(mode === 'm2' ? -2.2 : 1.6, 1.3, mode === 'm2' ? -2.4 : 3.0); camera.lookAt(0, 0.75, 0); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  window.M = M;
}
window.pose = {};
resize();
function f() { requestAnimationFrame(f); t += 1 / 60;
  for (const [b] of objs) { const ex = window.pose; b.update(1 / 60, Object.assign({ t, move: 0, hurt: 0, pos: b.root.position, face: b.root.rotation.y, sc: 0.8 }, ex)); if (ex.swr) b.sword.rotation.set(...ex.swr); if (ex.el) b.arms[1].el.rotation.set(...ex.el); if (ex.sh) b.arms[1].sh.rotation.set(...ex.sh); }
  renderer.render(scene, camera); }
f();
