// 曲终以后的安排。画面和掌声共用这一份数据：每位观众什么时候开始鼓掌、每一下手掌合拢的时刻、什么时候起立，都从这里算，所以看到的和听到的是同一下
const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
/** 时间表（秒，乐曲时间）。E 是乐曲总长：最后的和弦在 E-3.5 秒收掉 */
export const plan = E => ({ hold: E - 2.3, clap: E - .5, turn: E + 3.9, bow: E + 6.4, cue: E + 14.2, rise: E + 15.1, back: E + 18.3, bow2: E + 20.6, end: E + 34 });
/** 观众席座位 [x, y, z, 朝向]，和 room.js 摆椅子的次序相同 */
export function seatList({ W = 14, front = 37, floor = -1 } = {}) { const S = []; for (let z = 6.2; z < front - 1.4; z += .98) for (let x = -11.2; x <= 11.21; x += .56) if (Math.abs(x) > .7 && Math.abs(Math.abs(x) - 6.7) > .5) S.push([x, floor, z, 0]); for (let r = 0; r < 2; r++) for (let z = 4; z < front - 6; z += .6) for (const s of [-1, 1]) S.push([s * (W - 1.55 + r * .85), 4.45 + r * .25, z, s * Math.PI / 2]); for (let r = 0; r < 4; r++) for (let x = -11; x <= 11.1; x += .56) S.push([x, 4.45 + r * .3, front - 4.3 + r * .98, 0]); return S; }
/** 每位观众：t0 第一下的时刻，P 两下之间的平均间隔（真人平均约 0.25 秒，Repp 1987），w、ps 快慢的缓慢起伏，g 力气，kind 手型（掌心对掌心、斜着、手指打掌心），st 起立时刻（1e6 表示不站） */
export function crowd(E, S = seatList()) { const T = plan(E); return S.map((s, i) => { const h = k => hash(i + 1, k), g1 = (h(1) + h(2) + h(3) - 1.5) * 1.15;
  let t0 = T.clap + 2.0 + g1 * .85; if (i % 211 === 17) t0 = T.clap + h(4) * .7; if (t0 < T.clap) t0 = T.clap + h(5) * 1.2; if (h(6) > .97) t0 += 2 + h(7) * 3;      // 先有几个人带头，一两秒内全场跟上，少数人慢半拍
  const st = h(8) < .72 ? T.rise + 1.2 + 6.5 * h(9) ** .8 + Math.max(0, s[2] - 12) * .05 : 1e6; return { t0, P: .262 * (1 + (h(10) + h(11) - 1) * .3), w: .25 + .3 * h(12), ps: h(13) * 6.283, g: .5 + .9 * h(14) ** 1.5, kind: Math.floor(h(15) * 3), st }; }); }
/** 鼓掌的相位：整数时两掌合拢。片长只有三十来秒，直接用闭式，画面里的着色器写的是同一条式子 */
export const phase = (c, t) => (t - c.t0) / c.P + .35 * (Math.sin(c.w * (t - c.t0) + c.ps) - Math.sin(c.ps));
/** 某位观众到 t1 为止每一下合掌的时刻 */
export function hits(c, t1) { const o = []; let t = c.t0; for (let k = 0; t < t1; k++) { t = c.t0 + k * c.P; for (let i = 0; i < 5; i++) t -= (phase(c, t) - k) * c.P / (1 + .35 * c.P * c.w * Math.cos(c.w * (t - c.t0) + c.ps)); if (t < t1) o.push(t); } return o; }
