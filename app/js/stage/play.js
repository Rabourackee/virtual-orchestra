// 按声音程序导出的数据演奏：弦乐、木管、铜管、定音鼓。装到 players.js 的 Player 上
// 坐标：演奏者面朝 +z，+x 是其左手边
import * as T from '../../lib/three.core.js'; import { FIDDLE } from './inst_strings.js'; import { TIMP } from './inst_perc.js'; import { mat } from './geo.js'; import { SAX } from './inst_extra.js'; import { STK } from './perc.js'; import { fingerPlan, bowPlan, fingering, valves, NAT, KEYS, BKEYS } from './technique.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const frame = (x, y) => { x = x.clone().normalize(); const z = x.clone().cross(y).normalize(), yy = z.clone().cross(x); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, yy, z)); };
const find = (a, t, k = 't') => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; a[m][k] <= t ? l = m + 1 : h = m; } return l - 1; };
const NF = ['1', '2', '3', '4'], HK = { piccolo: 'flute', english_horn: 'oboe' };
/** 动作数据：由声音程序里的同一批“乐师”在后台线程算出。音符、弓次、敲击时刻一次给全，弓速等细节一段一段补 */
export const MO = { hz: 125, n: 0, players: {}, data: {}, W: [], id: 0, seg: 0, whole: false,
  load(jobs, dur, n = 4, on, ports) { let fin = 0; this.stop(); const id = ++this.id; this.players = {}; this.data = {}; this.left = 1; this.seg = 0; const w = j => /viol|cello|bass$/.test(j.s) ? 30 : 1, bins = Array.from({ length: Math.min(n, jobs.length) }, () => ({ w: 0, jobs: [] })); for (const j of [...jobs].sort((a, b) => w(b) - w(a))) { const q = bins.reduce((a, b) => b.w < a.w ? b : a); q.w += w(j); q.jobs.push(j); } this.left = bins.length;
    return Promise.all(bins.map(q => new Promise((ok, no) => { const k = new Worker(new URL('../audio/motion.worker.js', import.meta.url), { type: 'module' }); this.W.push(k); k.onerror = e => no(new Error(e.message)); k.onmessage = ({ data: m }) => { if (m.id !== this.id) return; if (m.op === 'rec') { Object.assign(this.players, m.all); this.n = m.n; ok(); on?.(++fin / bins.length); } else if (m.op === 'seg') for (const [p, v] of m.out) this.fill(p, m.i0, v); else if (m.op === 'done') { k.terminate(); this.left--; } }; const pt = ports?.(id) || []; k.postMessage({ op: 'load', id, dur, jobs: q.jobs, ports: pt, ahead: this.whole ? 1e9 : 2 }, pt); }))); },
  of(id) { const n = this.n; return this.data[id] ??= { vel: new Int16Array(n), bet: new Uint8Array(n), cen: new Int8Array(n), frc: new Uint8Array(n), cum: new Float32Array(n + 1), sgn: new Float32Array(n + 1) }; },
  fill(id, i0, v) { const D = this.of(id); for (const k of ['vel', 'bet', 'cen', 'frc']) D[k].set(v[k], i0); for (let i = i0; i < this.n; i++) { D.cum[i + 1] = D.cum[i] + Math.abs(D.vel[i]); D.sgn[i + 1] = D.sgn[i] + D.vel[i]; } },
  /** 播到哪了：每过 20 秒告诉后台往下算一段 */
  at(t) { const s = Math.max(0, Math.floor(t / 20)); if (s !== this.seg) this.from(t); },
  from(t) { this.seg = Math.max(0, Math.floor(t / 20)); for (const w of this.W) w.postMessage({ op: 'from', t }); }, stop() { for (const w of this.W) w.terminate(); this.W = []; } };

export const PLAY = {
  /** 接上声音里这位乐师的数据 */
  hook() {
    const M = MO.players[this.section + this.no]; if (!M) return; this.mo = M; this.lag = 0; this.tab = null; for (const k of ['bp', 'slp', 'ba', 'hand', 'gp', 'nk', 'bow', 'qk']) delete this[k];
    if (M.hits) { this.ht = M.hits.map(h => ({ t: h[0], midi: h[1], v: h[2], roll: !!h[3], e: h[4] })); this.ev = this.ht.map((h, k) => ({ ...h, trem: h.roll, e: Math.max(h.t + .05, h.e), k })); if (this.items.sl && this.items.sr) this.stickPlan(); return; }
    if (M.keys) { this.ev = M.keys.map((x, k) => ({ t: x[0], e: x[1], d: x[1] - x[0], midi: x[2], v: x[3], art: 'arco', k })); this.kind === 'harp' ? this.harpPlan() : this.keyPlan(); return; }
    const ev = [...M.notes.map(x => ({ t: x[0], e: x[1], midi: x[2], v: x[3], leg: !!x[4], short: x[5], ac: x[6], ly: x[7] || undefined, art: 'arco' })), ...M.pizz.map(x => ({ t: x[0], e: x[1], midi: x[2], v: x[3], art: x[4] ? 'legno' : 'pizz' }))].sort((a, b) => a.t - b.t); ev.forEach((e, k) => { e.k = k; e.d = e.e - e.t; }); this.ev = ev;
    if (FIDDLE[this.kind]) {
      const F = fingerPlan(ev.map(e => ({ on: Math.round(e.t * 25) / 25, off: Math.round(e.e * 25) / 25, midi: e.midi, leg: e.leg, d: e.d })), this.kind); ev.forEach((e, i) => { Object.assign(e, F[i]); e.hand = e.h; });
      Object.assign(this, MO.of(this.section + this.no)); const S = M.strokes.map(x => ({ t: x[0], a: x[0], b: x[1], dir: x[2], conn: !!x[3], v: x[4], sh: !!x[5], ac: !!x[6], mid: !!x[7], bs: x[8], hk: !!x[9], trem: x[10] })); for (const e of ev) if (e.art === 'legno') S.push({ t: e.t, a: e.t, b: e.t + .05, dir: 1, v: e.v, sh: true, bs: 'legno', hk: true }); S.sort((a, b) => a.t - b.t);
      if (!S.length) { const z = MO.n / MO.hz + 20; S.push({ t: z, a: z, b: z + 1, dir: 1, v: .4 }); } this.stk = S; for (const [t, z, m] of M.dbl || []) for (let i = find(ev, t + .03); i >= 0 && ev[i].e > t; i--) { const e = ev[i], up = m > e.midi; e.sb = clamp(e.st + (up ? .5 : -.5), .5, 2.5); break; }     // 双音：弓放平，同时碰到两根弦
    }
  },
  at(A, t, k = 1) { const x = clamp(t * MO.hz - .5, 0, A.length - 1.001), i = Math.floor(x); return (A[i] + (A[i + 1] - A[i]) * (x - i)) * k; },
  /** 两个音之间的过渡：在下一个音开始之前 w 秒里走完，音一开始手已经到位 */
  tr(t, f, w = .07, lead = .012) { const a = this.ev, i = find(a, t), c = a[Math.max(0, i)], n = a[i + 1]; if (i < 0) return f(a[0]); if (!n) return f(c); if (typeof w === 'function') w = w(c, n); const W = Math.min(n.t - c.t > .5 ? w * 1.8 : w, (n.t - c.t) * .72); return mix(f(c), f(n), ease((t - (n.t - W - lead)) / W)); },
  /** 某个条件（例如“三指按下”）此刻成立的程度，0–1；手指在音头前 lead 秒落稳 */
  down(t, f, w = .04, lead = .008) {   // 管乐用：先慢慢落下，换音后慢慢抬开
    const a = this.ev, i = find(a, t), c = i < 0 ? a[0] : a[i], n = a[i + 1], F = f(c) ? 1 : 0;
    if (w > .2) { if (i < 0 || !n) return F; const B = f(n) ? 1 : 0; if (F === B) return F; const W = Math.min(w, (n.t - c.t) * .5); return mix(F, B, ease((t - (n.t - W - lead)) / W)); }   // 换拨弦
    if (i < 0) return F * ease((t - c.t + .3) / .25); if (!n) return F; const g = n.t - c.t, Lf = x => clamp(x * .5, .05, .12), up = u => (1 - clamp(u, 0, 1)) ** 3;
    if (F) { if (f(n)) return 1; const nn = a[i + 2]; return up((t - (n.t - .035)) / Lf(nn ? nn.t - n.t : .3)); }
    const pr = a[i - 1], tail = pr && f(pr) ? up((t - (c.t - .035)) / Lf(g)) : 0, W = clamp(g * .45, w, Math.max(w, .12)); return Math.max(tail, f(n) ? ease((t - (n.t - W - lead)) / W) ** 2 : 0);
  },

  /** 弦乐左手用：两根手指交接，一根落下另一根同时离开，手不会被两个音位拉扯 */
  dn0(t, f, w = .04, lead = .008) { const a = this.ev, i = find(a, t), c = i < 0 ? a[0] : a[i], n = a[i + 1]; const A = f(c) ? 1 : 0; if (i < 0 || !n) return A; const B = f(n) ? 1 : 0; if (A === B) { if (A && n.t - c.e > .25) return 1; return A; } const W = Math.min(w, (n.t - c.t) * .5); return mix(A, B, ease((t - (n.t - W - lead)) / W)); },

  // ———— 左手按弦 ————
  leftHand(c, r, loc, dv, g, K, o) {
    const { t } = c, b = this.body, fid = o.fid, i = find(this.ev, t), e = this.ev[Math.max(0, i)], sts = g.strings, nat = NAT[this.kind], shW = (a, b) => .1 + .36 * K.sl * Math.abs(2 ** (-a.h / 12) - 2 ** (-b.h / 12)), h = this.tr(t, e => e.h, shW), hs = this.tr(t, e => e.st, .09), db = this.kind === 'double_bass';
    const on = i >= 0 && t < e.e + .03 && e.fin >= 0, cents = on && e.d > .16 ? this.at(this.cen, t, .5) : 0; this.vibc = cents;
    const str = s => { const a = Math.min(2, Math.max(0, Math.floor(s))), u = s - a; return x => { const p = V().lerpVectors(sts[a][0], sts[a + 1][0], u), q = V().lerpVectors(sts[a][1], sts[a + 1][1], u); return p.lerp(q, x); }; }, fr = semi => 2 ** (-semi / 12), pad = (fid ? .0045 : .006);
    const press = (s, semi, up, dx = 0) => { const p = str(s)(fr(semi)), y = Math.max(g.fb(p.x) + .002, p.y - .0035 * (K.sl > .5 ? 1.6 : 1)); return V(p.x + dx, mix(y, p.y + .001, clamp(up * 200, 0, 1)) + pad + up, p.z); };
    const T1 = [], W = [], dn = []; const vx = e.fin >= 0 ? K.sl * fr(e.semi) * Math.LN2 / 1200 * cents : 0;   // 揉弦：指尖沿弦前后滚动的距离正好等于声音里的音高起伏
    for (let j = 0; j < 4; j++) { const p = this.dn0(t, e => e.fin === j, .05), hov = press(hs, h + nat[j], (fid ? .007 : .011) + (j === 3 ? .002 : 0)); let tg = hov, wt = .25 + p * 3;
      if (p > .001) { const k = this.ev[i + 1], pr = this.ev[i - 1], w = e.fin === j && i >= 0 ? e : pr?.fin === j && !(k?.fin === j && t > (e.t + k.t) / 2) ? pr : k?.fin === j ? k : e, x = w === e && k?.fin === j && k.t - t < .03 ? k : w; const sl = x === e && k ? h - e.h : x === k || x === pr ? h - x.h : 0; if (x === pr) wt = .25; tg = hov.clone().lerp(press(x === pr ? hs : x.st, x.semi + (Math.abs(sl) < .001 ? 0 : sl), 0, x === e ? vx : 0), p); if (e.fin === j && k?.fin === j) { const u = k.h !== e.h ? clamp((h - e.h) / (k.h - e.h), 0, 1) : ease((t - (k.t - .07)) / .06); tg = press(mix(e.st, k.st, u), mix(e.semi, k.semi, u), Math.sin(u * Math.PI) * (e.semi === k.semi && e.st === k.st ? 0 : .004), vx * (1 - u)); } }
      tg.x -= vx * .0; T1.push(loc(tg.x, tg.y, tg.z)); W.push(wt); dn.push(p); }
    this.dn = dn; const xh = str(1.5)(fr(h + .6)), thumbX = fid ? xh.x + (h > 7 ? .02 : -.004) : str(1.5)(fr(h + 1.2)).x, w = (g.wN ?? .012);
    const xT = Math.max(thumbX, fid ? .175 : K.sl * .56), th = fid ? loc(xT, g.fb(xT) - .012, -w * 1.25 - .006) : loc(xT, g.fb(xT) - (db ? .062 : .05), -.004);
    const Fh = fid ? dv(-.12, .72, -.52) : db ? dv(.02, -.3, -.95) : dv(.05, -.34, -.94), Nh = fid ? dv(.05, -.5, -.86) : dv(0, -.95, .3);
    const f = b.fit('l', T1, W, Fh, Nh, o.pole, { ref: [this.iq, this.ip, 60], nat: fid ? [.55, .95] : [.5, .72], th, lim: fid ? .95 : .8, maxAlign: .7, wth: .5 }); this.fL = f; this.tipT = T1; return f;
  },

  // ———— 右手运弓 ————
  /** 弓毛此刻在弓的哪一段（0 弓根，1 弓尖）、离弦多高：由声音里的弓速积分得出 */
  bowAt(t) {
    const S = this.stk, P = this.bp, i = find(S, t), hz = MO.hz, C = x => this.at(this.cum, x + .5 / hz); if (i < 0) { const n = S[0], u = ease((t - (n.a - .5)) / .45); return { s: P[0][0], lift: mix(.05, 0, u) + .012 * (1 - ease((t - n.a + .06) / .05)), k: 0, dir: S[0].dir, on: false }; }
    const c = S[i], n = S[i + 1], gap = n ? n.a - c.b : 9, [s0, s1] = P[i]; let s, lift = 0;
    const re = n && n.dir === c.dir && Math.abs(P[i + 1][0] - s1) > .015;
    if (c.trem) { const z = x => this.at(this.sgn, x + .5 / hz), k = 1 / (hz * 5000 * this.items.bow.geometry.userData.L); s = clamp((s0 + s1) / 2 + clamp((z(Math.min(t, c.b)) - z(c.a)) * k * 1.7, -.07, .07), .05, .95); if (n && t > c.b) s = mix(s, P[i + 1][0], ease((t - c.b) / Math.max(.03, gap))); if (gap > .3 && t > c.b + .05) lift = .03 * ease((t - c.b - .05) / .2) * (n ? ease((n.a - t) / .15) : 1); }
    else if (c.bs === 'legno') { s = (s0 + s1) / 2; const u = clamp((t - c.a) / (n ? Math.max(.08, n.a - c.a) : .5), 0, 1); lift = Math.min(.05, .1 * (n ? n.a - c.a : .5) + .012) * Math.sin(Math.PI * u) ** .8; if (n) s = mix(s, P[i + 1][0], ease(u)); }
    else if (re && gap < .16) { const c0 = C(c.a), d = C(c.b) - c0, u = clamp((t - c.b) / Math.max(.03, gap), 0, 1); s = s0 + (s1 - s0) * (d > 0 ? clamp((C(Math.min(t, c.b)) - c0) / d, 0, 1) : clamp((t - c.a) / (c.b - c.a), 0, 1)); if (n && t > c.b) { s = mix(s1, P[i + 1][0], ease(u)); lift = .014 * Math.sin(Math.PI * u); } }
    else if (gap < .1) { if (c.bs === 'spic' && gap > .025 && t > c.b) lift = Math.min(.007, gap * .09) * Math.sin(Math.PI * clamp((t - c.b) / gap, 0, 1)); const c0 = C(c.a), d = C(n.a) - c0; s = mix(s0, s1, d > 0 ? clamp((C(t) - c0) / d, 0, 1) : clamp((t - c.a) / (n.a - c.a), 0, 1)); }
    else { const c0 = C(c.a), e1 = c.b + Math.min(.1, gap * .5), d = C(c.b) - c0; s = s0 + (s1 - s0) * (d > 0 ? (C(Math.min(t, e1)) - c0) / d : 1); s = clamp(s, Math.min(s0, s1) - .025, Math.max(s0, s1) + .025);
      if (n && t > e1) { const A = e1, B = n.a - .03, u = ease((t - A) / Math.max(.03, B - A)); s = mix(s, P[i + 1][0], u); }
      if (t > c.b + .05) { const rest = gap > 1.6, h = Math.min(.045, .012 + gap * .05) , u1 = ease((t - c.b - .05) / Math.min(.22, gap * .35)), u2 = n ? 1 - ease((t - (n.a - Math.min(.2, gap * .4))) / Math.min(.185, gap * .37)) : 1; lift = h * Math.min(u1, u2) * (gap < .16 ? .35 : 1); } }
    return { s, lift, k: i, dir: c.dir, on: t < c.b + .05, c, n, gap };
  },
  /** 弓面角：每根弦都取两条邻弦之间的正中方向，所以弓只碰到这一根弦 */
  bowAngle(g) { if (this.ba) return this.ba; const p = g.strings.map(s => s[0]), sl = [0, 1, 2].map(i => Math.atan2(p[i + 1].y - p[i].y, p[i + 1].z - p[i].z)); return this.ba = [sl[0] + (sl[0] - sl[1]) * .5, (sl[0] + sl[1]) / 2, (sl[1] + sl[2]) / 2, sl[2] + (sl[2] - sl[1]) * .5]; },
  bowPose(q, g, K, sd, st, s, lift, dist, tilt) {
    const i0 = clamp(Math.floor(st), 0, 2), u = st - i0, S = V().lerpVectors(g.strings[i0][0], g.strings[i0 + 1][0], u), N1 = V().lerpVectors(g.strings[i0][1], g.strings[i0 + 1][1], u), A = this.bowAngle(g), a = mix(A[i0], A[i0 + 1], u), p = S.lerp(N1, dist / K.sl), bu = V(0, Math.cos(a), -Math.sin(a)), bd = V(0, -sd * Math.sin(a), -sd * Math.cos(a)); p.y += .0006; p.addScaledVector(bu, lift);
    const Qb = q.clone().multiply(frame(bd, bu)).multiply(Q().setFromAxisAngle(V(1, 0, 0), tilt * sd)), L = this.items.bow.geometry.userData.L; return { Q: Qb, p, a, L, P: P => p.clone().applyQuaternion(q).add(P).sub(V(s * L, 0, 0).applyQuaternion(Qb)) };
  },
  gripBow(Qb, Pb, s, a, sd, H, o = {}) {
    const bx = (x, y, z) => V(x, y, z).applyQuaternion(Qb).add(Pb), bv = (x, y, z) => V(x, y, z).applyQuaternion(Qb), wr = clamp(s - .45, -.45, .5), tip = clamp((s - .55) / .4, 0, 1);
    const Tg = [bx(.03, .0165 * H, .0085), bx(.004, .0105 * H, .0115), bx(-.018, .0105 * H, .0115), bx(-.041, .0275 * H + .012 * tip, .001)], th = bx(-.004, .0125 * H, -.0085);
    if (o.ix) Tg[0].lerp(o.ix[0], o.ix[1]);   // 拨弦：弓握在手心，食指伸出去拨
    const F = sd > 0 ? bv(.30 - wr * .75, -.5, .78) : bv(.2 - wr * .6, -.42, .88), N = sd > 0 ? bv(.18, -.84, -.5) : bv(.14, -.87, -.46);
    this.fR = this.body.fit('r', Tg, [1.2, 1.4, 1.2, .7], F, N, sd > 0 ? V(-1, -.95 + a * -.7, -.12) : V(-1, .05 + a, -.2), { ref: o.ref, probe: o.probe, again: o.again, key: this.kind + 'R', nat: [.35, .8], th, lim: .95, maxAlign: .5 });
  },
  probeBow(q, p, g, K, sd) {     // 先试这位乐手的手臂能把弓拉到多远，再安排全曲的弓段
    const H = { violin: 1, viola: 1.1, cello: 1.2, double_bass: 1.35 }[this.kind]; const oks = []; let hi = .96, lo = .03; for (const st of [0, 1, 2, 3]) { let ok = .4; for (let s = .4; s <= .961; s += .03) { const B = this.bowPose(q, g, K, sd, st, s, 0, K.sl * .09, 0); this.body.put('clavicle_r', 'spine_03'); this.body.put('upperarm_r', 'clavicle_r'); this.gripBow(B.Q, B.P(p), s, B.a, sd, H, { probe: true }); if (this.body.missLR.r < .006) ok = s; else break; } hi = Math.min(hi, ok); oks.push(ok); }
    this.hiS = hi; this.oks = oks; this.bp = bowPlan(this.stk, this.kind, this.items.bow.geometry.userData.L, lo + .02, Math.max(.5, hi - .07));
  },
  /** 从姿势 A 转到 B：转过去的方向一旦选定就不再改，B 自己在动时也不会中途换边 */
  turn(k, A, B, w, dt) { const o = (this.qk ??= {})[k], b = B.clone(); if (o && dt < .5 ? o.dot(b) < 0 : A.dot(b) < 0) b.set(-b.x, -b.y, -b.z, -b.w); this.qk[k] = b; const d = clamp(A.dot(b), -1, 1), h = Math.acos(d), s = Math.sin(h); if (s < 1e-4) return w > .5 ? b.clone() : A; const x = Math.sin((1 - w) * h) / s, y = Math.sin(w * h) / s; return Q().set(A.x * x + b.x * y, A.y * x + b.y * y, A.z * x + b.z * y, A.w * x + b.w * y).normalize(); },
  bowHand(c, r, loc, dv, q, p, g, K, sd, o = {}) {
    const { t } = c, b = this.body, H = { violin: 1, viola: 1.1, cello: 1.2, double_bass: 1.35 }[this.kind]; if (!this.bp) { this.probeBow(o.q || q, o.p || p, g, K, sd); b.put('clavicle_r', 'spine_03'); b.put('upperarm_r', 'clavicle_r'); }
    const e = this.ev[Math.max(0, find(this.ev, t))], pz = this.down(t, e => e.art === 'pizz', .34, .05), B0 = this.bowAt(t), st = this.tr(t, e => e.sb ?? e.st, (a, b) => .06 + .04 * Math.abs(a.st - b.st), .014), len = 2 ** (-Math.max(0, this.tr(t, e => e.semi, .06)) / 12), be = this.at(this.bet, t) / 1500, dist = this.sm('ds', clamp((be > .03 ? be : .085) * K.sl * len, .012 * K.sl / .328, K.sl * .2), c.dt, 10), fo = this.at(this.frc, t) / 80, v = this.sm('vv', e.v, c.dt, 8), tilt = clamp(.5 - .5 * v - .1 * ((fo || 1) - 1), .02, .5);
    let s = Math.max(.03, B0.s - (pz > .01 ? this.dsl || 0 : 0)); const B = this.bowPose(q, g, K, sd, st, s, B0.lift, dist, tilt * r); this.bow = { s, st, dist, lift: B0.lift, tilt, on: B0.on, dir: B0.dir };
    const hip = sd > 0 ? V(-.2, mix(.7, .95, this.sv), mix(.24, .3, this.sv)) : V(-.36, mix(.68, .9, this.sv), mix(.3, .34, this.sv)), Qr = sd > 0 ? frame(V(.3, .55, .78), V(-.3, .7, -.5)) : frame(V(.12, -.5, .85), V(0, .85, .5)), w = ease(r); if (!this.stand) hip.add(V(-.05, 0, .2).multiplyScalar(Math.sin(this.sv * Math.PI))); let ix = null, Qb = this.turn('bq', Qr, B.Q, w, c.dt), Pb = hip.lerp(B.P(p), w);
    if (pz > .01) { const j = find(this.ev, t), a = this.ev[j], n = this.ev[j + 1], pk = a?.art === 'pizz' ? Math.exp(-(t - a.t) * 9) : 0, pre = n?.art === 'pizz' ? ease(1 - (n.t - t) / .12) : 0, S = g.strings[Math.round(st)], sp = S[0].clone().lerp(S[1], .3), pc = loc(sp.x, sp.y + .004 + pk * .022 + (1 - pre) * (1 - pk) * .012, sp.z + sd * pk * .02), Q2 = q.clone().multiply(frame(V(.05, .6, -sd * .75), V(0, .75, sd * .6))), P2 = pc.clone().sub(V(.03, -.03 * H, .045).applyQuaternion(Q2)); Qb.slerp(Q2, pz); Pb.lerp(P2, pz);
      ix = [pc, pz]; }
    const D0 = b.D.clavicle_r.clone(), U0 = b.P.upperarm_r.clone(); this.gripBow(Qb, Pb, s, B.a, sd, H, { probe: true });
    for (let k = 0; k < 5 && w > .98 && pz < .01 && b.missLR.r > .0015; k++) { const sl = b.missLR.r * 1.15 / B.L; s = Math.max(.03, s - sl); Pb = this.bowPose(q, g, K, sd, st, s, B0.lift, dist, tilt * r).P(p); b.D.clavicle_r.copy(D0); b.P.upperarm_r.copy(U0); this.gripBow(Qb, Pb, s, B.a, sd, H, { probe: true }); }   // 手臂伸直了还差一点，弓就少拉一点，手不离弓、弓不离弦
    if (pz <= .01) this.dsl = B0.s - s; if (ix) { b.D.clavicle_r.copy(D0); b.P.upperarm_r.copy(U0); } this.gripBow(Qb, Pb, s, B.a, sd, H, { ref: [Qb, Pb, 26], ix, again: !ix }); if (pz > .5) this.bow.on = false; this.bow.s = s; this.place('bow', Qb, Pb); if (w < .98) this.items.bow.position.addScaledVector(b.miss, -(1 - w));   // 拉弦时弓永远在弦上
  },
  do_fiddle(c) {
    const { N, dt, t } = c, b = this.body, K = FIDDLE[this.kind], g = this.items.inst.geometry.userData, r = this.sm('rd', N.ready, dt, 5), gz = this.gaze(c), en = c.e; if (!this.mo) return;
    const B = this.bp ? this.bowAt(t) : { s: .4 }, sw = this.sm('bw', (B.s - .4) * r, dt, 9);   // 运弓时躯干很轻地跟着右臂
    this.base(c, { lean: .05 + en * .05, twist: mix(0, .04, r) + sw * -.09 + Math.sin(t * .9 + this.seed * 6) * .03 * en, yaw: mix(-.12 * (1 - gz), .42 - gz * .14, r), pitch: mix(.18, .16, r), roll: mix(0, -.2, r), side: .03 * r, shL: r * .22, inhale: this.inhale(N) }); this.legs(this.stand ? { w: .13 } : { z: .36, zr: .3 });
    const am = b.meta.len.upperarm + b.meta.len.lowerarm, sh = clamp((.5 - am) / .1, 0, 1), dir = V(.78 - sh * .16, -.05, .62 + sh * .14), top = V(-.52, 1, .05), Qp = frame(dir, top), chin = b.point('head', b.meta.mouth.clone().add(V(.012, -.066, -.022)), V()), Pp = chin.sub(V(g.x0 + .045 * K.L / .355, -K.h + .018, -.034).applyQuaternion(Qp));
    const Qr = frame(V(.12, .97, -.1), V(.25, .1, 1)), knee = b.P.calf_l, Pr = (this.stand ? V(.24, .98, .16) : V(knee.x + .03, knee.y + .07, knee.z - .1).lerp(V(.2, .93, .32), this.sv).add(V(.04, 0, .26).multiplyScalar(this.stand ? 0 : Math.sin(this.sv * Math.PI)))).sub(V(g.x0, -K.h - .03, 0).applyQuaternion(Qr));
    const w = ease(r), q = Qp.clone().slerp(Qr, 1 - w), p = Pr.lerp(Pp, w); p.y += Math.sin(w * Math.PI) * .03; this.place('inst', q, p); const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv = (x, y, z) => V(x, y, z).applyQuaternion(q); this.iq = q; this.ip = p;
    this.leftHand(c, w, loc, dv, g, K, { fid: true, pole: V(.7, -.8, -.2).lerp(V(.25, -1, .1), ease((w - .2) / .6)) }); this.bowHand(c, r, loc, dv, q, p, g, K, 1, { q: Qp, p: Pp });
  },
  do_cello(c) {
    const { N, dt, t } = c, b = this.body, K = FIDDLE[this.kind], g = this.items.inst.geometry.userData, db = this.kind === 'double_bass', r = this.sm('rd', N.ready, dt, 5), gz = this.gaze(c), en = c.e; if (!this.mo) return; const DB = this.dbo ??= [.02, .24, 0, -.07, (b.meta.len.upperarm + b.meta.len.lowerarm) < .455 || this.no === 4 ? .4 : .28], h = this.tr(t, e => e.h, .3), reach = clamp((h - 6) / 14, 0, 1), B = this.bp ? this.bowAt(t) : { s: .4 }, sw = this.sm('bw', (B.s - .4) * r, dt, 8);
    this.base(c, { sit: db, dp: db ? V(...DB.slice(0, 3)) : V(0, 0, 0), side: db ? DB[3] * r : 0, lean: (db ? DB[4] : .08) + en * .05 + reach * .16, twist: -sw * .12 + Math.sin(t * .8 + this.seed * 6) * .03 * en, yaw: mix(-.05, -.12, gz), pitch: .12 + .1 * (1 - gz), roll: -.05 }); if (db) { const y = b.meta.R.foot_l.P.y, k = ease(this.sv * 1.6), z = b.meta.R.foot_l.P.z + .02; b.leg('l', V(mix(.2, .125, k), y + .16 * (1 - k), mix(.26, z, k)), V(mix(.5, .12, k), .1 * (1 - k), 1), mix(.3, .15, k)); b.leg('r', V(mix(-.22, -.125, k), y, mix(.22, z, k)), V(mix(-.4, -.12, k), 0, 1), mix(-.35, -.15, k)); } else this.legs({ w: .27, z: .3, yl: .4 });
    const sv = this.sv, pin = db ? V(.13, .006, .45).lerp(V(.24, .006, .42), sv) : V(.03, .006, .66).lerp(V(.3, .006, .56), sv).add(V(0, .12 * (this.walkP?.air || 0), 0)), dir = db ? V(.10, .955, -.27).lerp(V(.06, 1, -.08), sv) : V(.11, .87, -.47).lerp(V(.02, 1, -.12), sv), q = frame(dir, db ? V(-.38, .25, .9) : V(-.06, .4, .9).lerp(V(-.35, .1, .9), sv)), p = pin.clone().sub(V(g.pin.x, g.pin.y, 0).applyQuaternion(q)); this.place('inst', q, p); const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv = (x, y, z) => V(x, y, z).applyQuaternion(q); this.iq = q; this.ip = p;
    this.leftHand(c, 1, loc, dv, g, K, { fid: false, pole: V(1, db ? .5 : .12, .1) }); this.bowHand(c, r, loc, dv, q, p, g, K, -1);
  },

  // ———— 木管 ————
  /** 十根手指各自该在哪个键上、按下还是抬起 */
  keyT(t, kind, K, X, hv = .009) {       // X(f, x, a, h)：把键位换成演奏者坐标
    const F = e => (e.fg ??= fingering(kind, e.midi)), out = {}; this.kd = {}; const i = Math.max(0, find(this.ev, t)), e = this.ev[i], n = this.ev[i + 1];
    for (const f of ['L1', 'L2', 'L3', 'L4', 'LT', 'R1', 'R2', 'R3', 'R4', 'RT']) { const v = K[f], p = this.down(t, e => F(e)[f], .035, .006), pos = k => { const q = v[k] || v.o; return q; }, cur = F(e)[f], nx = n && F(n)[f], u = cur && nx && cur !== nx ? ease((t - (n.t - .04)) / .034) : cur ? 0 : 1, A = pos(cur || nx || 'o'), B = pos(nx || cur || 'o'), up = f === 'RT' ? 0 : (1 - p) * (f[1] === 'T' ? .006 : hv) + (cur && nx && cur !== nx ? Math.sin(u * Math.PI) * .004 : 0); out[f] = X(f, mix(A[0], B[0], u), mix(A[1], B[1], u), up); this.kd[f] = f === 'RT' && !F(e).RT ? 0 : p; }
    return out;
  },
  twoHands(k, o) { const b = this.body, ref = [this.items.inst.quaternion.clone(), this.items.inst.position.clone(), 30], T1 = c => NF.map(i => k[c + i]), W = c => NF.map(i => .8 + (this.kd[c + i] || 0)); this.keyTg = k; this.fL = b.fit('l', T1('L'), W('L'), o.lF, o.lN, o.lP, { ref, key: (o.key || HK[this.kind] || this.kind) + 'L', nat: o.nat || [.5, .7], th: k.LT, lim: 1, maxAlign: .7 }); this.fR = b.fit('r', T1('R'), W('R'), o.rF, o.rN, o.rP, { ref, key: (o.key || HK[this.kind] || this.kind) + 'R', nat: o.nat || [.5, .7], th: k.RT, lim: 1, maxAlign: .7 }); },
  polar(K, loc) { return (f, x, a, up) => { const r = K.r + (f[1] === 'T' ? .004 : K.h) + .0055 + up; return loc(x, Math.cos(a) * r, Math.sin(a) * r); }; },
  do_flute(c) {
    const { N, dt, t } = c, b = this.body, r = this.sm('rd', N.ready, dt, 5), en = c.e; this.base(c, { lean: .04 + en * .05, twist: -.1 * r + Math.sin(t * .9 + this.seed * 5) * .05 * en, yaw: .16 * r, pitch: .08, roll: -.09 * r, inhale: this.inhale(N), shR: .1 * r }); this.legs({ z: .34 });
    const M = b.point('head', b.meta.mouth, V()), Q1 = frame(V(-.955, -.17, .22), V(-.1, 1, .12)), P1 = M.clone().add(V(0, -.0145, .004)), Q2 = frame(V(-.72, .1, .6), V(0, 1, 0)), P2 = V(.17, .72 + .24 * this.sv, .22 + .1 * this.sv), w = r, q = Q2.slerp(Q1, w), p = P2.lerp(P1, w); this.place('inst', q, p); this.lips(N, .12);
    const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv = (x, y, z) => V(x, y, z).applyQuaternion(q), K = KEYS[this.kind];
    this.twoHands(this.keyT(t, this.kind, K, this.polar(K, loc)), { lF: dv(.25, .62, .72), lN: dv(.1, -.72, .68), lP: V(.5, -1, .1), rF: dv(-.1, .5, -.85), rN: dv(.05, -.85, -.5), rP: V(-.8, -1, -.1) });
  },
  do_pipe(c) {
    const { N, dt, t } = c, b = this.body, cl = this.kind === 'clarinet', r = this.sm('rd', N.ready, dt, 5), en = c.e, wag = Math.sin(t * .8 + this.seed * 5) * .05 * en; this.base(c, { lean: .05 + en * .05, twist: wag, yaw: -wag * .5, pitch: .1, inhale: this.inhale(N) }); this.legs({ z: .36 });
    const M = b.point('head', b.meta.mouth, V()), a = (cl ? .96 : this.kind === 'english_horn' ? 1.02 : .8) - en * .1 + Math.sin(t * 1.1 + this.seed * 3) * .03 * en, dir = V(wag, -Math.sin(a), Math.cos(a)), Q1 = frame(dir, V(0, Math.cos(a), Math.sin(a))), P1 = M.clone().addScaledVector(dir, -.008), Q2 = frame(V(-.12, -.62, .7), V(0, .7, .7)), P2 = V(.06, .98 + .2 * this.sv, .2 + .08 * this.sv), w = ease(r), q = Q2.slerp(Q1, w), p = P2.lerp(P1, w); this.place('inst', q, p); this.lips(N, .1);
    const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv = (x, y, z) => V(x, y, z).applyQuaternion(q), K = KEYS[this.kind];
    this.twoHands(this.keyT(t, this.kind, K, this.polar(K, loc)), { lF: dv(-.3, .35, .9), lN: dv(0, -.92, .4), lP: V(.8, -1, 0), rF: dv(-.25, .35, -.9), rN: dv(0, -.92, -.4), rP: V(-.8, -1, 0) });
  },
  do_bassoon(c) {
    const f = this.blow(c, { pitch: .05, twist: -.06, rest: this.body.P.head.clone().add(V(.02, -.02, .17)), rx: 0, lip: .12 }), lo = V(-.24, -.66, .02), hi = V(.2, .56, .22), at = (t, o) => lo.clone().lerp(hi, t).addScaledVector(V(.94, -.33, -.05), o), J = (a, b) => { const x = b.clone().sub(a).normalize(), up = V(.2, 0, 1), z = x.clone().cross(up).normalize(), y = z.clone().cross(x); return (x1, an, rr) => a.clone().addScaledVector(x, x1).addScaledVector(y, Math.cos(an) * rr).addScaledVector(z, Math.sin(an) * rr); }, wg = J(at(.34, .024), at(.6, .024)), bt = J(at(0, 0), at(.34, 0));
    const X = (k, x, a, up) => { const p = k[0] === 'L' ? wg(x, a, (k[1] === 'T' ? .0235 : .0285) + up) : bt(x, a, (k[1] === 'T' ? .036 : .0395) + up); return f.loc(p.x, p.y, p.z); };
    this.twoHands(this.keyT(c.t, 'bassoon', BKEYS, X, .01), { lF: f.dv(-.85, .25, .45), lN: f.dv(-.45, 0, -.9), lP: V(.8, -1, .1), rF: f.dv(.75, .15, .62), rN: f.dv(.65, -.05, -.75), rP: V(-.9, -.4, -.4) });
  },

  /** 低音单簧管、低音大管、萨克斯管：管身竖在身前，手指按正面的平板键 */
  long(c, o, A, B) {
    const f = this.blow(c, o), a = V(...A), dir = V(...B).sub(a).normalize(), q0 = frame(dir, V(0, 0, 1)), q = f.q.clone().multiply(q0), p = f.loc(a.x, a.y, a.z), loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv = (x, y, z) => V(x, y, z).applyQuaternion(q), K = KEYS[this.kind];
    this.twoHands(this.keyT(c.t, this.kind, K, this.polar(K, loc)), { lF: dv(-.3, .35, .9), lN: dv(0, -.92, .4), lP: V(.8, -1, 0), rF: dv(-.25, .35, -.9), rN: dv(0, -.92, -.4), rP: V(-.8, -1, 0), key: 'clarinet' });
  },
  do_bass_clarinet(c) { this.long(c, { pitch: .1, w: .24, rest: this.body.P.head.clone().add(V(.03, -.02, .14)), rx: 0, lip: .1 }, [0, -.03, .135], [0, -.8, .19]); },
  do_contrabassoon(c) { this.long(c, { pitch: .05, w: .27, rest: this.body.P.head.clone().add(V(0, -.02, .15)), rx: 0, lip: .12 }, [.02, -.1, .235], [.02, -1, .235]); },
  do_saxophone(c) { this.long(c, { px: .04, pitch: .08, w: .2, rest: this.body.P.head.clone().add(V(.02, -.1, .15)), rx: .1, lip: .16 }, SAX.a, SAX.b); },

  // ———— 铜管 ————
  do_tuba(c) {
    const f = this.blow(c, { px: 0, pitch: .02, w: .2, rest: this.body.P.head.clone().add(V(0, -.02, .13)), rx: 0, lip: .3 }), v = [...this.valveT(c.t), 0], Tg = []; v.forEach((d, i) => { const x = -.07 + (3 - i) * .028, y = -.244 - d * .015; this.place('v' + i, f.q, f.loc(x, y, .3)); Tg.push(f.loc(x, y + .0065 + (1 - d) * .001, .3)); });
    this.body.arm('l', f.loc(.12, -.36, .26), f.dv(-.5, .5, .6), f.dv(-.7, 0, -.4), V(1, -.5, 0), { palm: 1, curls: [.4, .4, .4, .4], thumb: .4 }); this.keyTg = Object.fromEntries(Tg.map((p, i) => ['R' + (i + 1), p]));
    this.fR = this.body.fit('r', Tg, [1.2, 1.2, 1.2, .5], f.dv(.45, .12, .85), f.dv(.1, -1, .05), V(-1, -.4, -.1), { ref: [f.q, f.loc(0, 0, 0), 30], key: 'trumpetR', nat: [.5, .75], th: f.loc(-.088, -.262, .285), lim: 1 });
  },
  valveT(t) { const F = e => (e.vf ??= valves(this.kind, e.midi)); this.vd = [1, 2, 3].map(i => this.down(t, e => F(e).v.includes(i), .04, .004)); this.vth = this.down(t, e => F(e).th, .05, .004); return this.vd; },
  do_trumpet(c) {
    const f = this.blow(c, { px: .1, rise: 1, rest: V(.04, 1.0 + .2 * this.sv, .17 + .12 * this.sv), rx: 1.05, lip: .25 }), v = this.valveT(c.t), X = .009, Y = .046, Zs = [.205, .24, .275], Tg = []; v.forEach((d, i) => { const y = Y - d * .0145; this.place('v' + i, f.q, f.loc(X, y, Zs[i])); Tg.push(f.loc(X, y + .0065 + (1 - d) * .001, Zs[i])); }); Tg.push(f.loc(X + .004, Y + .002, .315));
    this.body.arm('l', f.loc(.012, -.05, .24), f.dv(.1, .1, 1), f.dv(-1, 0, .15), V(.7, -1, 0), { palm: 1, curls: [.62, .62, .62, .62], thumb: .5 });
    this.keyTg = Object.fromEntries(Tg.map((p, i) => ['R' + (i + 1), p])); this.fR = this.body.fit('r', Tg, [1.2, 1.2, 1.2, .4], f.dv(.85, .2, .45), f.dv(.3, -.95, 0), V(-.8, -1, 0), { ref: [f.q, f.loc(0, 0, 0), 30], key: 'trumpetR', nat: [.5, .75], th: f.loc(-.008, -.01, .222), lim: 1 });
  },
  /** 长号拉管：七个把位，加 F 管（拇指键）时把位更宽。挑手走得最少的把位，音一开始管子已经到位 */
  slidePlan() { const TB = [34, 46, 53, 58, 62, 65, 70, 72, 74, 77, 82], TF = [29, 41, 48, 53, 57]; let P = [{ p: 0, c: 0, b: null }]; const back = this.ev.map(e => { const o = []; for (let p = 0; p < 7; p++) if (TB.includes(e.midi + p)) o.push({ p: p, c: .12 * p + (p > 4 ? 2.5 * (p - 4) : 0) }); for (let p = 0; p < 6; p++) if (e.midi < 54 && TF.includes(e.midi + p)) o.push({ p: p * 1.2, c: .35 + .12 * p + (p > 3 ? 2.5 * (p - 3) : 0) }); if (!o.length) o.push({ p: 2, c: 0 }); P = o.map(a => { let m = null; for (const q of P) { const c = q.c + Math.abs(q.p - a.p) + a.c; if (!m || c < m.c) m = { p: a.p, c, b: q }; } return m; }); return P; }); let q = P.reduce((a, b) => b.c < a.c ? b : a); for (let i = this.ev.length - 1; i >= 0; i--) { this.ev[i].sl = q.p * .083; q = q.b; } this.slp = true; return back.length; },
  do_trombone(c) {
    if (!this.slp) this.slidePlan(); const sp = this.tr(c.t, e => e.sl, (a, n) => clamp(.05 + .22 * Math.abs(a.sl - n.sl) / .3, .06, .2), .01), f = this.blow(c, { px: .1, rise: 1, rest: V(.02, .98 + .2 * this.sv, .2 + .06 * this.sv), rx: .62, twist: -.08, lip: .25, tor: { twist: -.08 + 1.5 * sp, shR: 2.1 * sp } }), o = this.items.slide, b = this.body; this.slx = sp; const s = sp * f.r; o.quaternion.copy(f.q); o.position.copy(f.loc(0, 0, s));
    b.arm('l', f.loc(.004, -.045, .115), f.dv(-.35, .1, 1), f.dv(-1, 0, -.3), V(.8, -1, 0), { palm: 1, curls: [.45, .62, .62, .62], thumb: .5 }); b.arm('r', f.loc(0, -.04, .172 + s), f.dv(.75, .1, .6), f.dv(.6, 0, -.75), V(-.9, -.6, 0), { curl: .4, curls: [.4, .42, .7, .75], thumb: .6 });
  },
  do_horn(c) {
    const f = this.blow(c, { px: 0, pitch: .06, twist: -.05, rest: this.body.P.head.clone().add(V(.02, -.18, .14)), rx: .15, lip: .22 }), v = this.valveT(c.t), M = this.hm ??= mat(-.03, -.17, .19, 0, -52, 0), Mq = Q().setFromRotationMatrix(M), P = (x, y, z) => { const p = V(x, y, z).applyMatrix4(M); return f.loc(p.x, p.y, p.z); }, qq = f.q.clone().multiply(Mq), dv = (x, y, z) => V(x, y, z).applyQuaternion(qq), Tg = [];
    v.forEach((d, i) => { const x = -.042 + i * .036, z = .012 - d * .009; this.place('v' + i, qq, P(x, .085, z)); Tg.push(P(x, .088, z + .0075 + (1 - d) * .0015)); }); Tg.push(P(.07, .082, .012));
    this.keyTg = Object.fromEntries(Tg.map((p, i) => ['L' + (i + 1), p])); this.fL = this.body.fit('l', Tg, [1.2, 1.2, 1.2, .5], dv(.15, -.75, -.35), dv(0, .1, -1), V(.9, -.8, .1), { ref: [f.q, f.loc(0, 0, 0), 30], key: 'hornL', nat: [.45, .7], th: P(-.055, .07, -.012 - .004 * this.vth), lim: 1 });
    this.body.arm('r', f.loc(-.245, -.235, .045), f.dv(.6, .1, .8), f.dv(1, 0, -.5), V(-1, -.2, -.5), { palm: 1, curls: [.12, .12, .14, .18], thumb: .2 });
  },

  // ———— 定音鼓（其余打击乐见 perc.js） ————
  /** 左右手分工：同一只鼓上两手轮流；换鼓时用离得近的那只手，不交叉；滚奏严格轮流 */
  stickPlan() { if (this.kind !== 'timpani') return this.sticks2(); const R = [...new Set(this.ht.map(h => h.midi))].sort((a, b) => a - b); this.drum = m => TIMP[clamp(R.length > 4 ? Math.floor((m - 38) / 5) : R.length < 3 ? 1 + R.indexOf(m) : R.indexOf(m), 0, 3)]; let last = 'l', pt = -9, pm = null; for (const h of this.ht) { const gap = h.t - pt; let s = last === 'l' ? 'r' : 'l'; if (gap > .6) s = 'r'; else if (pm !== null && h.midi !== pm && gap > .2) s = this.drum(h.midi).x > this.drum(pm).x ? 'l' : 'r'; h.s = s; last = s; pt = h.t; pm = h.midi; } this.hand = { l: this.ht.filter(h => h.s === 'l'), r: this.ht.filter(h => h.s === 'r') }; },
  /** 敲击点：离鼓边约 9 厘米（三到四英寸），两槌相距约 15 厘米 */
  spot(d, s) { const l = Math.hypot(d.x, d.z), ux = d.x / l, uz = d.z / l, k = l - d.r + .09, w = s === 'l' ? .075 : -.075; return V(ux * k + uz * w, d.y + .012, uz * k - ux * w); },
  do_sticks(c) {
    const { t, dt } = c, b = this.body, { L, HR } = STK[this.kind], chime = this.kind === 'tubular_bells', all = this.ht, k = find(all, t), cur = all[k], nxt = all[k + 1], look = nxt && (nxt.t - t < .45 || !cur) ? nxt : cur || nxt, dA = this.spotAt(look.midi, look.s || 'r'), wide = this.wide, sx = wide ? this.sm('sx', clamp(dA.x * .75, -.62, .62), dt, 4) : 0, ty = this.sm('ty', Math.atan2(dA.x - sx, dA.z) * .55, dt, 7), lv = this.sm('le', cur && t - cur.t < .5 ? cur.v : 0, dt, 5);
    this.base(c, { lean: (chime ? .02 : .1) + lv * .05, twist: ty, pitch: chime ? -.1 : .2, yaw: ty * .25, dp: V(sx, 0, 0) }); if (wide) this.walk(sx, dt); else this.legs({ w: .15 }); this.stick = {};
    for (const [h, sg] of [['l', 1], ['r', -1]]) {
      const H = this.hand[h], i = find(H, t), a = H[i], n = H[i + 1], ta = a ? t - a.t : 9, tn = n ? n.t - t : 9, gap = ta + tn; let up; const peak = v => .07 + v * .24;                 // 抬槌高度：弱奏约十厘米，强奏约三十厘米
      if (gap < .5) { const u = ta / gap, hh = Math.min(peak(n.v), 1.6 * gap * gap * 2.2 + .02) * (n.roll ? .75 : 1); up = hh * Math.sin(Math.PI * u) ** .85; } else { const reb = .1 * ease(ta / .12), rest = .055, sA = Math.max(0, reb + (rest - reb) * ease((ta - .12) / .35)), pr = n ? peak(n.v) : 0, x = tn < .15 ? pr * Math.sin(clamp(tn / .15, 0, 1) * Math.PI / 2) : pr * ease(1 - (tn - .15) / .3) ; up = tn < .45 ? (tn < .15 ? x : Math.max(sA * (1 - ease((.45 - tn) / .3)), x)) : sA; if (!a) up = tn < .45 ? up : rest; }
      // 换鼓：抬起来的时候横移
      const dm = m => this.spotAt(m, h), from = dm((a || n || look).midi), to = dm((n || a || look).midi), mv = Math.min(.55, gap * .7), u = n ? ease((t - (n.t - mv - .02)) / mv) : 0, T1 = from.clone().lerp(to, u); if (from.distanceTo(to) > .05 && gap >= .5 && u > 0 && u < 1) up = Math.max(up, .09 * Math.sin(u * Math.PI));
      if (chime) { const hd = V(T1.x, T1.y, T1.z - HR - up * .8), hb = V(T1.x + sg * .05, T1.y - .09, T1.z - .21 - up * .35), dir = hd.clone().sub(hb).normalize(), b2 = hd.clone().addScaledVector(dir, -L), q = Q().setFromUnitVectors(V(0, 0, 1), dir); this.place('s' + h, q, b2); this.stick[h] = { head: hd, up, base: b2, dir }; b.arm(h, b2.clone().addScaledVector(dir, .03), dir.clone().add(V(-sg * .15, .2, 0)), V(-sg * .5, -.7, .3), V(sg * .8, -.7, -.4), { palm: 1, curls: [.6, .75, .8, .8], thumb: .5 }); continue; }
      const o = V(T1.x - sx, 0, T1.z).normalize(), back = o.clone().negate().applyAxisAngle(V(0, 1, 0), -sg * .42), hy = T1.y + .062 + up * .3, hp = T1.clone().addScaledVector(back, L * .965); hp.y = hy; const head = V(T1.x, T1.y + HR * (HR > .02 && HR < .03 ? .6 : .97) + up, T1.z), dir = head.clone().sub(hp).normalize(), hb = head.clone().addScaledVector(dir, -L), q = Q().setFromUnitVectors(V(0, 0, 1), dir); this.place('s' + h, q, hb); this.stick[h] = { head, up, base: hb, dir };
      // 德式握法：掌心向下，拇指食指捏住槌柄，其余三指轻轻包住
      const g1 = hb.clone().addScaledVector(dir, .045), side = V(0, 1, 0).cross(dir).normalize(), upv = dir.clone().cross(side), fw = V().addScaledVector(dir, .4).addScaledVector(side, -sg * .8), P = (x, s, y) => hb.clone().addScaledVector(dir, x).addScaledVector(side, s).addScaledVector(upv, y);
      const Tg = [P(.07, sg * .001, -.0105), P(.049, sg * .004, -.012), P(.028, sg * .006, -.013), P(.008, sg * .006, -.014)]; this['f' + h.toUpperCase()] = b.fit(h, Tg, [1.2, 1, .8, .6], fw.addScaledVector(upv, .12), upv.clone().negate().addScaledVector(dir, .1), V(sg * .8, -.8, -.45), { ref: [q, hb, 30], key: 'timpani' + h.toUpperCase(), nat: [.9, 1.35], th: P(.068, sg * .007, .003), lim: .8, maxAlign: .6 });
    }
  },
};
