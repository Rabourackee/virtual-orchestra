// 声部合成器：把一个声部的演奏数据交给一群“乐师”，逐块算出立体声
import { SR, Bowed, Reed, Cone, Jet, Lip } from './models.js';
import { Body } from './body.js';
import { Voice, CLEN } from './voice.js';
import { strike, pluckVoice, POLY, ROLL } from './modal.js';
import { detectLang, syllable } from './lyrics.js';
import { seat, ears } from '../stage/layout.js'; import { clusters } from './walk.js';
import { Space } from './hall.js';
import RAD from './radiation.js';
let CAL = null; export const setCalibration = c => { CAL = c; };
const mtof = m => 440 * 2 ** ((m - 69) / 12), clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 4294967296; };

// db: 单人声功率级（pp, ff），取自乐器声学测量；eq: 琴身/号口/管口辐射 [频率, Q, 分贝]
const wood = (seed, lo, hi, n, d) => Array.from({ length: n }, (_, i) => [lo * (hi / lo) ** ((i + hash(seed, i)) / n), 7 + 6 * hash(seed, i + 50), (hash(seed, i + 99) - .5) * 2 * d]);
export const INST = {
  violin: { model: Bowed, p: {}, db: [65, 98], hp: 190, lp: 14000, eq: [[8500, .5, 9]], vib: [5.6, 17], att: .05, rel: 0.1, glide: .014, pl: 'violin', lo: 55, hi: 103 },
  viola: { model: Bowed, p: {}, db: [67, 99.5], hp: 120, lp: 8000, eq: [[7500, .5, 8]], vib: [5.3, 17], att: .055, rel: 0.12, glide: .015, pl: 'viola', lo: 48, hi: 93 },
  cello: { model: Bowed, p: {}, db: [68, 101.5], hp: 60, lp: 7500, eq: [[6000, .5, 6]], vib: [5.1, 17], att: .06, rel: 0.16, glide: .018, pl: 'cello', lo: 36, hi: 81 },
  bass: { model: Bowed, p: {}, db: [72.5, 108], hp: 36, lp: 4500, eq: [], vib: [4.8, 9], att: .075, rel: 0.17, glide: .02, pl: 'bass', lo: 24, hi: 67 },
  piccolo: { model: Jet, p: { asym: .472, jr: .634, er: .767, jrf: .511, pole: .355, noise: .05 }, db: [80, 103], hp: 450, lp: 8500, eq: [], vib: [5.6, 8], att: .03, rel: .05, glide: .008, lo: 74, hi: 106 },
  flute: { model: Jet, p: { asym: .489, jr: .608, er: .702, jrf: .589, pole: .417 }, db: [79, 99.5], hp: 230, lp: 10000, eq: [[800, 1, 2], [1700, 1, 1.5]], vib: [5.2, 10], att: .04, rel: .06, glide: .008, lo: 59, hi: 98 },
  oboe: { model: Cone, p: { fc: 520 }, db: [79, 99.5], hp: 220, lp: 11000, eq: [[1050, 2.2, 9], [2700, 2, 8], [600, 1.5, -4]], vib: [5.3, 8], att: .028, rel: .05, glide: .007, lo: 58, hi: 93 },
  english_horn: { model: Cone, p: { fc: 350 }, db: [78, 99], hp: 150, lp: 6500, eq: [[930, 2, 8], [2300, 2.5, 3], [480, 1.5, -3]], vib: [5.1, 8], att: .032, rel: .055, glide: .008, lo: 51, hi: 84 },
  clarinet: { model: Reed, p: {}, db: [75, 100], hp: 130, lp: 9500, eq: [[1500, 1.2, 2], [3200, 2, 2]], vib: [5, 0], att: .03, rel: .055, glide: .008, lo: 50, hi: 96 },
  bass_clarinet: { model: Reed, p: { brk: 150 }, db: [75, 100.5], hp: 60, lp: 4500, eq: [[350, 1.5, 3], [1100, 1.5, 1]], vib: [5, 0], att: .035, rel: .06, glide: .01, lo: 34, hi: 82 },
  bassoon: { model: Cone, p: { refl: .945, fc: 210 }, db: [78, 99.5], hp: 60, lp: 8000, eq: [[480, 2, 9], [1150, 1.8, 7], [240, 1.5, -2], [2400, 1.5, 4]], vib: [5, 7], att: .03, rel: .055, glide: .009, lo: 34, hi: 76 },
  contrabassoon: { model: Cone, p: { refl: .945, fc: 105 }, db: [78, 101], hp: 32, lp: 3000, eq: [[250, 1.5, 8], [500, 2, 5]], vib: [5, 0], att: .045, rel: .07, glide: .012, lo: 22, hi: 58 },
  saxophone: { model: Cone, p: { refl: .95, fc: 300, noise: .03 }, db: [80, 105], hp: 90, lp: 8500, eq: [[620, 1.3, 6], [1150, 1.4, 6], [2100, 1.5, 7], [3300, 2, 4], [330, 1.6, -1]], vib: [5.2, 13], att: .03, rel: .055, glide: .012, lo: 37, hi: 90 },
  horn: { model: Lip, p: { steep: 1.6 }, db: [76.5, 111.5], hp: 80, lp: 2300, lpv: 4500, br: [8, 2500], eq: [[340, 1.6, 5], [750, 1.5, 4], [1500, 1.2, 4]], vib: [5, 0], att: .038, rel: .075, glide: .02, lo: 34, hi: 77 },
  trumpet: { model: Lip, p: { steep: 2.2, pole: .35 }, db: [80, 110], hp: 170, lp: 4200, lpv: 8000, br: [14, 3000], eq: [[500, 1.2, 4], [1200, 1.4, 7], [2300, 2, 4]], vib: [5.2, 3], att: .024, rel: .05, glide: .012, lo: 52, hi: 88 },
  trombone: { model: Lip, p: { steep: 5, pole: .4 }, db: [75, 109], hp: 60, lp: 2600, lpv: 6000, br: [20, 2200], eq: [[520, 1.5, 6], [1500, 1.6, 4]], vib: [5, 2], att: .032, rel: .06, glide: .03, lo: 34, hi: 74 },
  tuba: { model: Lip, p: { steep: 1.4 }, db: [76, 108], hp: 34, lp: 1200, lpv: 2200, br: [4, 1500], eq: [[230, 1.3, 5], [420, 2, 2]], vib: [5, 0], att: .045, rel: .08, glide: .02, lo: 22, hi: 65 },
  choir_s: { voice: 's', tense: 0.05, db: [68, 103], hp: 200, lp: 9000, eq: [], veq: [[1700, .8, 6], [4200, .4, 14]], vib: [5.6, 22], att: .06, rel: .1, glide: .05, lo: 55, hi: 84 },
  choir_a: { voice: 'a', tense: 0.05, db: [68, 101], hp: 150, lp: 9000, eq: [], veq: [[1600, .8, 5], [4000, .4, 14]], vib: [5.4, 20], att: .06, rel: .1, glide: .05, lo: 50, hi: 77 },
  choir_t: { voice: 't', tense: 0.1, db: [71, 105], hp: 100, lp: 9000, eq: [], veq: [[1500, .8, 4], [4000, .4, 13]], vib: [5.4, 20], att: .06, rel: .1, glide: .05, lo: 43, hi: 72 },
  choir_b: { voice: 'b', tense: 0.1, db: [68.5, 101.5], hp: 70, lp: 9000, eq: [], veq: [[1450, .8, 4], [3800, .4, 13]], vib: [5.2, 20], att: .065, rel: .1, glide: .055, lo: 36, hi: 66 },
  solo_s: { voice: 's', tense: 0.1, db: [86, 114.5], hp: 180, lp: 10000, eq: [], veq: [[1700, .8, 7], [3300, .5, 15], [6500, .5, 14]], vib: [5.9, 48], att: .07, rel: .12, glide: .06, lo: 55, hi: 86 },
  solo_a: { voice: 'a', tense: 0.14, db: [86, 114], hp: 140, lp: 10000, eq: [], veq: [[1600, .8, 6], [3200, .5, 14], [5500, .4, 18]], vib: [5.7, 45], att: .07, rel: .12, glide: .06, lo: 50, hi: 81 },
  solo_t: { voice: 't', tense: 0.18, db: [91, 116], hp: 90, lp: 10000, eq: [], veq: [[1450, .8, 6], [2900, .8, 9], [5000, .4, 20], [8000, .5, 12]], vib: [5.7, 42], att: .07, rel: .12, glide: .06, lo: 43, hi: 74 },
  solo_b: { voice: 'b', tense: 0.18, db: [90, 116], hp: 60, lp: 10000, eq: [], veq: [[1350, .8, 5], [2700, .8, 9], [4800, .4, 20], [8000, .5, 12]], vib: [5.5, 40], att: .075, rel: .12, glide: .065, lo: 34, hi: 68 },
  piano: { db: [80, 112], hp: 30, lp: 9000, eq: [[180, 1, 2]], lo: 21, hi: 108 }, harp: { db: [74, 98], hp: 32, lp: 7000, eq: [[220, 1, 3]], lo: 23, hi: 103 }, celesta: { db: [70, 92], hp: 150, lp: 9000, eq: [], lo: 48, hi: 108 }, organ: { db: [92, 118], hp: 25, lp: 7000, eq: [], lo: 24, hi: 108 },
  timpani: { db: [85, 120], hp: 40, lp: 5000, eq: [], lo: 36, hi: 60 }, bass_drum: { db: [82, 115.5], hp: 25, lp: 5000, eq: [], lo: 36, hi: 36 }, snare: { db: [81, 111.5], hp: 120, lp: 12000, eq: [], lo: 40, hi: 40 }, cymbals: { db: [83.5, 115.5], hp: 180, lp: 15000, eq: [], lo: 49, hi: 49 }, tamtam: { db: [82, 117], hp: 45, lp: 11000, eq: [], lo: 40, hi: 40 }, triangle: { db: [77, 104], hp: 900, lp: 17000, eq: [], lo: 80, hi: 80 }, tambourine: { db: [81, 109], hp: 600, lp: 15000, eq: [], lo: 60, hi: 60 }, glockenspiel: { db: [79, 106], hp: 400, lp: 15000, eq: [], lo: 60, hi: 108 }, xylophone: { db: [79, 108], hp: 200, lp: 12000, eq: [], lo: 60, hi: 108 }, tubular_bells: { db: [81, 111], hp: 150, lp: 9000, eq: [], lo: 53, hi: 77 },
  // 备用乐器：平时不坐在台上，总谱里写到才请上来
  sus_cymbal: { db: [80, 112], hp: 160, lp: 14000, eq: [], lo: 49, hi: 49 }, tenor_drum: { db: [82, 112], hp: 60, lp: 7000, eq: [], lo: 45, hi: 50 }, woodblock: { db: [75, 99], hp: 350, lp: 9000, eq: [], lo: 74, hi: 80 }, castanets: { db: [62, 87], hp: 600, lp: 12000, eq: [], lo: 70, hi: 70 }, whip: { db: [77, 102], hp: 300, lp: 14000, eq: [], lo: 60, hi: 60 }, ratchet: { db: [56, 80], hp: 400, lp: 12000, eq: [], lo: 60, hi: 60 }, sleigh_bells: { db: [79, 103], hp: 1500, lp: 16000, eq: [], lo: 60, hi: 60 }, maracas: { db: [66, 89], hp: 2000, lp: 15000, eq: [], lo: 60, hi: 60 }, cowbell: { db: [78, 105], hp: 300, lp: 11000, eq: [], lo: 60, hi: 60 }, anvil: { db: [84, 112], hp: 500, lp: 15000, eq: [], lo: 60, hi: 60 },
  crotales: { db: [78, 103], hp: 700, lp: 17000, eq: [], lo: 72, hi: 108 }, vibraphone: { db: [77, 103], hp: 140, lp: 9000, eq: [], lo: 53, hi: 89 }, marimba: { db: [80, 106], hp: 55, lp: 7000, eq: [], lo: 36, hi: 96 }, harpsichord: { db: [85, 99], hp: 70, lp: 12000, eq: [[2600, .8, 3]], lo: 29, hi: 89 },
};
// 号口、管口、琴身的辐射特性：由 tools/fit_env.mjs 按实测的频谱包络拟合。音色峰固定在各自的频率上，不随音高移动——这是听众认出乐器的首要依据（Reuter 2018，Lembke & McAdams 2015）
for (const k in RAD) if (INST[k]) INST[k].eq = RAD[k];
// 力度和音色：[起点频率, 从最弱到最强高频多出的分贝, 音头高频先压低的分贝, 恢复时间, 揉音时高频起伏的分贝]
// 铜管最明显：长号渐强时基音只涨 8 分贝，高次泛音涨 45 分贝以上；而且起音总是低泛音先到，高泛音后到（Risset、Grey）
export const TILT = { trumpet: [1300, 22, 13, .035, .5], trombone: [750, 26, 14, .04, .3], horn: [650, 22, 12, .045, 0], tuba: [380, 16, 10, .05, 0], flute: [1300, 8, 4, .05, 2.2], piccolo: [2200, 7, 3, .04, 1.8], oboe: [1900, 8, 3, .02, 1.2], english_horn: [1300, 8, 3, .025, 1.1], bassoon: [800, 10, 4, .025, .9], contrabassoon: [450, 9, 4, .03, 0], saxophone: [1100, 11, 4, .022, 1.2], clarinet: [1200, 15, 4, .02, 0], bass_clarinet: [650, 13, 4, .025, 0], violin: [2600, 6, 0, .1, 0], viola: [2000, 6, 0, .1, 0], cello: [1200, 8, 0, .1, 0], bass: [700, 8, 0, .1, 0] };
export const instOf = s => ({ violin1: 'violin', violin2: 'violin', violin_solo: 'violin', cello_solo: 'cello', double_bass: 'bass' }[s] || s);
const REF = 121;                                       // 满编强奏约等于满刻度
// 单件乐器能做到的极限范围很大，但乐队里实际只用其中一部分（Clark & Luce 量到平均约 11 分贝；范围另按卡拉扬 1963 年《贝五》录音的响度曲线校过）
const SPAN = I => 12 + .3 * (I.db[1] - I.db[0]);
const gainDb = (I, v) => 10 ** ((I.db[1] - SPAN(I) * (1 - clamp((v - .1) / .85, 0, 1.06)) - REF) / 20);

/** 校准表插值：返回 [原始有效值, 音分偏差] */
function cal(kind, m, v) {
  const c = CAL?.[kind]; if (!c) return [.2, 0]; const x = clamp((m - c.lo) / c.step, 0, Math.max(0, c.g.length - 1.0001)), i = Math.floor(x), fx = x - i, y = clamp((v - .1) / .3, 0, 2.9999), j = Math.floor(y), fy = y - j;
  const A = c.g[i], B = c.g[Math.min(c.g.length - 1, i + 1)], q = k => (A[j][k] * (1 - fy) + A[j + 1][k] * fy) * (1 - fx) + (B[j][k] * (1 - fy) + B[j + 1][k] * fy) * fx; return [q(0), q(1)];
}

export class Biquads {
  constructor(I) { this.c = []; const w = f => 2 * Math.PI * Math.min(f, SR * .45) / SR; const add = (b0, b1, b2, a0, a1, a2) => this.c.push([b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0]);
    if (I.hp) { const o = w(I.hp), a = Math.sin(o) / 1.41, c = Math.cos(o); add((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + a, -2 * c, 1 - a); }
    if (I.lp && !I.lpv) { const o = w(I.lp), a = Math.sin(o) / 1.3, c = Math.cos(o); add((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a); }
    for (const [f, q, d] of I.eq || []) { const o = w(f), A = 10 ** (d / 40), a = Math.sin(o) / (2 * q), c = Math.cos(o); add(1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A); }
    this.z = this.c.map(() => [0, 0]); }
  run(x, n) { for (let k = 0; k < this.c.length; k++) { const [b0, b1, b2, a1, a2] = this.c[k]; let [z1, z2] = this.z[k]; for (let i = 0; i < n; i++) { const u = x[i], y = b0 * u + z1; z1 = b1 * u - a1 * y + z2; z2 = b2 * u - a2 * y; x[i] = y; } this.z[k][0] = Math.abs(z1) < 1e-25 ? 0 : z1; this.z[k][1] = Math.abs(z2) < 1e-25 ? 0 : z2; } }
}

// 起音快慢（秒）：长笛靠气流慢慢建立，最软；圆号、长号、大号管长，也比小号慢
const ON = { flute: .026, piccolo: .016, trumpet: .009, trombone: .016, horn: .02, tuba: .026 };
// 弓毛擦弦声、吹奏的气声：相对乐音的强度。跟着每个振动周期一起起伏，起音时最明显
export const HISS = { violin: .02, viola: .02, cello: .018, bass: .016, flute: .05, piccolo: .03, oboe: .006, english_horn: .008, clarinet: .01, bass_clarinet: .012, bassoon: .01, contrabassoon: .012, saxophone: .014, horn: .006, trumpet: .008, trombone: .008, tuba: .008 };
// 一弓（一口气）里的力度走势，单位分贝。同一声部的人一起走这个形状，合奏里才听得出来；每个人再各有深浅。
// 弓根起弓有咬弦的重音，随后弓速、弓压慢慢放掉，换弓前收一下；长音先落后起再收（messa di voce）；连弓的句子整句一个弧线
export const SHAPE = { on: 1, acc: 5, tau: .055, fall: 7.5, tail: 9, swell: 3, wind: 1.5, vox: 1.3 };
const shape = (t, D, v, ac, last, k) => {
  const H = SHAPE, u = clamp(t / D, 0, 1), lg = clamp((D - .7) / .9, 0, 1), q = Math.min(1, D / .25);
  const acc = H.acc * (.75 + .1 * v + (ac ? .4 : 0)) * Math.exp(-Math.max(0, t) / H.tau), fall = H.fall * q * (1 - .55 * lg) * (1 - .1 * v) * u ** .8, sw = lg * H.swell * Math.sin(Math.PI * clamp((u - .15) / .85, 0, 1)) ** 2;
  const w = Math.min(.16, D * .35), tl = last ? H.tail * clamp((t - (D - w)) / w, 0, 1) ** 1.5 : 0;
  return H.on * k * (acc - fall + sw - tl + .35 * H.fall * q * (1 - .55 * lg) * (1 - .1 * v));   // 加回一部分，整体响度大致不变
};
// 连音里两个音之间：[管长（弦长）换过去用的秒数, 音量凹下去的分贝, 凹下去的宽度（秒）]
const SLUR = { Bowed: [.006, 1.5, .012], Reed: [.011, 2.5, .013], Cone: [.012, 2.5, .013], Jet: [.012, 3, .014], Lip: [.02, 3.5, .018], x: [.012, 2, .012] }, d0 = N => N.e - N.t;
const BL = 32, JN = Math.sqrt(3) / Math.sqrt(2 * Math.PI * 5 * 32 / SR / 4);   // 白噪声经两次低通后有效值约为 1
/** 一位乐师（单音乐器或歌手） */
export class Player {
  constructor(section, i, notes, curves, lang) {
    this.kind = instOf(section); this.I = INST[this.kind]; this.sec = section; this.i = i; this.curves = curves; const sd = this.sd = hash(section.length * 131 + section.charCodeAt(0) * 7 + section.charCodeAt(section.length - 1), i) * 1e6 | 0;
    const group = /violin|viola|cello|bass$|choir/.test(section) && !section.includes('solo');
    const gs = k => (hash(sd, k) + hash(sd, k + 40) + hash(sd, k + 80) - 1.5) * 2;   // 近似正态，标准差约 1
    // 合唱队员之间音高离散合计约 10 音分（Ternström 的听音实验：听众最喜欢 0–5，超过 14 就嫌不齐），弦乐组约 6 音分；起音也不会完全同时
    const ch = /choir/.test(section); this.det = gs(1) * (ch ? 7 : group ? 4 : 1.5); this.lag = gs(2) * (group ? .0045 : .003);
    // 先后差：习惯性的早晚 + 缓慢的飘移 + 每个音的偶然误差，合计标准差约 9 毫秒，最多不超过 20 毫秒。
    // 实测弦乐组的弓起音散布在正负 30 毫秒以内（Tahvanainen 等 2015），这里取得更紧，保证听起来是齐的；快的、短的、重的音更齐，慢而轻的音稍松
    const wob = t => { const x = t / 1.7, i = Math.floor(x), f = x - i, q = f * f * (3 - 2 * f); return (hash(sd, i + 5e4) * (1 - q) + hash(sd, i + 50001) * q - .5) * 3; };
    const when = n => { const tight = n.fast || n.short || n.ac ? .7 : n.d > .6 && n.v < .45 ? 1.4 : 1.1, k = n.t * 1000 | 0; return n.t + clamp((this.lag + wob(n.t) * .0045 * (group ? 1 : .5) + (hash(sd, k) + hash(sd, k + 7e6) - 1) * (group ? .014 : .007)) * tight, -.02, .02); };
    this.tone = gs(6); this.beta = gs(7); this.sty = clamp(1 + .3 * gs(8), .4, 1.6); this.lvl = gs(9) * (group ? .018 : 0); this.oF = 0; this.oF1 = 0; this.oV = 0; this.oV1 = 0; this.oB = 0; this.oB1 = 0; this.fl = this.I.voice ? (group ? 5 : 4) : group ? 2.5 : 1.6; this.j1 = 0; this.j2 = 0; this.jr = 0; this.vr = this.I.vib[0] * (.9 + .2 * hash(sd, 3)); this.vd = this.I.vib[1] * (.65 + .7 * hash(sd, 4)); this.vph = hash(sd, 5);
    this.m = this.I.voice ? new Voice(this.I.voice, i + 1, this.I.veq, this.I.tense) : new this.I.model(this.I.p, i * 17 + 3); this.group = group;
    // 单声部化：同一时刻只有一个音
    const L = []; for (const n of notes) { const t = when(n); const p = L[L.length - 1]; if (p && n.t < p.n.t + .012 && n.midi !== p.n.midi && n.art === 'arco') { (this.extra ??= []).push(n); continue; } L.push({ n, t: Math.max(t, 0), e: t + n.d }); }
    const pk = x => x.n.art === 'pizz' || x.n.art === 'snap' || x.n.tech === 'legno' && !x.n.leg && !x.n.trem; this.pl = L.filter(pk); this.L = L.filter(x => !pk(x));
    for (let k = 0; k < this.L.length - 1; k++) { const a = this.L[k], b = this.L[k + 1]; if (a.e > b.t) a.e = b.t; }
    if (this.I.voice) this.text(lang); else if (this.I.model === Bowed) this.bowing();
    this.reset(0);
  }
  /** 弓法：哪些音在同一弓里、上弓还是下弓、在弓的哪一段、长音在哪里换弓 */
  bowing() {
    const L = this.L, S = this.S = []; let dir = -1;
    for (let k = 0; k < L.length; k++) { const x = L[k], n = x.n, p = L[k - 1], nx = L[k + 1];
      if (nx && !n.short && !nx.n.trem && nx.n.t - n.t - n.d < .11) { x.e = nx.t; x.conn = true; }    // 分弓：弓不离弦，直接换向
      const gap = p ? x.t - p.e : 9, same = p && p.n.midi === n.midi;
      if (gap < .03 && n.leg && !same && S.length) { S[S.length - 1].b = x.e; S[S.length - 1].L.push(x); continue; }
      if (gap > .35) { let c = 0; if (n.qm > .01) for (let j = k; j < L.length && L[j].n.m === n.m && j < k + 12; j++) if (j === k || !L[j].n.leg) c++; dir = c % 2 ? -1 : 1; }   // 乐句从头起：让下一个小节的强拍落在下弓
      else if (n.hk && gap < .5) dir = dir;                                                         // 勾弓、连顿弓：停一下，仍往同一方向走
      else if (!(n.leg && same)) dir = -dir;
      if (n.dn) dir = n.dn;                                                                          // 谱上写明，或连着的重音每个都抬弓重下
      if (!n.dn && !n.hk && n.qm < .01 && dir < 0 && gap > .05 && n.v > .6 && n.d > .45) dir = 1;                      // 强拍上的重音抬弓重下
      const st = { a: x.t, b: x.e, dir, conn: gap < .012, L: [x], n }; S.push(st); }
    // 弓只有 65 厘米长：越响用弓越快，长音中途要换弓。乐队里各人错开换，听众听不出断口
    for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.n.trem) continue; const D = s.b - s.a, mx = 5 - 3.4 * s.n.v; if (D < mx * 1.25) continue;
      const c = Math.ceil(D / mx), cut = []; for (let j = 1; j < c; j++) { let t = s.a + D * j / c + (hash(this.sd, i * 13 + j) - .5) * D / c * (this.group ? .8 : .15); const q = s.L.find(x => Math.abs(x.t - t) < .16); if (q) t = q.t; if (t - (cut[cut.length - 1] ?? s.a) > .3 && s.b - t > .3) cut.push(t); }
      const add = []; let a = s.a, dr = s.dir, first = true; for (const t of [...cut, s.b]) { add.push({ ...s, a, b: t, dir: dr, conn: first ? s.conn : true, mid: !first }); a = t; dr = -dr; first = false; } S.splice(i, 1, ...add); i += add.length - 1; }
    S.forEach((s, i) => { const h = q => hash(this.sd, i * 7 + q + 9e5), v = s.n.v, hi = clamp((96 - s.n.midi) / 30, .3, 1); s.nx = S[i + 1]?.conn;
      s.amt = .03 + .27 * h(1) ** 2; s.up = .7 + .75 * h(2); s.st = .12 + .3 * h(3);
      s.bite = ((s.n.ac ? 1 : 0) + (s.n.short ? .45 : 0) + (v > .55 ? .25 : .05) + .55 * h(4) * (.4 + v)) * Math.max(.15, 1 + .75 * (s.n.bt || 0)) * hi * (s.mid ? .3 : 1); s.w = clamp((.2 + .6 * v) * (s.b - s.a) / .65, .08, 1); s.ar = (h(5) - .35) * .3; });
  }
  /** 歌手换音：喉部肌肉带着声带走，像一个有阻尼的弹簧。先向反方向轻轻一让，然后快速过去，略微冲过头再稳住；中间大半程约 70 毫秒（Sundberg 1978；Saitou 等 2002：去掉冲过头和预备动作，听的人就觉得不自然） */
  sing(ft, S, N, t, m) {
    const nx = this.L[this.k + (N === S ? 1 : 0)], con = nx && nx !== S && nx.t - S.e < .05, q = (hash(this.sd, this.k + 9.1e5) - .5), ON = .045 + .02 * q; let tg = Math.log2(ft), h = this.hs2 ||= { x: 0, v: 0 };
    if (S.t0 - t > ON + .03 && this.pm && this.pm.n.midi !== S.n.midi && S.t - this.pm.e < .05) tg += (this.pm.n.midi - S.n.midi) / 12;      // 声母还没唱完，先留在前一个音高上
    else if (con) { const iv = nx.n.midi - S.n.midi, dt = nx.t0 - t; if (iv && dt < ON) tg += iv / 12; else if (iv && dt < ON + .07) tg -= Math.sign(iv) * Math.min(28, 9 + 4 * Math.abs(iv)) * (.5 + q) / 1200; }
    if (!this.f || this.idle > 0 && !this.cur) { if (!this.f) { h.x = tg; h.v = 0; } return this.f || ft; }
    const w = (this.group ? 38 : 35) * (1 + .3 * q) * (1 + .9 * clamp((.32 - S.n.d) / .2, 0, 1)), z = .72 + .18 * hash(this.sd, 77), dt = m / SR; if (!h.x || Math.abs(h.x - Math.log2(this.f)) > .02) h.x = Math.log2(this.f);
    h.v += (w * w * (tg - h.x) - 2 * z * w * h.v) * dt; h.x += h.v * dt; return 2 ** h.x;
  }
  rand() { let s = this.rs ||= (this.sd * 7919 | 1); s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.rs = s; return s / 2147483648 * JN; }
  text(lang) {                                           // 辅音排在拍点之前，元音落在拍点上
    const L = this.L; let last = { v: ['a'] };
    L.forEach((x, k) => { const p = L[k - 1], s = x.n.ly ? syllable(x.n.ly, x.n.syl, lang) : null; x.v = s ? s.v : [last.v[last.v.length - 1]]; if (s) last = s; x.seg = [];
      if (s) { const room = p ? Math.max(.03, (x.t - p.t) * .4) : .3; let len = s.on.reduce((a, c) => a + CLEN[c] * (.85 + .3 * hash(this.sd, k)) || a, 0), sc = Math.min(1, room / (len || 1)), t = x.t - len * sc; x.on = t; for (const c of s.on) if (CLEN[c]) { const d = CLEN[c] * sc; x.seg.push([t, t + d, c]); t += d; } x.co = s.co; } else x.on = x.t; });
    L.forEach((x, k) => { const nx = L[k + 1]; let j = k; while (L[j] && !L[j].co && j > 0 && !L[j].n.ly) j--; const co = L[j]?.co; if (co?.length && (!nx || nx.n.ly)) { const end = nx && nx.on - x.e < .15 ? nx.on : x.e; let len = co.reduce((a, c) => a + (CLEN[c] || 0), 0), sc = Math.min(1, (end - x.t) * .4 / (len || 1)), t = end - len * sc; for (const c of co) if (CLEN[c]) { const d = CLEN[c] * sc; x.seg.push([t, t + d, c]); t += d; } x.e = end; } else if (nx && nx.on - x.e < .12) x.e = nx.on; });
    for (const x of L) { x.t0 = x.t; x.t = Math.min(x.on, x.t); }
  }
  reset(t) { this.k = this.L.findIndex(x => x.e > t); this.si = -1; if (this.S) { this.sp = this.S.findIndex(x => x.b > t); if (this.sp < 0) this.sp = this.S.length; }  if (this.k < 0) this.k = this.L.length; this.env = 0; this.out = 0; this.cur = null; this.f = 0; this.idle = 1e9; this.dr = 0; this.d1 = 0; this.pk = this.pl.findIndex(x => x.t >= t); if (this.pk < 0) this.pk = this.pl.length; this.pv = []; this.ci = {}; this.g = 0; }
  curve(id, t) { const c = this.curves[id]; if (!c?.length) return .5; let i = this.ci[id] || 0; while (i > 0 && c[i][0] > t) i--; while (i + 1 < c.length && c[i + 1][0] <= t) i++; this.ci[id] = i; const a = c[i], b = c[i + 1]; return b && b[0] > a[0] ? a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : a[1]; }
  render(o, s0, n) {                                     // 往 o 里累加 n 个采样；返回是否有声音
    const I = this.I; let any = false; if (!this.tmp || this.tmp.length < n) this.tmp = new Float64Array(n); const x = this.tmp; x.fill(0, 0, n);
    // 拨弦
    while (this.pk < this.pl.length && this.pl[this.pk].t * SR < s0 + n) { const p = this.pl[this.pk++], at = Math.max(0, Math.round(p.t * SR) - s0), lg = p.n.art === 'arco', v = pluckVoice(I.pl, p.n.midi + this.det / 100, p.n.v, this.sd + this.pk, lg); this.pv.forEach(q => { if (q.v.damp) q.v.release(.12); }); this.pv.push({ v, at, g: gainDb(I, p.n.v) * 2.6 * (p.n.art === 'snap' ? 1.6 : lg ? .5 : 1) * (p.n.mute ? .6 : 1) * 10 ** ((p.n.gd || 0) / 20) }); }
    for (const q of this.pv) { const t = new Float64Array(n); q.v.run(t, q.at, n - q.at); for (let i = q.at; i < n; i++) o[i] += t[i] * q.g; q.at = 0; any = true; } this.pv = this.pv.filter(q => !q.v.dead);
    for (let b = 0; b < n; b += BL) {
      const m = Math.min(BL, n - b), t = (s0 + b) / SR;
      while (this.k < this.L.length && this.L[this.k].e <= t) { this.k++; }
      const N = this.L[this.k], on = N && N.t <= t; const prev = this.cur;
      if (on && N !== prev) {
        const nn = N.n, gap = prev ? N.t - prev.e : 9; if (I.voice) this.pm = prev || this.lastN; this.cur = N; this.v0 = this.curve(nn.part, nn.t);
        const same = prev && prev.n.midi === nn.midi, leg = gap < .03 && (nn.leg || I.voice) && !(same && !I.voice);
        N.v0i = prev && gap < .05 ? Math.min(1, .4 + Math.abs(prev.n.midi - nn.midi) / 7) : 0; N.rate = nn.trem ? 10.5 + 3 * hash(this.sd, 7) : 0; N.tk = 0; N.vm = .5 + 1 * hash(this.sd, this.k + 300); N.vl = .03 + .22 * hash(this.sd, this.k + 600); N.vs = .94 + .12 * hash(this.sd, this.k + 900);   // 每个音揉弦的深浅、快慢、开始的早晚都不一样
        { const g3 = q => (hash(this.sd, this.k * 3 + q) + hash(this.sd, this.k * 3 + q + 1e6) - 1) * 2.45, ch = I.voice && this.group; N.dv = g3(1e5) * (this.group ? .026 : .016) + this.lvl; N.dt = g3(2e5) * (ch ? 5 : this.group ? 4.5 : 2.5); N.ds = g3(3e5) * (I.voice ? 8 : this.group ? 9 : 5); N.sw = (hash(this.sd, this.k + 4e5) - .3) * .07; N.sx = .35 + .4 * hash(this.sd, this.k + 5e5); N.at = .7 + .75 * hash(this.sd, this.k + 6e5); N.gl = .6 + 1.3 * hash(this.sd, this.k + 7e5) ** 2; }   // 力度、音准、起音快慢、音中的起伏也各不相同
        if (!leg) { const f = mtof(nn.midi) * 2 ** (this.det / 1200); this.f = I.voice && gap < .3 && this.f ? this.f : f * (I.voice ? 2 ** (-(this.group ? .3 : .6) * hash(this.sd, this.k) / 12) : 1); if (!this.S) { this.m.attack(f, nn.v, (nn.short ? .7 : .4 + .3 * nn.v)); if (I.model === Reed || I.model === Cone) { this.env = .9; this.out = Math.min(this.out, .08); } else if (!I.voice) { this.env = Math.min(this.env, .25); this.out = Math.min(this.out, I.model === Jet ? .05 : .35); } } }
        else if (!I.voice && prev) {                       // 连音：管长或弦长直接换过去，只有弦乐偶尔的大跳换把才听得见滑音
          const iv = Math.abs(nn.midi - prev.n.midi), sl = this.S && iv > 2 && iv < 10 && !nn.fast && d0(N) > .35 && hash(this.sec.length * 31, nn.t * 100 | 0) < .15;
          N.sl = SLUR[I.model.name] || SLUR.x; if (!sl) { const T = N.sl[0] * (this.kind === 'trombone' ? 1.5 : 1) * (1 + .05 * Math.min(iv, 12)) * (.8 + .4 * hash(this.sd, this.k + 8.5e5)); this.m.slur(T); this.snap = true; if (I.model === Cone) this.m.soft = .35; }
          N.sd = N.sl[1] * Math.min(1, .45 + iv / 9) * (.7 + .6 * hash(this.sd, this.k + 8.7e5)) * (nn.fast ? .6 : 1) * (this.kind === 'trombone' ? 1.6 : 1); }
      } else if (!on && prev && t >= prev.e) { this.cur = null; this.lastN = prev; }
      const S = this.cur || this.lastN; if (!S) continue; if (!this.cur) { this.idle += m; if (this.idle > SR * .5) { this.env = 0; this.out = 0; continue; } } else this.idle = 0; any = true;
      const nn = S.n, el = t - (S.t0 ?? S.t); let v = clamp(nn.v + (nn.fast ? 0 : this.curve(nn.part, t) - this.v0) - (nn.ac ? nn.ac * .85 * (1 - Math.exp(-Math.max(0, el - .06) / .22)) : 0), .06, 1.02);   // 重音只在音头，随后回到原来的力度
      { const kd = 2 * Math.PI * 1.2 * m / SR; this.d1 += (this.rand() - this.d1) * kd; this.dr += (this.d1 * (I.voice ? 5 : this.group ? 3.5 : 2.6) - this.dr) * kd; }   // 一秒左右的缓慢飘移，必须平滑：抖得快了听起来像电流声
      v += this.dr * .008 + (S.dv || 0) + (nn.fast ? 0 : this.j2 * .012);
      // 连续长音自然起伏
      const d = S.e - S.t; if (d > .3 && !nn.trem) { const u = clamp(el / d, 0, 1), c = S.sx || .5; v += (.03 + (S.sw || 0)) * Math.sin(Math.PI * (u < c ? .5 * u / c : .5 + .5 * (u - c) / (1 - c))) - .015; }
      if (this.cur && !nn.trem) { let sh = 0; if (this.S) { let j = this.sp; while (j < this.S.length && this.S[j].b <= t) j++; const st = this.S[j]; if (st && st.a <= t) sh = shape(t - st.a, st.b - st.a, nn.v, nn.ac, true, (st.mid ? .25 : .75 + .5 * hash(this.sd, j + 8e5)) * clamp(1 + .3 * (nn.bt || 0), .6, 1.4)); }
        else if (I.voice) {                               // 嗓子没有弓根的重音：每个音慢慢放开再收一点，气口之前才真的收
          const nx = this.L[this.k + 1], end = !nx || nx.t - S.e > .06, D = Math.max(.08, d), u = clamp(el / D, 0, 1); sh = (nn.ac ? 2.5 : .8) * Math.exp(-Math.max(0, el) / .12) - 2.2 * Math.exp(-Math.max(0, el) / .09) + 2.6 * Math.min(1, D / .8) * Math.sin(Math.PI * u ** .8) - (end ? 7 * clamp((el - D + .14) / .14, 0, 1) ** 1.5 : 0);
          const dip = q => 2.6 * Math.exp(-((q / .038) ** 2)); if (prev && S.v0i) sh -= dip(el) * S.v0i; if (!end && nx.n.midi !== nn.midi) sh -= dip(t - nx.t0) * Math.min(1, .4 + Math.abs(nx.n.midi - nn.midi) / 7); }
        else {                                          // 气是连着的：音头略重，之后基本平着送，长音有起伏；连线里的音不各自衰减，整句收尾时才收
          const nx = this.L[this.k + 1], tie = nx && nx.n.leg && nx.t - S.e < .03, k = .8 + .4 * hash(this.sd, this.k + 8e5), D = Math.max(.06, d), u = clamp(el / D, 0, 1), slr = nn.leg && prev, q = Math.min(1, D / .3), lg = clamp((D - .5) / .8, 0, 1), w = Math.min(.12, D * .35);
          sh = k * ((slr ? .8 : 4.5 + 3.5 * (1 - q)) * (.75 + .1 * nn.v + (nn.ac ? .5 : 0)) * Math.max(.2, 1 + .5 * (nn.bt || 0)) * Math.exp(-Math.max(0, el) / .05) - (tie || slr ? 1.2 : 4) * q * (1 - .5 * lg) * (u ** .8 - .35) + (I.model === Cone && !slr ? (I.hi < 60 ? 6.5 : I.hi < 80 ? 4.5 : 0) * Math.exp(-((Math.max(0, el) / .16) ** 2)) : 0) + lg * 2.8 * Math.sin(Math.PI * clamp((u - .1) / .9, 0, 1)) ** 2 - (tie ? 0 : 7 * clamp((el - D + w) / w, 0, 1) ** 1.5)); }
        v = clamp(v + sh * .85 / SPAN(I), .05, 1.08); }
      const [r, ce] = cal(this.kind, nn.midi, v);
      const vd = nn.fast || d < .16 || nn.flag ? 0 : this.vd * (nn.vb ?? 1) * (S.vm ?? 1) * clamp((el - (S.vl ?? .1)) / .28, 0, 1) * (.7 + .5 * v) * (I.voice && nn.v > .7 ? 1.15 : 1); { const kj = 2 * Math.PI * 5 * m / SR; this.j1 += (this.rand() - this.j1) * kj; this.j2 += (this.j1 - this.j2) * kj; this.jr += (this.j2 - this.jr) * kj * .2; }   // 5 赫兹以下的不规则飘动
      this.vph += this.vr * (S.vs ?? 1) * (1 + this.dr * .02 + this.jr * .5) * m / SR; const vb = Math.sin(2 * Math.PI * this.vph);
      // 手指落下先有一点偏，听到后马上修正
      const ft = mtof(nn.midi) * 2 ** ((this.det - ce + (S.dt || 0) + (nn.fast ? 0 : (S.ds || 0) * Math.exp(-Math.max(0, el) / .11))) / 1200); const gl = 1 - Math.exp(-m / SR / (nn.fast ? .006 : I.glide * (S.gl || 1))); if (I.voice) this.f = this.sing(ft, S, N, t, m); else { this.f = this.f && !this.snap ? this.f * (ft / this.f) ** gl : ft; this.snap = false; }
      const f = this.f * 2 ** ((vb * vd + this.dr * .8 + this.j2 * this.fl) / 1200);
      let tgt = this.cur ? 1 : 0; const att = nn.short ? I.att * .45 : I.att * (1.35 - .6 * v) * (S.at || 1) * (nn.sa ?? 1);
      let tc = att * .5;
      if (this.S) {                                      // 右手：弓速、弓压、触弦点随弓的位置和方向变化，再加上手的细微不稳
        while (this.sp < this.S.length && this.S[this.sp].b <= t) this.sp++;
        const st = this.S[this.sp], M = this.m;
        if (st && st.a <= t && this.si !== this.sp) { this.si = this.sp; const fq = mtof(nn.midi) * 2 ** ((this.det - ce) / 1200);
          if (st.conn) { M.attack(fq, v, st.amt, st.dir, .85); this.env = .04; M.hold = .55; } else { M.attack(fq, v, st.amt + .1, st.dir, .25); this.env = st.st; M.hold = .2; this.out = Math.min(this.out, .35); } }
        const kw = 2 * Math.PI * 3 * m / SR, R = 1.29; this.oF1 += (this.rand() - this.oF1) * kw; this.oF += (this.oF1 - this.oF) * kw; this.oV1 += (this.rand() - this.oV1) * kw; this.oV += (this.oV1 - this.oV) * kw; this.oB1 += (this.rand() - this.oB1) * kw; this.oB += (this.oB1 - this.oB) * kw;
        let fk = 1 + .1 * this.tone + .13 * R * this.oF, vk = 1 + .06 * R * this.oV, bk = 1 + .07 * this.beta + .05 * R * this.oB;
        if (st?.k) vk *= st.k;                              // 这一弓手臂实际走了多长（动作那边按臂长和弓长排的）：走得长弓就快，弦振得就大
        if (st && st.a <= t) { const D = st.b - st.a, u = (t - st.a) / D, q = st.dir * st.w * (1 - 2 * u) * this.sty; fk *= 1 + .24 * q; vk *= 1 + .13 * q + st.ar * Math.sin(Math.PI * u) * Math.min(1, D / .4); bk *= 1 - .07 * q;   // 弓根重、弓尖轻：下弓由实到虚，上弓由虚到实
          fk += st.bite * Math.exp(-(t - st.a) / .04); M.hold *= Math.exp(-m / SR / .05); if (st.nx && this.cur && t > st.b - .02) { tgt = 0; tc = .007; M.hold = .55; } else tc = att * .5 * st.up * (st.conn ? .75 : 1); }
        { const cp = nn.tech === 'pont' ? .5 : nn.tech === 'tasto' ? 1.5 : (nn.cp ?? 1) * (nn.sul != null ? 1.06 : 1), kc = 1 - Math.exp(-m / SR / .06); this.cp = (this.cp ?? cp) + (cp - (this.cp ?? cp)) * kc; bk *= this.cp; fk *= clamp(1 + .7 * (1 - this.cp), .6, 1.35); }     // 触弦点：靠指板柔和，靠琴码明亮；靠码要压得实一些
        M.fk = clamp(fk, .45, 3); M.vk = clamp(vk, .5, 1.6); M.bk = clamp(bk, .48, 1.6); this.scr = fk; }
      if (nn.trem && this.cur) { const ph = (t - S.t) * N?.rate || (t - S.t) * 12, k = Math.floor(ph); if (I.model === Bowed) { if (k !== S.tk) { S.tk = k; this.m.dir = -this.m.dir; } tgt = Math.min(1, .35 + 1.4 * Math.sin(Math.PI * (ph - k))); } else tgt = .72 + .28 * Math.sin(2 * Math.PI * (t - S.t) * 22); }
      this.env += (tgt - this.env) * (1 - Math.exp(-m / SR / (tgt ? tc : this.cur && this.S ? tc : I.rel * .45)));
      const o1 = this.cur ? 1 : 0; this.out += (o1 - this.out) * (1 - Math.exp(-m / SR / (o1 ? (I.model === Reed || I.model === Cone ? (nn.short ? .007 : .008 + .012 * (1 - v)) * (S.at || 1) * (nn.sa ?? 1) : nn.short ? .005 : (ON[this.kind] ?? .006) * (1.5 - .8 * v) * (S.at || 1) * (nn.sa ?? 1)) : I.rel)));
      const lev = clamp(v, .05, 1);
      if (I.voice) { let con = null, cx = 0; for (const s of S.seg || []) if (t >= s[0] && t < s[1]) { con = s[2]; cx = (t - s[0]) / (s[1] - s[0]); break; } const vv = S.v || ['a'], dd = S.e - (S.t0 ?? S.t); this.m.run(x, b, m, f, lev, this.env, { a: vv[0], b: vv[1], x: vv[1] ? clamp((el / dd - .62) / .3, 0, 1) : 0 }, con, cx); }
      else this.m.run(x, b, m, f, lev, this.env);
      const hs = HISS[this.kind]; if (hs) { let sd = this.hs || this.sd * 31 | 1, z = this.hz || 0; const a = hs * r * Math.max(this.env, this.S && this.cur ? .35 : 0) * (this.S ? .5 + .5 * this.scr : 1) * (1.5 - .8 * lev) * (1 + 3 * Math.exp(-Math.max(0, el) / .03) * (nn.leg ? .3 : 1)), ir = .6 / (r + 1e-4); for (let i = b; i < b + m; i++) { sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5; const w = sd / 2147483648; z += .3 * (w - z); x[i] += (w - z) * a * (.5 + ir * Math.abs(x[i])) * 2; } this.hs = sd; this.hz = z; }
      const TL = TILT[this.kind]; if (TL) { const db = clamp(TL[1] * (v - .55) - TL[2] * Math.exp(-Math.max(0, el) / TL[3]) * (nn.leg && prev ? .3 : 1) + TL[4] * vb * (vd / (I.vib[1] || 1)) + (nn.mute ? this.S ? -9 : 4 : 0) - (this.S && !this.cur ? 24 * (1 - Math.exp(-Math.max(0, t - S.e) / .07)) : 0), -34, 16), g1 = 10 ** (db / 40), g0 = this.tg ?? g1, dg = (g1 - g0) / m, k = 1 - Math.exp(-2 * Math.PI * TL[0] / SR); let a = this.t1 || 0, c = this.t2 || 0, g = g0;   // 两级搁架滤波
        for (let i = b; i < b + m; i++) { g += dg; a += k * (x[i] - a); const y = a + (x[i] - a) * g; c += k * (y - c); x[i] = c + (y - c) * g; } this.t1 = a; this.t2 = c; this.tg = g1; }
      // 铜管的低通随力度打开：轻奏时号口只辐射低泛音，强奏时激波带来大量高泛音（lp 是弱奏的截止频率，lpv 是强奏的）
      if (I.lpv) { const fc = I.lp * (I.lpv / I.lp) ** clamp((v - .5) / .4, 0, 1), o = 2 * Math.PI * fc / SR, al = Math.sin(o) / 1.3, c = Math.cos(o), a0 = 1 + al, b0 = (1 - c) / 2 / a0, b1 = 2 * b0, a1 = -2 * c / a0, a2 = (1 - al) / a0; let z1 = this.u1 || 0, z2 = this.u2 || 0; for (let i = b; i < b + m; i++) { const u = x[i], y = b0 * u + z1; z1 = b1 * u - a1 * y + z2; z2 = b0 * u - a2 * y; x[i] = y; } this.u1 = z1; this.u2 = z2;
        const h1 = 10 ** (I.br[0] * clamp((v - .6) / .3, 0, 1) * (1 - .7 * Math.exp(-Math.max(0, el) / .035)) / 40), h0 = this.bg ?? h1, dh = (h1 - h0) / m, kb = 1 - Math.exp(-2 * Math.PI * I.br[1] / SR); let p = this.t3 || 0, q = this.t4 || 0, h = h0; for (let i = b; i < b + m; i++) { h += dh; p += kb * (x[i] - p); const y = p + (x[i] - p) * h; q += kb * (y - q); x[i] = q + (y - q) * h; } this.t3 = p; this.t4 = q; this.bg = h1; }   // 实测的平均包络只适用于中等力度，强奏时高频另外补上
      if (nn.mute && I.model === Lip) { const kb = 1 - Math.exp(-2 * Math.PI * (this.kind === 'horn' ? 420 : 700) / SR); let z = this.mz || 0; for (let i = b; i < b + m; i++) { z += kb * (x[i] - z); x[i] -= .72 * z; } this.mz = z; }
      const GD = (nn.gd || 0) - (nn.mute ? this.S ? 3.5 : 7.5 : 0) + (this.S ? 16 * Math.log10(this.cp || 1) : 0); this.gd = (this.gd ?? GD) + (GD - (this.gd ?? 0)) * (1 - Math.exp(-m / SR / .03)); const g1 = 10 ** ((this.gd - (S.sd ? S.sd * Math.exp(-(((el - .004) / S.sl[2]) ** 2)) : 0)) / 20) * gainDb(I, v) / (r + 1e-4) * this.out * (1 + (I.model === Jet || I.model === Cone ? vb * vd * .012 : 0)), g0 = this.g, dg = (g1 - g0) / m; for (let i = 0; i < m; i++) o[b + i] += x[b + i] * (g0 + dg * i); this.g = g1;
    }
    return any;
  }
}
/** 和弦里多出来的音（双音）由同一位乐师的另一条弦负责 */
/** 一位演奏多音乐器的乐师：钢琴、竖琴、打击乐 */
export class PolyPlayer {
  constructor(section, i, notes) { this.kind = section; this.I = INST[section]; this.L = []; notes.forEach((n, k) => { const R = ROLL[section]; if ((n.trem || section === 'ratchet' && n.d > .1) && R) { const c = Math.max(1, Math.round(n.d * R)); for (let j = 0; j < c; j++) this.L.push({ t: n.t + (j + (hash(k, j) - .5) * .25) * n.d / c, midi: n.midi, v: n.v * (.82 + .1 * (j % 2) + .08 * hash(j, k)) * (j ? 1 : 1.05), e: n.t + n.d, roll: true, part: n.part, n, x: j / c }); } else this.L.push({ t: Math.max(0, n.t + (hash(k, 9) - .5) * .006), midi: n.midi, v: n.v, e: n.t + n.d, part: n.part, n }); }); this.L.sort((a, b) => a.t - b.t); this.sect = section; this.curves = null; this.reset(0); }
  reset(t) { this.k = this.L.findIndex(x => x.t >= t); if (this.k < 0) this.k = this.L.length; this.vs = []; this.c = 0; }
  render(o, s0, n) {
    while (this.k < this.L.length && this.L[this.k].t * SR < s0 + n) { const p = this.L[this.k++], at = Math.max(0, Math.round(p.t * SR) - s0); let vv = p.v; if (p.roll && this.curves) { const c = this.curves[p.part]; if (c?.length) vv = clamp(p.v + interp(c, p.t) - interp(c, p.n.t), .05, 1); }
      const v = strike(this.kind, p.midi, vv, this.k * 31 + 7, p.roll), [r] = cal(this.kind, p.midi, vv); if (this.kind === 'timpani' || this.kind === 'piano' || p.roll) for (const q of this.vs) if (q.midi === p.midi) q.v.release(this.kind === 'piano' ? .15 : this.kind === 'timpani' ? 1.1 : 1.6); this.vs.push({ v, at, g: gainDb(this.I, vv) / (r + 1e-5) * (p.roll ? .62 : 1) * 10 ** ((p.n.gd || 0) / 20), midi: p.midi, e: this.kind === 'harp' || /cym|tam|bell|glock|tri|crot|anvil|vibra/.test(this.kind) ? p.e + 1.2 : p.e + (this.kind === 'timpani' ? .25 : 0) }); }
    const t1 = (s0 + n) / SR; if (!this.tmp || this.tmp.length < n) this.tmp = new Float64Array(n); const x = this.tmp;
    for (const q of this.vs) { if (!q.off && q.e < t1) { q.off = true; const k = clamp(Math.round(q.e * SR) - s0, q.at, n); x.fill(0, 0, n); q.v.run(x, q.at, k - q.at); q.v.release(); q.v.run(x, k, n - k); } else { x.fill(0, 0, n); q.v.run(x, q.at, n - q.at); } for (let i = q.at; i < n; i++) o[i] += x[i] * q.g; q.at = 0; }
    const any = this.vs.length > 0;   // 要在清掉响完的声音之前看：很短的一下可能在这一段里就响完了，也得算有声音
    this.vs = this.vs.filter(q => !q.v.dead); if (this.vs.length > 90) this.vs.splice(0, this.vs.length - 90); return any;
  }
}
const interp = (c, t) => { let i = 0; while (i + 1 < c.length && c[i + 1][0] <= t) i++; const a = c[i], b = c[i + 1]; return b && b[0] > a[0] ? a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : a[1]; };

export class SectionSynth {
  constructor(section, notes, curves, { seats = 1, lang, listener, arm } = {}) {
    this.section = section; const kind = instOf(section), poly = POLY.has(kind); this.pl = []; this.bow = /^(violin|viola|cello|bass)$/.test(kind);
    lang ??= detectLang(notes.map(n => n.ly).filter(Boolean)); const by = new Map(); for (const n of notes) for (const w of n.w) (by.get(w) ?? by.set(w, []).get(w)).push(n);
    const W = [...by].sort((a, b) => a[0] - b[0]), sid = section.length * 977 + section.charCodeAt(section.length - 1) * 31, E = W.map(([w]) => ears(seat(section, w), listener)), d0 = E.reduce((a, e) => a + e.d, 0) / (E.length || 1);
    W.forEach(([w, ns], q) => { const e = E[q]; e.lag = 330 + Math.max(-320, Math.min(320, Math.round((e.d - d0) / 343 * SR))); const add = p => this.pl.push({ p, w, S: new Space(seat(section, w), e, sid + w), body: this.bow ? new Body(kind, sid + w) : null });   // 坐得远的人，声音也晚到几毫秒
      const p = poly ? new PolyPlayer(kind, w, ns) : new Player(section, w, ns, curves, lang); p.curves = curves; const A = arm?.[w]; if (A && p.S) for (const s of p.S) { let lo = 0, hi = A.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (A[m][0] < s.a - .003) lo = m + 1; else hi = m; } if (A[lo] && Math.abs(A[lo][0] - s.a) < .004) s.k = A[lo][1]; } add(p); if (p.extra) { const q = new Player(section, w, p.extra, curves, lang); q.det += 1; delete q.extra; add(q); } });
    const K = clusters(W.map(([w]) => { const p = seat(section, w); return { x: p.x, y: p.y + (/^(choir|solo)/.test(section) ? 1.5 : 1.05), z: p.z, rot: p.rot }; })), at = new Map(W.map(([w], q) => [w, [K.of[q], Math.hypot(E[q].l, E[q].r)]])); this.groups = K.C; this.pl.forEach(s => { [s.c, s.a] = at.get(s.w); });
    this.fg = K.C.map(() => new Biquads(INST[kind])); this.fl = new Biquads(INST[kind]); this.fr = new Biquads(INST[kind]); this.pos = 0;
  }
  seek(t) { this.pos = Math.max(0, Math.round(t * SR)); for (const s of this.pl) { s.p.reset(t); s.S.clear(); s.was = 0; } for (const f of this.fg) f.z.forEach(z => z.fill(0)); this.fl.z.forEach(z => z.fill(0)); this.fr.z.forEach(z => z.fill(0)); }
  /** 顺序渲染 n 个采样，返回 [左, 右] */
  render(n) {
    const L = new Float32Array(n), R = new Float32Array(n), x = new Float64Array(n), y = this.bow ? new Float64Array(n) : x; let any = false; const G = this.near ? this.groups.map(() => new Float32Array(n)) : [];
    for (const s of this.pl) { x.fill(0); if (s.p.render(x, this.pos, n)) s.was = 9600; else if (!(s.was > 0)) continue; else s.was -= n; any = true; if (s.body) s.body.run(x, n, y); s.S.run(x, y, n, L, R); if (this.near) { const g = G[s.c], a = s.a; for (let i = 0; i < n; i++) g[i] += x[i] * a; } }
    this.fl.run(L, n); this.fr.run(R, n); this.pos += n; this.silent = !any; G.forEach((g, i) => this.fg[i].run(g, n)); return [L, R, G];
  }
}
