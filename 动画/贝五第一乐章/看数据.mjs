import { readFileSync, writeFileSync } from 'fs'; import { loadMusicXML } from './程序快照/js/score/musicxml.js'; import { perform } from './程序快照/js/score/performance.js';
const P = perform(await loadMusicXML(readFileSync('乐谱.mxl'))); console.log(P.duration, P.notes.length, P.seats, P.beats.length, P.beats.slice(0,6), P.beats.at(-1), Object.keys(P), P.warnings);
const ms = []; for (const b of P.beats) if (!ms.length || ms.at(-1).m !== b.m || b.n === 1) ms.push({ m: b.m, num: b.num, t: b.t }); console.log('小节', ms.length);
// 每 4 小节: 时间, 各声部活动量
const S = [...new Set(P.notes.map(n => n.s))]; console.log('秒\t节\t' + S.join('\t'));
for (let i = 0; i < ms.length; i += 4) { const a = ms[i].t, b = ms[i + 4]?.t ?? P.duration, r = S.map(s => { let w = 0; for (const n of P.notes) if (n.s === s && n.t < b && n.t + n.d > a) w += n.v * (Math.min(b, n.t + n.d) - Math.max(a, n.t)) / (b - a); return w ? w.toFixed(2).slice(0, 4) : '·'; }); console.log(a.toFixed(1) + '\t' + (ms[i].num ?? ms[i].m) + '\t' + r.join('\t')); }
writeFileSync('小节.json', JSON.stringify(ms));
