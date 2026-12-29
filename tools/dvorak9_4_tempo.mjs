// 速度安排：对照卡拉扬 1977 年（柏林）和 1985 年（维也纳）两版录音逐段量出来的，不是乐谱上的数字。
// 写法 [小节, 每分钟拍数]，两点之间匀滑过渡；同一小节写两次表示在这里换速度
import { Q } from './ly2xml.mjs';
export const PLAN = [[1, 142], [6, 146], [10, 142], [60, 149], [63.5, 140], [66, 122], [68, 125], [80, 127], [84, 142], [92, 137], [100, 146], [114, 141], [144, 146], [160, 138], [176, 139], [200, 142], [212, 128], [214, 118], [214, 108], [220, 100], [227, 106], [237, 119], [243, 106], [251, 99], [259, 92], [267, 92], [275, 122], [275, 138], [280, 143], [299, 144], [305, 140], [307, 132], [321, 125], [325, 66], [325, 96], [327, 98], [327, 105], [331, 108], [331, 112], [343, 114], [345, 112], [347, 106], [348, 92], [348, 40], [349, 40]];
const WORDS = { 1: 'Allegro con fuoco', 214: 'Poco meno mosso', 227: 'Tempo I', 251: 'Un poco sostenuto', 272: 'poco stringendo', 275: 'Tempo I', 321: 'poco a poco ritardando', 325: 'a tempo', 327: 'Meno mosso e maestoso', 331: 'Tempo I' };
export const bpmAt = b => { let i = 0; while (i + 2 < PLAN.length && PLAN[i + 1][0] <= b + 1e-9) i++; const [a, x] = PLAN[i], [c, y] = PLAN[i + 1]; return c > a ? x * (y / x) ** Math.min(1, (b - a) / (c - a)) : y; };
export const TEMPI = []; for (let k = 0; k < 348 * 4; k++) { const b = 1 + k / 4; TEMPI.push({ t: k * Q, bpm: bpmAt(b + .125), words: '' }); }
export const LABELS = Object.entries(WORDS).map(([m, words]) => ({ t: (m - 1) * 4 * Q, words }));
