// 人体骨架：在"模型坐标"里摆姿势。每根骨头记一个相对初始姿势的旋转 D，位置由父骨推出
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
const V = () => new T.Vector3(), Q = () => new T.Quaternion();
const loader = new GLTFLoader(), cache = {};
const FING = ['index', 'middle', 'ring', 'pinky'];
/** 远景人物：贴图拼成一张，网格并成一两个，减少绘制次数。face=true 时保留脸部形变（歌手用） */
function merge(meta, face) {
  const s = clone(meta.scene), ms = []; s.traverse(o => o.isSkinnedMesh && ms.push(o)); const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const x = cv.getContext('2d'), A = [], B = [], mats = [...new Set(ms.map(o => o.material))];
  mats.forEach((m, i) => { const cx = i % 4 * 512, cy = (i >> 2) * 512, im = m.map?.image; x.fillStyle = '#' + m.color.getHexString(); if (!/hair|brow|lash|eyes|glass/i.test(m.name) || !im) x.fillRect(cx, cy, 512, 512); if (im) x.drawImage(im, cx, cy, 512, 512); });
  for (const o of ms) { const i = mats.indexOf(o.material), g = o.geometry.clone(), uv = g.attributes.uv, a = new Float32Array(uv.count * 2); for (let k = 0; k < uv.count; k++) { const u = uv.getX(k), v = uv.getY(k); a[2 * k] = (i % 4 + .004 + .992 * (u - Math.floor(u - 1e-6))) / 4; a[2 * k + 1] = ((i >> 2) + .004 + .992 * (v - Math.floor(v - 1e-6))) / 2; } g.setAttribute('uv', new T.BufferAttribute(a, 2)); for (const n of Object.keys(g.attributes)) if (!/^(position|normal|uv|skinIndex|skinWeight)$/.test(n)) g.deleteAttribute(n); const mo = face && Object.keys(g.morphAttributes).length; if (!mo) { g.morphAttributes = {}; g.morphTargetsRelative = false; } (mo ? A : B).push(g); }
  const t = new T.CanvasTexture(cv); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const mat = new T.MeshStandardMaterial({ map: t, roughness: .72, alphaTest: .4, side: T.DoubleSide, name: 'far' }), ref = ms[0], root = ref.parent, dict = ms.find(o => o.morphTargetDictionary)?.morphTargetDictionary;
  for (const o of ms) o.parent.remove(o); for (const L of [A, B]) if (L.length) { const g = mergeGeometries(L); const o = new T.SkinnedMesh(g, mat); o.name = L === A ? 'face' : 'body'; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; root.add(o); o.bind(ref.skeleton, ref.bindMatrix); if (L === A) { o.morphTargetDictionary = dict; o.morphTargetInfluences = Object.keys(dict).map(() => 0); } }
  return { ...meta, scene: s };
}
/** 载入人物，算出初始姿势数据。key 可以是 m1（近景）、m1_lo（远景）、m1_sing（远景但能张嘴） */
export function loadPerson(key) {
  if (/_(lo|sing)$/.test(key) && !cache[key]) { const k = key.replace(/_\w+$/, ''); return cache[key] = loadRaw(k + '_lo').then(m => merge(m, key.endsWith('sing'))); }
  return cache[key] ??= loadRaw(key);
}
const raws = {};
function loadRaw(key) {
  return raws[key] ??= loader.loadAsync(`assets/people/${key}.glb`).then(g => {
    const s = g.scene; s.updateMatrixWorld(true); const R = {}, order = [];
    s.traverse(o => { if (o.isBone) { const p = V(), q = Q(), k = V(); o.matrixWorld.decompose(p, q, k); R[o.name] = { P: p, Q: q, par: o.parent.isBone ? o.parent.name : null, qi: q.clone().invert() }; order.push(o.name); } });
    let tongue, eyes; s.traverse(o => {
      if (!o.isMesh) return; const m = o.material, n = m.name; o.frustumCulled = false; o.castShadow = /skin|cloth|hair/.test(n); o.receiveShadow = true;
      if (/hair|brow|lash|eyes/i.test(n)) { m.alphaTest = .4; m.side = T.DoubleSide; }
      m.transparent = false; m.depthWrite = true; if (/brow|lash|glass/i.test(n)) { m.transparent = true; m.alphaTest = .02; m.depthWrite = false; }
      if (n === 'skin') { m.roughness = .62; m.metalness = 0; } if (/hair/.test(n)) m.roughness = .55; if (/^cloth/.test(n)) { m.metalness = 0; m.envMapIntensity = .7; }
      const box = () => { const b = new T.Box3(), v = V(); for (let i = 0; i < o.geometry.attributes.position.count; i++) b.expandByPoint(v.fromBufferAttribute(o.geometry.attributes.position, i)); return b; };
      if (n === 'tongue') tongue = box(); if (n === 'eyes') eyes = box();
    });
    const hd = R.head.P, meta = { key, scene: s, R, order, mouth: V().set(0, tongue.max.y - .004, tongue.max.z + .013).sub(hd), eye: V().set(0, (eyes.min.y + eyes.max.y) / 2, eyes.max.z).sub(hd), hand: {}, H: eyes.max.y + .12, len: {} };
    for (const [c, s1] of [['l', 1], ['r', -1]]) {
      const w = R['hand_' + c].P, f = R['middle_01_' + c].P.clone().sub(w).normalize(), i = R['index_01_' + c].P.clone().sub(R['pinky_01_' + c].P); i.addScaledVector(f, -i.dot(f)).normalize();
      const n = s1 > 0 ? f.clone().cross(i) : i.clone().cross(f), B = Q().setFromRotationMatrix(new T.Matrix4().makeBasis(f, n, f.clone().cross(n)));
      meta.hand[c] = { f, n, i, ax: f.clone().cross(n), Bi: B.clone().invert(), tip: {} };
    }
    for (const [a, b] of [['upperarm', 'lowerarm'], ['lowerarm', 'hand'], ['thigh', 'calf'], ['calf', 'foot']]) meta.len[a] = R[a + '_l'].P.distanceTo(R[b + '_l'].P);
    return meta;
  });
}
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), q1 = Q(), q2 = Q(), q3 = Q(), m1 = new T.Matrix4(), m2 = new T.Matrix4();
/** 由（主方向 a，次方向 b）配对求旋转：把 a0,b0 转到 a,b */
function pair(a0, b0, a, b, out) { basis(a0, b0, m1); basis(a, b, m2); return out.setFromRotationMatrix(m2.multiply(m1.transpose())); }
function basis(a, b, m) { t5.copy(a).normalize(); t6.crossVectors(t5, b).normalize(); const y = t4.crossVectors(t6, t5); return m.makeBasis(t5, y, t6); }
export class Body {
  constructor(meta) { this.meta = meta; this.D = {}; this.P = {}; for (const n of meta.order) { this.D[n] = Q(); this.P[n] = meta.R[n].P.clone(); } this.model = null; this.setModel(meta); }
  /** 换成近景或远景模型（骨架相同） */
  setModel(meta) { const old = this.model; this.model = clone(meta.scene); this.bones = {}; this.morphs = []; this.look = meta; this.model.traverse(o => { if (o.isBone) this.bones[o.name] = o; if (o.isMesh && o.morphTargetInfluences) this.morphs.push(o); }); if (old?.parent) { this.model.position.copy(old.position); this.model.quaternion.copy(old.quaternion); old.parent.add(this.model); old.parent.remove(old); old.traverse(o => o.skeleton?.dispose()); } return this.model; }
  morph(n, v) { for (const m of this.morphs) { const k = m.morphTargetDictionary[n]; if (k !== undefined) m.morphTargetInfluences[k] = v; } }
  put(n, par) { const R = this.meta.R; this.P[n].copy(R[n].P).sub(R[par].P).applyQuaternion(this.D[par]).add(this.P[par]); }
  /** 躯干：骨盆位置、前倾、左右转、侧倾；头：左右转、低头、歪头（弧度） */
  torso(pelvis, o) {
    const { lean = 0, twist = 0, side = 0, tilt = 0, yaw = 0, pitch = 0, roll = 0, shrug = 0, shL = 0, shR = 0 } = o, E = new T.Euler(0, 0, 0, 'YXZ'), D = this.D;
    this.P.pelvis.copy(pelvis); D.pelvis.setFromEuler(E.set(tilt, twist * .15, 0));
    for (const [n, par, k] of [['spine_01', 'pelvis', .4], ['spine_02', 'spine_01', .75], ['spine_03', 'spine_02', 1]]) { this.put(n, par); D[n].setFromEuler(E.set(tilt * (1 - k) + lean * k, twist * k, side * k)); }
    for (const [c, s, a] of [['l', 1, shL], ['r', -1, shR]]) { this.put('clavicle_' + c, 'spine_03'); D['clavicle_' + c].copy(D.spine_03).multiply(q1.setFromEuler(E.set(0, -s * a * .8, s * (shrug + a * .3)))); this.put('upperarm_' + c, 'clavicle_' + c); }
    this.put('neck_01', 'spine_03'); D.neck_01.setFromEuler(E.set(lean * .5 + pitch * .45, twist * .6 + yaw * .45, side * .4 + roll * .4)); this.put('head', 'neck_01'); D.head.setFromEuler(E.set(pitch, twist * .3 + yaw, roll));
  }
  point(name, off, out) { return out.copy(off).applyQuaternion(this.D[name]).add(this.P[name]); }
  /** 两段肢体的反解：a 上段 b 下段 c 末端，target 末端位置，pole 关节弯曲方向 */
  limb(a, b, c, target, pole, la, lb, fwd) {
    const P = this.P, R = this.meta.R, s = P[a], d = t1.copy(target).sub(s); let L = d.length(); const mx = (la + lb) * .998, mn = Math.abs(la - lb) + .02; if (L > mx) { L = mx; } if (L < mn) L = mn; d.normalize();
    const ca = (la * la + L * L - lb * lb) / (2 * la * L), pp = t2.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    P[b].copy(s).addScaledVector(d, la * ca).addScaledVector(pp, la * sa); P[c].copy(s).addScaledVector(d, L);
    const da = P[b].clone().sub(s).normalize(), db = P[c].clone().sub(P[b]).normalize(), ra = R[b].P.clone().sub(R[a].P).normalize(), rb = R[c].P.clone().sub(R[b].P).normalize();
    // 关节轴：弯曲时下段朝 fwd 方向折
    const bend = pp.clone().negate(); pair(ra, fwd, da, bend, this.D[a]); pair(rb, fwd, db, bend, this.D[b]);
  }
  leg(c, foot, pole, yaw = 0, pitch = 0) { const n = '_' + c; this.put('thigh' + n, 'pelvis'); this.limb('thigh' + n, 'calf' + n, 'foot' + n, foot, pole, this.meta.len.thigh, this.meta.len.calf, t3.set(0, 0, -1).clone()); this.D['foot' + n].setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')); this.put('ball' + n, 'foot' + n); this.D['ball' + n].copy(this.D['foot' + n]); }
  /** 指尖相对手腕的位置（在手的 f,n,侧向 坐标里），curl 为每节弯曲角 */
  tip(c, curl, finger = 'middle') {
    const h = this.meta.hand[c], k = finger + curl.toFixed(2); if (h.tip[k]) return h.tip[k]; const R = this.meta.R, w = R['hand_' + c].P, p = R[`${finger}_01_${c}`].P.clone(), a = Q(); let prev = R[`${finger}_01_${c}`].P;
    for (let j = 1; j <= 3; j++) { a.setFromAxisAngle(h.ax, curl * j * (j === 3 ? .9 : 1)); const cur = R[`${finger}_0${j}_${c}`].P, nx = j < 3 ? R[`${finger}_0${j + 1}_${c}`].P.clone() : cur.clone().addScaledVector(cur.clone().sub(prev), .95); p.add(nx.sub(cur).applyQuaternion(a)); prev = cur; }
    return h.tip[k] = p.sub(w).applyQuaternion(h.Bi);
  }
  /** 手臂：f 手指方向，n 掌心方向，at 接触点；grip: 'palm' 掌心握住 / 指尖弯曲度数。返回手腕位置 */
  arm(c, at, f, n, pole, o = {}) {
    const h = this.meta.hand[c], D = this.D, F = f.clone().normalize(), N = n.clone().addScaledVector(F, -n.dot(F)).normalize(), off = o.palm ? new T.Vector3(.082, .03, 0) : this.tip(c, o.curl ?? .5, o.finger), LIM = o.lim ?? 1.0, sh = this.P['upperarm_' + c], cl = 'clavicle_' + c, w = V(), fa = V(), mx = (this.meta.len.upperarm + this.meta.len.lowerarm) * .97; let HQ;
    // 手腕弯曲不超过人能做到的角度：超过时把手往前臂方向转，指尖仍留在接触点
    for (let k = 0; k < 6; k++) {
      HQ = pair(h.f, h.n, F, N, D['hand_' + c]); w.copy(at).addScaledVector(F, -off.x).addScaledVector(N, -off.y).addScaledVector(F.clone().cross(N), -off.z);
      if (k === 1) { const dist = w.distanceTo(sh); if (dist > mx) { const r = Math.min(.3, (dist - mx) * 5), dir = w.clone().sub(this.P[cl]).normalize(), cur = sh.clone().sub(this.P[cl]).normalize(); q1.setFromUnitVectors(cur, dir); q2.identity().slerp(q1, r); D[cl].premultiply(q2); this.put('upperarm_' + c, cl); } }   // 够不着时肩膀跟过去
      this.limb('upperarm_' + c, 'lowerarm_' + c, 'hand_' + c, w, pole, this.meta.len.upperarm, this.meta.len.lowerarm, new T.Vector3(0, .2, 1)); if (k === 5) break;
      fa.copy(this.P['hand_' + c]).sub(this.P['lowerarm_' + c]).normalize(); const an = fa.angleTo(F); if (an > LIM) { const x = fa.clone().cross(F).normalize(), d = -(an - LIM) * .8; F.applyAxisAngle(x, d); N.applyAxisAngle(x, d); } else if (k > 0) break;
    }
    this.miss = w.sub(this.P['hand_' + c]); (this.missLR ??= {})[c] = this.miss.length();
    // 前臂跟着手转一部分
    const ax = this.P['hand_' + c].clone().sub(this.P['lowerarm_' + c]).normalize(); q1.copy(D['lowerarm_' + c]).invert().premultiply(HQ); const tw = 2 * Math.atan2(q1.x * ax.x + q1.y * ax.y + q1.z * ax.z, q1.w); let a = Math.atan2(Math.sin(tw), Math.cos(tw)); D['lowerarm_' + c].premultiply(q2.setFromAxisAngle(ax, a * .5));
    this.fingers(c, o.curls ?? [o.curl ?? .5, o.curl ?? .5, o.curl ?? .5, o.curl ?? .5], o.thumb ?? .35, o.spread ?? 0); return this.P['hand_' + c];
  }
  fingers(c, curls, thumb, spread) {
    const h = this.meta.hand[c], H = 'hand_' + c, D = this.D;
    FING.forEach((g, i) => { let par = H; for (let j = 1; j <= 3; j++) { const n = `${g}_0${j}_${c}`; this.put(n, par); q1.setFromAxisAngle(h.ax, curls[i] * j * (j === 3 ? .9 : 1)); if (spread) q1.premultiply(q3.setFromAxisAngle(h.n, (1.5 - i) * spread * (c === 'l' ? 1 : -1))); D[n].copy(D[H]).multiply(q1); par = n; } });
    let par = H; for (let j = 1; j <= 3; j++) { const n = `thumb_0${j}_${c}`; this.put(n, par); q1.setFromAxisAngle(h.f, (c === 'l' ? 1 : -1) * thumb * .9).multiply(q3.setFromAxisAngle(h.ax, thumb * .35 * (j - 1))); D[n].copy(D[H]).multiply(q1); par = n; }
  }
  /** 把算好的姿势写进模型骨头 */
  apply() {
    const R = this.meta.R; for (const n of this.meta.order) { if (n === 'Root') continue; const b = this.bones[n], par = R[n].par; q1.copy(this.D[par]).multiply(R[par].Q).invert(); b.quaternion.copy(q1).multiply(q2.copy(this.D[n]).multiply(R[n].Q)); if (n === 'pelvis') b.position.copy(this.P.pelvis).sub(R.Root.P).applyQuaternion(R.Root.qi); }
  }
}
