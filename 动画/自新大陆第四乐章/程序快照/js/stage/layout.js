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
  timpani: arc(1, 13.7, 90, 90, R4), bass_drum: arc(1, 13.7, 104, 104, R4), snare: arc(1, 13.7, 110, 110, R4), cymbals: arc(1, 13.7, 98.5, 98.5, R4), triangle: arc(1, 13.7, 81, 81, R4), tambourine: arc(1, 13.7, 77, 77, R4), tamtam: arc(1, 13.7, 71.5, 71.5, R4), glockenspiel: arc(1, 13.7, 66, 66, R4), xylophone: arc(1, 13.7, 60, 60, R4), tubular_bells: arc(1, 13.7, 54.5, 54.5, R4),
  harp: [face(at(9.4, 150)), face(at(9.6, 139))], piano: arc(1, 11.6, 158, 158, 0), celesta: arc(1, 11.6, 143, 143, 0), organ: [{ x: 0, z: -20.6, y: 3.4, rot: 0 }],
  solo_s: [{ x: -2.9, z: .75, y: 0, rot: 0 }], solo_a: [{ x: -1.9, z: 1, y: 0, rot: 0 }], solo_t: [{ x: 1.9, z: 1, y: 0, rot: 0 }], solo_b: [{ x: 2.9, z: .75, y: 0, rot: 0 }],
  violin_solo: [{ x: -1.55, z: .35, y: 0, rot: .35 }], cello_solo: [{ x: 1.7, z: .3, y: 0, rot: -.3 }],
};
SEATS.choir_s = choir([[15.4, 1.3], [16.2, 1.6]], 122, 90.5)(20); SEATS.choir_a = choir([[15.4, 1.3], [16.2, 1.6]], 89.5, 58)(20);
SEATS.choir_t = choir([[17, 1.9], [17.8, 2.2]], 116, 90.5)(16); SEATS.choir_b = choir([[17, 1.9], [17.8, 2.2]], 89.5, 64)(16);
export { SEATS };
export const seat = (s, i) => SEATS[s][Math.min(SEATS[s].length - 1, i - 1)];
/** 听众位置（池座第八排左右）听到的左右声道增益和时间差 */
export function ears(p, L = { x: 0, y: 1.2, z: 9 }) {
  const dx = p.x - L.x, dz = p.z - L.z, d = Math.hypot(dx, dz, p.y + 1 - L.y), az = Math.atan2(dx, -dz); const s = Math.sin(az), g = 1 / (1 + (d - 8) * .045);
  const pan = Math.max(-1, Math.min(1, s * 1.7)), a = (pan + 1) * Math.PI / 4;
  return { l: Math.cos(a) * g, r: Math.sin(a) * g, dl: Math.round(Math.max(0, s) * 26), dr: Math.round(Math.max(0, -s) * 26), d, pre: Math.round((d - 8) / 343 * 48000) };
}
