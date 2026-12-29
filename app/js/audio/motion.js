// 把声音程序里每位乐师的“手”记下来：弓速、触弦点、弓压、音高（含揉弦），以及每个音、每一弓、每一下敲击的真实时刻。
// 用的就是发声的那个 Player，只是把弦和管换成空壳，不算声音，所以动作和声音逐音相同。只在单独的线程里用（会关掉气声和音色滤波）
import { Player, PolyPlayer, instOf, HISS, TILT, setCalibration } from './orchestra.js'; import { SR } from './models.js'; import { POLY } from './modal.js'; import CAL from './calibration.js';
setCalibration(CAL); for (const k in HISS) delete HISS[k]; for (const k in TILT) delete TILT[k];
export const STEP = 384, HZ = SR / STEP; const r4 = x => Math.round(x * 1e4) / 1e4;
export class Recorder {
  constructor(s, w, notes, curves, lang) {
    this.id = s + w; const kind = instOf(s);
    if (POLY.has(kind)) { const p = new PolyPlayer(kind, w, notes), L = p.L; this.rec = /^(piano|harp|celesta|organ|harpsichord)$/.test(kind) ? { keys: L.map(x => [r4(x.t), r4(x.e), x.midi, r4(x.v)]) } : { hits: L.map(x => [r4(x.t), x.midi, r4(x.v), x.roll ? 1 : 0, r4(x.e)]) }; return; }
    const p = this.p = new Player(s, w, notes, curves, lang); this.rec = { notes: p.L.map(x => [r4(x.t0 ?? x.t), r4(x.e), x.n.midi, r4(x.n.v), x.n.leg ? 1 : 0, x.n.short ? 1 : 0, x.n.ac ? 1 : 0, x.n.ly || 0]), pizz: p.pl.map(x => [r4(x.t), r4(x.e), x.n.midi, r4(x.n.v), x.n.art === 'arco' ? 1 : 0]) };
    if (p.extra) this.rec.dbl = p.extra.map(n => [r4(n.t), r4(n.t + n.d), n.midi]);
    if (!p.S) { this.p = null; return; }
    this.rec.strokes = p.S.map(x => [r4(x.a), r4(x.b), x.dir, x.conn ? 1 : 0, r4(x.n.v), x.n.short ? 1 : 0, x.n.ac ? 1 : 0, x.mid ? 1 : 0, x.n.bs || '', x.n.hk ? 1 : 0, x.n.trem ? r4(10.5 + 3 * 0) : 0]);
    const me = this; p.m = { dir: 1, vk: 1, fk: 1, bk: 1, hold: 0, attack(f, l, a, d) { this.dir = d; }, slur() { }, run(o, b, m, f, lev, env) { me.sv += env * (.05 + .2 * lev) * this.vk * this.dir; me.last = [f, .085 * (1.12 - .25 * lev) * this.bk, this.fk]; } }; this.i = -1; this.o = new Float64Array(STEP);
  }
  /** 第 i0 步起 n 步的弓速等（每步 1/125 秒）。拨弦等不发声的步记 0 */
  run(i0, n) {
    const p = this.p; if (!p) return null; if (this.i !== i0) { p.reset(i0 * STEP / SR); let k = p.L.findIndex(x => x.e > i0 / HZ); this.k = Math.max(0, k); }
    p.pl = []; const vel = new Int16Array(n), bet = new Uint8Array(n), cen = new Int8Array(n), frc = new Uint8Array(n);
    for (let j = 0; j < n; j++) { const i = i0 + j; this.sv = 0; this.last = null; p.render(this.o, i * STEP, STEP); vel[j] = Math.round(this.sv / (STEP / 32) * 5000); if (this.last) { const t = i / HZ; while (this.k + 1 < p.L.length && p.L[this.k + 1].t <= t) this.k++; bet[j] = Math.min(255, this.last[1] * 1500); frc[j] = Math.min(255, this.last[2] * 80); const ct = 1200 * Math.log2(this.last[0] / (440 * 2 ** ((p.L[this.k].n.midi - 69) / 12))) - p.det; cen[j] = Math.abs(ct) > 63 ? 0 : Math.round(ct * 2); } }
    this.i = i0 + n; return { vel, bet, cen, frc };
  }
}
