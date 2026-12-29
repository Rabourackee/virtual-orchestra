// 管乐加倍：大编制弦乐（第一小提琴 16 人）配双管编制的曲子时，管乐每个分谱由两人吹，只在响的合奏里一起吹；独奏和轻的段落只有首席吹。
// 贝多芬《第九》1824 年首演就是这样做的。乐谱本身已经用掉大部分席位（如四管编制）时不加倍。
import { SECTIONS } from './roster.js';
const DBL = ['flute', 'oboe', 'clarinet', 'bassoon', 'horn', 'trumpet'], BACK = /^(violin1|violin2|viola|cello|double_bass|choir_.)$/, WIND = /^(piccolo|flute|oboe|english_horn|clarinet|bass_clarinet|bassoon|contrabassoon|horn|trumpet|trombone|tuba)$/;
export function double(notes, seats) {
  const H = .1, end = notes.reduce((a, n) => Math.max(a, n.t + n.d), 0), N = Math.ceil(end / H) + 2, act = {};
  for (const n of notes) if (BACK.test(n.s) || WIND.test(n.s)) { const a = act[n.s] ??= new Uint8Array(N); for (let i = Math.floor(n.t / H), e = Math.floor((n.t + n.d) / H); i <= e; i++) a[i] = 1; }
  const S = Object.entries(act), back = i => S.reduce((q, [k, a]) => q + (BACK.test(k) ? a[i] : 0), 0), wind = i => S.reduce((q, [k, a]) => q + (WIND.test(k) ? a[i] : 0), 0);
  for (const s of DBL) {
    const M = seats[s], P = SECTIONS[s].players; if (!M || P < 2 * M) continue;
    const four = s === 'horn' && M >= 4;                 // 已经写了四个圆号分谱（德沃夏克、勃拉姆斯）就不再整组加倍，只给首席配一位助理；整组加倍会盖住弦乐
    const by = {}; for (const n of notes) if (n.s === s) (by[n.part + '|' + n.w[0]] ??= []).push(n);
    let used = false;
    for (const L of Object.values(by)) {
      let g = [], last = -9, v = 0; const done = () => {                       // 一句一句地决定，句子中间不换人
        if (!g.length) return; let d = 0, sv = 0, sb = 0; for (const n of g) { d += n.d; sv += n.v * n.d; let c = 0, q = 0; for (let i = Math.floor(n.t / H), e = Math.max(i, Math.floor((n.t + n.d) / H - .5)); i <= e; i++) { c++; q += back(i) >= 3 || wind(i) >= 5 ? 1 : 0; } sb += q / c * n.d; }
        if (sv / d >= .5 && sb / d >= .5) { used = true; for (const n of g) { const w = four ? n.w.filter(x => x === 1) : n.w; n.w = [...n.w, ...w.map(x => x + M)]; } } g = []; };
      for (const n of L) { if (n.t - last > .12 || Math.abs(n.v - v) > .15) done(); g.push(n); last = Math.max(last, n.t + n.d); v = n.v; } done();
    }
    if (used) seats[s] = four ? M + 1 : 2 * M;
  }
  return notes;
}
