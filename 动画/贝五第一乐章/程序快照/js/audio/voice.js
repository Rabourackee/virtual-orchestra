// 人声：声带振动（LF 声门气流模型）→ 声道的共鸣模态 → 嘴唇辐射
// 声道是一根弯管，它的作用就是一串共鸣（共振峰）。这里直接按模态计算：每个共鸣的频率和带宽取歌唱者的实测值，发音时嘴在动，就让这些共鸣连续地移动。
// 早先的版本把管子切成二十来段逐段反射，元音之间过渡时共鸣会跑到人嘴做不出来的位置，带宽也比真人宽两三倍，所以听起来像蜂鸣器
import { SR } from './models.js';
export const VOWELS = ['a', 'e', 'i', 'o', 'u', 'E', 'O', 'U', '@'];
export const FORMANTS = {
  s: { a: [800, 1150, 2900, 3900, 4950], e: [400, 2000, 2800, 3600, 4950], i: [300, 2140, 2950, 3900, 4950], o: [450, 800, 2830, 3800, 4950], u: [340, 700, 2700, 3800, 4950], E: [600, 1850, 2850, 3700, 4950], O: [420, 1500, 2600, 3600, 4900], U: [320, 1750, 2550, 3600, 4900], '@': [520, 1450, 2800, 3800, 4950] },
  a: { a: [760, 1150, 2800, 3500, 4600], e: [400, 1800, 2700, 3300, 4600], i: [310, 2000, 2750, 3600, 4600], o: [450, 800, 2750, 3500, 4600], u: [330, 700, 2600, 3500, 4600], E: [570, 1720, 2700, 3400, 4600], O: [410, 1420, 2500, 3400, 4600], U: [310, 1650, 2400, 3400, 4600], '@': [500, 1400, 2650, 3500, 4600] },
  t: { a: [650, 1080, 2550, 2900, 3300], e: [400, 1700, 2550, 3000, 3500], i: [290, 1870, 2650, 3150, 3540], o: [410, 800, 2550, 2850, 3200], u: [340, 640, 2500, 2850, 3250], E: [540, 1600, 2500, 2950, 3400], O: [390, 1350, 2300, 2850, 3300], U: [290, 1550, 2200, 2850, 3300], '@': [480, 1300, 2450, 2900, 3350] },
  b: { a: [600, 1000, 2350, 2650, 3000], e: [390, 1600, 2350, 2750, 3150], i: [270, 1750, 2450, 2900, 3300], o: [400, 750, 2350, 2600, 2950], u: [330, 600, 2300, 2600, 2950], E: [510, 1500, 2350, 2700, 3100], O: [370, 1270, 2150, 2600, 3000], U: [280, 1450, 2100, 2600, 3000], '@': [450, 1220, 2300, 2650, 3050] },
};
/** 浊音、清音、鼻音等的发音参数：噪声中心频率、带宽 Q、强度、是否带声、是否闭塞、鼻音 */
export const CONS = {
  s: { n: 6500, q: 1.6, g: .5 }, z: { n: 6200, q: 1.6, g: .28, v: .6 }, S: { n: 3000, q: 1.8, g: .5 }, Z: { n: 2800, q: 1.8, g: .3, v: .6 }, f: { n: 5500, q: .5, g: .16 }, v: { n: 4500, q: .5, g: .07, v: .75 },
  C: { n: 3900, q: 2.2, g: .34 }, x: { n: 1500, q: 1.3, g: .32 }, h: { n: 1600, q: .7, g: .16 }, T: { n: 6000, q: .5, g: .16 },
  p: { n: 900, q: .7, g: .55, stop: 1 }, b: { n: 700, q: .7, g: .25, stop: 1, v: .3 }, t: { n: 4200, q: 1, g: .6, stop: 1 }, d: { n: 3600, q: 1, g: .3, stop: 1, v: .3 }, k: { n: 2000, q: 1.5, g: .6, stop: 1 }, g: { n: 1700, q: 1.5, g: .3, stop: 1, v: .3 },
  m: { nas: [260, 1100], v: 1 }, n: { nas: [280, 1500], v: 1 }, N: { nas: [290, 1900], v: 1 },
  l: { v: .75, vow: 'U', nas: null }, r: { v: .7, vow: '@', trill: 1 }, j: { v: .8, vow: 'i' }, w: { v: .8, vow: 'u' },
};
export const CLEN = { s: .11, z: .08, S: .11, Z: .08, f: .1, v: .07, C: .1, x: .1, h: .07, T: .09, p: .09, b: .06, t: .085, d: .055, k: .09, g: .06, m: .09, n: .08, N: .08, l: .07, r: .085, j: .06, w: .06 };

// 发辅音时舌头、嘴唇把声道收窄，共鸣会先移向各自的“音轨”再到下一个元音，听的人主要靠这段移动认出是哪个辅音 [F1, F2, F3]
const LOC = { p: [280, 850, 2300], b: [260, 850, 2300], m: [280, 1000, 2250], f: [320, 1050, 2300], v: [290, 1050, 2300], w: [300, 700, 2250], t: [300, 1750, 2700], d: [270, 1750, 2700], n: [290, 1600, 2650], s: [310, 1700, 2650], z: [280, 1700, 2650], T: [320, 1450, 2600], l: [370, 1250, 2700], r: [430, 1350, 2150], S: [300, 1900, 2550], Z: [280, 1900, 2550], C: [290, 2050, 2850], j: [280, 2100, 2900], k: [300, 1950, 2300], g: [270, 1950, 2300], N: [290, 1950, 2400], x: [420, 1250, 2350] };
const NZ = { m: 1050, n: 1750, N: 3100 }, NF = 8, BW = [66, 105, 160, 170, 230, 380, 480, 600];
const TOP = { s: [6000, 7100, 8300], a: [5700, 6800, 8000], t: [4350, 5400, 6500], b: [4100, 5150, 6250] };
const gau = (a, b) => { let t = 0; for (let i = 1; i < 5; i++) { const q = Math.sin(a * 12.9898 * i + b * 78.233 + i) * 43758.5453; t += q - Math.floor(q); } return (t - 2) * 1.73; };

export class Voice {
  constructor(kind, seed = 1, eq = null, tense = 0) {
    // 嘴朝前辐射时高频更强，再加上没单独计算的高次共鸣：只作用在嗓音上，不能加在辅音的气流声上，否则“丝丝”声会盖过元音
    this.eq = (eq || []).map(([f, q, d]) => { const o = 2 * Math.PI * f / SR, A = 10 ** (d / 40), a = Math.sin(o) / (2 * q), c = Math.cos(o), z = 1 + a / A; return [(1 + a * A) / z, -2 * c / z, (1 - a * A) / z, (1 - a / A) / z, 0, 0]; });
    this.tense = tense || 0; this.kind = kind; this.seed = seed * 7919 | 1; this.ph = (seed * .618) % 1; this.f = 0; this.g = 0;
    // 每个人的声道长短、粗细不同，共鸣位置略有差别
    const len = 1 + .028 * gau(seed, 1); this.sc = Array.from({ length: NF }, (_, i) => len * (1 + .018 * gau(seed, i + 3))); this.bs = 1 + .12 * gau(seed, 20); this.md = .12 * gau(seed, 30);
    this.F = new Float64Array(NF); this.F1 = new Float64Array(NF); this.G = new Float64Array(NF); this.y1 = new Float64Array(NF); this.y2 = new Float64Array(NF); this.c = null; this.first = true; this.lf = lfSetup(1.6); this.U = 0; this.fj = 1; this.aj = 1;
    this.vg = 1; this.fg = 0; this.ng = 0; this.b1 = this.b2 = 0; this.n1 = this.n2 = this.x1 = this.x2 = 0; this.trp = 0; this.hp = this.hpx = 0; this.gn = 0; this.cnt = 0; this.nzf = 1000; this.asp = 0;
  }
  attack() {}
  /** shape: {a:'a', b:'i', x:0..1} 元音过渡；con: 正在发的辅音或 null；cx: 辅音进行到哪里 0..1 */
  run(o, off, n, f, lev, env, shape, con, cx) {
    const { F, F1, G, y1, y2, kind, eq } = this, hi = kind === 's' || kind === 'a', V = FORMANTS[kind], va = V[shape.a], vb = V[shape.b ?? shape.a], x = shape.x ?? 0, c = con ? CONS[con] : null, loc = con ? LOC[con] : null, top = TOP[kind];
    // —— 共鸣目标。音越高嘴张得越开，第一共鸣跟着基音往上走，不会落到基音下面（Sundberg 1975）
    const f0s = this.fs = this.fs ? this.fs + (f - this.fs) * .02 : f, open = Math.max(0, Math.min(1, (f0s - (hi ? 440 : 300)) / 450)) * .7, k1 = this.first ? 1 : 1 - Math.exp(-n / SR / (loc ? .011 : .017)); this.first = false;
    const fsc = hi ? 1.1 : 1;
    for (let i = 0; i < NF; i++) { let t = i < 5 ? va[i] * (vb[i] / va[i]) ** x : top[i - 5]; if (i < 5) t *= (V.a[i] / t) ** open; t *= this.sc[i];
      const t0 = t; if (loc && i < 3) { const w = i ? .75 : c.stop || c.nas || c.g > .2 ? .95 : .7; t *= (loc[i] * fsc / t) ** w; }
      const lift = (t, E) => { if (i === 0) { const lo = f0s * 1.04; if (t < lo * 1.12) { const u = Math.max(0, (t / lo - .88) / .24); t = lo * (1 + .12 * u * u); } } else if (t < E[i - 1] + 220) t = E[i - 1] + 220; return t; }; t = lift(t, F1); const g = lift(t0, G); G[i] = this.gt ? G[i] + (g - G[i]) * k1 : g;
      F1[i] += (t - F1[i]) * k1; F[i] += (F1[i] - F[i]) * k1; }
    // —— 声带：轻声时闭得松、气声多；用力时闭得干脆、泛音多。合唱队员比独唱松（Rd 越小越紧）
    const Rd = Math.max(.6, Math.min(2.4, 1.95 - this.tense * 2.5 - (1.05 - this.tense) * lev + this.md)), aspg = .022 + .05 * (1 - lev) ** 2;
    const om = Math.PI / SR, C = new Float64Array(NF * 3); for (let i = 0; i < NF; i++) { const B = BW[i] * this.bs * (1 + (i < 2 ? .5 * (1 - lev) : .15)) * (i ? 1 : 1 + .7 * Math.max(0, (F[0] - 500) / 500)), r = Math.exp(-om * B), b = 2 * r * Math.cos(2 * om * F[i]), q = -r * r; C[i * 3] = 1 - b - q; C[i * 3 + 1] = b; C[i * 3 + 2] = q; }
    const D = this.c || C.slice(), dC = C.map((v, i) => (v - D[i]) / n);
    // —— 歌者会自己把各个元音唱得差不多响（只看元音，不看辅音，否则舌头一动音量就乱跳）：按声源的泛音和共鸣算出理论音量，只留下两成的差别
    if (!(this.cnt++ & 3) || !this.gn) { const H = harms(Rd); let P = 0; for (let h = 1; h <= 40 && h * f0s < 9000; h++) { let g = H[h] ** 2; const w = (h * f0s) ** 2; for (let i = 0; i < NF; i++) { const q = G[i] * G[i], B = BW[i] * this.bs * 1.2; g *= q * q / ((q - w) ** 2 + B * B * w); } P += g; } const t = (.2 / Math.sqrt(P / 2 + 1e-12)) ** .8 * .55 ** .2; this.gt = t; if (!this.gn) this.gn = t; }
    // —— 辅音
    let vT = 1, fT = 0, nT = 0, fq = 0, q = 1; if (c) { vT = c.v ?? 0; if (c.stop) { const bur = cx > .72; vT = bur ? .15 + (c.v ?? 0) : (c.v ?? 0) * .4; fT = bur ? c.g * (1 - (cx - .72) / .28) : 0; } else fT = c.nas ? 0 : (c.g ?? 0) * Math.sin(Math.PI * Math.min(1, cx)) ** .7; if (c.nas) { nT = 1; vT = .55; this.nzf = NZ[con]; } if (c.trill) { this.trp += n * 23 / SR; vT *= .62 + .38 * Math.sin(2 * Math.PI * this.trp); } fq = c.n || 0; q = c.q || 1; }
    const sm = 1 / n, a8 = 1 - Math.exp(-n / SR / .009), dv = (vT - this.vg) * a8 * sm, df = (fT * (.4 + .6 * lev) - this.fg) * (1 - Math.exp(-n / SR / (c?.stop ? .002 : .008))) * sm, dn = (nT - this.ng) * a8 * sm, dgn = (this.gt - this.gn) * (1 - Math.exp(-n / SR / .015)) * sm;
    if (fq) { this.fq = fq; this.q = q; } let ba = 0, bb = 0, bg = 0; if (this.fq) { const w = 2 * Math.PI * this.fq / SR, r = Math.exp(-w / (2 * this.q)); ba = 2 * r * Math.cos(w); bb = -r * r; bg = Math.sqrt((1 - r) * this.q) * 1.1; }
    // 鼻腔：多出一个低频共鸣，同时吃掉一段频率
    const rn = Math.exp(-om * 90), pa = 2 * rn * Math.cos(2 * om * Math.max(270, f0s * .85)), pb = -rn * rn, rz = Math.exp(-om * 140), za = 2 * rz * Math.cos(2 * om * this.nzf), zb = -rz * rz, zg = (1 - pa - pb) / (1 - za - zb);
    let { seed, ph, vg, fg, ng, b1, b2, n1, n2, x1, x2, hp, hpx, gn, U, lf, fj, aj, asp } = this; const f0 = this.f || f, dff = (f - f0) / n, g0 = this.g, dg = (env - g0) / n; let ff = f0, gg = g0;
    for (let i = 0; i < n; i++) {
      ff += dff; gg += dg; vg += dv; fg += df; ng += dn; gn += dgn;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; const wn = seed / 2147483648;
      // 声门气流先积分再差分，波形的尖角不会折叠成金属味的杂音
      const dp = ff * fj / SR; ph += dp; let dU; if (ph >= 1) { ph -= 1; dU = flow(lf, 1) - U; lf = lfSetup(Rd); fj = 1 + .0028 * (wn + asp * .5); aj = 1 + .035 * asp * 2; U = flow(lf, ph); dU += U; } else { const u = flow(lf, ph); dU = u - U; U = u; }
      asp += .45 * (wn - asp); let v = (dU / dp * aj + (wn - .4 * asp) * aspg * (ph < lf.Te ? 1.3 : .4)) * vg;
      for (let j = 0, k = 0; j < NF; j++, k += 3) { const A = (D[k] += dC[k]), B = (D[k + 1] += dC[k + 1]), E = (D[k + 2] += dC[k + 2]), y = A * v + B * y1[j] + E * y2[j]; y2[j] = y1[j]; y1[j] = y; v = y; }
      let y = v; const p = zg * (v - za * x1 - zb * x2) + pa * n1 + pb * n2; x2 = x1; x1 = v; n2 = n1; n1 = p; y += (p * .5 - y) * ng;
      y *= gn; for (const q of eq) { const u = y; y = q[0] * u + q[4]; q[4] = q[1] * u - q[1] * y + q[5]; q[5] = q[2] * u - q[3] * y; }
      if (fg > .0004) { const b = bg * wn + ba * b1 + bb * b2, z = b - b2; b2 = b1; b1 = b; y += z * fg * .27; }
      y *= gg; hp = y - hpx + .996 * hp; hpx = y; o[off + i] += hp;
    }
    for (let j = 0; j < NF; j++) if (Math.abs(y1[j]) < 1e-20) y1[j] = y2[j] = 0;
    this.c = C; Object.assign(this, { seed, ph, vg, fg, ng, b1, b2, n1, n2, x1, x2, hp, hpx, gn, U, lf, fj, aj, asp, f, g: env });
  }
}
const flow = (c, p) => p <= c.Te ? c.K * (Math.exp(c.al * p) * (c.al * Math.sin(c.om * p) - c.om * Math.cos(c.om * p)) + c.om) : c.UT + (-(1 - Math.exp(-c.eps * (p - c.Te))) / c.eps + c.sh * (p - c.Te)) / c.De;
const lfc = new Map(), hc = new Map();
/** LF 声门气流模型，Rd 一个参数决定松紧（Fant 1995） */
function lfSetup(Rd) {
  const key = Math.round(Rd * 100); let c = lfc.get(key); if (c) return c; Rd = key / 100;
  const Ra = Math.max(.004, -.01 + .048 * Rd), Rk = .224 + .118 * Rd, Rg = (Rk / 4) * (.5 + 1.2 * Rk) / (.11 * Rd - Ra * (.5 + 1.2 * Rk));
  const Tp = 1 / (2 * Rg), Te = Tp + Tp * Rk, eps = 1 / Ra, sh = Math.exp(-eps * (1 - Te)), De = 1 - sh; let I = ((1 / eps) * (sh - 1) + (1 - Te) * sh) / De;
  const lo = -(Te - Tp) / 2 + I, up = -lo, om = Math.PI / Tp, s = Math.sin(om * Te), y = -Math.PI * s * up / (Tp * 2), al = Math.log(y) / (Tp / 2 - Te), E0 = -1 / (s * Math.exp(al * Te));
  c = { Te, eps, sh, De, om, al, E0, K: E0 / (al * al + om * om), UT: 0 }; c.UT = c.K * (Math.exp(al * Te) * (al * Math.sin(om * Te) - om * Math.cos(om * Te)) + om); lfc.set(key, c); return c;
}
function harms(Rd) { const key = Math.round(Rd * 20); let H = hc.get(key); if (H) return H; const c = lfSetup(key / 20), N = 512; H = new Float64Array(41); const d = Array.from({ length: N }, (_, i) => (flow(c, (i + 1) / N) - flow(c, i / N)) * N); for (let h = 1; h <= 40; h++) { let a = 0, b = 0; for (let i = 0; i < N; i++) { a += d[i] * Math.cos(2 * Math.PI * h * i / N); b += d[i] * Math.sin(2 * Math.PI * h * i / N); } H[h] = 2 * Math.hypot(a, b) / N; } hc.set(key, H); return H; }
