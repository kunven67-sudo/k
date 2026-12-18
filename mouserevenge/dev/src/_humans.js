import { THREE, renderer, scene, camera, resize, loadModels } from './core.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildWorld, placeFoods, W } from './world.js';
import { MouseModel } from './chars.js';
const q = new URLSearchParams(location.search), model = q.get('m'), anim = q.get('a') || 'Walk', at = +(q.get('t') || 0.3), view = q.get('v') || 'low';
(async () => {
  await loadModels(); buildWorld(); placeFoods();
  const up = { arms: 4, chest: 3, legs: 2, jaws: 2 }, M = new MouseModel({ up }); M.setUpgrades(up); M.band.visible = true;
  M.root.position.set(20, 0, 24); M.root.rotation.y = Math.PI; M.root.scale.setScalar(1.6); scene.add(M.root);
  for (let i = 0; i < 3; i++) M.update(1 / 60, { t: i / 60, move: 0 });
  const g = await new GLTFLoader().loadAsync(model + '.glb');
  const H = g.scene; scene.add(H);
  H.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  let clips = g.animations;
  if (!clips.length) clips = (await new GLTFLoader().loadAsync('anims-m.glb')).animations;
  const box = new THREE.Box3().setFromObject(H), h = box.getSize(new THREE.Vector3()).y;
  H.scale.setScalar(25 / h); H.position.set(20, 0, 13); H.rotation.y = 0.15;
  if (model === 'rpm') { // copy the walk from the mannequin bone by bone in world space (rest poses differ)
    const X = (await new GLTFLoader().loadAsync('Xbot.glb')); const xs = X.scene; xs.updateMatrixWorld(true);
    const srcB = {}, tgtB = {}; xs.traverse(o => { if (o.isBone) srcB[o.name.replace(/^mixamorig:?/, '')] = o; }); H.traverse(o => { if (o.isBone) tgtB[o.name] = o; });
    H.updateMatrixWorld(true);
    const rest = {}; for (const n in tgtB) if (srcB[n]) rest[n] = { s: srcB[n].getWorldQuaternion(new THREE.Quaternion()), t: tgtB[n].getWorldQuaternion(new THREE.Quaternion()) };
    const xm = new THREE.AnimationMixer(xs), xc = X.animations.find(c => c.name === anim) || X.animations[0]; xm.clipAction(xc).play(); xm.setTime(xc.duration * at); xs.updateMatrixWorld(true);
    const order = []; H.traverse(o => { if (o.isBone && rest[o.name]) order.push(o); });
    for (const b of order) {
      const r = rest[b.name], sw = srcB[b.name].getWorldQuaternion(new THREE.Quaternion());
      const want = sw.clone().multiply(r.s.clone().invert()).multiply(r.t);
      const pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
      b.quaternion.copy(pw.invert().multiply(want)); b.updateMatrixWorld(true);
    }
    resize(); place(); renderer.render(scene, camera); window.done = true; return;
  }
  const mix = new THREE.AnimationMixer(H), clip = clips.find(c => c.name === anim) || clips.find(c => /walk/i.test(c.name)) || clips[0];
  const act = mix.clipAction(clip); act.play(); mix.setTime(clip.duration * at);
  place();
  function place() {
  if (view === 'low') { camera.position.set(23, 1.4, 31); camera.lookAt(20, 10, 14); }
  else { camera.position.set(33, 9, 35); camera.lookAt(19, 11, 16); }
  camera.fov = 60; camera.updateProjectionMatrix();
  W.sun.position.set(30, 70, 50); W.sun.target.position.set(20, 0, 15);
  }
  resize(); renderer.render(scene, camera); window.done = true;
})();
