// 走动时的声音：耳朵跟着镜头走，全部按声学规律实时算，没有“走近就调响”之类的效果。
// 每个声部按座位分成几小群人，每群是一个声源，有自己的位置、朝向和原声。每个声源到耳朵：
//   声压按距离成反比；声音按每秒 343 米传过来；左右耳的差别用头部传输函数（HRTF）按耳朵的朝向算；
//   乐器朝各个方向辐射的高音不一样（号口、嗓子朝前最亮，圆号口朝后）；另加各面墙、矮墙、反射板和天花的第一次反射（镜像声源法），位置取自当前这座厅。
// 后期混响在厅里各处能量基本相同（扩散声场），所以不随位置变。近处直达声多、远处混响多，是算出来的结果
import { hall } from '../stage/halls.js';
// 正前方和正后方在 2 千赫以上相差多少分贝（Meyer《Acoustics and the Performance of Music》一类的指向性测量，取整）；负数是朝后更亮
const BEAM = s => /trumpet|trombone/.test(s) ? 14 : /horn$/.test(s) && !/english/.test(s) ? -9 : /tuba/.test(s) ? 3 : /^(solo|choir)/.test(s) ? 9 : /violin|viola/.test(s) ? 4 : /cello|double_bass/.test(s) ? 6 : /flute|piccolo/.test(s) ? 2 : /oboe|clar|bassoon|english|sax/.test(s) ? 5 : 0;
const far = (p, L, r = 0) => Math.sqrt((p.x - L.x) ** 2 + (p.y - L.y) ** 2 + (p.z - L.z) ** 2 + .16 + r * r * .4);
/** 位置一类的参数每 128 个采样（2.7 毫秒）算一次。默认是每个采样都算，几十个声源要占满大半个核，音频线程赶不上，浏览器就把声卡判为出错，从此没声。各频段响度相差不到 0.3 分贝 */
const block = (o, ...K) => { for (const k of K) try { o[k].automationRate = 'k-rate'; } catch { } }, XYZ = ['positionX', 'positionY', 'positionZ'];
export class Walk {
  constructor(c, seat, out, wg) { this.c = c; this.seat = seat; this.wg = wg; this.in = c.createGain(); this.in.gain.value = 0; this.in.connect(out); this.G = []; this.on = false; this.live = false; this.from = this.off = 0; this.L = { ...hall().ear }; this.trim = 1; this.hrtf = true; this.zone = []; block(c.listener, ...XYZ, 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'); this.build(); }
  /** 按当前的厅算出各面墙后面的镜像声源 */
  build() { const EAR = hall().ear, c = this.c, PL = hall().planes, sd = (P, q) => P.n[0] * q.x + P.n[1] * q.y + P.n[2] * q.z + P.d; [this.kd, this.ke] = hall().near;             // 坐在前排不动时，和固定机位的响度对齐（实测）
    for (const z of this.zone) { z.lp.disconnect(); for (const r of z.T) { r.d.disconnect(); r.g.disconnect(); r.n.disconnect(); } } this.zone = []; for (const x of [-6, 0, 6]) for (const z of [-3, -12]) { const p = { x, y: z < -9 ? 1.8 : 1.1, z }, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = .4; const T = PL.filter(P => sd(P, p) > 0).map((P, i) => { const k = 2 * sd(P, p), [x, y, z] = [p.x - k * P.n[0], p.y - k * P.n[1], p.z - k * P.n[2]]; const d = c.createDelay(.4), g = c.createGain(), n = this.pan('equalpower'); g.gain.value = 0; lp.connect(d); d.connect(g); g.connect(n); n.connect(this.in); this.put(n, { x, y, z }); return { p: { x, y, z }, P, d, g, n, sg: (i % 2 ? -1 : 1) * P.g / .8 }; }); this.zone.push({ p, lp, T, ref: far(p, EAR) }); } }
  pan(m) { const n = this.c.createPanner(); n.panningModel = m; n.distanceModel = 'linear'; n.rolloffFactor = 0; block(n, ...XYZ, 'orientationX', 'orientationY', 'orientationZ'); return n; }
  put(n, p) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; }
  /** 接上一群人：node 的第 ch 路是他们的原声 */
  add(s, sp, ch, g) { const c = this.c, v = c.createGain(), d = c.createGain(), n = this.pan(this.hrtf ? 'HRTF' : 'equalpower'); d.gain.value = 0; this.put(n, g); const h = c.createBiquadFilter(), w = c.createDelay(.3); h.type = 'highshelf'; h.frequency.value = 1800; block(h, 'gain', 'frequency', 'Q', 'detune'); if (this.live) sp.connect(v, ch); v.connect(w); w.connect(h); h.connect(d); d.connect(n); n.connect(this.in); const z = this.zone.reduce((a, b) => far(a.p, g) < far(b.p, g) ? a : b); v.connect(z.lp); this.G.push({ s, g, sp, ch, v, d, n, h, w, b: BEAM(s), e: this.face(g, hall().ear), ref: far(g, hall().ear, g.r) }); }
  /** 声源正面和听者方向的夹角余弦 */
  face(g, L) { const x = L.x - g.x, z = L.z - g.z, y = L.y - g.y, d = Math.hypot(x, y, z) || 1; return (Math.sin(g.rot) * x + Math.cos(g.rot) * z) / d; }
  /** 不跟着镜头走时这一路听不见，可是头部传输函数和几十个反射一直算着要占近半个核，所以断开；要用时先接上，等延迟线里有了声音再淡入 */
  plug(on, t) { if (on === this.live) return; this.live = on; if (on) this.from = t + .12; for (const q of this.G) on ? q.sp.connect(q.v, q.ch) : q.sp.disconnect(q.v, q.ch); }
  clear() { for (const q of this.G) { if (this.live) q.sp.disconnect(q.v, q.ch); q.v.disconnect(); q.d.disconnect(); q.h.disconnect(); q.w.disconnect(); q.n.disconnect(); } this.G = []; }
  phones(on) { this.hrtf = on; for (const q of this.G) q.n.panningModel = on ? 'HRTF' : 'equalpower'; }
  /** L 耳朵位置，f 朝向，u 头顶方向；on 是不是跟着镜头 */
  move(L, f, u, on, level, reverb) { const t = this.c.currentTime, k = .06, l = this.c.listener, set = (a, v, k = .06) => a.setTargetAtTime(v, t, k); if (on) this.plug(true, t); else if (this.on) this.off = t + 2; else if (this.live && t > this.off) this.plug(false, t); this.on = on; const t1 = Math.max(t, this.from), fade = (a, v) => a.setTargetAtTime(v, t1, .2);
    if (on) { this.L = L; let a = 0, b = 0; if (l.positionX) { set(l.positionX, L.x); set(l.positionY, L.y); set(l.positionZ, L.z); set(l.forwardX, f.x); set(l.forwardY, f.y); set(l.forwardZ, f.z); set(l.upX, u.x); set(l.upY, u.y); set(l.upZ, u.z); } else { l.setPosition(L.x, L.y, L.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
      for (const q of this.G) { const g = q.ref / far(q.g, L, q.g.r), v = level(q.s), w = q.g.n * v * v; a += w * g * g; b += w; q.gain = g; set(q.d.gain, g * this.kd); set(q.h.gain, q.b * .5 * (this.face(q.g, L) - q.e)); set(q.w.delayTime, Math.min(.29, far(q.g, L) / 343), .1); }
      this.trim = b ? Math.min(1, (a / b) ** -.25) : 1;                                       // 只是一个总音量旋钮：乐团中间真实声压比观众席高十分贝上下，音箱和耳机放不下，所以直达声、反射、混响一起按同样比例收一半，彼此的比例不动
      for (const z of this.zone) for (const r of z.T) { const d = far(r.p, L); set(r.d.delayTime, Math.min(.39, d / 343), .15); set(r.g.gain, r.P.n[0] * L.x + r.P.n[1] * L.y + r.P.n[2] * L.z + r.P.d > 0 ? r.sg * this.ke * z.ref / d : 0); } }
    for (const q of this.G) set(q.v.gain, level(q.s)); fade(this.in.gain, on ? this.trim : 0); fade(this.seat.gain, on ? 0 : 1); fade(this.wg.gain, reverb * (on ? this.trim : 1)); }
}
/** 把一个声部的人按座位分成几小群（一群不超过五个人左右），走近了才分得出左右前后 */
export function clusters(P) { const k = Math.min(6, Math.ceil(P.length / 4.5)), C = [P[0]]; while (C.length < k) C.push(P.reduce((a, b) => Math.min(...C.map(c => far(c, a))) > Math.min(...C.map(c => far(c, b))) ? a : b)); let of = []; for (let i = 0; i < 6; i++) { of = P.map(p => C.reduce((a, c, j) => far(c, p) < far(C[a], p) ? j : a, 0)); C.forEach((c, j) => { const q = P.filter((_, i) => of[i] === j); if (q.length) C[j] = { x: q.reduce((a, p) => a + p.x, 0) / q.length, y: q.reduce((a, p) => a + p.y, 0) / q.length, z: q.reduce((a, p) => a + p.z, 0) / q.length }; }); }
  return { of, C: C.map((c, j) => { const q = P.filter((_, i) => of[i] === j); return { x: c.x, y: c.y, z: c.z, rot: Math.atan2(q.reduce((a, p) => a + Math.sin(p.rot || 0), 0), q.reduce((a, p) => a + Math.cos(p.rot || 0), 0)), n: q.length, r: Math.max(0, ...q.map(p => Math.hypot(p.x - c.x, p.z - c.z))) }; }) }; }
