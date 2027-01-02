// 台上的乐手（主线程这边）：姿势由 pose.worker.js 在后台算，这里只记他们坐哪、用哪个模型，把算好的位置接过来画。
// 主线程不算动作，画面就不会被它拖慢；要的是“下一帧那一刻”的姿势，所以手和声音照样对得上
import { FIXED } from './entrance.js'; import { kindOf, stands } from './players.js'; import { make } from './instruments.js'; import { pack } from './body.js';
export const NI = 5, SIZE = 27 + NI * 17 + 636;
/** 琴键是单独的网格，这几种留在主线程 */
export const LOCAL = /^(piano|celesta|organ|harpsichord)$/;
class Puppet {
  constructor(q, crew) { Object.assign(this, q); this.section = q.s; this.no = q.i; this.kind = kindOf(q.s); this.stand = stands(q.s); this.free = FIXED.test(this.kind); this.hi = false; this.entry = this.cur = null; this.ev = []; this.items = {}; this.crew = crew; this.remote = true; this.acc = 0; this.group = { visible: true };
    this.body = { look: q.meta, model: { visible: true, parent: this.group, matrixWorld: { elements: new Float32Array(16) } }, setModel(m) { this.look = m; }, apply() { } }; crew.add(this.body); }
  detail(hi) { for (const o of Object.values(this.items)) o.geometry = make(o.kindName, !hi); }
  leaveWalk() { this.cur = null; this.body.model.visible = this.group.visible = true; }
  take(A, o) { const b = this.body, m = b.model; m.visible = A[o + 1] > 0; this.cur = A[o + 2] && this.entry ? { x: A[o + 3], y: A[o + 4], z: A[o + 5] } : null; m.matrixWorld.elements.set(A.subarray(o + 6, o + 22)); this.its.forEach((q, k) => { const a = o + 27 + k * 17; q.visible = A[a] > 0; q.matrixWorld.elements.set(A.subarray(a + 1, a + 17)); }); this.crew.row(b, A, o + 22, o + 27 + NI * 17); this.seen = true; }
}
export class Troupe {
  constructor() { const h = navigator.hardwareConcurrency || 8; this.W = Array.from({ length: h >= 10 ? 4 : h >= 6 ? 3 : 2 }, () => { const w = { k: new Worker(new URL('./pose.worker.js', import.meta.url), { type: 'module' }), L: [], q: [], busy: false, A: null, lead: .02 }; w.k.onmessage = e => this.got(w, e.data); w.k.onerror = e => this.fail?.(new Error(e.message || 'pose worker did not start')); return w; }); this.id = -1; }
  /** 谁归哪个线程：弦乐最费时，先分匀 */
  share(list) { const c = q => /viol|cello|bass$/.test(q.s) ? 3 : /choir|solo_|conductor/.test(q.s) ? 1 : 2, load = this.W.map(() => 0); for (const w of this.W) w.L = []; for (const q of [...list].sort((a, b) => c(b) - c(a))) { const i = load.indexOf(Math.min(...load)); load[i] += c(q); q.to = i; this.W[i].L.push(q); } }
  /** 每个动作数据线程和每个姿势线程之间拉一条线。id 是这批数据的编号 */
  ports(id) { this.next = id; return this.W.map(w => { const c = new MessageChannel(); (w.ports ??= []).push(c.port1); return c.port2; }); }
  /** 交代编制，等各线程摆好第一个姿势。返回乐手 */
  load(o, crew, on) { this.id = this.next; let n = 0; const tot = this.W.reduce((a, w) => a + w.L.length, 0); this.on = k => on?.(Math.min(1, (n += k) / tot), `${Math.min(n, tot)}/${tot}`);
    return Promise.all(this.W.map(w => new Promise((ok, no) => { this.fail = no; w.ok = ok; w.no = no; w.busy = true; w.P = w.L.map(q => new Puppet(q, crew)); const me = new Set(w.L.map(q => q.s + q.i)), keys = new Set(w.L.map(q => q.key)), P = w.ports || []; w.ports = null; w.k.postMessage({ op: 'load', id: this.id, ports: P, need: w.L.filter(q => q.s !== 'conductor').length, metas: Object.fromEntries([...keys].map(k => [k, pack(o.metas[k])])), list: w.L.map(({ s, i, key, pos }) => ({ s, i, key, pos })), notes: o.notes.filter(x => x.w.some(k => me.has(x.s + k))), beats: o.beats, fin: o.fin }, P); }))).then(() => { this.fail = e => console.error(e); return this.W.flatMap(w => w.P); }); }
  got(w, m) {
    if (m.id !== this.id) return; if (m.op === 'at') return this.on?.(m.n); if (m.op === 'bad') return w.no?.(new Error(m.err));
    if (m.op === 'ready') { m.info.forEach((x, j) => { const p = w.P[j]; for (const [k, g] of x.items) p.items[k] = { kindName: g, geometry: make(g, true), visible: true, matrixWorld: { elements: new Float32Array(16) } }; p.its = Object.values(p.items); p.chair = x.chair; if (x.ev) p.ev = x.ev; p.slot = [w, j]; }); w.arms = m.arms; w.ok?.(); }
    w.busy = false; w.A = m.A; w.t = m.t; w.fresh = m.op === 'frame'; for (let k = 0, o = 0; k < m.n; k++, o += SIZE) w.P[m.A[o]].take(m.A, o); }
  arms() { const o = {}; for (const w of this.W) for (const s in w.arms) o[s] = { ...o[s], ...w.arms[s] }; return o; }
  /** 这一帧：先看上次要的那一刻和现在差多少，把提前量调准 */
  begin(t) { this.t = t; for (const w of this.W) if (w.fresh) { w.fresh = false; const d = t - w.t; if (Math.abs(d) < .15) w.lead = Math.max(0, Math.min(.08, w.lead + d * .15)); } }
  /** 要某位乐手的姿势；dt 是离上次算他过了多久 */
  want(p, dt) { const [w, j] = p.slot; if (w.busy) return false; w.q.push([j, dt]); return true; }
  /** 入场时的姿势：动作是排好的、变化平缓，所以每人每秒精算 30 次（坐定了 15 次），每一帧再在前后两次之间取中间的样子，省一半以上的计算。
   *  p.la、p.lb 是手里两次精算的时刻；要的那一刻超过了 lb，就往前再算一次。画面外的人、或者画面慢得隔一次还不够时，直接算那一刻 */
  walk(p, i, vis, ew, done) {
    const [w, j] = p.slot; if (w.busy) return; const t = this.t + w.lead, st = done && this.t < -4 ? 1 / 15 : 1 / 30, b = p.lb ?? -1e9, K = []; if (!vis || t - b >= st) { if (t !== b) K.push([t, Math.min(1, Math.max(.001, t - b)), ew(w.lead)]); p.la = p.lb = t; }
    else if (b < t) { const s = p.la < b ? st : Math.max(t - b, st * (1 + i % 4) / 4); p.la = b; p.lb = b + s; K.push([p.lb, s, ew(p.lb - this.t)]); }      // 第一步长短不一，大家错开，不挤在同一帧
    w.q.push([j, K, p.lb > p.la ? Math.max(0, (t - p.la) / (p.lb - p.la)) : 1]); }
  send(t, level) { for (const w of this.W) if (w.q.length) { w.busy = true; const A = w.A || new Float32Array(w.L.length * SIZE); w.A = null; w.k.postMessage({ op: 'frame', id: this.id, t: t + w.lead, level, q: w.q, A }, [A.buffer]); w.q = []; } }
  leave() { for (const w of this.W) { for (const p of w.P) p.la = p.lb = undefined; w.k.postMessage({ op: 'leave' }); } }
  clear() { this.id = -1; for (const w of this.W) { w.P = w.L = []; w.q = []; w.A = null; } }
}
