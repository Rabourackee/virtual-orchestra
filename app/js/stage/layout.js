// 舞台座位（米）。指挥在原点，观众在 +z 方向，乐队在 -z 方向；x 为负是观众看到的左边
import { SECTIONS } from '../score/roster.js'; import { hall, BL, inside, mirror } from './halls.js';
const D = Math.PI / 180;
const at = (r, deg, y = 0) => ({ x: r * Math.cos(deg * D), z: -r * Math.sin(deg * D), y });
const face = p => ({ ...p, rot: Math.atan2(-p.x, -p.z) });       // 面朝指挥
function desks(rows, a0, a1) {                                    // 弦乐：两人一谱台，逐排往后
  const o = [];
  rows.forEach((n, k) => { const r = 2.75 + 1.3 * k; for (let i = 0; i < n; i++) { const c = a0 + (a1 - a0) * (i + .5) / n, w = .475 / r / D; const s = a1 < a0 ? 1 : -1; o.push(face(at(r, c + w * s)), face(at(r, c - w * s))); } });
  return o;
}
const arc = (n, r, a0, a1, y) => Array.from({ length: n }, (_, i) => face(at(r, n === 1 ? (a0 + a1) / 2 : a0 + (a1 - a0) * i / (n - 1), y)));
const choir = (rows, a0, a1) => { const o = []; const per = SECTIONS.choir_s.players; return (n, k0) => { const cols = Math.ceil(n / rows.length); rows.forEach(([r, y], k) => { for (let i = 0; i < cols && o.length < n; i++) o.push(face(at(r, a0 + (a1 - a0) * (i + .5 + (k % 2) * .25) / cols, y))); }); return o; }; };
let CUT = [-99, 99];
const R1 = .2, R2 = .4, R3 = .6, R4 = .8;                         // 台阶高度
const SEATS = {
  violin1: desks([1, 1, 2, 2, 2], 181, 141), violin2: desks([1, 1, 2, 2, 1], 138, 98), viola: desks([1, 1, 2, 2], 95, 56), cello: desks([1, 1, 1, 2], 52, 6),
  double_bass: [...arc(4, 9.3, 38, 8, 0), ...arc(4, 10.7, 36, 9, R1)],
  piccolo: arc(1, 8.9, 116, 116, R1), flute: arc(4, 8.9, 110.5, 94, R1), oboe: arc(4, 8.9, 88, 71.5, R1), english_horn: arc(1, 8.9, 66, 66, R1),
  bass_clarinet: arc(1, 10.3, 113.5, 113.5, R2), clarinet: arc(4, 10.3, 108.5, 93.5, R2), bassoon: arc(4, 10.3, 88, 73, R2), contrabassoon: arc(1, 10.3, 67.5, 67.5, R2),
  horn: [...arc(4, 11.8, 132, 115, R3), ...arc(4, 13, 131, 115.5, R4)], trumpet: arc(4, 11.8, 104, 89.5, R3), trombone: arc(3, 12.02, 80.5, 69.5, R3), tuba: arc(1, 11.8, 64.5, 64.5, R3),
  harp: [face(at(9.4, 150)), face(at(9.6, 139))], piano: arc(1, 11.6, 158, 158, 0), celesta: arc(1, 11.6, 143, 143, 0), harpsichord: arc(1, 7.3, 90, 90, 0),
  saxophone: arc(4, 10.3, 62, 50, R2), organ: [{ x: 0, z: -20.6, y: 3.4, rot: 0 }],
  solo_s: [{ x: -2.9, z: .75, y: 0, rot: 0 }], solo_a: [{ x: -1.9, z: 1, y: 0, rot: 0 }], solo_t: [{ x: 1.9, z: 1, y: 0, rot: 0 }], solo_b: [{ x: 2.9, z: .75, y: 0, rot: 0 }],
  violin_solo: [{ x: -1.55, z: .35, y: 0, rot: .35 }], cello_solo: [{ x: 1.7, z: .3, y: 0, rot: -.3 }],
};
SEATS.choir_s = choir([[15.4, 1.3], [16.2, 1.6]], 122, 90.5)(20); SEATS.choir_a = choir([[15.4, 1.3], [16.2, 1.6]], 89.5, 58)(20);
SEATS.choir_t = choir([[17, 1.9], [17.8, 2.2]], 116, 90.5)(16); SEATS.choir_b = choir([[17, 1.9], [17.8, 2.2]], 89.5, 64)(16);
// 打击乐按这首曲子实际用到的来摆：定音鼓在正后方，大声的鼓、镲靠左，清脆的和琴排靠右；后排站不下的排到舞台两侧平地上
const PERC = { snare: [5.6, 0], tenor_drum: [5.2, 0], bass_drum: [6.4, 0], cymbals: [5.2, 0], sus_cymbal: [4.8, 0], timpani: [9, 1], triangle: [4.6, 2], tambourine: [4.6, 2], tamtam: [5.6, 2], woodblock: [4.4, 2], castanets: [4.4, 2], whip: [4.6, 2], ratchet: [4.4, 2], sleigh_bells: [4.6, 2], maracas: [4.4, 2], cowbell: [4.4, 2], anvil: [4.6, 2], crotales: [5, 2], glockenspiel: [5.4, 2], xylophone: [7, 2], tubular_bells: [6, 2], vibraphone: [7.4, 2], marimba: [9.4, 2] };
/** 每件乐器占的地方：圆心从乐手往前移多少、半径 */
export const FP = { piano: [[0, .3], [.9, .72], [2, .7], [2.9, .45]], celesta: [[0, .3], [.55, .55]], harpsichord: [[0, .3], [.8, .45], [1.7, .4]], organ: [[0, .3], [.7, .8]], harp: [[0, .35], [.45, .35]], double_bass: [[0, .36], [.3, .33]], timpani: [[.5, 1]], bass_drum: [[.3, .5]], tamtam: [[.3, .5]], marimba: [[.3, 1.05]], vibraphone: [[.3, .7]], xylophone: [[.3, .55]], tubular_bells: [[0, .3], [.42, .5]], glockenspiel: [[0, .3], [.33, .4]] };
const SIDE = [[11.2, -11], [11.4, -9], [11.4, -7], [11.5, -5], [-11.1, -9.4], [-11.1, -11.8]];   // 后排站不下时，柏林舞台左右两边的平地
export const PERCS = Object.keys(PERC);
const { double_bass: BASS, horn: HORN, trumpet: TPT, trombone: TBN, tuba: TUBA, piano: PNO, celesta: CEL, saxophone: SAX } = SEATS;
/** seats：{声部: 人数}。所有线程用同一份人数调用一次，位置就完全一致 */
export function arrange(seats = {}) {
  const use = PERCS.filter(k => seats[k]), put = (k, c, r, y) => { SEATS[k] = arc(1, r, c, c, y); };
  for (const k of PERCS) put(k, 90, 13.7, R4);
  let l = 94.5; const left = use.filter(k => PERC[k][1] === 0).reverse(); for (const k of left) { const w = PERC[k][0]; put(k, l + w / 2 + .5, 13.7, R4); l += w + .4; }
  let r = 85.5, over = 0, late = []; for (const k of use.filter(k => PERC[k][1] === 2)) { const w = PERC[k][0]; if (r - w > 49.5) { put(k, r - w / 2, 13.7, R4); r -= w + .3; } else { const q = SIDE[over++]; if (q) SEATS[k] = [face({ x: q[0], z: q[1], y: 0 })]; else { late.push(k); SEATS[k] = [face({ x: 11, z: -9, y: 0 })]; } } }
  if (!seats.timpani && use.length) { const all = use.map(k => Math.atan2(-SEATS[k][0].z, SEATS[k][0].x) / D).filter(a => a > 49), mid = (Math.max(...all) + Math.min(...all)) / 2, sh = 88 - mid; if (over === 0 && Math.abs(sh) > 2) for (const k of use) { const a = Math.atan2(-SEATS[k][0].z, SEATS[k][0].x) / D; put(k, a + sh, 13.7, R4); } }
  // 有钢琴时竖琴往里让，免得碰到琴身
  SEATS.harp = seats.piano ? [face(at(9.3, 137)), face(at(9.2, 126.5, R1))] : [face(at(9.4, 150)), face(at(9.6, 139))];
  // 羽管键琴：小编制时放在乐队中间，满编弦乐时中间坐满了，移到左后方
  SEATS.harpsichord = (seats.violin2 || 0) <= 8 && (seats.viola || 0) <= 4 ? arc(1, 7.3, 90, 90, 0) : arc(1, 11.6, seats.piano ? 143 : 158, 158, 0).map((p, i) => i ? p : face(at(seats.piano && seats.celesta ? 9.4 : 11.6, seats.piano ? seats.celesta ? 163 : 143 : 158, 0)));
  if (hall().key === 'vienna') late = narrow(seats, use); else { SEATS.double_bass = BASS; SEATS.horn = HORN; SEATS.trumpet = TPT; SEATS.trombone = TBN; SEATS.tuba = TUBA; SEATS.piano = PNO; SEATS.celesta = CEL; SEATS.saxophone = SAX; SEATS.organ = [face({ x: 13.4, z: -15.6, y: 6.6 })]; }
  // 木管人少时往中间坐：首席总在中间附近
  const W = { flute: [110.5, 94], oboe: [88, 71.5], clarinet: [108.5, 93.5], bassoon: [88, 73] }; for (const k in W) { const n = Math.max(1, Math.min(4, seats[k] || 4)), [a, b] = W[k], s = (a - b) / 3, row = k === 'flute' || k === 'oboe' ? [8.9, R1] : [10.3, R2]; SEATS[k] = a > 100 ? arc(n, row[0], b + s * (n - 1), b, row[1]) : arc(n, row[0], a, a - s * (n - 1), row[1]); }
  for (const k of late) tuck(k, seats, late);
  return SEATS;
}
/** 打击乐种类特别多、固定的空位用完时：在舞台上找一块放得下、地面平、不碰别人的地方，先找乐队两侧，再找最后一层台阶后面 */
function tuck(k, seats, late) {
  const taken = [], spots = (s, p) => (FP[s] || [[0, .3]]).map(([d, r]) => [p.x + Math.sin(p.rot) * d, p.z + Math.cos(p.rot) * d, r]), v = hall().key === 'vienna', W = mirror(BL.stage), choir = Object.keys(seats).some(s => /^choir/.test(s) && seats[s]);
  for (const s in SEATS) if (seats[s] && !late.includes(s)) SEATS[s].slice(0, seats[s]).forEach(p => taken.push(...spots(s, p)));
  let best = null; for (let x = -11.6; x <= 11.6; x += .2) for (let z = -18.6; z <= -3; z += .2) {
    const p = face({ x, z, y: riserY(x, z) }), r = Math.hypot(x, z), a = Math.atan2(-z, x) / D, back = r > 14.75 && a > 50 && a < 133; if (choir && r > 14.5 && a > 51 && a < 129 || r < 8.6) continue;
    const c = spots(k, p), ok = c.every(([cx, cz, cr]) => (v ? Math.abs(cx) + cr < 9.3 && cz - cr > -18.8 : inside(W, cx + Math.sign(cx) * (cr + .3), cz)) && [[0, 0], [cr + .2, 0], [-cr - .2, 0], [0, cr + .2], [0, -cr - .2]].every(([i, j]) => riserY(cx + i, cz + j) === p.y) && taken.every(([tx, tz, tr]) => Math.hypot(cx - tx, cz - tz) > cr + tr + .2)); if (!ok) continue;
    const cost = (back ? 5 : 0) + Math.abs(r - 11); if (!best || cost < best.cost) best = { cost, p };
  }
  late.splice(late.indexOf(k), 1, ''); if (best) SEATS[k] = [best.p]; else console.warn('舞台上放不下', k);
}
/** 合唱台和乐队台阶：[内半径, 外半径, 起角, 止角, 厚, 顶面高]。按这首曲子的编制搭，和真实乐团一样 */
export function risers(choir) { const v = hall().key === 'vienna', a1 = 133, a0 = v ? 50 : 48, o = [[8.15, 14.75, a0, a1, .2, .2], [9.55, 14.75, a0, a1, .2, .4], [11.05, 14.75, a0, a1, .2, .6], [12.4, 14.75, a0, a1, .2, .8], v ? [9.5, 11, 28, 50, .2, .2] : [10.05, 11.6, 1, 43, .2, .2]]; if (choir) o.push([14.95, 18.6, 54, 126, 1.3, 1.3], [15.8, 18.6, 54, 126, .3, 1.6], [16.6, 18.6, 54, 126, .3, 1.9], [17.4, 18.6, 54, 126, .3, 2.2]); return { o, cut: v ? CUT : [-99, 99], choir: v ? 9.5 : 99 }; }
export function riserY(x, z) { const Q = risers(); if (x < Q.cut[0] || x > Q.cut[1]) return 0; const r = Math.hypot(x, z), a = Math.atan2(-z, x) / D; let y = 0; for (const [p, q, a0, a1, , h] of Q.o) if (r >= p && r <= q && a >= a0 && a <= a1) y = Math.max(y, h); return y; }
/** 金色大厅的舞台只有 19 米宽：低音提琴往里收成两排，有钢琴时铜管整体右移，给左后角的钢琴让位 */
function narrow(seats, use) {
  SEATS.double_bass = [...arc(5, 8.75, 47.5, 11, 0), ...arc(3, 10.25, 47, 33, R1)]; SEATS.saxophone = arc(4, 10.3, 63, 54, R2); SEATS.organ = [{ x: 0, z: -20.75, y: 4.75, rot: 0 }];
  const big = seats.piano || (seats.harpsichord && ((seats.violin2 || 0) > 8 || (seats.viola || 0) > 4)), d = big || seats.celesta ? 9.5 : 0, sh = (n, r, a, b, y) => arc(n, r, a - d, b - d, y);
  SEATS.horn = [...sh(4, 11.8, 132, 115, R3), ...sh(4, 13, 131, 115.5, R4)]; SEATS.trumpet = sh(4, 11.8, 104, 89.5, R3); SEATS.trombone = sh(3, 12.02, 80.5, 69.5, R3); SEATS.tuba = sh(1, 11.8, 64.5, 64.5, R3);
  SEATS.piano = [{ x: -8.15, z: -11.9, y: 0, rot: .08 }]; SEATS.celesta = [seats.piano ? { x: 8.35, z: -11.9, y: 0, rot: -.35 } : { x: -8.2, z: -10.4, y: 0, rot: .3 }]; CUT = [d ? -7.25 : -9.5, seats.piano && seats.celesta ? 7.4 : 9.5]; if (SEATS.harpsichord[0].x < -5) SEATS.harpsichord = [{ x: -8.1, z: seats.piano ? -4.6 : -11.4, y: 0, rot: .1 }];
  SEATS.harp = [face(at(9.3, 143)), face(at(9.3, 131, R1))]; if (seats.piano) SEATS.harp = [face(at(9.15, 141.5)), face(at(9.05, 130.5, R1))];
  // 打击乐：后排右边站到墙为止，其余靠右墙往前排，再不够就到左边
  const free = [...(CUT[1] < 9 ? [] : [[8.2, -10.6], [8.4, -12.4]]), [8.5, -8.5], ...(d ? [[-8.4, -13.6]] : [[-8.2, -11.6], [-8.4, -13.4], [-8.4, -7]])], rows = use.filter(k => { const p = SEATS[k][0]; return Math.abs(p.x) + PERC[k][0] / 2 * .235 > 8.7 || p.y === 0; }); rows.slice(0, free.length).forEach((k, i) => { const [x, z] = free[i]; SEATS[k] = [face({ x, z, y: riserY(x, z) })]; }); return rows.slice(free.length);
}
arrange({ timpani: 1 });
export { SEATS };
export const seat = (s, i) => SEATS[s][Math.min(SEATS[s].length - 1, i - 1)];
/** 听众位置（池座第八排左右）听到的左右声道增益和时间差 */
export function ears(p, L = hall().ear) {
  const dx = p.x - L.x, dz = p.z - L.z, d = Math.hypot(dx, dz, p.y + 1 - L.y), az = Math.atan2(dx, -dz); const s = Math.sin(az), g = 1 / (1 + (d - 8) * .045);
  const pan = Math.max(-1, Math.min(1, s * 1.7)), a = (pan + 1) * Math.PI / 4;
  return { l: Math.cos(a) * g, r: Math.sin(a) * g, dl: Math.round(Math.max(0, s) * 26), dr: Math.round(Math.max(0, -s) * 26), d, pre: Math.round((d - 8) / 343 * 48000) };
}
/** 谱架放在哪里：p 是参照的座位，x、y、z、r 是相对它的位置和转角。弦乐两人一架，记在单号那位名下 */
export function standOf(s, i) { const p = seat(s, i), R = (p, x, y, z, r) => ({ p, x, y, z, r });
  const desk = /^(violin1|violin2|viola|cello)$/.test(s); if (desk) { if (i % 2) { const q = seat(s, i + 1), mid = { x: (p.x + q.x) / 2, y: p.y, z: (p.z + q.z) / 2, rot: p.rot + Math.atan2(Math.sin(q.rot - p.rot), Math.cos(q.rot - p.rot)) / 2 }; return R(mid, 0, -.04, s === 'cello' ? 1.12 : .95, Math.PI); } } else if (s === 'double_bass') return R(p, -.42, .12, 1.0, Math.PI); else if (/timpani/.test(s)) return R(p, 0, .1, 1.3, Math.PI); else if (/harpsi/.test(s)) ; else if (/vibra|marimba|crotales/.test(s)) return R(p, .1, .14, 1.12, Math.PI); else if (/tenor_drum|sus_cymbal|woodblock|castanets|whip|ratchet|sleigh|maracas|cowbell|anvil/.test(s)) return R(p, -.52, .06, .7, Math.PI + .55); else if (/snare|cymb|triang|tamb|tamtam|bass_drum/.test(s)) return R(p, -.5, .06, .75, Math.PI + .5); else if (/glock|xylo|tubular/.test(s)) return R(p, .1, .12, 1.0, Math.PI); else if (s === 'harp') return R(p, .55, 0, .75, Math.PI - .5); else if (!/^(solo|choir|piano|celesta|organ|violin_solo)/.test(s)) return R(p, /trombone|tuba|contrab|bassoon/.test(s) ? -.3 : 0, -.05, s === 'trombone' ? .95 : .8, Math.PI);
  return null;
}
