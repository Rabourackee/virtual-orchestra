// 随机搜索模型参数：要求每个音区、每种力度都稳定地发出基频
import * as M from '../app/js/audio/models.js'; import { pitch, rms, harm } from './dsp_util.mjs';
const R = (a, b) => a + Math.random() * (b - a);
const J = {
  bowed: ['Bowed', [24, 31, 40, 50, 60, 72, 84, 96, 103], () => ({ beta: R(.06, .16), pole: R(.3, .7), loss: R(.93, .99), force: R(.12, .4) })],
  cone: ['Cone', [34, 43, 52, 60, 67, 75, 84, 91], () => ({ pos: R(.08, .3), pole: R(.15, .6), refl: R(.85, .98), slope: R(.15, .7), off: R(.4, .9), p0: R(.2, .7), p1: R(.05, .4) })],
  bowreed: ['Bowed', [34, 43, 52, 60, 67, 75, 84, 91], () => ({ beta: R(.1, .3), pole: R(.2, .7), loss: R(.85, .98), force: R(.1, .5) })],
  jet: ['Jet', [60, 67, 74, 82, 91, 96], () => ({ asym: R(0, .35), jr: R(.12, .6), er: R(.3, .7), jrf: R(.3, .7), pole: R(.3, .7) })],
  lip: ['Lip', [26, 34, 42, 50, 58, 66, 74, 84], () => ({ Q: R(1.5, 12), open: R(.1, .5), k: R(-40, -2), refl: R(.7, .95), pole: R(.2, .6), p0: R(.15, .5), p1: R(.3, .9), steep: 0 })],
};
const [c, ms, gen] = J[process.argv[2]]; const end = Date.now() + (+process.argv[3] || 45) * 1000; const top = []; let tried = 0;
while (Date.now() < end) { const p = gen(); let sc = 0; const info = []; tried++;
  for (const m of ms) { for (const lev of [.12, .5, .95]) { const f = 440 * 2 ** ((m - 69) / 12), N = 26000, x = new Float64Array(N), v = new M[c](p, 3); for (let i = 0; i < N; i += 32) v.run(x, i, Math.min(32, N - i), f, lev, Math.min(1, i / 1900));
      const r = rms(x, 18000, 25000); if (!(r > .01) || r > 50) { info.push('x'); continue; } const P = pitch(x, 16000, 4500, f * .42, f * 2.4), ce = 1200 * Math.log2(P.f / f); let on = 0; while (on < 15000 && rms(x, on, on + 480) < r * .7) on += 480;
      const ok = Math.abs(ce) < 160 && P.clarity > .93; if (ok) sc += 1 - on / 40000 - Math.abs(ce) / 1500; info.push(ok ? Math.round(ce) + '/' + Math.round(on / 48) : 'X' + Math.round(ce)); }
    if (sc < (ms.indexOf(m) + 1) * 3 * .45 - 1.2) break; }
  top.push({ sc, p, info }); top.sort((a, b) => b.sc - a.sc); top.length = Math.min(top.length, 4); }
console.log('==', process.argv[2], 'tried', tried, 'max', ms.length * 3); for (const t of top) console.log(t.sc.toFixed(2), JSON.stringify(t.p, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v), '\n  ', t.info.join(' '));
