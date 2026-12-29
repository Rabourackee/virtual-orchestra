// 舞台座位（米）。指挥在原点，观众在 +z 方向，乐队在 -z 方向；x 为负是观众看到的左边
import { SECTIONS } from '../score/roster.js';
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
// 打击乐按这首曲子实际用到的来摆：定音鼓在正后方，大声的鼓、镲靠左，清脆的和琴排靠右；后排站不下的排到舞台右侧平地上
const PERC = { snare: [5.6, 0], tenor_drum: [5.2, 0], bass_drum: [6.4, 0], cymbals: [5.2, 0], sus_cymbal: [4.8, 0], timpani: [9, 1], triangle: [4.6, 2], tambourine: [4.6, 2], tamtam: [5.6, 2], woodblock: [4.4, 2], castanets: [4.4, 2], whip: [4.6, 2], ratchet: [4.4, 2], sleigh_bells: [4.6, 2], maracas: [4.4, 2], cowbell: [4.4, 2], anvil: [4.6, 2], crotales: [5, 2], glockenspiel: [5.4, 2], xylophone: [7, 2], tubular_bells: [6, 2], vibraphone: [7.4, 2], marimba: [9.4, 2] };
export const PERCS = Object.keys(PERC);
/** seats：{声部: 人数}。所有线程用同一份人数调用一次，位置就完全一致 */
export function arrange(seats = {}) {
  const use = PERCS.filter(k => seats[k]), put = (k, c, r, y) => { SEATS[k] = arc(1, r, c, c, y); };
  for (const k of PERCS) put(k, 90, 13.7, R4);
  let l = 94.5; const left = use.filter(k => PERC[k][1] === 0).reverse(); for (const k of left) { const w = PERC[k][0]; put(k, l + w / 2 + .5, 13.7, R4); l += w + .4; }
  let r = 85.5, over = 0; for (const k of use.filter(k => PERC[k][1] === 2)) { const w = PERC[k][0]; if (r - w > 49.5) { put(k, r - w / 2, 13.7, R4); r -= w + .3; } else { put(k, 42 - over - w / 2 * 1.05, 13.2, 0); over += w * 1.05 + .6; } }
  if (!seats.timpani && use.length) { const all = use.map(k => Math.atan2(-SEATS[k][0].z, SEATS[k][0].x) / D).filter(a => a > 49), mid = (Math.max(...all) + Math.min(...all)) / 2, sh = 88 - mid; if (over === 0 && Math.abs(sh) > 2) for (const k of use) { const a = Math.atan2(-SEATS[k][0].z, SEATS[k][0].x) / D; put(k, a + sh, 13.7, R4); } }
  // 有钢琴时竖琴往里让，免得碰到琴身
  SEATS.harp = seats.piano ? [face(at(9.3, 137)), face(at(9.2, 126.5))] : [face(at(9.4, 150)), face(at(9.6, 139))];
  // 羽管键琴：小编制时放在乐队中间，满编弦乐时中间坐满了，移到左后方
  SEATS.harpsichord = (seats.violin2 || 0) <= 8 && (seats.viola || 0) <= 6 ? arc(1, 7.3, 90, 90, 0) : arc(1, 11.6, seats.piano ? 143 : 158, 158, 0).map((p, i) => i ? p : face(at(seats.piano && seats.celesta ? 9.4 : 11.6, seats.piano ? seats.celesta ? 163 : 143 : 158, 0)));
  // 木管人少时往中间坐：首席总在中间附近
  const W = { flute: [110.5, 94], oboe: [88, 71.5], clarinet: [108.5, 93.5], bassoon: [88, 73] }; for (const k in W) { const n = Math.max(1, Math.min(4, seats[k] || 4)), [a, b] = W[k], s = (a - b) / 3, row = k === 'flute' || k === 'oboe' ? [8.9, R1] : [10.3, R2]; SEATS[k] = a > 100 ? arc(n, row[0], b + s * (n - 1), b, row[1]) : arc(n, row[0], a, a - s * (n - 1), row[1]); }
  return SEATS;
}
arrange({ timpani: 1 });
export { SEATS };
export const seat = (s, i) => SEATS[s][Math.min(SEATS[s].length - 1, i - 1)];
/** 听众位置（池座第八排左右）听到的左右声道增益和时间差 */
export function ears(p, L = { x: 0, y: 1.2, z: 9 }) {
  const dx = p.x - L.x, dz = p.z - L.z, d = Math.hypot(dx, dz, p.y + 1 - L.y), az = Math.atan2(dx, -dz); const s = Math.sin(az), g = 1 / (1 + (d - 8) * .045);
  const pan = Math.max(-1, Math.min(1, s * 1.7)), a = (pan + 1) * Math.PI / 4;
  return { l: Math.cos(a) * g, r: Math.sin(a) * g, dl: Math.round(Math.max(0, s) * 26), dr: Math.round(Math.max(0, -s) * 26), d, pre: Math.round((d - 8) / 343 * 48000) };
}
