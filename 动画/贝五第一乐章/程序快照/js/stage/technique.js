// 演奏法：弦乐的弦、把位、手指和弓段安排；木管、铜管的真实指法；每根手指该按的键在乐器上的位置
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// ———————— 弦乐左手 ————————
export const OPEN = { violin: [55, 62, 69, 76], viola: [48, 55, 62, 69], cello: [36, 43, 50, 57], double_bass: [28, 33, 38, 43] };
// 手型：每根手指比食指高几个半音（可选值，后面的数是别扭程度）。小提琴一个把位跨纯四度；大提琴一指到四指小三度，伸张时大三度；低音提琴一指到四指只有大二度，三指帮四指
const SHAPE = (k, h) => k === 'cello' ? (h >= 8 ? { 0: [[0, 0]], 1: [[1, 0], [2, .05]], 2: [[3, 0], [4, .2], [2, .1]], 3: [[4, .5]] } : { 0: [[0, 0]], 1: [[1, 0], [2, .35]], 2: [[2, 0], [3, .35]], 3: [[3, 0], [4, .35]] })
  : k === 'double_bass' ? (h >= 8 ? { 0: [[0, 0]], 1: [[1, 0], [2, .1]], 2: [[2, 0], [3, .1]] } : { 0: [[0, 0]], 1: [[1, 0]], 3: [[2, 0]] })
  : { 0: [[0, 0]], 1: [[1, 0], [2, 0]], 2: [[3, 0], [4, .02]], 3: [[5, .05], [4, .25], [6, .3], [7, .8]] };
export const NAT = { violin: [0, 2, 3.6, 5.2], viola: [0, 2, 3.6, 5.2], cello: [0, 1.05, 2.05, 3.05], double_bass: [0, .8, 1.4, 2] };
const memo = new Map();
/** 用动态规划给整首曲子排指法：少换把、少跨弦、同一根手指不连按两个不同的音 */
export function fingerPlan(notes, kind) {
  const key = kind + notes.map(n => n.midi + (n.leg ? 'l' : '') + (n.on * 20 | 0)).join(); if (memo.has(key)) return memo.get(key);
  const op = OPEN[kind], base = kind === 'cello' || kind === 'double_bass' ? 1 : 2, C = notes.map(n => { const o = []; for (let s = 0; s < 4; s++) { const q = n.midi - op[s]; if (q < 0 && !(s === 0 && q > -5)) continue; if (q <= 0) { for (let h = 1; h <= 7; h++) o.push({ s, f: -1, h, q, c: (n.d > .35 ? .5 : .05) + (q < 0 ? .1 : 0) + .02 * h }); continue; } if (q > 26) continue; for (const f of [0, 1, 2, 3]) for (let h = 1; h <= 22; h++) for (const [d, x] of SHAPE(kind, h)[f] || []) if (h + d === q) o.push({ s, f, h, q, c: x + .09 * Math.max(0, h - base - (h === base + 1 ? 1 : 0)) + (h > 8 ? .1 * (h - 8) : 0) + (s < 3 && q > 9 ? .25 * (q - 9) : 0) }); } return o; });
  let prev = C[0].map(a => a.c), back = [null]; for (let i = 1; i < C.length; i++) { const A = C[i - 1], B = C[i], n = notes[i], p = notes[i - 1], gap = Math.max(.03, n.on - p.on), rest = n.on - p.off, bk = [], cur = B.map((b, j) => { let m = 1e9, w = 0; for (let k = 0; k < A.length; k++) { const a = A[k]; let c = prev[k]; if (c >= m) continue; const dh = Math.abs(b.h - a.h), ez = rest > .4 ? .25 : 1; if (dh > 0) c += ez * (dh <= 1 && kind !== 'double_bass' ? .12 : .7 + .1 * dh + (gap < .16 ? .5 : 0) + (n.leg ? .25 : 0)); const ds = Math.abs(b.s - a.s); if (ds) c += ez * (.16 + (ds > 1 ? .5 * (ds - 1) : 0) + (n.leg ? .12 : 0)); if (a.f === b.f && a.f >= 0 && (a.q !== b.q || ds)) c += ez * (ds && a.q === b.q ? .3 : .8); if (c < m) { m = c; w = k; } } bk.push(w); return m + b.c; }); back.push(bk); prev = cur; }
  let j = prev.indexOf(Math.min(...prev)); const R = []; for (let i = C.length - 1; i >= 0; i--) { const b = C[i][j]; R[i] = { st: b.s, fin: b.f, h: b.h, semi: b.q }; j = back[i]?.[j]; } memo.set(key, R); return R;
}
// ———————— 弦乐右手：每一弓用多长、在弓的哪一段 ————————
// 弓速按实测（Schoonderwaldt 2009）：0.2 秒的短音从弱到强约 0.2–1 米/秒，2 秒长音约 30 厘米/秒，4 秒约 15–20 厘米/秒
export function bowPlan(S, kind, L, lo, hi) {
  const N = 60, x = i => lo + (hi - lo) * i / N, st = (hi - lo) * L / N, k = { violin: 1, viola: .95, cello: .85, double_bass: .7 }[kind], F = [.35, .5, .65, .8, .9, 1, 1.12, 1.3, 1.6, 2]; let prev = new Float64Array(N + 1), P = [];
  for (let i = 0; i <= N; i++) prev[i] = S[0].dir > 0 ? x(i) * .6 : (1 - x(i)) * .6;
  S.forEach((s, n) => { const D = s.b - s.a, v = clamp(s.v, .1, 1), g = Math.min((hi - lo) * L * .97, (.13 + .8 * v ** 1.2) * k * Math.min(1, (.2 / D) ** .5) * D) / st, pref = s.sh || D < .3 ? .62 - .28 * v : .5, next = S[n + 1], gap = next ? next.a - s.b : 0; const c1 = new Float64Array(N + 1).fill(1e9), b1 = new Int16Array(N + 1);
    for (let i = 0; i <= N; i++) { if (prev[i] > 1e8) continue; let done = -1; for (const f of F) { const l = Math.max(1, Math.round(g * f)), e = i + s.dir * l; if (l === done || e < 0 || e > N) continue; done = l; const r = Math.log(l / Math.max(g, .7)), c = prev[i] + 1.6 * r * r + 1.1 * ((x(i) + x(e)) / 2 - pref) ** 2 * (D < .3 ? 1.6 : .7); if (c < c1[e]) { c1[e] = c; b1[e] = i; } } }
    P.push({ b1, mv: null }); if (next && gap > .1) { const c2 = new Float64Array(N + 1).fill(1e9), m = new Int16Array(N + 1), q = 1.2 / Math.min(1, gap * 1.2) ** 2; for (let a = 0; a <= N; a++) if (c1[a] < 1e8) for (let b = 0; b <= N; b++) { const d = (b - a) / N, vv = Math.max(0, Math.abs(d) * (hi - lo) * L / gap - .7), c = c1[a] + q * d * d * .5 + 6 * vv * vv; if (c < c2[b]) { c2[b] = c; m[b] = a; } } P[n].mv = m; prev = c2; } else prev = c1; });
  let e = 0; for (let i = 0; i <= N; i++) if (prev[i] < prev[e]) e = i; const R = []; for (let n = S.length - 1; n >= 0; n--) { if (P[n].mv && n < S.length - 1) e = P[n].mv[e]; const a = P[n].b1[e]; R[n] = [x(a), x(e)]; e = a; } return R;
}
// ———————— 管乐指法（Woodwind Fingering Guide 的基本指法表）————————
// 键名：L1–L4、R1–R4 是左右手食指到小指；LT、RT 是拇指。值是该手指所按的键（默认 'o' 是本位键）；h 是半孔
const W = s => { const o = {}; for (const a of s.split(' ').filter(Boolean)) { const [k, v] = a.split('='); if (/^[LR][1-4]+$/.test(k) && k.length > 2) for (const c of k.slice(1)) o[k[0] + c] = v || 'o'; else o[k] = v || 'o'; } return o; };
const table = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, W(v)]));
const FL1 = { 60: 'LT L123 R123 R4=c', 61: 'LT L123 R123 R4=cs', 62: 'LT L123 R123', 63: 'LT L123 R123 R4', 64: 'LT L123 R12 R4', 65: 'LT L123 R1 R4', 66: 'LT L123 R3 R4', 67: 'LT L123 R4', 68: 'LT L123 L4 R4', 69: 'LT L12 R4', 70: 'LT L1 R1 R4', 71: 'LT L1 R4', 72: 'L1 R4', 73: 'R4', 74: 'LT L23 R123', 75: 'LT L23 R123 R4' };
for (let m = 76; m <= 85; m++) FL1[m] = FL1[m - 12]; Object.assign(FL1, { 86: 'LT L23 R4', 87: 'LT L123 L4 R123 R4', 88: 'LT L12 R12 R4', 89: 'LT L13 R1 R4', 90: 'LT L13 R3 R4', 91: 'L123 R4', 92: 'L23 L4 R4', 93: 'LT L2 R1 R4' });
const OB = { 58: 'L123 L4=bb R123 R4=c', 59: 'L123 L4=b R123 R4=c', 60: 'L123 R123 R4=c', 61: 'L123 R123 R4=cs', 62: 'L123 R123', 63: 'L123 R123 R4', 64: 'L123 R12', 65: 'L123 R12 R3=f', 66: 'L123 R1', 67: 'L123', 68: 'L123 L4', 69: 'L12', 70: 'L12 R1', 71: 'L1', 72: 'L1 R1', 73: 'L1=h L23 R123 R4=cs', 74: 'L1=h L23 R123', 75: 'L1=h L23 R123 R4' };
for (let m = 76; m <= 80; m++) OB[m] = 'LT ' + OB[m - 12]; for (let m = 81; m <= 84; m++) OB[m] = OB[m - 12].replace('L12', 'L1=ii L2').replace(/L1( |$)/, 'L1=ii$1'); Object.assign(OB, { 85: 'L23 R12 R4=c', 86: 'L1=h L23 R4=c', 87: 'L1=h L23 L4=b R23' });
const CL = { 52: 'LT L123 L4=e R123', 53: 'LT L123 R123 R4=f', 54: 'LT L123 L4=fs R123', 55: 'LT L123 R123', 56: 'LT L123 R123 R4', 57: 'LT L123 R12', 58: 'LT L123 R1', 59: 'LT L123 R2', 60: 'LT L123', 61: 'LT L123 L4', 62: 'LT L12', 63: 'LT L12 R1=side', 64: 'LT L1', 65: 'LT', 66: 'L1', 67: '', 68: 'L1=gs', 69: 'L1=a', 70: 'LT=r L1=a' };
for (let m = 71; m <= 84; m++) CL[m] = CL[m - 19].replace('LT', 'LT=rt'); Object.assign(CL, { 85: 'LT=rt L23 R12', 86: 'LT=rt L23 R1 R4', 87: 'LT=rt L23 R1 R4', 88: 'LT=rt L23 R4', 89: 'LT=rt L23 L4 R4', 90: 'LT=rt L2 R4', 91: 'LT=rt L2 R12 R4' });
const BN = { 34: 'LT=bb L123 RT=e R123 R4', 35: 'LT=b L123 RT=e R123 R4', 36: 'LT=c L123 RT=e R123 R4', 37: 'LT=c L123 L4=cs RT=e R123 R4', 38: 'LT=d L123 RT=e R123 R4', 39: 'LT=d L123 L4 RT=e R123 R4', 40: 'LT L123 RT=e R123 R4', 41: 'LT L123 R123 R4', 42: 'LT L123 RT=fs R123 R4', 43: 'LT L123 R123', 44: 'LT L123 R123 R4=gs', 45: 'LT L123 R12', 46: 'LT L123 RT=bb R12', 47: 'LT L123 R1', 48: 'LT L123', 49: 'LT=cs L123', 50: 'LT L12', 51: 'LT L13', 52: 'LT L1', 53: 'LT', 54: 'LT L1=h L23 RT=fs R123 R4', 55: 'LT L1=h L23 L4 R123', 56: 'LT L1=h L23 R123 R4=gs', 57: 'L123 R12', 58: 'L123 RT=bb R12', 59: 'L123 R1', 60: 'L123', 61: 'LT=cs L123', 62: 'L12', 63: 'L12 R123', 64: 'L13 L4 R123', 65: 'L13 L4 R12', 66: 'L23 L4 RT=bb R12', 67: 'LT L1=h L23 L4 R1 R4', 68: 'LT L1=h L23 L4 R3', 69: 'LT=a L123 L4 R3', 70: 'LT=a L123 L4 R12 R4' };
const TAB = { flute: [table(FL1), 0], piccolo: [table(FL1), -12], oboe: [table(OB), 0], english_horn: [table(OB), 7], clarinet: [table(CL), 2], bassoon: [table(BN), 0] };
export function fingering(kind, midi) { const [t, tr] = TAB[kind]; let m = midi + tr; while (!t[m] && m > 60) m -= 12; while (!t[m] && m < 60) m += 12; return t[m] || {}; }
// 铜管：由泛音列和活塞（一键降全音、二键降半音、三键降小三度）推出；同一个音取按键最少的
const VAL = [[0, ''], [1, '2'], [2, '1'], [3, '12'], [4, '23'], [5, '13'], [6, '123']];
const brass = (m, P) => { for (const [d, v] of VAL) if (P.includes(m + d)) return v; return ''; };
/** 圆号：F/降 B 双排，记谱 g1 以下用 F 管，升 g1 起拇指换到降 B 管；小号：C 调 */
export function valves(kind, m) { if (kind === 'trumpet') return { v: brass(m, [48, 60, 67, 72, 76, 79, 84, 88]), th: false }; if (kind === 'horn') { const th = m >= 61; return { v: brass(m, th ? [58, 62, 65, 70, 72, 74, 77, 79] : [41, 48, 53, 57, 60, 65]), th }; } return { v: brass(m, [34, 46, 53, 58, 62, 65, 70]), th: false }; }
// 键在乐器上的位置：[离吹口的距离, 绕管角度（0 是正面，π 是背面，正角是局部 +z 一侧）, 管半径]。bassoon 另带关节
export const KEYS = {
  flute: { L1: { o: [.248, 0] }, L2: { o: [.294, 0] }, L3: { o: [.317, 0] }, L4: { o: [.342, -.75] }, LT: { o: [.268, 2.75] }, R1: { o: [.386, 0] }, R2: { o: [.409, 0] }, R3: { o: [.432, 0] }, R4: { o: [.462, .55], cs: [.476, .55], c: [.486, .5] }, RT: { o: [.396, 2.9] }, r: .0098, h: .006 },
  oboe: { L1: { o: [.157, 0], h: [.162, .1], ii: [.157, -.25] }, L2: { o: [.183, 0] }, L3: { o: [.21, 0] }, L4: { o: [.238, -.75], b: [.248, -.8], bb: [.255, -.85] }, LT: { o: [.158, 3.14] }, R1: { o: [.358, 0] }, R2: { o: [.387, 0] }, R3: { o: [.415, 0], f: [.402, .25] }, R4: { o: [.445, .7], cs: [.452, .8], c: [.46, .8] }, RT: { o: [.366, 3.14] }, r: .012, h: .006 },
  clarinet: { L1: { o: [.19, 0], a: [.176, .12], gs: [.182, .3] }, L2: { o: [.222, 0] }, L3: { o: [.254, 0] }, L4: { o: [.286, -.75], e: [.3, -.85], fs: [.308, -.75] }, LT: { o: [.194, 3.14], rt: [.188, 3.14], r: [.18, 3.0] }, R1: { o: [.4, 0], side: [.388, .75] }, R2: { o: [.43, 0] }, R3: { o: [.46, 0] }, R4: { o: [.49, .65], f: [.5, .75] }, RT: { o: [.41, 3.14] }, r: .0145, h: .0065 },
};
KEYS.piccolo = KEYS.flute; KEYS.english_horn = KEYS.oboe;
// 大管：左手在翼管（wing），右手在靴管（boot）
export const BKEYS = { L1: { o: [.235, 0], h: [.23, .12] }, L2: { o: [.2, 0] }, L3: { o: [.165, 0] }, L4: { o: [.135, -.6], cs: [.128, -.4] }, LT: { o: [.205, 2.9], a: [.235, 2.8], cs: [.19, 2.6], d: [.18, 2.8], c: [.172, 2.8], b: [.164, 2.8], bb: [.156, 2.8] }, R1: { o: [.33, .1] }, R2: { o: [.295, .1] }, R3: { o: [.26, .1] }, R4: { o: [.228, .35], gs: [.222, .6], fs: [.222, .2] }, RT: { o: [.3, 3.0], bb: [.315, 3.0], e: [.29, 3.0], fs: [.272, 3.0] } };
