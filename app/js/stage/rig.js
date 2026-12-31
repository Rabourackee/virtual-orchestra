// 人物模型：下载、拼成远景用的省面版本、量出初始姿势。摆姿势在 body.js
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js'; import { Body, TUNE, complete } from './body.js';
const V = () => new T.Vector3(), Q = () => new T.Quaternion();
const loader = new GLTFLoader(), cache = {};
Body.clone = clone; export { Body, TUNE };
/** 远景人物：贴图拼成一张，网格并成一两个，减少绘制次数。face=true 时保留脸部形变（歌手用） */
function merge(meta, face) {
  const s = clone(meta.scene), ms = []; s.traverse(o => o.isSkinnedMesh && ms.push(o)); const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const x = cv.getContext('2d'), A = [], B = [], mats = [...new Set(ms.map(o => o.material))];
  mats.forEach((m, i) => { const cx = i % 4 * 512, cy = (i >> 2) * 512, im = m.map?.image; x.fillStyle = '#' + m.color.getHexString(); if (!/hair|brow|lash|eyes|glass/i.test(m.name) || !im) x.fillRect(cx, cy, 512, 512); if (im) x.drawImage(im, cx, cy, 512, 512); });
  for (const o of ms) { const i = mats.indexOf(o.material), g = o.geometry.clone(), uv = g.attributes.uv, a = new Float32Array(uv.count * 2); for (let k = 0; k < uv.count; k++) { const u = uv.getX(k), v = uv.getY(k); a[2 * k] = (i % 4 + .004 + .992 * (u - Math.floor(u - 1e-6))) / 4; a[2 * k + 1] = ((i >> 2) + .004 + .992 * (v - Math.floor(v - 1e-6))) / 2; } g.setAttribute('uv', new T.BufferAttribute(a, 2)); for (const n of Object.keys(g.attributes)) if (!/^(position|normal|uv|skinIndex|skinWeight)$/.test(n)) g.deleteAttribute(n); const mo = face && Object.keys(g.morphAttributes).length; if (!mo) { g.morphAttributes = {}; g.morphTargetsRelative = false; } (mo ? A : B).push(g); }
  const t = new T.CanvasTexture(cv); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const mat = new T.MeshStandardMaterial({ map: t, roughness: .72, alphaTest: .4, side: T.DoubleSide, name: 'far' }), ref = ms[0], root = ref.parent, dict = ms.find(o => o.morphTargetDictionary)?.morphTargetDictionary;
  for (const o of ms) o.parent.remove(o); for (const L of [A, B]) if (L.length) { const g = mergeGeometries(L); const o = new T.SkinnedMesh(g, mat); o.name = L === A ? 'face' : 'body'; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; root.add(o); o.bind(ref.skeleton, ref.bindMatrix); if (L === A) { o.morphTargetDictionary = dict; o.morphTargetInfluences = Object.keys(dict).map(() => 0); } }
  return { ...meta, scene: s, cells: mats.map(m => m.name) };
}
/** 载入人物，算出初始姿势数据。key 可以是 m1（近景）、m1_lo（远景）、m1_sing（远景但能张嘴） */
export function loadPerson(key) { const p = person(key); p.catch(() => { delete cache[key]; delete raws[key.replace(/_sing$/, '_lo')]; }); return p; }      // 下载失败不记住，下次再试
function person(key) {
  if (/_(lo|sing)$/.test(key) && !cache[key]) { const k = key.replace(/_\w+$/, ''); return cache[key] = loadRaw(k + '_lo').then(m => merge(m, key.endsWith('sing'))); }
  return cache[key] ??= loadRaw(key);
}
const raws = {};
function loadRaw(key) {
  return raws[key] ??= loader.loadAsync(`assets/people/${key}.glb`).then(g => {
    const s = g.scene; s.updateMatrixWorld(true); const R = {}, order = [];
    s.traverse(o => { if (o.isBone) { const p = V(), q = Q(), k = V(); o.matrixWorld.decompose(p, q, k); R[o.name] = { P: p, Q: q, par: o.parent.isBone ? o.parent.name : null, qi: q.clone().invert() }; order.push(o.name); } });
    let tongue, eyes, joint = null; s.traverse(o => { if (o.isSkinnedMesh) joint ??= Object.fromEntries(o.skeleton.bones.map((b, i) => [b.name, i]));
      if (!o.isMesh) return; const m = o.material, n = m.name; o.frustumCulled = false; o.castShadow = /skin|cloth|hair/.test(n); o.receiveShadow = true;
      if (/hair|brow|lash|eyes/i.test(n)) { m.alphaTest = .4; m.side = T.DoubleSide; }
      m.transparent = false; m.depthWrite = true; if (/brow|lash|glass/i.test(n)) { m.transparent = true; m.alphaTest = .02; m.depthWrite = false; }
      if (n === 'skin') { m.roughness = .62; m.metalness = 0; } if (/hair/.test(n)) m.roughness = .55; if (/^cloth/.test(n)) { m.metalness = 0; m.envMapIntensity = .7; }
      const box = () => { const b = new T.Box3(), v = V(); for (let i = 0; i < o.geometry.attributes.position.count; i++) b.expandByPoint(v.fromBufferAttribute(o.geometry.attributes.position, i)); return b; };
      if (n === 'tongue') tongue = box(); if (n === 'eyes') eyes = box();
    });
    return complete({ key, scene: s, order, joint, H: eyes.max.y + .12, mouth: V().set(0, tongue.max.y - .004, tongue.max.z + .013).sub(R.head.P), eye: V().set(0, (eyes.min.y + eyes.max.y) / 2, eyes.max.z).sub(R.head.P), R });
  });
}
