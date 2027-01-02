// 乐手入场：谁先进、从哪扇门进、怎么走到座位、什么时候坐下。只算数据，不依赖三维库，画面、脚步声和检查都用同一份。
// 次序是倒着推出来的：先假设所有人都坐好，看谁不打扰别人就能走出去，这些人最后进；拿掉他们再看下一批。所以里面的座位先坐，外面的后坐，没有人要从坐好的人身上跨过去。
// 首席在大家坐好以后进，然后是独唱和指挥。每个人的出发时刻往后推到一路上不和任何人相撞为止。
import { FP } from './layout.js'; import { hall } from './halls.js';
const SIDE = .34, C = .1, V0 = 1.15, STEP = .6, INF = 1e9, TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** 乐器不用搬、只有人走进来的声部；其余的人把乐器拿在手里 */
export const FIXED = /^(piano|celesta|organ|harpsichord|harp|timpani|bass_drum|snare|triangle|tamtam|glockenspiel|xylophone|tubular_bells|sus_cymbal|tenor_drum|woodblock|castanets|ratchet|cowbell|anvil|crotales|vibraphone|marimba|conductor)$/;
const STAND = s => /^(solo_|choir_|violin_solo|conductor)/.test(s) || FIXED.test(s) && !/^(piano|celesta|organ|harpsichord|harp)$/.test(s) || /^(cymbals|tambourine|whip|sleigh_bells|maracas)$/.test(s);
/** 坐着的人站起来时，身体在座位前面多远（和 players.js 的 standZ 一致） */
const ahead = s => STAND(s) ? 0 : s === 'double_bass' ? .02 : .17;
const statues = () => hall().key === 'vienna' ? [-1, 1].flatMap(s => [0, 2, 4, 6].map(i => [s * 9.31, -17.5 + i * 2.82])) : [];

/** 能走的格子：高度、和固定障碍的距离 */
class Nav {
  constructor(ground, doors) {
    this.x0 = -16.6; this.z0 = -19.5; this.w = 332; this.h = 232; const N = this.N = this.w * this.h, H = this.H = new Float32Array(N).fill(NaN); this.S = new Float32Array(N).fill(9); this.O = null;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const x = this.x0 + (i + .5) * C, z = this.z0 + (j + .5) * C, a = ground.tops(x, z).filter(v => v > -.05 && v < 2.5); if (!a.length) continue; if (a[1] < a[0] + 1.75) continue; H[j * this.w + i] = a[0]; }
    for (const [x, z] of [[0, 0]]) this.each(x, z, .7, (k, a, b) => { if (Math.abs(a) < .56 && Math.abs(b) < .5) H[k] = .206; });
    // 台边、墙、一步跨不上的高台：离开一个肩宽
    const E = [], w0 = this.w + 1; for (let k = 0; k < N; k++) if (H[k] === H[k]) for (const d of [1, -1, this.w, -this.w]) { const v = H[k + d]; if (!(Math.abs(v - H[k]) < .32)) { E.push(k); break; } } for (const k of E) this.disc(this.S, this.X(k), this.Z(k), .16);
    // 台阶面太窄、等于一步跨两级的地方不走
    for (let k = w0; k < N - w0; k++) if (H[k] === H[k]) for (const d of [1, this.w, this.w + 1, this.w - 1]) if (Math.abs(H[k + d] - H[k - d]) > .32) { this.S[k] = -1; break; }
    for (let k = 2 * w0; k < N - 2 * w0; k++) if (H[k] === H[k]) for (const d of [1, this.w, this.w + 1, this.w - 1]) if (Math.abs(H[k + 2 * d] - H[k - 2 * d]) > .38) { this.S[k] = -1; break; }
    this.walls(doors);
  }
  /** 舞台两侧的墙：地面在墙里墙外是连着的，只看高低看不出有墙。只有门洞能过，打开的门扇也要让开 */
  walls(doors) {
    this.gate = new Uint8Array(this.N);      // 门洞里的格子记着是第几扇门：从哪扇门的过道来，就走哪扇门
    const seg = (u, v, a, b, c, d) => { const x = c - a, y = d - b, k = clamp(((u - a) * x + (v - b) * y) / (x * x + y * y), 0, 1); return Math.hypot(u - a - k * x, v - b - k * y); };
    for (const d of doors) { const t = [-d.n[1], d.n[0]], row = doors.map(o => ({ o, u: (o.x - d.x) * t[0] + (o.z - d.z) * t[1], v: (o.x - d.x) * d.n[0] + (o.z - d.z) * d.n[1] })).filter(q => Math.abs(q.v) < .05 && q.o.n[0] * d.n[0] > 0); if (row[0].o !== d) continue;
      for (let k = 0; k < this.N; k++) { if (this.H[k] !== this.H[k]) continue; const x = this.X(k) - d.x, z = this.Z(k) - d.z, u = x * t[0] + z * t[1], v = -(x * d.n[0] + z * d.n[1]); if (v < -.6 || v > 1.6) continue; let s = Math.abs(v) - SIDE;
        for (const { o, u: c } of row) { const a = Math.abs(u - c), h = o.w / 2, m = Math.min(SIDE, h - .17); if (a < h) { s = Math.hypot(h - a, v) - m; if (Math.abs(v) < .2) this.gate[k] = doors.indexOf(o) + 1; } if (a < h + 1) s = Math.min(s, seg(a, v, h, 0, h + .03, h) - m); } if (s < this.S[k]) this.S[k] = s < 0 ? -1 : s; } }
  }
  X(k) { return this.x0 + (k % this.w + .5) * C; } Z(k) { return this.z0 + (Math.floor(k / this.w) + .5) * C; }
  at(x, z) { const i = Math.floor((x - this.x0) / C), j = Math.floor((z - this.z0) / C); return i < 1 || j < 1 || i >= this.w - 1 || j >= this.h - 1 ? -1 : j * this.w + i; }
  each(x, z, r, f) { const a = Math.max(1, Math.floor((x - r - this.x0) / C)), b = Math.min(this.w - 2, Math.ceil((x + r - this.x0) / C)), c = Math.max(1, Math.floor((z - r - this.z0) / C)), d = Math.min(this.h - 2, Math.ceil((z + r - this.z0) / C)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * this.w + i, this.x0 + (i + .5) * C - x, this.z0 + (j + .5) * C - z); }
  /** A 里记离障碍边缘多远；小于 0 就过不去 */
  disc(A, x, z, r) { this.each(x, z, r + .4, (k, a, b) => { const d = Math.hypot(a, b) - r; if (d < A[k]) A[k] = d; }); }
  height(x, z) { const k = this.at(x, z); return k < 0 ? NaN : this.H[k]; }
  /** 从一扇门走到各处要多远（整数，一格直走 10）。soft：实在过不去时允许从坐着的人旁边挤过去 */
  flood(door, soft) { const [x, z] = door.from, me = door.id;
    const D = new Int32Array(this.N).fill(INF), P = new Int32Array(this.N).fill(-1), { S, O, H, w, gate } = this, B = [[]], k0 = this.at(x, z); D[k0] = 0; B[0].push(k0); const NB = [[1, 10], [-1, 10], [w, 10], [-w, 10], [w + 1, 14], [w - 1, 14], [1 - w, 14], [-w - 1, 14]];
    for (let q = 0; q < B.length; q++) { const L = B[q]; if (!L) continue; for (let n = 0; n < L.length; n++) { const k = L[n]; if (D[k] !== q) continue; for (const [d, c] of NB) { const m = k + d, h = H[m]; if (!(Math.abs(h - H[k]) < .32) || S[m] < 0 || gate[m] && gate[m] !== me) continue; const o = O[m]; if (o < 0 && !soft) continue; const e = Math.min(S[m], o), v = q + Math.round(c * (1 + (e < .3 ? (1 - Math.max(0, e) / .3) * 2 : 0) + (o < 0 ? 12 * -o + 3 : 0) + (h !== H[k] ? .3 : 0))); if (v < D[m]) { D[m] = v; P[m] = k; (B[v] ??= []).push(m); } } } B[q] = null; }
    return { D, P };
  }
  /** 直线走过去行不行 */
  see(a, b, m = 0) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / .06); let h = null; for (let i = 0; i <= n; i++) { const k = this.at(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); if (k < 0 || !(this.H[k] === this.H[k]) || Math.min(this.S[k], this.O[k]) < m || h !== null && Math.abs(this.H[k] - h) > .32) return false; h = this.H[k]; } return true; }
}

/** L：[{s, i, p}]（声部、第几位、座位），指挥也在里面；stands：谱架 [x, z]；ground：没有人的地面 */
export async function entrance(L, stands, ground, rest = () => { }) {
  const doors = hall().doors.map((d, i) => ({ ...d, id: i + 1 })), nav = new Nav(ground, doors), A = L.map(({ s, i, p }, n) => { const f = [Math.sin(p.rot), Math.cos(p.rot)], a = ahead(s); return { n, s, i, p, f, a, G: [p.x + f[0] * a, p.z + f[1] * a], fp: s === 'conductor' ? [] : FP[s] || [], sit: !STAND(s), choir: /^choir/.test(s) }; });
  for (const [x, z] of [...stands]) nav.disc(nav.S, x, z, .34); for (const [x, z] of statues()) nav.disc(nav.S, x, z, .5); for (const x of [-.45, 0, .45]) nav.disc(nav.S, x, .52, .3);
  for (const q of A) { if (q.sit) nav.disc(nav.S, q.p.x + q.f[0] * (q.s === 'double_bass' ? -.16 : -.04), q.p.z + q.f[1] * (q.s === 'double_bass' ? -.16 : -.04), .38); for (const [d, r] of q.fp) if (d > .29 && q.s !== 'double_bass') nav.disc(nav.S, q.p.x + q.f[0] * (q.s === 'timpani' ? .62 : d), q.p.z + q.f[1] * (q.s === 'timpani' ? .62 : d), q.s === 'timpani' ? .95 : r + .16); }
  const body = q => { const d = q.sit ? .24 : 0; return [q.p.x + q.f[0] * d, q.p.z + q.f[1] * d, q.sit ? .5 : q.choir ? .38 : .43]; };      // 坐好的人连腿和乐器占的地方
  let left = new Set(A), out = []; const use = q => doors.filter(d => !doors.some(d => d.choir) || !!d.choir === q.choir);
  /** 走到座位跟前：先到旁边一格，再直着站过去 */
  const fetch = (q, F) => { let b = null; nav.each(...q.G, .95, (k, a, c) => { const r = Math.hypot(a, c), v = F.D[k]; if (v >= INF || r > .95) return; let w = v + r * 13; if (b && w >= b.w) return; const x = q.G[0] + a, z = q.G[1] + c, cx = q.p.x - q.f[0] * .05, cz = q.p.z - q.f[1] * .05; if (q.sit) { const u = clamp(((cx - x) * -a + (cz - z) * -c) / Math.max(1e-6, r * r), 0, 1); if (Math.hypot(x - a * u - cx, z - c * u - cz) < Math.min(.2, q.a + .02)) return; } for (const [d, rr] of q.fp) { if (d < .29) continue; if (Math.hypot(q.G[0] - q.p.x - q.f[0] * d, q.G[1] - q.p.z - q.f[1] * d) < rr) { const v = a * q.f[0] + c * q.f[1]; if (q.sit ? Math.abs(v) > .6 * r : v > -.5 * r) return; continue; } const ox = q.p.x + q.f[0] * d, oz = q.p.z + q.f[1] * d, u = clamp(((ox - x) * -a + (oz - z) * -c) / Math.max(1e-6, r * r), 0, 1); if (Math.hypot(x - a * u - ox, z - c * u - oz) < rr - .12) return; }
      let y = nav.H[k]; for (let i = 11; i >= 0; i--) { const h = nav.height(q.G[0] + a * i / 12, q.G[1] + c * i / 12); if (!(Math.abs(h - y) < .32)) return; y = h; } b = { w, k }; }); if (!b) return null; const R = [q.G]; for (let k = b.k; k >= 0; k = F.P[k]) R.push([nav.X(k), nav.Z(k)]); return { c: b.w / 100, R: R.reverse() }; };
  const field = () => { nav.O = new Float32Array(nav.N).fill(9); for (const q of left) nav.disc(nav.O, ...body(q)); };
  const take = async (T, soft) => { const F = new Map(), got = []; for (const q of T) { const o = body(q), sv = []; if (left.has(q) && T.length === 1) { left.delete(q); field(); } q.ways = []; for (const d of use(q)) { if (!F.has(d)) { F.set(d, nav.flood(d, soft)); await rest(.6 * (1 - left.size / A.length)); } const w = fetch(q, F.get(d)); if (w) q.ways.push({ ...w, d, soft }); } if (q.ways.length) got.push(q); } for (const q of got) { left.delete(q); for (const w of q.ways) w.R = tidy(nav, w.R, soft); } return got; };
  field(); const late = [...A.filter(q => q.s === 'conductor'), ...A.filter(q => /^(solo_|violin_solo|cello_solo)/.test(q.s)), ...A.filter(q => q.s === 'violin1' && q.i === 1)];
  for (const q of late) { if ((await take([q])).length || (await take([q], true)).length) { q.last = 1; out.push([q]); } else { left.delete(q); q.ways = []; } }
  let sq = 0; while (left.size) { field(); let g = await take([...left]); if (!g.length) { const F = [...left]; let b = null; for (const q of F) { q.ways = []; } const Q = new Map(); for (const q of F) for (const d of use(q)) { if (!Q.has(d)) Q.set(d, nav.flood(d, true)); const w = fetch(q, Q.get(d)); if (w) { q.ways.push({ ...w, d, soft: true }); if (!b || w.c < b.c) b = { c: w.c, q }; } } if (!b) { for (const q of left) q.ways = []; break; } left.delete(b.q); for (const w of b.q.ways) w.R = tidy(nav, w.R, true); g = [b.q]; sq++; } g.sort((a, b) => Math.min(...a.ways.map(w => w.c)) - Math.min(...b.ways.map(w => w.c))); out.push(g); }
  // —— 排时间 ——
  const order = out.flat().reverse(), done = [], qd = new Map(doors.map(d => [d, .9])), sy = Math.sign; let tAll = 0, tCm = 0, tCond = 0;
  for (const q of order) {
    let min = 0; if (q.last && !tAll) tAll = Math.max(0, ...done.map(o => o.t1)); if (q.last) min = q.s === 'violin1' ? tAll - 2.5 : Math.max(tAll - 1.5, tCm); q.ways.forEach(w => { w.T ??= track(nav, w.R, q); }); await rest(.6 + .4 * done.length / A.length); let best = null;
    for (const w of q.ways.sort((a, b) => Math.max(qd.get(a.d), min) + a.T.dur - Math.max(qd.get(b.d), min) - b.T.dur).slice(0, 2)) { let t = Math.max(qd.get(w.d), min); for (let n = 0; n < 400 && hit(w.T, t, q, done); n++) t += .12; if (!best || t + w.T.dur < best.t + best.w.T.dur) best = { t, w }; }
    Object.assign(q, { t0: best.t, t1: best.t + best.w.T.dur, T: best.w.T, door: best.w.d, soft: best.w.soft }); delete q.ways; qd.set(q.door, Math.max(qd.get(q.door), best.t + .7 / V0)); done.push(q); if (q.s === 'violin1' && q.i === 1) tCm = q.t1 - 1.2; if (q.s === 'conductor') tCond = q.t1;
  }
  const seated = A.filter(q => !q.T); for (const q of seated) q.t0 = q.t1 = -1;
  const cd = A.find(q => q.s === 'conductor'), cm = A.find(q => q.s === 'violin1' && q.i === 1), end = tCond || Math.max(tCm, ...done.map(q => q.t1)), M = { start: 0, one: Math.min(99, ...done.map(o => o.t0 + o.T.tDoor * .5)), all: tAll, cm: cm?.T ? cm.t0 : tAll, cond: cd?.T ? cd.t0 : end, bow: end + .35, turn: end + 2.7, end: end + 5.6 };
  if (cd?.T) cd.bow = M.bow, cd.back = M.turn; for (const q of A) if (/^solo_/.test(q.s) && q.T) q.bow = M.bow + .1;
  const D = doors.map(d => { const q = done.filter(o => o.door === d).map(o => [o.t0, o.t0 + o.T.tDoor + 1.1]).sort((a, b) => a[0] - b[0]), I = []; for (const [a, b] of q) { if (I.length && a < I.at(-1)[1] + 2.5) I.at(-1)[1] = Math.max(I.at(-1)[1], b); else I.push([a, b]); } return t => Math.max(0, ...I.map(([a, b]) => ease((t - a + .4) / .9) * (1 - ease((t - b) / 1.1)))); });
  return { A, M, doors: D, seated: seated.length, squeeze: sq, nav };
}
/** 拉直、抹圆 */
function tidy(nav, R, soft) {
  const m = soft ? -9 : .02, Q = [R[0]]; if (soft) nav = Object.assign(Object.create(nav), { O: new Float32Array(nav.N).fill(9) }); for (let i = 0; i < R.length - 1;) { let j = Math.min(R.length - 1, i + 60); while (j > i + 1 && !nav.see(R[i], R[j], j > R.length - 9 ? -.02 : m)) j--; Q.push(R[j]); i = j; } let P = even(Q, .08); const ok = P => P.every(([x, z], i) => { const k = nav.at(x, z); return i > P.length - 12 || Math.min(nav.S[k], nav.O[k]) > -.03; });
  for (const w of [5, 3, 2]) { let S = P; for (let r = 0; r < 3; r++) S = S.map((p, i) => { const k = Math.min(w, i, S.length - 1 - i); let x = 0, z = 0; for (let j = i - k; j <= i + k; j++) { x += S[j][0]; z += S[j][1]; } return [x / (2 * k + 1), z / (2 * k + 1)]; }); if (soft || ok(S)) return even(S, .08); } return P;
}
function even(P, d) { const o = [P[0]]; let r = d; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = r; while (s < L) { o.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]); s += d; } r = s - L; } o.push(P.at(-1)); return o; }

/** 一个人的全程：身体的位置和朝向、每一步踩在哪里。时间从出发算起 */
function track(nav, R, q) {
  const n = R.length, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); const Z = S[n - 1], ix = s => { s = clamp(s, 0, Z); let l = 0, h = n - 1; while (l < h - 1) { const m = (l + h) >> 1; S[m] <= s ? l = m : h = m; } return [l, (s - S[l]) / Math.max(1e-6, S[l + 1] - S[l])]; }, at = s => { const [i, u] = ix(s); return [R[i][0] + (R[i + 1][0] - R[i][0]) * u, R[i][1] + (R[i + 1][1] - R[i][1]) * u]; };
  const dir = s => { const a = at(s - .22), b = at(s + .22); return Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-4 ? null : Math.atan2(b[0] - a[0], b[1] - a[1]); }, hh = s => nav.height(...at(s)), stair = s => Math.abs(hh(Math.min(Z, s + .4)) - hh(Math.max(0, s - .4))) > .3, edge = s => !stair(s) && Math.abs(hh(Math.min(Z, s + .5)) - hh(Math.max(0, s - .12))) > .08;
  // 速度：楼梯上放慢，到座位前收住
  const T = [0], W = R.map((_, i) => stair(S[i]) ? .5 : edge(S[i]) || edge(S[i] - .35) ? .82 : V0), sm = W.map((_, i) => { let a = 0, c = 0; for (let j = Math.max(0, i - 4); j <= Math.min(n - 1, i + 4); j++) { a += W[j]; c++; } return a / c; }); for (let i = 1; i < n; i++) { const r = Z - S[i], v = Math.min((sm[i] + sm[i - 1]) / 2, Math.sqrt(.09 + 2 * 1.3 * r)); T.push(T[i - 1] + (S[i] - S[i - 1]) / v); }
  const walk = T[n - 1], tm = s => { const [i, u] = ix(s); return T[i] + (T[i + 1] - T[i]) * u; };
  // 踩点：一步约 62 厘米，楼梯一步一级；落脚避开台阶边
  const F = { l: [], r: [] }, side = (x, z, yaw, c, w = .08) => { const k = c === 'l' ? w : -w; return [x + Math.cos(yaw) * k, z - Math.sin(yaw) * k]; }, foot = (s, c) => { let b = null; for (const d of [0, .04, -.04, .08, -.08, .12, -.12, .16]) { const [x, z] = at(s + d), y = dir(s + d) ?? 0, p = side(x, z, y, c), h = [-.07, .03, .1].map(k => nav.height(p[0] + Math.sin(y) * k, p[1] + Math.cos(y) * k)), sp = 3 * Math.max(...h) - Math.min(...h) - 2 * h[1]; if (h.some(v => v !== v)) continue; if (!b || sp < b.sp - .01) b = { sp, x: p[0], z: p[1], y: Math.max(...h), a: y }; if (sp < .01) break; } return b || { x: at(s)[0], z: at(s)[1], y: hh(s) || 0, a: dir(s) ?? 0 }; };
  const K = []; let s = 0, c = q.n % 2 ? 'l' : 'r'; while (s < Z - .05) { let d = stair(s) || stair(s + .3) ? .268 : edge(s) || edge(s + .3) ? .4 : STEP; const o = c === 'l' ? 'r' : 'l', y0 = foot(s, c).y; while (d > .2 && Math.abs(foot(Math.min(Z, s + d), o).y - y0) > .32) d -= .04; s += d; K.push([s - d, c, d]); c = c === 'l' ? 'r' : 'l'; } const y1 = dir(Z - .15) ?? q.p.rot;
  // 最后几步匀开，正好走到
  { let j = K.length - 1; while (j > 0 && j > K.length - 5 && K[j - 1][2] === STEP) j--; if (K[j][2] >= .4 && Z - K[j][0] > .05) { const a = K[j][0], n = Math.max(1, Math.ceil((Z - a) / .63)); let c = K[j][1]; K.length = j + 1; for (let i = 1; i < n; i++) K.push([a + (Z - a) * i / n, c = c === 'l' ? 'r' : 'l', (Z - a) / n]); K[j][2] = (Z - a) / n; } }
  { const o = K.at(-1)[1] === 'l' ? 'r' : 'l'; K.push([Z, o, .4], [Z, o === 'l' ? 'r' : 'l', 0]); } K.forEach(([s, c, w], i) => { const e = i === 0 ? foot(s, c) : foot(s, c), b = K[i - 1], t1 = w ? tm(Math.max(0, s - (b ? Math.min(b[2] || w, w) : w) * .47)) : Math.max(walk - .05, tm(Math.max(0, Z - .188)) + .3), t0 = i < 2 ? -1 : Math.min(t1 - .16, tm(Math.max(0, b[0] - b[2] * .47)) + .05); F[c].push({ ...e, t0, t1: i < 2 ? -.9 : t1 }); });
  // 到了：原地迈小步转过来，再坐下
  const rot = q.s === 'conductor' ? 0 : q.p.rot, dl = wrap(rot - y1), w = q.sit ? .125 : .11, k = Math.max(1, Math.ceil(Math.abs(dl) / .95)), dt = .34, inner = dl > 0 ? 'l' : 'r', outer = inner === 'l' ? 'r' : 'l', steps = [], g = [...q.G], y = nav.height(...g) || q.p.y; let t = F[K.at(-1)[1]].at(-1).t1 + .02; for (let i = 1; i <= k; i++) for (const c of [inner, outer]) { const a = y1 + dl * i / k, p = side(...g, a, c, i === k ? w : .1), f = { x: p[0], z: p[1], y, a: a + (i === k ? (c === 'l' ? 1 : -1) * .16 : 0), t0: t, t1: t + dt - .03 }; F[c].push(f); t += dt * .86; } const turned = t + .05;
  const dur = turned + (q.sit ? 1.75 : .15); let tDoor = 0; for (let i = 0; i < n; i++) if (S[i] < 4.2) tDoor = T[i];
  // 指挥鞠躬以后再转身面对乐队
  const t2 = dur + 2.7, n2 = 4, e2 = t2 + n2 * 2 * dt * .86; if (q.s === 'conductor') for (let i = 1, t = t2; i <= n2; i++) for (const c of ['r', 'l']) { const a = -Math.PI * i / n2, p = side(...g, a, c, i === n2 ? .14 : .1); F[c].push({ x: p[0], z: p[1], y, a: a + (i === n2 ? (c === 'l' ? 1 : -1) * .16 : 0), t0: t, t1: t + dt - .03 }); t += dt * .86; }
  for (const L of [F.l, F.r]) for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if (b.t0 < a.t1 && a.t1 > 0) a.t1 = b.t0 = (a.t1 + b.t0) / 2; }      // 同一只脚：上一步落稳了才抬下一步，不然脚会跳一下
  const pos = t => { if (t >= walk) return [...g]; const u = clamp(t, 0, walk); let l = 0, h = n - 1; while (l < h - 1) { const m = (l + h) >> 1; T[m] <= u ? l = m : h = m; } return at(S[l] + (S[l + 1] - S[l]) * (u - T[l]) / Math.max(1e-6, T[l + 1] - T[l])); }, sAt = t => { const u = clamp(t, 0, walk); let l = 0, h = n - 1; while (l < h - 1) { const m = (l + h) >> 1; T[m] <= u ? l = m : h = m; } return S[l] + (S[l + 1] - S[l]) * (u - T[l]) / Math.max(1e-6, T[l + 1] - T[l]); };
  const smp = []; for (let t = 0; t <= walk + .1; t += .1) smp.push(pos(t));
  return { dur, walk, turned, tDoor, len: Z, F, smp, pos, yaw: t => q.s === 'conductor' && t > t2 ? -Math.PI * ease((t - t2) / (e2 - t2)) : t >= walk ? y1 + dl * ease((t - walk) / (turned - walk)) : dir(Math.min(sAt(t), Z - .15)) ?? y1, y1, dl, R };
}
/** 从 t 出发会不会和已经排好的人相撞 */
function hit(T, t, q, done) {
  const G = T.smp.at(-1), e = t + T.walk; for (const o of done) { const a = Math.max(t, o.t0), L = o.T.smp, oe = o.t0 + o.T.walk, z = Math.max(e, oe); if (a > z) continue; for (let u = a; u <= z; u += .1) { const p = T.smp[Math.min(T.smp.length - 1, Math.round((u - t) * 10))] || G, r = L[Math.min(L.length - 1, Math.round((u - o.t0) * 10))], d = Math.hypot(p[0] - r[0], p[1] - r[1]); if (u < e && u < oe ? d < .56 : d < (o.choir || q.choir ? .36 : .42)) return true; } } return false; }

/** 某一刻的姿态：null 表示还没进场 */
const P = { x: 0, y: 0, z: 0, yaw: 0, l: null, r: null };
export function poseAt(q, t) {
  if (q.wait) return null; const T = q.T; if (!T) return { in: true, done: true, sit: 1 }; const u = t - q.t0; if (u < 0) return null; if (u >= T.dur + (q.sit ? 0 : .7) && !q.bow || q.bow && t > (q.back ? q.back + 2.95 : q.bow + 2.6)) return { in: true, done: true, sit: 1 };
  const [x, z] = T.pos(u), o = { in: true, x, z, yaw: T.yaw(u), move: 1 - ease((u - T.walk) / .5), sit: q.sit ? ease((u - T.turned) / 1.6) : 0, mix: ease((u - T.turned + .1) / .9), air: 1 - ease((u - T.turned + .25) / .35), bow: 0 }; for (const c of ['l', 'r']) { const L = T.F[c]; let i = 0; while (i < L.length - 1 && L[i + 1].t0 <= u) i++; const b = L[i], a = L[i - 1]; if (!a || u >= b.t1) o[c] = { x: b.x, y: b.y, z: b.z, a: b.a, p: 0, k: 0, fy: b.y, ty: b.y }; else { const k = clamp((u - b.t0) / (b.t1 - b.t0), 0, 1), e = ease(k) * .75 + k * .25, up = Math.max(0, b.y - a.y); o[c] = { x: a.x + (b.x - a.x) * e, z: a.z + (b.z - a.z) * e, y: a.y + (b.y - a.y) * ease(up ? k * 2 : k * 1.6 - .6) + (.045 + up * .35) * Math.sin(Math.PI * k), a: a.a + wrap(b.a - a.a) * ease(k), k, fy: a.y, ty: b.y, p: (Math.hypot(b.x - a.x, b.z - a.z) > .3 ? 1 : .35) * (k < .5 ? .55 * Math.sin(Math.PI * Math.min(1, k * 2)) : -.25 * Math.sin(Math.PI * (k - .5) * 2)) }; } }
  if (q.bow) { const b = t - q.bow; o.bow = ease(b / .85) * (1 - ease((b - 1.35) / .95)); if (q.back) { o.mix = ease((t - q.back - 1.9) / 1); o.air = 0; } }
  return o;
}
/** 入场的镜头：先看两边的门和空着的台，再近一点看人走进来、坐下，最后跟着首席和指挥。w 是跟着谁转 */
export function views(E) {
  const V = hall().key === 'vienna', M = E.M, ch = E.A.some(q => q.choir), cm = E.A.find(q => q.s === 'violin1' && q.i === 1 && q.T), cd = E.A.find(q => q.s === 'conductor' && q.T), so = E.A.some(q => /^solo_/.test(q.s)), L = [], add = (t, p0, l0, f0, p1 = p0, l1 = l0, f1 = f0, w) => L.push({ t, p0, l0, f0, p1, l1, f1, w });
  const X = V ? 9.4 : 12.6, wide = [[0, 3.3, V ? 11.5 : 9.5], [0, .9, -6.5], V ? 58 : 66, [0, 2.7, V ? 8.6 : 7.4], [0, 1, -6.8], V ? 58 : 66], door = [[2.6, 2.25, V ? -5.4 : -5.6], [X, 1.15, V ? -7.4 : -9], 46, [3.4, 2.2, V ? -5.6 : -6], [X, 1.15, V ? -7.4 : -9], 42], high = [[-3.5, 8.4, 5.2], [0, .2, -7.2], 54, [2.5, 8.8, 4.4], [0, .2, -7.4], 54], back = [[-2.6, 2.9, -5.4], [1, 1.1, -11.6], 58, [-1.2, 2.8, -5.8], [1.6, 1.1, -11.6], 54], left = [[.6, 1.75, 2.4], [-7.6, .9, -3.2], 46, [-.2, 1.7, 2.3], [-7.2, .9, -3.4], 42], choir = [[-3, 4.3, -7.2], [V ? 5.5 : 7, 1.9, V ? -17.4 : -13.6], 58, [-1.5, 4.2, -7.4], [3.5, 2.1, -16.4], 54];
  // 每一段挑此刻拍得到人走动的机位；人少的曲子也不会对着空墙
  const flip = c => c.map(v => Array.isArray(v) ? [-v[0], v[1], v[2]] : v), all = [door, flip(door), left, flip(left), high, back, ...ch ? [choir, flip(choir)] : []], used = new Map();
  const see = (c, a, b) => { let n = 0; for (const u of [.2, .5, .8]) { const t = a + (b - a) * u, [p0, l0, f, p1, l1] = c, p = p0.map((v, i) => v + (p1[i] - v) * u), l = l0.map((v, i) => v + (l1[i] - v) * u), dx = l[0] - p[0], dz = l[2] - p[2], D = Math.hypot(dx, dz), lim = Math.cos((f * .62 + 6) * Math.PI / 180); for (const q of E.A) { if (!q.T || t < q.t0) continue; const [x, z] = q.T.pos(t - q.t0), ax = x - p[0], az = z - p[2], d = Math.hypot(ax, az), go = t < q.t0 + q.T.dur; if (d > 1.2 && (ax * dx + az * dz) / d / D > lim) n += (go ? 1 : .15) * Math.min(1, 6 / d); } } return n; };
  const z = Math.max(8, M.cm - .4), a0 = Math.min(z * .3, 8.5), n = Math.max(1, Math.round((z - a0) / 6.2)); add(0, ...wide); for (let i = 0, last = wide; i < n; i++) { const a = a0 + (z - a0) * i / n, b = a0 + (z - a0) * (i + 1) / n; let g = wide, w = i === n - 1 && n > 3 ? 1e9 : see(wide, a, b) * .5; if (w < 1e9) for (const c of all) { if (c === last) continue; const v = see(c, a, b) * .5 ** (used.get(c) || 0); if (v > w) { w = v; g = c; } } used.set(g, (used.get(g) || 0) + 1); add(a, ...g); last = g; }
  if (cm) add(z, [2.6, 1.85, 3.6], [-6, 1.1, -2], 40, [1.6, 1.8, 3.6], [-6, 1.1, -2], 38, cm); if (cd) { add(M.cond, [-3.4, 1.95, 4.6], [5, 1.2, -3], 42, [-2.2, 1.9, 4.8], [2, 1.2, 0], 38, cd); if (so) add(M.bow - .5, [.8, 1.7, 7.6], [0, 1.1, 0], 42, [.6, 1.7, 7.2], [0, 1.1, 0], 40); else add(M.bow - .5, [1.5, 1.75, 5.4], [0, 1.25, 0], 36, [1.3, 1.75, 5.2], [0, 1.25, 0], 34); } add(M.turn + .9, [-5.7, V ? 6.6 : 5.6, V ? 12.5 : 9], [0, .6, -6.8], V ? 42 : 50, [-5.2, V ? 6.4 : 5.4, V ? 11.6 : 8.4], [0, .6, -6.8], V ? 41 : 49); L.end = M.end; return L;
}
/** 每一次落脚的时刻和地方，给脚步声用 */
export const steps = E => E.A.filter(q => q.T).flatMap(q => ['l', 'r'].flatMap(c => q.T.F[c].filter(f => f.t1 > 0).map(f => [q.t0 + f.t1, f.x, f.y, f.z, q.t0 + q.T.walk > q.t0 + f.t1 ? 1 : .4])));
