// 每一种乐器都真的能发出声音，而且没有坏数值
import test from 'node:test'; import assert from 'node:assert'; import { SectionSynth, setCalibration } from '../app/js/audio/orchestra.js'; import CAL from '../app/js/audio/calibration.js'; setCalibration(CAL);
for (const s of Object.keys(CAL).filter(k => !['violin', 'bass'].includes(k)).concat('violin1', 'violin2', 'double_bass')) test(s, t => {
  const k = { violin1: 'violin', violin2: 'violin', double_bass: 'bass' }[s] || s, c = CAL[k], m = Math.round(c.lo + c.step * (c.g.length - 1) / 2); const y = new SectionSynth(s, [0, .7].map((t, i) => ({ t, d: .6, midi: m, v: i ? .9 : .4, w: [1], s, part: 'p', ly: 'la' })), { p: [] }, { lang: 'de' }); y.seek(0); let pk = 0; for (let i = 0; i < 15; i++) { const [l, r] = y.render(4800); for (const v of l) { assert(v === v); pk = Math.max(pk, Math.abs(v)); } } t.diagnostic(s + ' ' + pk.toExponential(2)); assert(pk > 1e-4 && pk < 5, s + ' 峰值 ' + pk); });
// 很短的敲击在一段（现场每段 4800 个采样）里就响完，也一下都不能漏
for (const s of ['castanets', 'maracas', 'ratchet', 'woodblock', 'whip', 'snare']) test(s + ' 每一下都响', () => {
  const T = Array.from({ length: 40 }, (_, i) => .05 + i * .513), y = new SectionSynth(s, T.map((t, i) => ({ t, d: .1, midi: CAL[s].lo, v: [.3, .5, .7, .9][i % 4], w: [1], s, part: 'p' })), { p: [] }, { lang: 'de' }); y.seek(0);
  const B = 4800, n = Math.ceil(21.5 * 48000 / B), a = new Float32Array(n * B); for (let i = 0; i < n; i++) a.set(y.render(B)[0], i * B);
  const miss = T.filter(t => { let p = 0; for (let k = Math.floor((t - .02) * 48000); k < (t + .12) * 48000; k++) p = Math.max(p, Math.abs(a[k] || 0)); return p < 1e-3; }); assert.equal(miss.length, 0, '漏了 ' + miss.length + ' 下');
});
