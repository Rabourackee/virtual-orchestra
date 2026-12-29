// 辨音测试：每件乐器在各音高、三种力度下单独奏一个音（无厅堂），量音色特征，再看按这些特征能不能认出是哪件乐器
// 用法：node tools/timbre.mjs [app根目录] [json输出]
import { pathToFileURL } from 'url'; import { resolve } from 'path'; import { writeFileSync } from 'fs'; import { Worker, isMainThread, workerData, parentPort } from 'worker_threads'; import { fft } from './dsp_util.mjs';
const root = resolve(process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : workerData?.root || '.');
const RNG = { violin1: [57, 93], viola: [50, 81], cello: [38, 72], double_bass: [28, 55], flute: [62, 93], piccolo: [76, 100], oboe: [60, 86], english_horn: [54, 79], clarinet: [52, 86], bassoon: [36, 69], horn: [43, 74], trumpet: [56, 81], trombone: [42, 69], tuba: [30, 58], choir_s: [62, 79], choir_a: [57, 72], choir_t: [50, 67], choir_b: [43, 60] };
const SR = 48000, dB = x => 10 * Math.log10(x + 1e-20), med = a => { a = a.filter(isFinite).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };
export async function tone(O, s, m, v, D = 1.3, w = 1) {
  const y = new O.SectionSynth(s, [{ t: .1, d: D, midi: m, v, w: [w], s, part: 'p', ly: 'la' }], { p: [] }, { lang: 'de' }); for (const p of y.pl) p.S.run = (x, _, n, L, R) => { for (let i = 0; i < n; i++) { L[i] += x[i]; R[i] += x[i]; } }; y.seek(0);
  const N = Math.round((D + .5) * SR / 2400) * 2400, o = new Float64Array(N); for (let i = 0; i < N; i += 2400) o.set(y.render(2400)[0], i); return o;
}
export function feat(x, m, v) {
  const f0 = 440 * 2 ** ((m - 69) / 12), n = Math.min(8192, 2 ** Math.ceil(Math.log2(5 * SR / f0))), H = Math.min(60, Math.floor(14000 / f0)), hop = 480, fr = [], tot = [];
  for (let s = 0; s + n < x.length; s += hop) { const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; i++) re[i] = x[s + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)); fft(re, im); const h = [], w = .22 * f0 * n / SR; let all = 0, hs = 0; for (let i = 2; i < n / 2; i++) all += re[i] ** 2 + im[i] ** 2;
    for (let k = 1; k <= H; k++) { const c = k * f0 * n / SR; let e = 0; for (let i = Math.max(1, Math.ceil(c - Math.max(w, 2.2))); i <= c + Math.max(w, 2.2); i++) e += re[i] ** 2 + im[i] ** 2; h.push(e); hs += e; } fr.push(h); tot.push([(s + n / 2) / SR, all, Math.max(0, all - hs) / (all + 1e-20)]); }
  const a = tot.findIndex(q => q[0] > .55), b = tot.findIndex(q => q[0] > 1.15), S = fr.slice(a, b), P = Array.from({ length: H }, (_, k) => S.reduce((q, r) => q + r[k], 0) / S.length), mx = Math.max(...P), L = P.map(e => dB(e / mx)), E = P.reduce((p, q) => p + q, 0);
  const bark = f => 13 * Math.atan(.00076 * f) + 3.5 * Math.atan((f / 7500) ** 2), cen = p => { let u = 0, d = 0; p.forEach((e, k) => { const A = Math.sqrt(e); u += A * bark((k + 1) * f0); d += A; }); return u / d; };
  // 每个泛音自己的强弱颤动（分贝标准差），以及各泛音是否一起动
  const top = L.map((l, k) => [l, k]).filter(q => q[0] > -30).slice(0, 14).map(q => q[1]), sd = top.map(k => { const z = S.map(r => dB(r[k])), u = z.reduce((p, q) => p + q, 0) / z.length; return z.map(q => q - u); }), am = med(sd.map(z => Math.sqrt(z.reduce((p, q) => p + q * q, 0) / z.length)));
  const env = tot.map(q => Math.sqrt(q[1])), pk = med(env.slice(a, b)), i0 = env.findIndex(e => e > .1 * pk), i1 = env.findIndex(e => e > .8 * pk);
  const odd = dB((P[0] + (P[2] || 0) + (P[4] || 0)) / ((P[1] || 0) + (P[3] || 0) + (P[5] || 0)));
  // 起音单独用短窗量：头 60 毫秒的亮度变化、从一成到八成的时间
  const pw = Math.max(480, Math.round(3 * SR / f0)), se = []; for (let i = 0; i + pw < x.length; i += 96) { let e = 0; for (let j = 0; j < pw; j++) e += x[i + j] ** 2; se.push(Math.sqrt(e / pw)); } const sp = med(se.slice(Math.round(.55 * SR / 96), Math.round(1.15 * SR / 96))), j0 = se.findIndex(e => e > .1 * sp), j1 = se.findIndex(e => e > .8 * sp);
  const br = s => { const n = 4096, re = new Float64Array(n), im = new Float64Array(n), W = Math.min(n, Math.max(960, pw)); for (let i = 0; i < W; i++) re[i] = (x[s + i] || 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / W)); fft(re, im); let u = 0, d = 0; for (let i = 3; i < n / 2; i++) { const a = re[i] ** 2 + im[i] ** 2; u += a * bark(i * SR / n); d += a; } return u / d; }; const s0 = j0 * 96 + pw - 200, cs = [br(Math.max(0, s0)), med([.6, .7, .8, .9, 1].map(t => br(Math.round(t * SR))))];
  const hiLo = q => dB(P.reduce((s, e, k) => s + (q((k + 1) * f0) ? e : 0), 0) / E + 1e-8);
  const irr = L.slice(1, 9).reduce((s, l, k) => s + Math.abs(l - (L[k] + (L[k + 2] ?? l)) / 2), 0) / Math.min(8, Math.max(1, L.length - 2));
  return { f0, v, L, cen: cen(P), rise: cs[1] - cs[0], odd, irr, am, att: (j1 - j0) * 96 / SR * 1000, noise: dB(med(tot.slice(a, b).map(q => q[2]))), bands: [[0, 350], [350, 700], [700, 1100], [1100, 1700], [1700, 2500], [2500, 3600], [3600, 6000], [6000, 14000]].map(([p, q]) => hiLo(f => f >= p && f < q)) };
}
const load = async () => { const u = p => pathToFileURL(root + '/app/js/audio/' + p).href, O = await import(u('orchestra.js')); O.setCalibration((await import(u('calibration.js'))).default); return O; };
if (!isMainThread && workerData?.kinds) { const O = await load(); for (const s of workerData.kinds) { const [a, b] = RNG[s], R = []; for (let i = 0; i < 9; i++) for (const v of [.25, .55, .9]) { const m = Math.round(a + (b - a) * i / 8), q = feat(await tone(O, s, m, v), m, v); q.m = m; R.push(q); } parentPort.postMessage([s, R]); } }
else if (isMainThread && process.argv[1].endsWith('timbre.mjs')) {
  const K = Object.keys(RNG), W = 9, res = {}; await Promise.all(Array.from({ length: W }, (_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { root, kinds: K.filter((_, k) => k % W === i) } }); w.on('message', ([s, r]) => { res[s] = r; }); w.on('exit', ok); w.on('error', no); })));
  if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(res)); const f1 = x => x.toFixed(1).padStart(6);
  // 共振峰：把所有音高的泛音按频率叠在一起，1/6 倍频程取较高的分位，找峰
  const forms = (R) => { const g = []; for (let f = 150; f < 7000; f *= 2 ** (1 / 8)) { const z = []; for (const r of R) r.L.forEach((l, k) => { if (Math.abs(Math.log2((k + 1) * r.f0 / f)) < .11) z.push(l); }); g.push([f, z.length ? z.sort((a, b) => b - a)[Math.floor(z.length * .3)] : -60]); } const o = []; for (let i = 2; i < g.length - 2; i++) if (g[i][1] > g[i - 1][1] && g[i][1] >= g[i + 1][1] && g[i][1] > Math.min(g[i - 2][1], g[i + 2][1]) + .8 && g[i][1] > -34) o.push(Math.round(g[i][0]) + '(' + g[i][1].toFixed(0) + ')'); return o.slice(0, 5).join(' '); };
  console.log('乐器            重心Bark 弱/强  音头变亮  奇偶dB 低区/高区  不规则  颤动dB  起音ms  噪声dB | 强奏共振峰');
  for (const s of K) { const R = res[s], g = (q, k) => med(R.filter(q).map(r => r[k])), lo = r => r.m < RNG[s][0] + (RNG[s][1] - RNG[s][0]) * .4; console.log(s.padEnd(14), f1(g(r => r.v < .4, 'cen')), f1(g(r => r.v > .8, 'cen')), f1(g(() => 1, 'rise')), f1(g(lo, 'odd')), f1(g(r => !lo(r), 'odd')), f1(g(() => 1, 'irr')), f1(g(() => 1, 'am')), f1(g(() => 1, 'att')), f1(g(() => 1, 'noise')), '|', forms(R.filter(r => r.v > .8))); }
  // 留一音高法最近邻：同一音高附近最像哪件乐器
  const vec = r => [...r.bands.map(b => Math.max(-45, b) / 8), r.cen / 1.5, Math.max(-20, Math.min(30, r.odd)) / 10, r.irr / 4, r.am / 1.2, Math.log2(Math.max(8, r.att)) / 1.0, Math.max(-60, r.noise) / 9, r.rise / 1.2]; const A = K.flatMap(s => res[s].map(r => ({ s, m: r.m, v: r.v, x: vec(r) }))), C = {}; let ok = 0;
  const near = {}; for (const q of A) { const d = A.filter(p => p !== q && !(p.s === q.s && p.m === q.m) && Math.abs(p.m - q.m) <= 9).map(p => [Math.sqrt(p.x.reduce((s, z, i) => s + (z - q.x[i]) ** 2, 0)) + .03 * Math.abs(p.m - q.m), p.s]).sort((a, b) => a[0] - b[0]).slice(0, 5), c = {}; d.forEach(([z, s]) => c[s] = (c[s] || 0) + 1 / (z + .1)); const w = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; if (w === q.s) ok++; (C[q.s] ??= {})[w] = (C[q.s][w] || 0) + 1; }
  console.log('\n认对比例', (100 * ok / A.length).toFixed(1) + '%'); for (const s of K) console.log(s.padEnd(14), (100 * (C[s][s] || 0) / 27).toFixed(0).padStart(3) + '%', Object.entries(C[s]).filter(e => e[0] !== s).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => e[0] + ' ' + e[1]).join('  '));
}
