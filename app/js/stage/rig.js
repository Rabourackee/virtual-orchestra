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
/** 手指反解每帧要做几千次，所以骨头名字和“弯多少、指尖离指根多远”都先列成表。solve：在表里二分到一小格，再在格里插值两次；f(p) 是弯曲 p 时的距离平方，越弯越近 */
const BONE = Object.fromEntries(['l', 'r'].map(c => [c, Object.fromEntries([...FING, 'thumb'].map(g => [g, [1, 2, 3].map(j => `${g}_0${j}_${c}`)]))])), TN = 64;
function table(f, lo, hi) { const t = new Float64Array(TN + 1); for (let i = 0; i <= TN; i++) t[i] = f(lo + (hi - lo) * i / TN); return { f, lo, h: (hi - lo) / TN, t }; }
function solve(q, L2) { const { f, lo, h, t } = q; let a = 0, b = TN; while (b - a > 1) { const m = (a + b) >> 1; t[m] > L2 ? a = m : b = m; } if (t[a] <= L2) return lo + a * h; if (t[b] > L2) return lo + b * h;
  let x0 = lo + a * h, x1 = x0 + h, y0 = t[a] - L2, y1 = t[b] - L2, x = x0; for (let k = 0; k < 2; k++) { x = x0 + (x1 - x0) * y0 / (y0 - y1); const y = f(x) - L2; if (y > 0) { x0 = x; y0 = y; } else { x1 = x; y1 = y; } } return x0 + (x1 - x0) * y0 / (y0 - y1); }
/** 由（主方向 a，次方向 b）配对求旋转：把 a0,b0 转到 a,b */
function pair(a0, b0, a, b, out) { basis(a0, b0, m1); basis(a, b, m2); return out.setFromRotationMatrix(m2.multiply(m1.transpose())); }
function basis(a, b, m) { t5.copy(a).normalize(); t6.crossVectors(t5, b).normalize(); const y = t4.crossVectors(t6, t5); return m.makeBasis(t5, y, t6); }
/** 每种乐器每只手的手型微调：[转 x, 转 y, 转 z（绕手自身的指向、掌心、侧向）, 掌指关节, 指间关节]，由 调手.js 搜索得出 */
export const TUNE = {
  fluteL: [0.334, -0.168, -0.380, 0.050, 0.415],   // 3.4 → 1.1
  fluteR: [-0.367, 0.206, -0.604, 0.061, 0.245],   // 6.4 → 0.9
  oboeL: [-0.316, 0.751, -1.063, 0.059, 0.330],   // 8.8 → 0.8
  oboeR: [-0.365, 0.765, -0.636, 0.082, 0.497],   // 8.2 → 1.2
  clarinetL: [0.787, 0.667, -1.100, 0.050, 0.693],   // 7.3 → 1.8
  clarinetR: [-0.376, 0.616, -0.841, 0.050, 0.451],   // 5.6 → 1.3
  timpaniL: [-0.683, 0.042, 0.022, 0.946, 0.717],   // 21.9 → 7.1
  timpaniR: [0.711, 1.070, 0.458, 0.400, 1.015],   // 20.7 → 8.3
  hornL: [-0.325, 0.504, -0.166, 0.190, 0.489],   // 6.6 → 4.6
  bassoonL: [-0.351, 0.260, -0.619, 0.066, 0.666],   // 7.7 → 2.4
  bassoonR: [-0.148, 0.449, -0.624, 0.152, 0.200],   // 5.9 → 2.5
  trumpetR: [0.079, -0.198, -0.338, 0.050, 0.557],   // 5.6 → 3.2
  violinR: [-0.601, 0.723, -0.754, 0.051, 0.820],   // 7.0 → 3.5
  violaR: [-0.452, 0.594, -0.815, 0.055, 0.860],   // 7.7 → 3.7
  celloR: [-0.343, 0.306, -0.935, 0.050, 0.769],   // 8.1 → 3.0
  double_bassR: [-0.546, 0.346, -0.497, 0.051, 0.791],   // 8.4 → 4.0
};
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
  leg(c, foot, pole, yaw = 0, pitch = 0) { const n = '_' + c; this.put('thigh' + n, 'pelvis'); this.limb('thigh' + n, 'calf' + n, 'foot' + n, foot, pole, this.meta.len.thigh, this.meta.len.calf, t3.set(0, 0, -1).clone()); this.D['foot' + n].setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')); this.put('ball' + n, 'foot' + n); pitch > 0 ? this.D['ball' + n].setFromAxisAngle(t3.set(0, 1, 0), yaw) : this.D['ball' + n].copy(this.D['foot' + n]); }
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
    FING.forEach((g, i) => { let par = H; for (let j = 1; j <= 3; j++) { const n = BONE[c][g][j - 1]; this.put(n, par); q1.setFromAxisAngle(h.ax, curls[i] * j * (j === 3 ? .9 : 1)); if (spread) q1.premultiply(q3.setFromAxisAngle(h.n, (1.5 - i) * spread * (c === 'l' ? 1 : -1))); D[n].copy(D[H]).multiply(q1); par = n; } });
    let par = H; for (let j = 1; j <= 3; j++) { const n = BONE[c].thumb[j - 1]; this.put(n, par); q1.setFromAxisAngle(h.f, (c === 'l' ? 1 : -1) * thumb * .9).multiply(q3.setFromAxisAngle(h.ax, thumb * .35 * (j - 1))); D[n].copy(D[H]).multiply(q1); par = n; }
  }
  // ———— 按指尖位置摆手：给出每根手指该碰到的点，先放好手掌，再逐根手指反解关节 ————
  /** 手的尺寸（手坐标 f,n,侧）：掌指关节位置和三节长度 */
  dims(c) { const h = this.meta.hand[c]; if (h.dim) return h.dim; const R = this.meta.R, w = R['hand_' + c].P, L = p => p.clone().sub(w).applyQuaternion(h.Bi), o = { f: [], th: null };
    for (const g of [...FING, 'thumb']) { const a = L(R[`${g}_01_${c}`].P), b = L(R[`${g}_02_${c}`].P), d = L(R[`${g}_03_${c}`].P), s1 = b.clone().sub(a), s2 = d.clone().sub(b), s3 = s2.clone().multiplyScalar(g === 'thumb' ? .8 : .88); const q = { B: a, s: [s1, s2, s3] }; g === 'thumb' ? o.th = q : o.f.push(q); }
    return h.dim = o; }
  chain(q, p, out) { let x = 0, y = 0, z = 0, a = 0; q.s.forEach((s, i) => { a = i === 0 ? 0 : i === 1 ? p : p * 1.62; const co = Math.cos(a), si = Math.sin(a); x += s.x * co - s.y * si; y += s.x * si + s.y * co; z += s.z; }); return out.set(x, y, z); }
  /** 自然弯曲时四个指尖在手坐标里的位置 */
  natural(c, m, p) { const h = this.meta.hand[c], k = 'nat' + m.toFixed(2) + p.toFixed(2); return h.tip[k] ??= this.dims(c).f.map(q => { const v = this.chain(q, p, V()); return v.applyAxisAngle(new T.Vector3(0, 0, 1), m).add(q.B); }); }
  finger(c, i, target) {
    const h = this.meta.hand[c], q = this.dims(c).f[i], H = 'hand_' + c, D = this.D, d = target.clone().sub(this.P[H]).applyQuaternion(q3.copy(D[H]).invert()).applyQuaternion(h.Bi).sub(q.B), cv = V(), zc = q.s[0].z + q.s[1].z + q.s[2].z, ux = Math.max(d.x, .045), rx = Math.hypot(ux, d.z);
    let a = Math.atan2(-d.z, ux) + Math.asin(Math.max(-1, Math.min(1, zc / Math.max(rx, .02)))); a = Math.max(-.42, Math.min(.42, a)); d.applyAxisAngle(t3.set(0, 1, 0), -a);
    const tb = q.tb ??= table(p => { const v = this.chain(q, p, V()); return v.x * v.x + v.y * v.y; }, 0, 1.75), p = solve(tb, d.x * d.x + d.y * d.y); this.chain(q, p, cv); let m = Math.atan2(d.y, d.x) - Math.atan2(cv.y, cv.x); m = Math.atan2(Math.sin(m), Math.cos(m)); m = Math.max(-.5, Math.min(1.6, m));
    let par = H; const B = BONE[c][FING[i]]; for (let j = 1; j <= 3; j++) { const n = B[j - 1]; this.put(n, par); q1.setFromAxisAngle(h.n, a).multiply(q2.setFromAxisAngle(h.ax, m + (j > 1 ? p : 0) + (j > 2 ? p * .62 : 0))); D[n].copy(D[H]).multiply(q1); par = n; }
    const e = q.s[2].clone().applyQuaternion(q3.copy(h.Bi).invert()).applyQuaternion(D[par]).add(this.P[par]); ((this.ft ??= {})[c] ??= [])[i] = e; return e.distanceTo(target);
  }
  thumb(c, target) {
    const h = this.meta.hand[c], q = this.dims(c).th, H = 'hand_' + c, D = this.D, d = target.clone().sub(this.P[H]).applyQuaternion(q3.copy(D[H]).invert()).applyQuaternion(h.Bi).sub(q.B), side = Math.sign(this.dims(c).f[3].B.z - this.dims(c).f[0].B.z);
    const ax = q.s[1].clone().cross(t3.set(0, .45, side * .9)).normalize(), cv = V(), w = V(), ch = g => { cv.copy(q.s[0]); cv.add(w.copy(q.s[1]).applyAxisAngle(ax, g)).add(w.copy(q.s[2]).applyAxisAngle(ax, g * 2.1)); return cv; }; const g = solve(q.tb ??= table(g => ch(g).lengthSq(), -.15, 1.15), d.lengthSq()); ch(g);
    const Rb = Q().setFromUnitVectors(cv.clone().normalize(), d.clone().normalize()), an = 2 * Math.acos(Math.min(1, Math.abs(Rb.w))); if (an > 1.25) Rb.copy(Q().slerp(Rb, 1.25 / an)); const B = h.Bi, Bv = B.clone().invert(); let par = H; for (let j = 1; j <= 3; j++) { const n = BONE[c].thumb[j - 1]; this.put(n, par); q1.copy(Rb).multiply(q2.setFromAxisAngle(ax, j === 1 ? 0 : j === 2 ? g : g * 2.1)); q1.premultiply(Bv).multiply(B); D[n].copy(D[H]).multiply(q1); par = n; }
    const e = q.s[2].clone().applyQuaternion(Bv).applyQuaternion(D[par]).add(this.P[par]); ((this.ft ??= {})[c] ??= [])[4] = e; return e.distanceTo(target);
  }
  /** T 四个指尖目标，W 权重，F 手指方向，N 掌心方向；th 拇指目标 */
  fit(c, Tg, W, F, N, pole, o = {}) {
    const h = this.meta.hand[c], D = this.D, H = 'hand_' + c, tn = TUNE[o.key], [m, p] = tn ? [tn[3], tn[4]] : o.nat || [.45, .75], nt = this.natural(c, m, p), HQ = pair(h.f, h.n, F, N.clone().addScaledVector(F, -N.dot(F) / F.lengthSq()), Q()), rel = (v, out) => out.copy(v).applyQuaternion(q3.copy(h.Bi).invert()).applyQuaternion(HQ), a = V(), b = V(), w = V();
    if (tn) { const Bv = Q().copy(h.Bi).invert(), E = Q().setFromEuler(new T.Euler(tn[0], tn[1], tn[2])); HQ.multiply(Bv).multiply(E).multiply(h.Bi); }
    rel(nt[3], a).sub(rel(nt[0], b)); b.copy(Tg[3]).sub(Tg[0]); q1.setFromUnitVectors(a.normalize(), b.normalize()); const an = 2 * Math.acos(Math.min(1, Math.abs(q1.w))), k = o.align ?? 1, mxA = o.maxAlign ?? .8; q2.identity().slerp(q1, Math.min(k, mxA / Math.max(an, 1e-3))); HQ.premultiply(q2);
    const wrist = () => { let s = 0; w.set(0, 0, 0); for (let i = 0; i < 4; i++) { rel(nt[i], a); w.addScaledVector(b.copy(Tg[i]).sub(a), W[i]); s += W[i]; } return w.multiplyScalar(1 / s); }, sh = this.P['upperarm_' + c], cl = 'clavicle_' + c, LIM = o.lim ?? 1.0, mx = (this.meta.len.upperarm + this.meta.len.lowerarm) * .985, fa = V(), hf = V();
    for (let k = 0; k < 8; k++) { wrist(); if (k < 3) { const dist = w.distanceTo(sh); if (dist > mx) { const r = Math.min(.3, (dist - mx) * 5) / 1.5, dir = w.clone().sub(this.P[cl]).normalize(), cur = sh.clone().sub(this.P[cl]).normalize(); q1.setFromUnitVectors(cur, dir); q2.identity().slerp(q1, r); D[cl].premultiply(q2); this.put('upperarm_' + c, cl); } }
      this.limb('upperarm_' + c, 'lowerarm_' + c, H, w, pole, this.meta.len.upperarm, this.meta.len.lowerarm, new T.Vector3(0, .2, 1)); if (k === 7) break; fa.copy(this.P[H]).sub(this.P['lowerarm_' + c]).normalize(); hf.copy(h.f).applyQuaternion(HQ); const an = fa.angleTo(hf); if (an > LIM) HQ.premultiply(q1.setFromAxisAngle(fa.clone().cross(hf).normalize(), -(an - LIM) * .85)); else if (k > 2) break; }
    // 逐根手指反解以后还差多少，就把整只手平移、转动一点补上，重复几次；按着的手指权重大
    const base = D['lowerarm_' + c], tw0 = () => { const ax = this.P[H].clone().sub(this.P['lowerarm_' + c]).normalize(); q1.copy(base).invert().premultiply(HQ); const tw = 2 * Math.atan2(q1.x * ax.x + q1.y * ax.y + q1.z * ax.z, q1.w); base.premultiply(q2.setFromAxisAngle(ax, Math.atan2(Math.sin(tw), Math.cos(tw)) * .5)); };
    let f; const G = [...Tg], wt = [...W]; if (o.th) { G.push(o.th); wt.push(o.wth ?? .8); } const wm = Math.max(...W), full = [...wt]; let Wn = 1; const ce = V(), cg = V(), om = V(), u = V(), v = V(), IT = o.it ?? 9;
    for (let k = 0; ; k++) { D[H].copy(HQ); f = Tg.map((t, i) => this.finger(c, i, t)); if (o.th) f.push(this.thumb(c, o.th)); if (k >= 4) wt.forEach((x, i) => { wt[i] = full[i] * (full[i] < wm * .8 ? .12 : 1); }); Wn = wt.reduce((a, x) => a + x, 0); if (k >= IT || Math.max(...f.map((x, i) => x * Math.min(1, wt[i]))) < .0012) break;
      const E = this.ft[c]; ce.set(0, 0, 0); cg.set(0, 0, 0); G.forEach((t, i) => { ce.addScaledVector(E[i], wt[i] / Wn); cg.addScaledVector(t, wt[i] / Wn); }); om.set(0, 0, 0); let I = 0; G.forEach((t, i) => { u.copy(E[i]).sub(ce); v.copy(t).sub(cg); I += wt[i] * u.lengthSq(); om.addScaledVector(u.cross(v), wt[i]); }); om.multiplyScalar(.8 / Math.max(I, 1e-5)); const an = Math.min(.25, om.length());
      const piv = w.clone().sub(ce); if (an > 1e-4) { q1.setFromAxisAngle(om.normalize(), an); HQ.premultiply(q1); piv.applyQuaternion(q1); } w.copy(ce).add(piv).addScaledVector(u.copy(cg).sub(ce), 1.05);
      this.limb('upperarm_' + c, 'lowerarm_' + c, H, w, pole, this.meta.len.upperarm, this.meta.len.lowerarm, new T.Vector3(0, .2, 1)); fa.copy(this.P[H]).sub(this.P['lowerarm_' + c]).normalize(); hf.copy(h.f).applyQuaternion(HQ); const ab = fa.angleTo(hf); if (ab > LIM) HQ.premultiply(q1.setFromAxisAngle(fa.clone().cross(hf).normalize(), -(ab - LIM))); }
    if (o.ref) {   // 手掌相对乐器（或弓、槌）的位置和朝向不允许突变：按约 30 毫秒的惯性跟过去，再让手指自己够准
      const [rq, rp, rate] = o.ref, qi = rq.clone().invert(), lq = qi.clone().multiply(HQ), lp = this.P[H].clone().sub(rp).applyQuaternion(qi), m = (this.pf ??= {})[c], dt = this.dt ?? 1; if (m && dt < .1) { const a1 = 1 - Math.exp(-dt * (rate || 32)); m.v.lerp(lp.clone().sub(m.p), a1); m.p.lerp(lp, a1); m.q.slerp(lq, a1); } else this.pf[c] = { q: lq, p: lp, v: V() };
      const n = this.pf[c]; HQ.copy(rq).multiply(n.q); w.copy(n.p).applyQuaternion(rq).add(rp); this.limb('upperarm_' + c, 'lowerarm_' + c, H, w, pole, this.meta.len.upperarm, this.meta.len.lowerarm, new T.Vector3(0, .2, 1)); D[H].copy(HQ); f = Tg.map((t, i) => this.finger(c, i, t)); if (o.th) f.push(this.thumb(c, o.th)); }
    (this.missLR ??= {})[c] = w.distanceTo(this.P[H]); this.miss = w.clone().sub(this.P[H]); tw0(); if (!o.th) { this.thumbRest(c, o.thumb ?? .35); f.push(0); } (this.fm ??= {})[c] = f; return f;
  }
  thumbRest(c, thumb) { const h = this.meta.hand[c], H = 'hand_' + c, D = this.D; let par = H; for (let j = 1; j <= 3; j++) { const n = BONE[c].thumb[j - 1]; this.put(n, par); q1.setFromAxisAngle(h.f, (c === 'l' ? 1 : -1) * thumb * .9).multiply(q3.setFromAxisAngle(h.ax, thumb * .35 * (j - 1))); D[n].copy(D[H]).multiply(q1); par = n; } }
  /** 把算好的姿势写进模型骨头 */
  apply() {
    const R = this.meta.R; for (const n of this.meta.order) { if (n === 'Root') continue; const b = this.bones[n], par = R[n].par; q1.copy(this.D[par]).multiply(R[par].Q).invert(); b.quaternion.copy(q1).multiply(q2.copy(this.D[n]).multiply(R[n].Q)); if (n === 'pelvis') b.position.copy(this.P.pelvis).sub(R.Root.P).applyQuaternion(R.Root.qi); }
  }
}
