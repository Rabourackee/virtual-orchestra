// 提琴琴身：几十个板和空腔的振动模式。每位乐师的琴都不一样（频率、强弱、正负号各自随机偏一点），
// 揉弦时各次泛音在这些密集的共振峰上来回扫，产生提琴特有的闪动；一群不同的琴合在一起才像弦乐组。
// 低频几个“签名模式”和 2–3 kHz 的琴码隆起按小提琴声学的常见测量值设定，中提琴、大提琴、低音提琴按比例缩放。
import { SR } from './models.js';
const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
//            低频缩放  琴码隆起  隆起分贝  模式数
const KIND = { violin: [1, 2500, 5, 36], viola: [.8, 1900, 4, 36], cello: [.41, 1300, 3, 32], bass: [.23, 700, 2, 28] };
const Z = v => Math.abs(v) < 1e-20 ? 0 : v;
export class Body {
  constructor(kind, seed) {
    const [k, hill, up, N] = KIND[kind], M = [[275, 14, 1], [405, 22, -7], [460, 26, 2], [545, 26, 3]].map(([f, q, d], i) => [f * k * (1 + (hash(seed, i) - .5) * .07), q, d + (hash(seed, i + 9) - .5) * 4]);
    let f = 640 * k; const top = Math.min(15000, 14000 * k ** .35), ra = (top / f) ** (1 / (N - 4));
    for (let i = 4; i < N; i++) { const x = f * ra ** (hash(seed, i + 20) - .5), h = up * Math.exp(-((Math.log2(x / hill)) ** 2) / .32), roll = x > hill * 1.35 ? -3.5 * Math.log2(x / hill / 1.35) : 0; M.push([x, 18 + 16 * hash(seed, i + 60), -2 + h + roll + (hash(seed, i + 120) - .5) * 9]); f *= ra; }
    const n = this.n = M.length, F = () => new Float64Array(n); this.a1 = F(); this.a2 = F(); this.b = F(); this.s = Float64Array.from({ length: n }, (_, i) => i < 4 ? 1 : (hash(seed, i + 300) < .5 ? -1 : 1) * (.45 + 1.1 * hash(seed, i + 400))); this.y1 = F(); this.y2 = F(); this.x1 = 0; this.x2 = 0;
    M.forEach(([fr, q, d], i) => { const w = 2 * Math.PI * fr / SR, a = Math.sin(w) / (2 * q), g = 10 ** (d / 20) * (i < 4 ? 1 : hash(seed, i + 200) < .5 ? -1 : 1); this.b[i] = a / (1 + a) * g; this.a1[i] = 2 * Math.cos(w) / (1 + a); this.a2[i] = -(1 - a) / (1 + a); });
  }
  /** x 换成朝观众方向的声音；y（可选）写入朝其他方向辐射的声音：同样的模式，但强弱和正负不同 */
  run(x, n, y) {
    const { a1, a2, b, y1, y2 } = this, N = this.n; const o = this.o && this.o.length >= n ? this.o : (this.o = new Float64Array(n)); let x1 = this.x1, x2 = this.x2;
    if (!this.d || this.d.length < n) this.d = new Float64Array(n); const d = this.d; if (!y || y.length < n) y = this.yy && this.yy.length >= n ? this.yy : (this.yy = new Float64Array(n)); for (let i = 0; i < n; i++) { const v = x[i]; y[i] = v * .1; d[i] = v - x2; x2 = x1; x1 = v; o[i] = v * .1; } this.x1 = x1; this.x2 = x2;
    for (let k = 0; k < N; k += 4) {                         // 四个模式一起算，省去反复读写
      const A0 = a1[k], B0 = a2[k], g0 = b[k], A1 = a1[k + 1], B1 = a2[k + 1], g1 = b[k + 1], A2 = a1[k + 2], B2 = a2[k + 2], g2 = b[k + 2], A3 = a1[k + 3], B3 = a2[k + 3], g3 = b[k + 3];
      let u0 = y1[k], v0 = y2[k], u1 = y1[k + 1], v1 = y2[k + 1], u2 = y1[k + 2], v2 = y2[k + 2], u3 = y1[k + 3], v3 = y2[k + 3];
      const s0 = this.s[k], s1 = this.s[k + 1], s2 = this.s[k + 2], s3 = this.s[k + 3];
      for (let i = 0; i < n; i++) { const e = d[i], p = g0 * e + A0 * u0 + B0 * v0, q = g1 * e + A1 * u1 + B1 * v1, r = g2 * e + A2 * u2 + B2 * v2, t = g3 * e + A3 * u3 + B3 * v3; v0 = u0; u0 = p; v1 = u1; u1 = q; v2 = u2; u2 = r; v3 = u3; u3 = t; o[i] += p + q + r + t; y[i] += s0 * p + s1 * q + s2 * r + s3 * t; }
      y1[k] = Z(u0); y2[k] = Z(v0); y1[k + 1] = Z(u1); y2[k + 1] = Z(v1); y1[k + 2] = Z(u2); y2[k + 2] = Z(v2); y1[k + 3] = Z(u3); y2[k + 3] = Z(v3); }
    for (let i = 0; i < n; i++) x[i] = o[i];
  }
}
