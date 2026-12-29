// 逐件乐器测量模型的原始响度和音准偏差，写成校准表，演奏时据此补偿
import { Body } from '../app/js/audio/body.js'; import { INST, Biquads } from '../app/js/audio/orchestra.js'; import { Voice } from '../app/js/audio/voice.js'; import { strike } from '../app/js/audio/modal.js'; import { pitch, rms } from './dsp_util.mjs'; import { writeFileSync } from 'fs';
const kinds = Object.keys(INST), part = +process.argv[2], of = +process.argv[3], out = {}; const LV = [.1, .4, .7, 1];
kinds.forEach((k, ki) => { if (ki % of !== part) return; const I = INST[k], step = I.hi > I.lo ? 3 : 1, g = []; let worst = 0, bad = [];
  for (let m = I.lo; m <= I.hi + step - 1; m += step) { g.push(LV.map(v => { const N = 36000, x = new Float64Array(N), f = 440 * 2 ** ((m - 69) / 12); let e = 0;
    if (I.model || I.voice) { const M = I.voice ? new Voice(I.voice, 2, I.veq, I.tense) : new I.model(I.p, 5); M.attack(f, v); for (let i = 0; i < N; i += 32) M.run(x, i, Math.min(32, N - i), f, v, 1 - .6 * Math.exp(-i / 1200), { a: 'a' }, null, 0); const P = pitch(x, 20000, 6000, f * .6, f * 1.7); e = 1200 * Math.log2(P.f / f); if (I.voice) e = 0; if (Math.abs(e) > 120 || !isFinite(e)) { bad.push(m + '@' + v + ':' + Math.round(e)); e = 0; } worst = Math.max(worst, Math.abs(e)); }
    else { const M = strike(k, m, v, 9); M.run(x, 0, N); }
    const R = y => { new Biquads(I).run(y, N); return I.model || I.voice ? rms(y, 18000, 35000) : rms(y, 500, 9000); }; let r; if (/^(violin|viola|cello|bass)$/.test(k)) { let e2 = 0; for (let b = 0; b < 8; b++) { const y = x.slice(); new Body(k, 100 + b * 37).run(y, N); e2 += R(y) ** 2 / 8; } r = Math.sqrt(e2); } else r = R(x); return [+r.toPrecision(4), +e.toFixed(1)]; })); }
  out[k] = { lo: I.lo, step, g }; console.log(k.padEnd(14), '最大偏差', worst.toFixed(1), '音分', bad.length ? '异常 ' + bad.join(' ') : '', '有效值', Math.min(...g.flat().map(a => a[0])), Math.max(...g.flat().map(a => a[0]))); });
writeFileSync(`tools/_cal${part}.json`, JSON.stringify(out));
