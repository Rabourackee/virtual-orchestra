// 换气：吹管乐器和唱歌的人要呼吸。先利用休止和断开的地方；一口气撑不到的长句，在乐句交界、长音之后偷一口气，
// 两个人吹同一行时错开（一个人先换，另一个人撑着），听众听不出断口
const CAP = { piccolo: 9, flute: 7, oboe: 16, english_horn: 14, clarinet: 13, bass_clarinet: 10, bassoon: 12, contrabassoon: 6, saxophone: 11, horn: 11, trumpet: 10, trombone: 7.5, tuba: 4.5, solo_s: 9, solo_a: 9, solo_t: 9, solo_b: 9, choir_s: 9, choir_a: 9, choir_t: 9, choir_b: 9 };
export function breathe(notes, I) {
  const by = {}; for (const n of notes) if (CAP[n.s]) for (const w of n.w) (by[n.s + '|' + w] ??= []).push(n);
  const add = [], taken = {}; let count = 0;
  for (const [key, L] of Object.entries(by)) { const [s, w0] = key.split('|'), w = +w0, cap0 = CAP[s], used = taken[s] ??= []; let from = 0, t0 = L[0].t, air = 0; const G = /^choir/.test(s) ? 4 : 2;
    for (let i = 0; i < L.length; i++) { const n = L[i], pv = L[i - 1]; if (pv && n.t - (pv.t + pv.d) > .13) { from = i; air = 0; } air += n.d * (1 / cap0) * (.72 + .55 * n.v) * (1 + (w % G) * .13); if (air < 1 || i === from) continue;
      let b = -1, bs = -9; for (let j = from; j < i; j++) { const a = L[j], x = L[j + 1], d = a.d, u = (x.t - L[from].t) / (n.t + n.d - L[from].t); let q = 1.2 * Math.min(1, d / .6) + (x.leg ? -.9 : .8) + (x.bs === 'sing' && !x.ly ? -2 : 0) - 1.4 * (1 - u) ** 2 + (x.qm < .01 ? .2 : 0); if (I.phr.some(p => Math.abs(I.T(p.q1) - x.t) < .08)) q += 1.1; if (used.some(t => Math.abs(t - x.t) < .6)) q -= .9; if (d < .13) q -= 2; if (q > bs) { bs = q; b = j; } }
      if (b < 0) continue; const a = L[b], cut = Math.min(.2, a.d * .4), d = a.d - cut; used.push(L[b + 1].t); count++;
      if (a.w.length > 1) { a.w = a.w.filter(x => x !== w); const c = { ...a, w: [w], d, br: 1 }; add.push(c); L[b] = c; } else { a.d = d; a.br = 1; } from = b + 1; air = 0; for (let j = from; j <= i; j++) air += L[j].d / cap0 * (.72 + .55 * L[j].v); } }
  if (add.length) { notes.push(...add); notes.sort((a, b) => a.t - b.t || a.midi - b.midi); } return count;
}
