// 敲击与拨弦：物体被敲击后按各个振动模式衰减振动。琴槌与钢琴弦的接触逐步求解。
import { SR } from './models.js';
const TAU = 2 * Math.PI, ln60 = 6.9078;
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const rng = s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296);
/** 半正弦接触力在频率 f 处的频谱（接触时间 tc） */
const hit = (f, tc) => { const x = f * tc * 2; return Math.abs(Math.abs(x - 1) < 1e-3 ? Math.PI / 4 : Math.cos(Math.PI * x / 2) / (1 - x * x)); };

export class ModalVoice {
  /** modes: [[f, amp, t60, 上升时间, 相位]]；noise: {g, t60, lo, hi} */
  constructor(modes, { noise, att = 0, seed = 1, damp = .15 } = {}) {
    modes = modes.filter(m => m[0] > 18 && m[0] < SR * .46 && Math.abs(m[1]) > 1e-6);
    const n = this.n = modes.length, F = () => new Float64Array(n); this.re = F(); this.im = F(); this.c = F(); this.s = F(); this.e = F(); this.er = F(); this.f = F();
    modes.forEach((m, i) => { const w = TAU * m[0] / SR, d = Math.exp(-ln60 / (m[2] * SR)); this.f[i] = m[0]; this.c[i] = Math.cos(w) * d; this.s[i] = Math.sin(w) * d; const ph = m[4] || 0; this.re[i] = m[1] * Math.cos(ph); this.im[i] = m[1] * Math.sin(ph); this.er[i] = m[3] ? Math.exp(-1 / (m[3] * SR)) : 0; this.e[i] = m[3] ? 1 : 0; });
    this.noise = noise ? { ...noise, d: Math.exp(-ln60 / (noise.t60 * SR)), a: noise.g, z: 0, z2: 0, kl: 1 - Math.exp(-TAU * noise.hi / SR), kh: 1 - Math.exp(-TAU * noise.lo / SR) } : null; this.seed = seed * 7919 | 1; this.rel = 1; this.damp = damp; this.r = 1; this.at = att ? 0 : 1; this.att = att ? 1 / (att * SR) : 1; this.dead = false; this.age = 0;
  }
  release(t60) { this.r = Math.exp(-ln60 / ((t60 ?? this.damp) * SR)); }
  run(o, off, n) {
    const { re, im, c, s, e, er } = this, r = this.r, at0 = this.at, rl0 = this.rel; let peak = 0;
    for (let k = 0; k < this.n; k++) {
      let x = re[k], y = im[k]; if (x * x + y * y < 1e-14) continue; const cc = c[k], ss = s[k]; let rl = rl0, a = at0;
      if (e[k]) { let v = e[k]; const q = er[k]; for (let i = 0; i < n; i++) { const t = x * cc - y * ss; y = x * ss + y * cc; x = t; v *= q; rl *= r; o[off + i] += y * (1 - v) * rl; } e[k] = v < 1e-5 ? 0 : v; }
      else if (a < 1) for (let i = 0; i < n; i++) { const t = x * cc - y * ss; y = x * ss + y * cc; x = t; rl *= r; if ((a += this.att) > 1) a = 1; o[off + i] += y * rl * a; }
      else if (r < 1) for (let i = 0; i < n; i++) { const t = x * cc - y * ss; y = x * ss + y * cc; x = t; rl *= r; o[off + i] += y * rl; }
      else for (let i = 0; i < n; i++) { const t = x * cc - y * ss; y = x * ss + y * cc; x = t; o[off + i] += y; }
      re[k] = x; im[k] = y; peak = Math.max(peak, Math.abs(x) + Math.abs(y));
    }
    const N = this.noise; if (N && N.a > 1e-6) { let { a, z, z2 } = N, sd = this.seed, rl = rl0; for (let i = 0; i < n; i++) { sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5; z += N.kl * (sd / 2147483648 - z); z2 += N.kh * (z - z2); a *= N.d; rl *= r; o[off + i] += (z - z2) * a * rl; } N.a = a; N.z = z; N.z2 = z2; this.seed = sd; peak = Math.max(peak, a); }
    this.rel = rl0 * r ** n; this.at = Math.min(1, at0 + this.att * n); this.age += n; if (peak * this.rel < 3e-6) this.dead = true;
  }
}

// —— 钢琴：毡槌（非线性弹簧）撞击刚性琴弦，直接积分到槌离弦为止 ——
const PA = [[36, 1.9, .035, .0049, 4e8, 2.3, 3.75e-5], [60, .62, .00393, .00297, 4.5e9, 2.5, 3.8e-4], [96, .09, .000467, .0022, 1e11, 3, 8.7e-3]];   // [音高, 弦长, 弦重, 槌重, 毡硬度, 指数, 弦刚性]
const pcache = new Map();
function pianoStrike(m, v) {
  const vb = Math.round(v * 20) / 20, key = m + '/' + vb; let c = pcache.get(key); if (c) return c;
  const seg = m < 60 ? 0 : 1, x = (m - PA[seg][0]) / (PA[seg + 1][0] - PA[seg][0]); const ip = (k, log) => { const a = PA[seg][k], b = PA[seg + 1][k]; return log ? a * (b / a) ** x : a + (b - a) * x; };
  const Ms = ip(2, 1), mh = ip(3, 1), K = ip(4, 1), p = ip(5), B = Math.min(.02, ip(6, 1)), f0 = mtof(m), beta = .121 - .03 * Math.max(0, (m - 72) / 36);
  const vel = .35 + 4.8 * vb ** 1.7, N = Math.min(90, Math.floor(15000 / f0)), OS = 8, h = 1 / (SR * OS);
  const w = [], q = new Float64Array(N), qd = new Float64Array(N), ph = [], f = [], cs = [], sn = []; for (let n = 1; n <= N; n++) { const fr = n * f0 * Math.sqrt(1 + B * n * n) / Math.sqrt(1 + B); f.push(fr); w.push(TAU * fr); ph.push(Math.sin(n * Math.PI * beta)); cs.push(Math.cos(w[n - 1] * h)); sn.push(Math.sin(w[n - 1] * h)); }
  let yh = 0, vh = vel, t = 0, off = 0; const M = Ms / 2;
  for (let i = 0; i < SR * OS * .012; i++) { let y = 0; for (let n = 0; n < N; n++) y += q[n] * ph[n]; const d = yh - y, F = d > 0 ? K * d ** p : 0; vh -= F / mh * h; yh += vh * h; for (let n = 0; n < N; n++) { const a = qd[n] + F * ph[n] / M * h, b = q[n]; q[n] = b * cs[n] + a / w[n] * sn[n]; qd[n] = -b * w[n] * sn[n] + a * cs[n]; } if (d <= 0) { if (++off > 60 && t > .0004) break; } else off = 0; t += h; }
  c = f.map((fr, n) => { const a = q[n] * (n + 1), b = qd[n] / w[n] * (n + 1); return [fr, Math.hypot(a, b), Math.atan2(a, b)]; }); pcache.set(key, c); return c;
}
export function pianoVoice(m, v, seed) {
  const R = rng(seed), P = pianoStrike(m, v), k = (m - 60) / 12, s1 = .42 * 2 ** (k * .75), modes = [], det = .00018 + .00012 * R(), board = f => 1 / (1 + (90 / f) ** 3) / (1 + (f / 4200) ** 2) ** .5;
  for (const [f, a, ph] of P) { const sg = s1 + 2.6e-8 * (TAU * f) ** 2 * .35, t = ln60 / sg, A = a * board(f) * 900 * (.85 + .3 * R()); modes.push([f * (1 - det), A * .62, t * .42, 0, ph], [f * (1 + det), A * .38, t * 1.5, 0, ph]); }
  for (let i = 0; i < 16; i++) { const f = 70 * 14 ** R(); modes.push([f, .05 * v * v * hit(f, .003) * (.4 + R()), .09 + .15 * R()]); }        // 击槌时音板的闷响
  return new ModalVoice(modes, { att: .0012, seed, damp: m > 88 ? 3 : .12 + .25 * Math.max(0, (60 - m) / 40) });
}
// —— 拨弦 ——
export function pluckVoice(kind, m, v, seed, legno) {   // legno：用弓杆敲弦，弦响得少、木头声多
  const R = rng(seed), f0 = mtof(m), harp = kind === 'harp', beta = harp ? .38 : .2 + .06 * R(), soft = (harp ? 2600 : 1500) * (.6 + 1.6 * v), B = harp ? 6e-5 : 4e-5, N = Math.min(60, Math.floor(14000 / f0)), modes = [];
  const T1 = harp ? 6.5 * 2 ** (-(m - 48) / 20) : { violin: 1.0, viola: 1.2, cello: 2.2, bass: 3.0 }[kind] * 2 ** (-(m - { violin: 60, viola: 54, cello: 45, bass: 33 }[kind]) / 16);
  for (let n = 1; n <= N; n++) { const f = n * f0 * Math.sqrt(1 + B * n * n); const a = Math.sin(Math.PI * n * beta) / n / Math.sqrt(1 + (f / soft) ** 4); modes.push([f, a, T1 / (1 + (n - 1) * (harp ? .22 : .3) + f / 7000)]); }
  return new ModalVoice(modes, { att: .0015, seed, damp: harp ? 1.2 : .18, noise: { g: (legno ? .5 : .06) * v, t60: legno ? .035 : .02, lo: legno ? 700 : 300, hi: legno ? 5000 : 3500 } });
}
// —— 打击乐器：各自的模式频率比 ——
const bank = {
  // 定音鼓：主音 (1,1) 在乐队里两秒左右衰减完，环形模式 0.2–0.3 秒就没了，正是它们加上鼓槌撞皮的宽带声让人听出“敲了一下”（维也纳音乐大学的测量）
  // 鼓槌包着毡：撞皮的宽带声有，但不能盖过鼓的音高；滚奏是轻而密的敲击，单下的撞击声更小，才会连成一片
  timpani(m, v, R, roll) { const f = mtof(m), tc = .0046 - .0026 * v, sl = (.3 + .8 * v) * (roll ? .45 : .8); const M = [[1, .5, 1.9], [1.504, 1, 1.6], [1.998, .95, 1.2], [2.494, .85, .9], [2.979, .75, .7], [3.47, .68, .55], [3.98, .6, .45], [4.6, .5, .35], [5.4, .44, .28], [6.5, .36, .2]].map(([r, a, t]) => [f * r * (1 + (R() - .5) * .003), a * (.8 + .4 * R()) * hit(f * r, tc) * (r > 1.2 ? .5 + v : 1), t * (130 / f) ** .3]);
    for (const [r, a, t] of [[.85, .9, .22], [1.74, .8, .2], [2.6, .8, .18], [3.6, .8, .16], [4.9, .75, .14], [6.3, .7, .12], [8.1, .62, .1], [10.5, .55, .085], [13.4, .48, .07], [17, .4, .06]]) M.push([f * r * (1 + (R() - .5) * .02), a * 1.7 * sl * (.8 + .4 * R()), t]);
    return { modes: M, noise: { g: 3 * sl, t60: .06, lo: 300, hi: 2000 + 2800 * v }, damp: .35 }; },
  bass_drum(m, v, R, roll) { const o = [], f = 46, tc = (.0066 - .004 * v) * (roll ? 1.3 : 1); for (const [r, a, t] of [[1, .5, 1.1], [1.59, .55, .8], [2.14, .65, .65], [2.3, .5, .55], [2.65, .45, .5], [2.92, .5, .42], [3.5, .9, .35], [4.06, 1.2, .3], [4.6, 1.5, .27], [5.4, 1.8, .24], [6.6, 2, .2], [8.2, 2.2, .17], [10.4, 2.2, .14], [13, 2, .11], [17, 1.8, .09], [22, 1.6, .07]]) o.push([f * r, a * hit(f * r, tc), t], [f * r * 1.035, a * .5 * hit(f * r, tc), t * .8]); return { modes: o, noise: { g: (roll ? 4 : 8.5) * (.3 + .7 * v), t60: .08, lo: 300, hi: 1500 + 3500 * v }, damp: .5 }; },
  snare(m, v, R) { return { modes: [[185, .5, .16], [331, .4, .12], [392, .22, .1], [486, .2, .09], [610, .14, .08], [820, .1, .06]].map(([f, a, t]) => [f * (1 + (R() - .5) * .01), a, t]), noise: { g: .5 + .9 * v, t60: .13 + .1 * v, lo: 1300, hi: 6000 + 5000 * v }, damp: .1 }; },
  tambourine(m, v, R) { const o = []; for (let i = 0; i < 26; i++) o.push([4200 * 3.2 ** R(), .05 * (.4 + R()), .12 + .3 * R(), .002]); return { modes: o, noise: { g: .5 * v + .15, t60: .12, lo: 3500, hi: 13000 }, damp: .2 }; },
  triangle(m, v, R) { return { modes: [[1610, .1, 3], [2640, .16, 3.4], [4270, .35, 4], [5510, .3, 3.6], [6890, .45, 3.4], [8620, .4, 2.8], [10240, .32, 2.2], [11900, .22, 1.8], [13800, .15, 1.4]].map(([f, a, t]) => [f * (1 + (R() - .5) * .002), a * (.6 + .8 * R()) * (.35 + .65 * v), t]), damp: .4 }; },
  cymbals(m, v, R) { const o = [], n = 190; for (let i = 0; i < n; i++) { const f = 260 * 52 ** ((i + R()) / n), b = Math.min(1, f / 3000); o.push([f, (.03 + .05 * R()) * (f < 700 ? .8 : 1) * (v * 1.25) ** (.5 + b * 2.1), (5.5 - 3.4 * Math.log10(f / 260) / 1.7) * (.7 + .6 * R()), .001 + .04 * b * (1.25 - v), R() * TAU]); } return { modes: o, noise: { g: .35 * v * v, t60: .09, lo: 2500, hi: 12000 }, damp: .6 }; },
  tamtam(m, v, R) { const o = [], n = 210; for (let i = 0; i < n; i++) { const f = 62 * 95 ** ((i + R()) / n), b = Math.log(f / 62) / Math.log(95); o.push([f, (.05 + .06 * R()) * (1 - .45 * b) * v ** (.4 + b * 2.2), (13 - 9 * b) * (.7 + .6 * R()), .004 + .42 * b * b * (1.3 - v), R() * TAU]); } return { modes: o, damp: 2 }; },
  glockenspiel(m, v, R) { const f = mtof(m < 79 ? m + 24 : m); return { modes: [[1, 1, 3.2], [2.756, .4, 1.4], [5.404, .3, .7], [8.933, .15, .35]].map(([r, a, t]) => [f * r, a * hit(f * r, .00035 - .0002 * v), t * (1500 / f) ** .4]), damp: 1.5 }; },
  xylophone(m, v, R) { const f = mtof(m < 65 ? m + 12 : m); return { modes: [[1, 1, .42], [3, .38, .16], [6.05, .2, .08], [9.6, .1, .05]].map(([r, a, t]) => [f * r, a * hit(f * r, .0006 - .0003 * v), t * (700 / f) ** .4]), noise: { g: .15 * v, t60: .012, lo: 900, hi: 7000 }, damp: .3 }; },
  tubular_bells(m, v, R) { const f = mtof(m); return { modes: [9, 25, 49, 81, 121, 169, 225, 289, 361].map((k, i) => [f * k / 40.5, [.12, .3, .5, 1, .9, .7, .45, .28, .16][i] * hit(f * k / 40.5, .0011 - .0006 * v), [9, 8, 7, 6, 4.5, 3.2, 2.2, 1.5, 1][i]]), damp: .9 }; },
  celesta(m, v, R) { const f = mtof(m); return { modes: [[1, 1, 1.9], [2.756, .1, .5], [4, .06, .5], [5.404, .06, .2]].map(([r, a, t]) => [f * r, a * hit(f * r, .0008 - .0003 * v), t * (700 / f) ** .4]), noise: { g: .03 * v, t60: .015, lo: 400, hi: 3000 }, damp: .25 }; },
  organ(m, v, R) { const f = mtof(m), o = []; for (const [rk, a, h] of [[1, 1, 7], [2, .55, 5], [4, .25, 3], [.5, .4, 5]]) for (let k = 1; k <= h; k++) o.push([f * rk * k * (1 + (R() - .5) * .0008), a / k ** 1.5 * .5, 1e5, .03 + .02 * R(), R() * 6]); return { modes: o, damp: .22 }; },
  // —— 备用乐器 ——
  // 吊镲用毡槌敲：同一片镲，接触时间长，低的模式先响，高的随后才涌上来
  sus_cymbal(m, v, R, roll) { const b = bank.cymbals(m, v, R), tc = .0011 - .0005 * v; b.modes = b.modes.map(([f, a, t, r, p]) => [f, a * (f < 2500 ? 1.4 : Math.max(.12, 1.3 - f / 9000 * (1.4 - v))) * (.4 + .6 * hit(f, tc)), t * 1.1, r * 2.2 + .004, p]); b.noise.g *= roll ? .05 : .2; b.damp = .9; return b; },
  tenor_drum(m, v, R, roll) { const f = 98 * 2 ** ((m - 45) / 12 * .5), tc = .0032 - .0016 * v, o = []; for (const [r, a, t] of [[1, 1, .42], [1.59, .9, .3], [2.14, .8, .24], [2.3, .6, .22], [2.92, .7, .18], [3.6, .7, .15], [4.6, .65, .12], [6, .6, .1], [8, .5, .08], [11, .4, .06]]) o.push([f * r * (1 + (R() - .5) * .012), a * hit(f * r, tc) * (r > 2 ? .6 + v : 1), t]); return { modes: o, noise: { g: (roll ? .7 : 1.3) * (.3 + v), t60: .05, lo: 350, hi: 2500 + 3000 * v }, damp: .2 }; },
  // 木鱼、响板：硬木腔体，几十毫秒就停
  woodblock(m, v, R) { const f = mtof(m) * 1.5; return { modes: [[1, 1, .075], [1.42, .45, .05], [2.63, .5, .035], [3.9, .28, .025], [5.4, .16, .018]].map(([r, a, t]) => [f * r * (1 + (R() - .5) * .01), a * hit(f * r, .00035 - .00015 * v), t]), noise: { g: .3 * v, t60: .008, lo: 1200, hi: 9000 }, damp: .1 }; },
  castanets(m, v, R) { const f = 1350 * (1 + (R() - .5) * .06); return { modes: [[1, .8, .04], [1.63, 1, .034], [2.35, .7, .026], [3.5, .5, .02], [5.1, .3, .014]].map(([r, a, t]) => [f * r, a, t]), noise: { g: .5 * v + .1, t60: .01, lo: 1500, hi: 11000 }, damp: .08 }; },
  whip(m, v, R) { const o = []; for (let i = 0; i < 9; i++) o.push([700 * 7 ** R(), .25 * (.5 + R()), .015 + .03 * R()]); return { modes: o, noise: { g: 3.5, t60: .055, lo: 700, hi: 9000 + 4000 * v }, damp: .1 }; },
  ratchet(m, v, R) { const o = []; for (let i = 0; i < 7; i++) o.push([1100 * 4.5 ** R(), .5 * (.5 + R()), .016 + .016 * R()]); return { modes: o, noise: { g: .8, t60: .012, lo: 1200, hi: 9000 }, damp: .06 }; },
  sleigh_bells(m, v, R) { const o = []; for (let i = 0; i < 34; i++) o.push([2600 * 3.6 ** R(), .06 * (.4 + R()), .12 + .22 * R(), .001 + .02 * R(), R() * 6]); return { modes: o, noise: { g: .08, t60: .06, lo: 4000, hi: 14000 }, damp: .25 }; },
  maracas(m, v, R) { return { modes: [[3200, .05, .02], [5400, .05, .015]], noise: { g: 1, t60: .045 + .03 * R(), lo: 3500, hi: 11000 }, damp: .06 }; },
  cowbell(m, v, R) { return { modes: [[562, 1, .3], [845, .95, .26], [1480, .4, .16], [2100, .45, .14], [2950, .35, .1], [4100, .28, .08], [5600, .2, .06]].map(([f, a, t]) => [f * (1 + (R() - .5) * .006), a * hit(f, .0007 - .0003 * v), t]), noise: { g: .15 * v, t60: .01, lo: 1000, hi: 8000 }, damp: .2 }; },
  anvil(m, v, R) { return { modes: [[1240, .5, 1.1], [1985, .7, 1.3], [2960, 1, 1.4], [3710, .7, 1.1], [4880, .9, .9], [6120, .6, .7], [7550, .5, .5], [9300, .35, .35], [11800, .2, .25]].map(([f, a, t]) => [f * (1 + (R() - .5) * .004), a * (.7 + .6 * R()) * hit(f, .00012), t]), noise: { g: .5 * v, t60: .012, lo: 2000, hi: 13000 }, damp: .8 }; },
  crotales(m, v, R) { const f = mtof(m < 84 ? m + 24 : m); return { modes: [[1, 1, 4.5], [1.002, .5, 4], [1.55, .3, 1.8], [2.94, .3, 1.5], [4.4, .16, .7]].map(([r, a, t]) => [f * r, a * hit(f * r, .00022), t * (2500 / f) ** .3]), damp: 2.4 }; },
  // 颤音琴、马林巴：琴片挖过弧，泛音调成 1:4:10，下面各有共鸣管
  vibraphone(m, v, R) { const f = mtof(m); return { modes: [[1, 1, 4.2], [4, .22, 1.3], [9.9, .1, .35]].map(([r, a, t]) => [f * r, a * hit(f * r, .0012 - .0005 * v), t * (350 / f) ** .5]), noise: { g: .03 * v, t60: .012, lo: 500, hi: 3000 }, damp: .45 }; },
  marimba(m, v, R) { const f = mtof(m); return { modes: [[1, 1, .9], [3.95, .2, .16], [9.3, .08, .05]].map(([r, a, t]) => [f * r, a * hit(f * r, .0018 - .0008 * v), t * (220 / f) ** .6]), noise: { g: .06 * v, t60: .014, lo: 300, hi: 2200 }, damp: .4 }; },
  // 羽管键琴：羽毛管拨弦，拨点靠近琴码，泛音又多又亮；力度几乎不随按键轻重变。两组八度弦加一组高八度弦，松键时拨子落回来有轻轻一声
  harpsichord(m, v, R) { const o = [], f0 = mtof(m), T1 = 5.2 * 2 ** (-(m - 48) / 17); for (const [oc, lv, be] of [[1, 1, .13], [1.0006, .7, .19], [2, .4, .12]]) { const f1 = f0 * oc, N = Math.min(46, Math.floor(15000 / f1)); for (let n = 1; n <= N; n++) { const f = n * f1 * Math.sqrt(1 + 3e-5 * n * n); o.push([f, lv * Math.sin(Math.PI * n * be) / n ** .85 / Math.sqrt(1 + (f / 7000) ** 3) / (1 + (110 / f) ** 2) * (.85 + .3 * R()), T1 / (1 + (n - 1) * .13 + f / 5000)]); } } return { modes: o, noise: { g: .12, t60: .012, lo: 1200, hi: 8000 }, damp: .12 }; },
};
export const POLY = new Set(['piano', 'harp', ...Object.keys(bank)]);
export const ROLL = { timpani: 13, bass_drum: 13, snare: 26, triangle: 15, cymbals: 14, tamtam: 12, tambourine: 18, sus_cymbal: 13, tenor_drum: 20, woodblock: 14, castanets: 16, ratchet: 24, sleigh_bells: 11, maracas: 10, cowbell: 13, anvil: 10, crotales: 12, vibraphone: 12, marimba: 14, glockenspiel: 13, xylophone: 15 };
export function strike(kind, m, v, seed, roll) {
  if (kind === 'piano') return pianoVoice(m, v, seed); if (kind === 'harp') return pluckVoice('harp', m, v, seed);
  const b = bank[kind](m, v, rng(seed), roll); return new ModalVoice(b.modes, { ...b, seed });
}
