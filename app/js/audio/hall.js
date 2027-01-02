// 音乐厅的声学：尺寸、墙面和混响时间取自 stage/halls.js。维也纳是鞋盒形，柏林是梯田形；厅越大、同样的声音散得越开，混响声就越弱（与混响时间除以体积成正比）。
// 每位乐师从自己的座位出发，直达声加上最早的十来次墙面、天花反射都单独算（镜像声源法），所以同一声部里每个人到达耳朵的时间、方向、音色都不同；
// Lokki (2007) 的听音实验说明，弦乐组听起来像不像“一群人”，关键就在每人一个声源、各有各的早期反射。约 80 毫秒以后反射已经密到分不清来自谁，用一条共同的尾音。
import { SR } from './models.js';
import { hall } from '../stage/halls.js';
const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
const HL = 4800, REF = .8;
export const EARLY = 6, EMAX = 1;                             // 早期反射的能量：镜像声源只算了镜面反射，墙上浮雕、包厢的散射另乘一个倍数；最多和直达声差不多
/** 一位乐师到听众的全部早期路径：[延时采样, 左增益, 右增益, 右耳附加延时, 用哪一路声音] */
export function paths(p, L = hall().ear) {
  const h0 = hall(); if (!h0.box) return planar(p, L, h0.planes); const { w: W, h: H, back: BACK, rear: REAR, floor: FLOOR } = h0.box;
  const dir = Math.hypot(p.x - L.x, p.z - L.z, p.y + 1 - L.y), o = [], hy = p.y + 1.1;
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const n = Math.abs(i) + Math.abs(j) + Math.abs(k); if (!n || n > 3) continue;
    const x = i * W + (i % 2 ? -p.x : p.x), y = j < 0 ? 2 * (p.y || FLOOR + .9) - hy : j ? 2 * (H + FLOOR) - hy : hy, z = k < 0 ? 2 * BACK - p.z : k ? 2 * REAR - p.z : p.z;
    const dx = x - L.x, dy = y - L.y, dz = z - L.z, d = Math.hypot(dx, dy, dz), t = (d - dir) / 343; if (t > .078 || (j < 0 && t < .0007)) continue;
    const g = dir / d * REF ** n * (j < 0 ? .45 : 1), s = dx / d, pan = Math.max(-1, Math.min(1, s * 1.5)), a = (pan + 1) * Math.PI / 4;
    o.push({ t: Math.round(t * SR), l: Math.cos(a) * g, r: Math.sin(a) * g, dl: Math.round(Math.max(0, s) * 28), dr: Math.round(Math.max(0, -s) * 28), n, side: Math.abs(s) }); }
  return o.sort((a, b) => a.t - b.t);
}
/** 不是长方形的厅：按每一面墙、矮墙、反射板和顶棚各自的位置和倾角求镜像，算到第二次反射 */
function planar(p, L, PL) {
  const s0 = [p.x, p.y + 1.1, p.z], l = [L.x, L.y, L.z], dir = Math.hypot(...s0.map((v, i) => v - l[i])), o = [], side = (P, q) => P.n[0] * q[0] + P.n[1] * q[1] + P.n[2] * q[2] + P.d, im = (P, q) => { const k = 2 * side(P, q); return q.map((v, i) => v - k * P.n[i]); };
  const put = (q, g, n) => { const dx = q[0] - l[0], d = Math.hypot(dx, q[1] - l[1], q[2] - l[2]), t = (d - dir) / 343; if (t > .078 || t < .0007 || o.some(x => Math.abs(x.t - t * SR) < 2 && Math.abs(x.x - q[0]) < .1)) return; const a0 = dir / d * g, s = dx / d, a = (Math.max(-1, Math.min(1, s * 1.5)) + 1) * Math.PI / 4; o.push({ t: Math.round(t * SR), l: Math.cos(a) * a0, r: Math.sin(a) * a0, dl: Math.round(Math.max(0, s) * 28), dr: Math.round(Math.max(0, -s) * 28), n, side: Math.abs(s), x: q[0] }); };
  put([s0[0], 2 * p.y - s0[1], s0[2]], .4, 1); for (const A of PL) { if (side(A, s0) <= 0) continue; const q = im(A, s0); if (side(A, l) > 0) put(q, A.g, 1); for (const B of PL) if (B !== A && side(B, q) > 0 && side(B, l) > 0) put(im(B, q), A.g * B.g, 2); }
  return o.sort((a, b) => a.t - b.t);
}
/** 把一位乐师的声音放进大厅。x 是朝观众那一面的声音，y 是朝别的方向辐射的声音（提琴在 1 千赫以上各个方向的音色都不一样，Weinreich 1997） */
export class Space {
  constructor(p, E, seed) {
    const P = paths(p), e = P.reduce((a, q) => a + q.l * q.l + q.r * q.r, 0), dg = E.l * E.l + E.r * E.r, ee = Math.min(EMAX, e * EARLY), k = Math.sqrt(dg * ee / (e || 1)), nm = 1 / Math.sqrt(1 + ee);
    const lag = Math.max(0, E.lag | 0); this.D = [E.l * nm, E.r * nm, E.dl + lag, E.dr + lag];
    this.P = P.map((q, i) => { const sg = hash(seed, i) < .5 ? -1 : 1; return [q.l * k * nm * sg, q.r * k * nm * sg, q.t + q.dl + lag, q.t + q.dr + lag, q.n > 1 ? 1 : 0]; });
    this.h = [0, 1, 2].map(() => new Float64Array(HL + 8192)); this.z1 = 0; this.z2 = 0;
  }
  clear() { this.h.forEach(h => h.fill(0)); this.z1 = this.z2 = 0; }
  run(x, y, n, L, R) {
    const [a, b, c] = this.h; let { z1, z2 } = this; const [gl, gr, tl, tr] = this.D;
    for (let i = 0; i < n; i++) { a[HL + i] = x[i]; z1 += .8 * (y[i] - z1); b[HL + i] = z1; z2 += .62 * (z1 - z2); c[HL + i] = z2; }    // 每次反射，墙面和空气都带走一点高音
    for (let i = 0; i < n; i++) { L[i] += gl * a[HL + i - tl]; R[i] += gr * a[HL + i - tr]; }
    const P = this.P; let j = 0; for (; j + 1 < P.length; j += 2) {      // 两次反射一起算，省去反复读写
      const [l, r, dl, dr, w] = P[j], [l2, r2, dl2, dr2, w2] = P[j + 1], s = w ? c : b, q = w2 ? c : b, u = HL - dl, v = HL - dr, u2 = HL - dl2, v2 = HL - dr2; for (let i = 0; i < n; i++) { L[i] += l * s[u + i] + l2 * q[u2 + i]; R[i] += r * s[v + i] + r2 * q[v2 + i]; } }
    for (; j < P.length; j++) { const [l, r, dl, dr, w] = P[j]; const s = w ? c : b, u = HL - dl, v = HL - dr; for (let i = 0; i < n; i++) { L[i] += l * s[u + i]; R[i] += r * s[v + i]; } }
    this.z1 = Math.abs(z1) < 1e-25 ? 0 : z1; this.z2 = Math.abs(z2) < 1e-25 ? 0 : z2; for (const h of this.h) h.copyWithin(0, n, n + HL);
  }
}
/** 共同的后期混响：分频段衰减的密集噪声，低频和中频最长，高频被空气吸收得最快 */
export function hallIR({ rt = hall().rt, seed = 7 } = {}) {
  const { bands: K, onset: ON } = hall();
  const N = Math.round(SR * (rt * 1.15 + .3)), out = [new Float32Array(N), new Float32Array(N)]; let s = seed * 7919 | 1; const rn = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s / 2147483648; };
  const B = [[63, 1.15, 1.1], [125, 1.12, 1.15], [250, 1.08, 1.05], [500, 1.03, 1], [1000, 1, 1], [2000, .9, .95], [4000, .74, .85], [8000, .46, .7], [14000, .28, .5]];
  for (let c = 0; c < 2; c++) for (const [i0, [f, , lv]] of B.entries()) { const k = K[i0]; const w = 2 * Math.PI * f / SR, q = 1.1, a = Math.sin(w) / (2 * q), a0 = 1 + a, b0 = a / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - a) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const dec = Math.exp(-6.9078 / (rt * k * SR)); let e = lv;
    for (let i = 0; i < N; i++) { const x = rn(), y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; e *= dec; const t = i / SR, on = t < ON ? 0 : 1 - Math.exp(-(((t - ON) / .05) ** 1.5)); out[c][i] += y * e * on; } }
  let E = 0; for (const o of out) for (const v of o) E += v * v; const g = 1 / Math.sqrt(E / 2); for (const o of out) for (let i = 0; i < N; i++) o[i] *= g; return out;
}
export const WET = .56;
/** 各声部送入混响的比例：越靠后，直达声越弱，混响相对越多 */
export const wetOf = s => WET * hall().wet * (/^solo_|_solo/.test(s) ? .55 : /choir|organ/.test(s) ? .95 : /timp|drum|cymb|tam|bell|tri|snare|glock|xylo|tamb|wood|castan|whip|ratch|marac|anvil|crot|vibra|marimba/.test(s) ? 1.05 : /horn|trum|trom|tuba/.test(s) ? .8 : /harpsi/.test(s) ? .7 : .8);
