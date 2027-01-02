// 人体骨架：在“模型坐标”里摆姿势。每根骨头记一个相对初始姿势的旋转 D，位置由父骨推出。只有计算，不碰页面，主线程和 pose.worker.js 都用
import * as T from '../../lib/three.core.js';
const V = () => new T.Vector3(), Q = () => new T.Quaternion();
const FING = ['index', 'middle', 'ring', 'pinky'];
/** 由初始姿势 R 算出两只手的坐标、肢体长度 */
function complete(meta) { const { R } = meta; meta.hand = {}; meta.len = {};
    for (const [c, s1] of [['l', 1], ['r', -1]]) {
      const w = R['hand_' + c].P, f = R['middle_01_' + c].P.clone().sub(w).normalize(), i = R['index_01_' + c].P.clone().sub(R['pinky_01_' + c].P); i.addScaledVector(f, -i.dot(f)).normalize();
      const n = s1 > 0 ? f.clone().cross(i) : i.clone().cross(f), B = Q().setFromRotationMatrix(new T.Matrix4().makeBasis(f, n, f.clone().cross(n)));
      meta.hand[c] = { f, n, i, ax: f.clone().cross(n), Bi: B.clone().invert(), tip: {} };
    }
    for (const [a, b] of [['upperarm', 'lowerarm'], ['lowerarm', 'hand'], ['thigh', 'calf'], ['calf', 'foot']]) meta.len[a] = R[a + '_l'].P.distanceTo(R[b + '_l'].P);
    return meta; }
/** 骨架数据和线程之间传递用的纯数据互换 */
export const pack = m => ({ key: m.key, order: m.order, joint: m.joint, H: m.H, mouth: m.mouth.toArray(), eye: m.eye.toArray(), R: Object.fromEntries(m.order.map(n => [n, [m.R[n].P.toArray(), m.R[n].Q.toArray(), m.R[n].par]])) });
export const unpack = o => complete({ ...o, mouth: V().fromArray(o.mouth), eye: V().fromArray(o.eye), R: Object.fromEntries(o.order.map(n => { const [p, q, par] = o.R[n], qq = Q().fromArray(q); return [n, { P: V().fromArray(p), Q: qq, par, qi: qq.clone().invert() }]; })) });
export { complete };
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), q1 = Q(), q2 = Q(), q3 = Q(), m1 = new T.Matrix4(), m2 = new T.Matrix4();
// 骨头名字一律用这里写好的，不在每帧里现拼（'hand_' + c）：现拼的名字每次都是新字符串，浏览器优化好的代码认不出，会一再作废重编，白占将近半个核
const key = s => Object.keys({ [s]: 0 })[0], LR = b => ({ l: key(b + '_l'), r: key(b + '_r') }), [HAND, UPPERARM, LOWERARM, CLAVICLE, THIGH, CALF, FOOT, BALL] = ['hand', 'upperarm', 'lowerarm', 'clavicle', 'thigh', 'calf', 'foot', 'ball'].map(LR);
/** 手指反解每帧要做几千次，所以骨头名字和“弯多少、指尖离指根多远”都先列成表。solve：在表里二分到一小格，再在格里插值两次；f(p) 是弯曲 p 时的距离平方，越弯越近 */
const BONE = Object.fromEntries(['l', 'r'].map(c => [c, Object.fromEntries([...FING, 'thumb'].map(g => [g, [1, 2, 3].map(j => key(`${g}_0${j}_${c}`))]))])), TN = 64;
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
/** 下面几个工具全用普通的数算，不新建对象：反解一只手要重复十来遍，每帧几十人，建对象的时间和回收的停顿比算式本身大得多 */
const t4w = V(), EL = new Float64Array(3), TX = new Float64Array(5), TY = new Float64Array(5), TZ = new Float64Array(5), EX = new Float64Array(5), EY = new Float64Array(5), EZ = new Float64Array(5), WT = new Float64Array(5), FD = new Float64Array(5), S = { a: 0, m: 0, p: 0, x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, g: 0 }, M = new Float64Array(9), H4 = new Float64Array(4), FWD = V().set(0, .2, 1), BACK = V().set(0, 0, -1);
/** M：把模型坐标里的方向换到手坐标（Bi · HQ⁻¹）；它的转置就是反过来换 */
function toHand(b, h) { const [ax, ay, az, aw] = h, x = -b.w * ax + b.x * aw - b.y * az + b.z * ay, y = -b.w * ay + b.x * az + b.y * aw - b.z * ax, z = -b.w * az - b.x * ay + b.y * ax + b.z * aw, w = b.w * aw + b.x * ax + b.y * ay + b.z * az;
  M[0] = 1 - 2 * (y * y + z * z); M[1] = 2 * (x * y - w * z); M[2] = 2 * (x * z + w * y); M[3] = 2 * (x * y + w * z); M[4] = 1 - 2 * (x * x + z * z); M[5] = 2 * (y * z - w * x); M[6] = 2 * (x * z - w * y); M[7] = 2 * (y * z + w * x); M[8] = 1 - 2 * (x * x + y * y); }
/** H4 ← 绕轴 (x,y,z) 转 an 再接 H4 */
function spin(x, y, z, an) { const h = an / 2, k = Math.sin(h), c = Math.cos(h), [bx, by, bz, bw] = H4; x *= k; y *= k; z *= k; H4[0] = x * bw + c * bx + y * bz - z * by; H4[1] = y * bw + c * by + z * bx - x * bz; H4[2] = z * bw + c * bz + x * by - y * bx; H4[3] = c * bw - x * bx - y * by - z * bz; }
/** 一根手指：d 是目标在手坐标里相对掌指关节的位置。算出侧摆 a、掌指弯 m、指间弯 p，和指尖实际到的地方 */
function bend(q, dx, dy, dz) { const [s0, s1, s2] = q.s, zc = s0.z + s1.z + s2.z, ux = Math.max(dx, .045), rx = Math.sqrt(ux * ux + dz * dz); let a = Math.atan2(-dz, ux) + Math.asin(Math.max(-1, Math.min(1, zc / Math.max(rx, .02)))); a = Math.max(-.42, Math.min(.42, a)); const ca = Math.cos(a), sa = Math.sin(a), x = dx * ca - dz * sa;
  const p = solve(q.tb ??= table(p => { const c = Math.cos(p), s = Math.sin(p), c2 = Math.cos(p * 1.62), sn = Math.sin(p * 1.62), x = s0.x + s1.x * c - s1.y * s + s2.x * c2 - s2.y * sn, y = s0.y + s1.x * s + s1.y * c + s2.x * sn + s2.y * c2; return x * x + y * y; }, 0, 1.75), x * x + dy * dy);
  const c = Math.cos(p), s = Math.sin(p), c2 = Math.cos(p * 1.62), sn = Math.sin(p * 1.62), vx = s0.x + s1.x * c - s1.y * s + s2.x * c2 - s2.y * sn, vy = s0.y + s1.x * s + s1.y * c + s2.x * sn + s2.y * c2; let m = Math.atan2(dy, x) - Math.atan2(vy, vx); if (m > Math.PI) m -= 2 * Math.PI; else if (m < -Math.PI) m += 2 * Math.PI; m = Math.max(-.5, Math.min(1.6, m));
  const cm = Math.cos(m), sm = Math.sin(m), wx = vx * cm - vy * sm; S.a = a; S.m = m; S.p = p; S.x = wx * ca + zc * sa; S.y = vx * sm + vy * cm; S.z = -wx * sa + zc * ca; }
/** 拇指：先弯到够得着的长度，再整根转向目标（最多转 1.25 弧度） */
function oppose(q, side, dx, dy, dz) { const [s0, s1, s2] = q.s, A = q.ax ??= s1.clone().cross(V().set(0, .45, side * .9)).normalize(), u1 = q.u1 ??= A.clone().cross(s1), u2 = q.u2 ??= A.clone().cross(s2), d1 = q.d1 ??= A.dot(s1), d2 = q.d2 ??= A.dot(s2); let x, y, z;
  const ch = g => { const c = Math.cos(g), s = Math.sin(g), e = Math.cos(g * 2.1), f = Math.sin(g * 2.1), k = d1 * (1 - c) + d2 * (1 - e); x = s0.x + s1.x * c + u1.x * s + s2.x * e + u2.x * f + A.x * k; y = s0.y + s1.y * c + u1.y * s + s2.y * e + u2.y * f + A.y * k; z = s0.z + s1.z * c + u1.z * s + s2.z * e + u2.z * f + A.z * k; return x * x + y * y + z * z; };
  q.tb ??= table(ch, -.15, 1.15); q.tb.f = ch; const D = dx * dx + dy * dy + dz * dz, g = solve(q.tb, D), l = Math.sqrt(ch(g)) || 1, n = Math.sqrt(D) || 1, ax = x / l, ay = y / l, az = z / l, bx = dx / n, by = dy / n, bz = dz / n; let r = ax * bx + ay * by + az * bz + 1, qx, qy, qz;
  if (r < 1e-8) { r = 0; if (Math.abs(ax) > Math.abs(az)) { qx = -ay; qy = ax; qz = 0; } else { qx = 0; qy = -az; qz = ay; } } else { qx = ay * bz - az * by; qy = az * bx - ax * bz; qz = ax * by - ay * bx; }
  const k = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + r * r); qx *= k; qy *= k; qz *= k; r *= k; const an = 2 * Math.acos(Math.min(1, Math.abs(r))); if (an > 1.25) { const j = Math.sin(.625) / Math.sqrt(qx * qx + qy * qy + qz * qz); qx *= j; qy *= j; qz *= j; r = Math.cos(.625); }
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); S.g = g; S.qx = qx; S.qy = qy; S.qz = qz; S.qw = r; S.x = x + r * tx + qy * tz - qz * ty; S.y = y + r * ty + qz * tx - qx * tz; S.z = z + r * tz + qx * ty - qy * tx; }
export class Body {
  /** crew：交给 crew.js 和全团一起画，这里只留一个空的位置节点 */
  constructor(meta, crew) { this.meta = meta; this.crew = crew; this.D = {}; this.P = {}; this.missLR = { l: 0, r: 0 }; for (const n of meta.order) { this.D[n] = Q(); this.P[n] = meta.R[n].P.clone(); } this.model = null; this.setModel(meta); }
  /** 换成近景或远景模型（骨架相同） */
  setModel(meta) { if (this.crew) { this.look = meta; if (!this.model) { this.model = new T.Group(); this.crew.add(this); } return this.model; } const old = this.model; this.model = Body.clone(meta.scene); this.bones = {}; this.morphs = []; this.look = meta; this.model.traverse(o => { if (o.isBone) this.bones[o.name] = o; if (o.isMesh && o.morphTargetInfluences) this.morphs.push(o); }); if (old?.parent) { this.model.position.copy(old.position); this.model.quaternion.copy(old.quaternion); old.parent.add(this.model); old.parent.remove(old); old.traverse(o => o.skeleton?.dispose()); } return this.model; }
  morph(n, v) { if (this.crew) return this.crew.morph(this, n, v); for (const m of this.morphs) { const k = m.morphTargetDictionary[n]; if (k !== undefined) m.morphTargetInfluences[k] = v; } }
  put(n, par) { const o = (this.meta.off ??= {})[n] ??= this.meta.R[n].P.clone().sub(this.meta.R[par].P), q = this.D[par], b = this.P[par], x = q.x, y = q.y, z = q.z, w = q.w, tx = 2 * (y * o.z - z * o.y), ty = 2 * (z * o.x - x * o.z), tz = 2 * (x * o.y - y * o.x), p = this.P[n]; p.x = b.x + o.x + w * tx + y * tz - z * ty; p.y = b.y + o.y + w * ty + z * tx - x * tz; p.z = b.z + o.z + w * tz + x * ty - y * tx; }
  /** 躯干：骨盆位置、前倾、左右转、侧倾；头：左右转、低头、歪头（弧度） */
  torso(pelvis, o) {
    const { lean = 0, twist = 0, side = 0, tilt = 0, yaw = 0, pitch = 0, roll = 0, shrug = 0, shL = 0, shR = 0 } = o, E = new T.Euler(0, 0, 0, 'YXZ'), D = this.D;
    this.P.pelvis.copy(pelvis); D.pelvis.setFromEuler(E.set(tilt, twist * .15, 0));
    for (const [n, par, k] of [['spine_01', 'pelvis', .4], ['spine_02', 'spine_01', .75], ['spine_03', 'spine_02', 1]]) { this.put(n, par); D[n].setFromEuler(E.set(tilt * (1 - k) + lean * k, twist * k, side * k)); }
    for (const [c, s, a] of [['l', 1, shL], ['r', -1, shR]]) { this.put(CLAVICLE[c], 'spine_03'); D[CLAVICLE[c]].copy(D.spine_03).multiply(q1.setFromEuler(E.set(0, -s * a * .8, s * (shrug + a * .3)))); this.put(UPPERARM[c], CLAVICLE[c]); }
    this.put('neck_01', 'spine_03'); D.neck_01.setFromEuler(E.set(lean * .5 + pitch * .45, twist * .6 + yaw * .45, side * .4 + roll * .4)); this.put('head', 'neck_01'); D.head.setFromEuler(E.set(pitch, twist * .3 + yaw, roll));
  }
  point(name, off, out) { return out.copy(off).applyQuaternion(this.D[name]).add(this.P[name]); }
  /** 两段肢体够向 (tx,ty,tz)：只定关节位置，弯曲方向留在 EL */
  reach(a, b, c, tx, ty, tz, pole, la, lb) {
    const P = this.P, s = P[a]; let dx = tx - s.x, dy = ty - s.y, dz = tz - s.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz); const l = L || 1, mx = (la + lb) * .998, mn = Math.abs(la - lb) + .02; if (L > mx) L = mx; if (L < mn) L = mn; dx /= l; dy /= l; dz /= l;
    const k = pole.x * dx + pole.y * dy + pole.z * dz; let px = pole.x - dx * k, py = pole.y - dy * k, pz = pole.z - dz * k; const n = Math.sqrt(px * px + py * py + pz * pz) || 1; px /= n; py /= n; pz /= n; const ca = (la * la + L * L - lb * lb) / (2 * la * L), u = la * ca, v = la * Math.sqrt(Math.max(0, 1 - ca * ca)), B = P[b], C = P[c];
    B.x = s.x + dx * u + px * v; B.y = s.y + dy * u + py * v; B.z = s.z + dz * u + pz * v; C.x = s.x + dx * L; C.y = s.y + dy * L; C.z = s.z + dz * L; EL[0] = px; EL[1] = py; EL[2] = pz;
  }
  /** 两段肢体的反解：a 上段 b 下段 c 末端，target 末端位置，pole 关节弯曲方向 */
  limb(a, b, c, target, pole, la, lb, fwd) {
    const P = this.P, R = this.meta.R; this.reach(a, b, c, target.x, target.y, target.z, pole, la, lb); const K = (this.meta.limbs ??= {})[a] ??= [[a, b], [b, c]].map(([u, v]) => { basis(R[v].P.clone().sub(R[u].P).normalize(), fwd, m1); return m1.clone().transpose(); });
    // 关节轴：弯曲时下段朝 fwd 方向折
    t1.set(-EL[0], -EL[1], -EL[2]); basis(t2.copy(P[b]).sub(P[a]), t1, m2); this.D[a].setFromRotationMatrix(m2.multiply(K[0])); basis(t2.copy(P[c]).sub(P[b]), t1, m2); this.D[b].setFromRotationMatrix(m2.multiply(K[1]));
  }
  leg(c, foot, pole, yaw = 0, pitch = 0) { this.put(THIGH[c], 'pelvis'); this.limb(THIGH[c], CALF[c], FOOT[c], foot, pole, this.meta.len.thigh, this.meta.len.calf, BACK); this.D[FOOT[c]].setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')); this.put(BALL[c], FOOT[c]); pitch > 0 ? this.D[BALL[c]].setFromAxisAngle(t3.set(0, 1, 0), yaw) : this.D[BALL[c]].copy(this.D[FOOT[c]]); }
  /** 指尖相对手腕的位置（在手的 f,n,侧向 坐标里），curl 为每节弯曲角 */
  tip(c, curl, finger = 'middle') {
    const h = this.meta.hand[c], k = finger + Math.round(curl * 100); if (h.tip[k]) return h.tip[k]; const R = this.meta.R, w = R[HAND[c]].P, p = R[`${finger}_01_${c}`].P.clone(), a = Q(); let prev = R[`${finger}_01_${c}`].P;
    for (let j = 1; j <= 3; j++) { a.setFromAxisAngle(h.ax, curl * j * (j === 3 ? .9 : 1)); const cur = R[`${finger}_0${j}_${c}`].P, nx = j < 3 ? R[`${finger}_0${j + 1}_${c}`].P.clone() : cur.clone().addScaledVector(cur.clone().sub(prev), .95); p.add(nx.sub(cur).applyQuaternion(a)); prev = cur; }
    return h.tip[k] = p.sub(w).applyQuaternion(h.Bi);
  }
  /** 手臂：f 手指方向，n 掌心方向，at 接触点；grip: 'palm' 掌心握住 / 指尖弯曲度数。返回手腕位置 */
  arm(c, at, f, n, pole, o = {}) {
    const h = this.meta.hand[c], D = this.D, F = f.clone().normalize(), N = n.clone().addScaledVector(F, -n.dot(F)).normalize(), off = o.palm ? new T.Vector3(.082, .03, 0) : this.tip(c, o.curl ?? .5, o.finger), LIM = o.lim ?? 1.0, sh = this.P[UPPERARM[c]], cl = CLAVICLE[c], w = V(), fa = V(), mx = (this.meta.len.upperarm + this.meta.len.lowerarm) * .97; let HQ;
    // 手腕弯曲不超过人能做到的角度：超过时把手往前臂方向转，指尖仍留在接触点
    for (let k = 0; k < 6; k++) {
      HQ = pair(h.f, h.n, F, N, D[HAND[c]]); w.copy(at).addScaledVector(F, -off.x).addScaledVector(N, -off.y).addScaledVector(F.clone().cross(N), -off.z);
      if (k === 1) { const dist = w.distanceTo(sh); if (dist > mx) { const r = Math.min(.3, (dist - mx) * 5), dir = w.clone().sub(this.P[cl]).normalize(), cur = sh.clone().sub(this.P[cl]).normalize(); q1.setFromUnitVectors(cur, dir); q2.identity().slerp(q1, r); D[cl].premultiply(q2); this.put(UPPERARM[c], cl); } }   // 够不着时肩膀跟过去
      this.limb(UPPERARM[c], LOWERARM[c], HAND[c], w, pole, this.meta.len.upperarm, this.meta.len.lowerarm, FWD); if (k === 5) break;
      fa.copy(this.P[HAND[c]]).sub(this.P[LOWERARM[c]]).normalize(); const an = fa.angleTo(F); if (an > LIM) { const x = fa.clone().cross(F).normalize(), d = -(an - LIM) * .8; F.applyAxisAngle(x, d); N.applyAxisAngle(x, d); } else if (k > 0) break;
    }
    this.miss = w.sub(this.P[HAND[c]]); (this.missLR ??= {})[c] = this.miss.length();
    // 前臂跟着手转一部分
    const ax = this.P[HAND[c]].clone().sub(this.P[LOWERARM[c]]).normalize(); q1.copy(D[LOWERARM[c]]).invert().premultiply(HQ); const tw = 2 * Math.atan2(q1.x * ax.x + q1.y * ax.y + q1.z * ax.z, q1.w); let a = Math.atan2(Math.sin(tw), Math.cos(tw)); D[LOWERARM[c]].premultiply(q2.setFromAxisAngle(ax, a * .5));
    this.fingers(c, o.curls ?? [o.curl ?? .5, o.curl ?? .5, o.curl ?? .5, o.curl ?? .5], o.thumb ?? .35, o.spread ?? 0); return this.P[HAND[c]];
  }
  fingers(c, curls, thumb, spread) {
    const h = this.meta.hand[c], H = HAND[c], D = this.D;
    FING.forEach((g, i) => { let par = H; for (let j = 1; j <= 3; j++) { const n = BONE[c][g][j - 1]; this.put(n, par); q1.setFromAxisAngle(h.ax, curls[i] * j * (j === 3 ? .9 : 1)); if (spread) q1.premultiply(q3.setFromAxisAngle(h.n, (1.5 - i) * spread * (c === 'l' ? 1 : -1))); D[n].copy(D[H]).multiply(q1); par = n; } });
    let par = H; for (let j = 1; j <= 3; j++) { const n = BONE[c].thumb[j - 1]; this.put(n, par); q1.setFromAxisAngle(h.f, (c === 'l' ? 1 : -1) * thumb * .9).multiply(q3.setFromAxisAngle(h.ax, thumb * .35 * (j - 1))); D[n].copy(D[H]).multiply(q1); par = n; }
  }
  // ———— 按指尖位置摆手：给出每根手指该碰到的点，先放好手掌，再逐根手指反解关节 ————
  /** 手的尺寸（手坐标 f,n,侧）：掌指关节位置和三节长度 */
  dims(c) { const h = this.meta.hand[c]; if (h.dim) return h.dim; const R = this.meta.R, w = R[HAND[c]].P, L = p => p.clone().sub(w).applyQuaternion(h.Bi), o = { f: [], th: null };
    for (const g of [...FING, 'thumb']) { const a = L(R[`${g}_01_${c}`].P), b = L(R[`${g}_02_${c}`].P), d = L(R[`${g}_03_${c}`].P), s1 = b.clone().sub(a), s2 = d.clone().sub(b), s3 = s2.clone().multiplyScalar(g === 'thumb' ? .8 : .88); const q = { B: a, s: [s1, s2, s3] }; g === 'thumb' ? o.th = q : o.f.push(q); }
    return h.dim = o; }
  chain(q, p, out) { let x = 0, y = 0, z = 0, a = 0; q.s.forEach((s, i) => { a = i === 0 ? 0 : i === 1 ? p : p * 1.62; const co = Math.cos(a), si = Math.sin(a); x += s.x * co - s.y * si; y += s.x * si + s.y * co; z += s.z; }); return out.set(x, y, z); }
  /** 自然弯曲时四个指尖在手坐标里的位置 */
  natural(c, m, p) { const h = this.meta.hand[c], k = 1e6 + Math.round(m * 100) * 1000 + Math.round(p * 100); return h.tip[k] ??= this.dims(c).f.map(q => { const v = this.chain(q, p, V()); return v.applyAxisAngle(new T.Vector3(0, 0, 1), m).add(q.B); }); }
  /** 手此刻的位置和朝向，准备逐根手指反解 */
  grasp(c) { const D = this.D[HAND[c]]; H4[0] = D.x; H4[1] = D.y; H4[2] = D.z; H4[3] = D.w; toHand(this.meta.hand[c].Bi, H4); }
  /** 指尖实际位置（世界），返回离目标多远 */
  tipAt(c, i, B, target) { const p = this.P[HAND[c]], x = B.x + S.x, y = B.y + S.y, z = B.z + S.z, e = ((this.ft ??= {})[c] ??= [])[i] ??= V(); e.set(p.x + M[0] * x + M[3] * y + M[6] * z, p.y + M[1] * x + M[4] * y + M[7] * z, p.z + M[2] * x + M[5] * y + M[8] * z); return e.distanceTo(target); }
  aim(c, q, target, go) { const p = this.P[HAND[c]], x = target.x - p.x, y = target.y - p.y, z = target.z - p.z; go(M[0] * x + M[1] * y + M[2] * z - q.B.x, M[3] * x + M[4] * y + M[5] * z - q.B.y, M[6] * x + M[7] * y + M[8] * z - q.B.z); }
  finger(c, i, target, ready) {
    const h = this.meta.hand[c], q = this.dims(c).f[i], H = HAND[c], D = this.D; if (!ready) this.grasp(c); this.aim(c, q, target, (x, y, z) => bend(q, x, y, z)); const { a, m, p } = S;
    let par = H; const B = BONE[c][FING[i]]; q3.copy(D[H]).multiply(q1.setFromAxisAngle(h.n, a)); for (let j = 1; j <= 3; j++) { const n = B[j - 1]; this.put(n, par); D[n].copy(q3).multiply(q2.setFromAxisAngle(h.ax, m + (j > 1 ? p : 0) + (j > 2 ? p * .62 : 0))); par = n; }
    return this.tipAt(c, i, q.B, target);
  }
  thumb(c, target, ready) {
    const h = this.meta.hand[c], dm = this.dims(c), q = dm.th, H = HAND[c], D = this.D; if (!ready) this.grasp(c); this.aim(c, q, target, (x, y, z) => oppose(q, Math.sign(dm.f[3].B.z - dm.f[0].B.z), x, y, z)); const { g } = S;
    // 手坐标里转 Rb，再换回模型坐标：D = 手 · B⁻¹ · Rb · 弯曲 · B
    q3.copy(D[H]).multiply(q.Bv ??= h.Bi.clone().invert()).multiply(q1.set(S.qx, S.qy, S.qz, S.qw)); let par = H; for (let j = 1; j <= 3; j++) { const n = BONE[c].thumb[j - 1]; this.put(n, par); D[n].copy(q3); if (j > 1) D[n].multiply(q2.setFromAxisAngle(q.ax, j === 2 ? g : g * 2.1)); D[n].multiply(h.Bi); par = n; }
    return this.tipAt(c, 4, q.B, target);
  }
  /** T 四个指尖目标，W 权重，F 手指方向，N 掌心方向；th 拇指目标。o.probe：只想知道手臂够不够得着（missLR），不摆手指；o.again：目标和刚才试探的一样，接着用那次的结果 */
  fit(c, Tg, W, F, N, pole, o = {}) {
    const h = this.meta.hand[c], D = this.D, P = this.P, H = HAND[c], up = UPPERARM[c], lo = LOWERARM[c], cl = CLAVICLE[c], tn = TUNE[o.key], [m, p] = tn ? [tn[3], tn[4]] : o.nat || [.45, .75], nt = this.natural(c, m, p), dm = this.dims(c), LU = this.meta.len.upperarm, LL = this.meta.len.lowerarm, LIM = o.lim ?? 1.0, cosL = Math.cos(LIM), sh = P[up], PH = P[H], PL = P[lo], hf = h.f, L = c === 'l';      // 左右手的结果放在固定的两个位置（L ? .l : .r）。写成 [c] 的话，浏览器刚优化好的代码会一再作废重编
    let wx, wy, wz; if (o.again) [wx, wy, wz] = this.sol; else {
    const HQ = pair(h.f, h.n, F, t3.copy(N).addScaledVector(F, -N.dot(F) / F.lengthSq()), q2); if (tn) HQ.multiply((h.tn ??= {})[o.key] ??= h.Bi.clone().invert().multiply(Q().setFromEuler(new T.Euler(tn[0], tn[1], tn[2]))).multiply(h.Bi)); H4[0] = HQ.x; H4[1] = HQ.y; H4[2] = HQ.z; H4[3] = HQ.w; toHand(h.Bi, H4);
    { const x = nt[3].x - nt[0].x, y = nt[3].y - nt[0].y, z = nt[3].z - nt[0].z; t1.set(M[0] * x + M[3] * y + M[6] * z, M[1] * x + M[4] * y + M[7] * z, M[2] * x + M[5] * y + M[8] * z).normalize(); t2.copy(Tg[3]).sub(Tg[0]).normalize(); q1.setFromUnitVectors(t1, t2); const an = 2 * Math.acos(Math.min(1, Math.abs(q1.w))), k = Math.min(o.align ?? 1, (o.maxAlign ?? .8) / Math.max(an, 1e-3)), l = Math.sqrt(q1.x * q1.x + q1.y * q1.y + q1.z * q1.z); if (l > 1e-9) spin(q1.x / l, q1.y / l, q1.z / l, an * k); }
    let W0 = 0, nx = 0, ny = 0, nz = 0, gx = 0, gy = 0, gz = 0, wm = -1e9; for (let i = 0; i < 4; i++) { const k = W[i], n = nt[i], t = Tg[i]; W0 += k; nx += n.x * k; ny += n.y * k; nz += n.z * k; gx += t.x * k; gy += t.y * k; gz += t.z * k; if (k > wm) wm = k; } nx /= W0; ny /= W0; nz /= W0; gx /= W0; gy /= W0; gz /= W0;
    const mx = (LU + LL) * .985; let fx, fy, fz, hx, hy, hz;
    /** 手腕弯过了头就把手往前臂方向转回 r 倍。返回有没有转 */
    const wrist = r => { fx = PH.x - PL.x; fy = PH.y - PL.y; fz = PH.z - PL.z; const l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; fx /= l; fy /= l; fz /= l; const [a, b, d, w] = H4, ux = 2 * (b * hf.z - d * hf.y), uy = 2 * (d * hf.x - a * hf.z), uz = 2 * (a * hf.y - b * hf.x); hx = hf.x + w * ux + b * uz - d * uy; hy = hf.y + w * uy + d * ux - a * uz; hz = hf.z + w * uz + a * uy - b * ux; const co = fx * hx + fy * hy + fz * hz; if (co >= cosL) return false;
      const ax = fy * hz - fz * hy, ay = fz * hx - fx * hz, az = fx * hy - fy * hx, n = Math.sqrt(ax * ax + ay * ay + az * az) || 1; spin(ax / n, ay / n, az / n, -(Math.acos(Math.max(-1, co)) - LIM) * r); return true; };
    for (let k = 0; k < 8; k++) { toHand(h.Bi, H4); wx = gx - (M[0] * nx + M[3] * ny + M[6] * nz); wy = gy - (M[1] * nx + M[4] * ny + M[7] * nz); wz = gz - (M[2] * nx + M[5] * ny + M[8] * nz);
      if (k < 3) { const dist = Math.hypot(wx - sh.x, wy - sh.y, wz - sh.z); if (dist > mx) { const r = Math.min(.3, (dist - mx) * 5) / 1.5; t1.set(wx, wy, wz).sub(P[cl]).normalize(); t2.copy(sh).sub(P[cl]).normalize(); q1.setFromUnitVectors(t2, t1); D[cl].premultiply(q2.identity().slerp(q1, r)); this.put(up, cl); } }
      this.reach(up, lo, H, wx, wy, wz, pole, LU, LL); if (k === 7) break; if (!wrist(.85) && k > 2) break; }
    // 逐根手指反解以后还差多少，就把整只手平移、转动一点补上，重复几次；按着的手指权重大
    const n = o.th ? 5 : 4, IT = o.it ?? 9, side = Math.sign(dm.f[3].B.z - dm.f[0].B.z); for (let i = 0; i < n; i++) { const t = i < 4 ? Tg[i] : o.th; TX[i] = t.x; TY[i] = t.y; TZ[i] = t.z; WT[i] = i < 4 ? W[i] : o.wth ?? .8; }
    for (let k = 0; ; k++) { toHand(h.Bi, H4); const px = PH.x, py = PH.y, pz = PH.z; let worst = -1;
      for (let i = 0; i < n; i++) { const q = i < 4 ? dm.f[i] : dm.th, B = q.B, x = TX[i] - px, y = TY[i] - py, z = TZ[i] - pz, a = M[0] * x + M[1] * y + M[2] * z - B.x, b = M[3] * x + M[4] * y + M[5] * z - B.y, d = M[6] * x + M[7] * y + M[8] * z - B.z; i < 4 ? bend(q, a, b, d) : oppose(q, side, a, b, d); FD[i] = Math.sqrt((S.x - a) ** 2 + (S.y - b) ** 2 + (S.z - d) ** 2); const u = B.x + S.x, v = B.y + S.y, w = B.z + S.z; EX[i] = px + M[0] * u + M[3] * v + M[6] * w; EY[i] = py + M[1] * u + M[4] * v + M[7] * w; EZ[i] = pz + M[2] * u + M[5] * v + M[8] * w; }
      if (k === 4) for (let i = 0; i < n; i++) if (WT[i] < wm * .8) WT[i] *= .12; let Wn = 0; for (let i = 0; i < n; i++) { Wn += WT[i]; worst = Math.max(worst, FD[i] * Math.min(1, WT[i])); } if (k >= IT || worst < .0012) break;
      let cx = 0, cy = 0, cz = 0, qx = 0, qy = 0, qz = 0, ox = 0, oy = 0, oz = 0, I = 0; for (let i = 0; i < n; i++) { const r = WT[i] / Wn; cx += EX[i] * r; cy += EY[i] * r; cz += EZ[i] * r; qx += TX[i] * r; qy += TY[i] * r; qz += TZ[i] * r; }
      for (let i = 0; i < n; i++) { const ux = EX[i] - cx, uy = EY[i] - cy, uz = EZ[i] - cz, vx = TX[i] - qx, vy = TY[i] - qy, vz = TZ[i] - qz, r = WT[i]; I += r * (ux * ux + uy * uy + uz * uz); ox += (uy * vz - uz * vy) * r; oy += (uz * vx - ux * vz) * r; oz += (ux * vy - uy * vx) * r; }
      const g = .8 / Math.max(I, 1e-5); ox *= g; oy *= g; oz *= g; const ol = Math.sqrt(ox * ox + oy * oy + oz * oz), an = Math.min(.25, ol); let vx = wx - cx, vy = wy - cy, vz = wz - cz;
      if (an > 1e-4) { ox /= ol; oy /= ol; oz /= ol; spin(ox, oy, oz, an); const c = Math.cos(an), s = Math.sin(an), d = (ox * vx + oy * vy + oz * vz) * (1 - c), a = vx * c + (oy * vz - oz * vy) * s + ox * d, b = vy * c + (oz * vx - ox * vz) * s + oy * d; vz = vz * c + (ox * vy - oy * vx) * s + oz * d; vx = a; vy = b; }
      wx = cx + vx + (qx - cx) * 1.05; wy = cy + vy + (qy - cy) * 1.05; wz = cz + vz + (qz - cz) * 1.05; this.reach(up, lo, H, wx, wy, wz, pole, LU, LL); wrist(1); } }
    const w = t4w.set(wx, wy, wz), G = o.again ? D[H] : D[H].set(H4[0], H4[1], H4[2], H4[3]); if (o.probe) { this.sol = [wx, wy, wz]; const e = w.distanceTo(PH), ms = this.missLR; L ? ms.l = e : ms.r = e; return null; }
    if (o.ref) {   // 手掌相对乐器（或弓、槌）的位置和朝向不允许突变：按约 30 毫秒的惯性跟过去，再让手指自己够准
      const [rq, rp, rate] = o.ref, qi = rq.clone().invert(), lq = qi.clone().multiply(G), lp = PH.clone().sub(rp).applyQuaternion(qi), pf = this.pf ??= { l: null, r: null }, m = L ? pf.l : pf.r, dt = this.dt ?? 1; if (m && dt < .1) { const a1 = 1 - Math.exp(-dt * (rate || 32)); m.v.lerp(t1.copy(lp).sub(m.p), a1); m.p.lerp(lp, a1); m.q.slerp(lq, a1); } else { const k = { q: lq, p: lp, v: V() }; L ? pf.l = k : pf.r = k; }
      const n = L ? pf.l : pf.r; G.copy(rq).multiply(n.q); w.copy(n.p).applyQuaternion(rq).add(rp); }
    this.limb(up, lo, H, w, pole, LU, LL, FWD); this.grasp(c); const f = [0, 1, 2, 3].map(i => this.finger(c, i, Tg[i], true)); if (o.th) f.push(this.thumb(c, o.th, true));
    this.miss = w.clone().sub(PH); { const e = this.miss.length(), ms = this.missLR; L ? ms.l = e : ms.r = e; } { const base = L ? D.lowerarm_l : D.lowerarm_r; t1.copy(PH).sub(PL).normalize(); q1.copy(base).invert().premultiply(G); const tw = 2 * Math.atan2(q1.x * t1.x + q1.y * t1.y + q1.z * t1.z, q1.w); base.premultiply(q2.setFromAxisAngle(t1, Math.atan2(Math.sin(tw), Math.cos(tw)) * .5)); }
    if (!o.th) { this.thumbRest(c, o.thumb ?? .35); f.push(0); } const fm = this.fm ??= { l: null, r: null }; L ? fm.l = f : fm.r = f; return f;
  }
  thumbRest(c, thumb) { const h = this.meta.hand[c], H = HAND[c], D = this.D; let par = H; for (let j = 1; j <= 3; j++) { const n = BONE[c].thumb[j - 1]; this.put(n, par); q1.setFromAxisAngle(h.f, (c === 'l' ? 1 : -1) * thumb * .9).multiply(q3.setFromAxisAngle(h.ax, thumb * .35 * (j - 1))); D[n].copy(D[H]).multiply(q1); par = n; } }
  /** 把算好的姿势写进模型骨头 */
  apply() {
    if (this.crew) return this.crew.write(this);
    const R = this.meta.R; for (const n of this.meta.order) { if (n === 'Root') continue; const b = this.bones[n], par = R[n].par; q1.copy(this.D[par]).multiply(R[par].Q).invert(); b.quaternion.copy(q1).multiply(q2.copy(this.D[n]).multiply(R[n].Q)); if (n === 'pelvis') b.position.copy(this.P.pelvis).sub(R.Root.P).applyQuaternion(R.Root.qi); }
  }
}
/** 把一个人的姿势写成 53 根骨头的 3×4 矩阵，放在 A 的第 o 个数起。世界里的骨头 = 平移 P · 旋转 D · 平移(−初始位置) */
export function bones(b, A, o) {
  const m = b.meta, L = b.flat ??= m.order.map((n, i) => { const R = m.R[n], k = m.order.indexOf(R.par), t = R.par ? m.R[R.par].P : null; if (R.par && k >= i) throw new Error('bone order'); return { q: b.D[n], par: R.par ? k : -1, hip: n === 'pelvis', x: R.P.x, y: R.P.y, z: R.P.z, vx: t ? R.P.x - t.x : 0, vy: t ? R.P.y - t.y : 0, vz: t ? R.P.z - t.z : 0, at: m.joint[n] * 12 }; }), T = b.at ??= new Float64Array(L.length * 12);
  for (let k = 0, u = 0; k < L.length; k++, u += 12) { const l = L[k], q = l.q, x = q.x, y = q.y, z = q.z, w = q.w, a = 1 - 2 * (y * y + z * z), b1 = 2 * (x * y - w * z), c = 2 * (x * z + w * y), d = 2 * (x * y + w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - w * x), g = 2 * (x * z - w * y), h = 2 * (y * z + w * x), i = 1 - 2 * (x * x + y * y); let px = l.x, py = l.y, pz = l.z;
    if (l.hip) { const p = b.P.pelvis; px = p.x; py = p.y; pz = p.z; } else if (l.par >= 0) { const t = l.par * 12, vx = l.vx, vy = l.vy, vz = l.vz; px = T[t + 9] + T[t] * vx + T[t + 1] * vy + T[t + 2] * vz; py = T[t + 10] + T[t + 3] * vx + T[t + 4] * vy + T[t + 5] * vz; pz = T[t + 11] + T[t + 6] * vx + T[t + 7] * vy + T[t + 8] * vz; }
    T[u] = a; T[u + 1] = b1; T[u + 2] = c; T[u + 3] = d; T[u + 4] = e; T[u + 5] = f; T[u + 6] = g; T[u + 7] = h; T[u + 8] = i; T[u + 9] = px; T[u + 10] = py; T[u + 11] = pz;
    const j = o + l.at; A[j] = a; A[j + 1] = b1; A[j + 2] = c; A[j + 3] = px - a * l.x - b1 * l.y - c * l.z; A[j + 4] = d; A[j + 5] = e; A[j + 6] = f; A[j + 7] = py - d * l.x - e * l.y - f * l.z; A[j + 8] = g; A[j + 9] = h; A[j + 10] = i; A[j + 11] = pz - g * l.x - h * l.y - i * l.z; }
}
