// 声部平衡：乐谱上全体都写着同一个 f，真按同样的力度吹拉，木管每个声部只有一个人，会被十几把提琴和铜管盖住。
// 真实的乐团里，指挥会让弦乐和铜管让一让，木管会吹得更出来（大编制时还常常加倍人数）。这里照做：周围越响，木管越往外吹；木管在吹的时候，弦乐铜管略收。
// 结果写在每个音的 gd 上（分贝）。
const WW = /^(piccolo|flute|oboe|english_horn|clarinet|bass_clarinet|bassoon|contrabassoon)$/, STR = /^(violin1|violin2|viola|cello|double_bass)$/, BR = /^(horn|trumpet|trombone|tuba)$/, VOX = /^choir_/;
const BASE = { horn: 12, trumpet: 10, trombone: 12, tuba: 11, choir_s: 6, choir_a: 4, choir_t: 6, choir_b: 6 };   // 每人比一把小提琴响多少
export const BAL = { base: 2.5, slope: .5, max: 5.5, low: { contrabassoon: 2, bassoon: 1.4, clarinet: -1.6, oboe: -1.4, flute: .5, piccolo: -3 }, str: .3, brass: 0, trumpet: -1.8,
  four: { horn: -2.5, trumpet: -2.5, trombone: -2 } };   // 写了四个圆号分谱的浪漫派总谱：圆号人多，强奏时要让一让（轻的独奏不减），小号、长号强奏时变亮后也要收一点（对照卡拉扬《自新大陆》末乐章）
export function balance(notes, B = BAL) {
  const H = .05, end = notes.reduce((a, n) => Math.max(a, n.t + n.d), 0), N = Math.ceil(end / H) + 2, riv = new Float32Array(N), own = new Float32Array(N);
  const span = (n, f) => { for (let i = Math.max(0, Math.floor(n.t / H)), e = Math.max(i, Math.floor((n.t + n.d - .01) / H)); i <= e; i++) f(i); };
  const four = new Set(notes.filter(n => n.s === 'horn').map(n => n.part)).size >= 4;
  const pw = (n, b) => n.w.length * 10 ** ((b + 22 * n.v) / 10);
  for (const n of notes) { if (WW.test(n.s)) { const p = pw(n, 4); span(n, i => own[i] += p); } else if (STR.test(n.s) || BR.test(n.s) || VOX.test(n.s)) { const p = pw(n, BASE[n.s] || 0) * (n.art === 'pizz' ? .2 : 1); span(n, i => riv[i] += p); } }
  for (const n of notes) {
    const w = WW.test(n.s), s = STR.test(n.s), b = BR.test(n.s); if (!w && !s && !b) continue;
    let r = 0, o = 0, on = 0, c = 0; span(n, i => { r += riv[i]; o += own[i]; if (own[i] > 0) on++; c++; }); if (!c) continue;
    if (w) { const me = pw(n, 4) * c, d = r > 0 ? 10 * Math.log10(r / me) : -99; n.gd = (r > 0 ? B.base : 0) + Math.max(0, Math.min(B.max, B.slope * d)) + (r > 0 ? B.low[n.s] || 0 : 0); }
    else n.gd = (s ? B.str : B.brass) * on / c + (four && B.four[n.s] != null ? B.four[n.s] * Math.max(0, Math.min(1, (n.v - .5) / .3)) : n.s === 'trumpet' ? B.trumpet : 0);
  }
  return notes;
}
