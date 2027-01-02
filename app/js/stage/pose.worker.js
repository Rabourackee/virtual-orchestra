// 乐手的动作在这里算：主线程每帧说“现在几点、谁在画面里”，这里摆好姿势，把骨骼、表情、乐器的位置写成一串数交回去
import { Player } from './players.js'; import { MO } from './play.js'; import { unpack, bones } from './body.js'; import * as T from '../../lib/three.core.js';
import { NI, SIZE } from './troupe.js';
const DICT = ['jawOpen', 'blinkL', 'blinkR', 'pucker', 'browUp'], crew = { add(b) { b.mo = new Float32Array(5); }, write() { }, morph(b, n, v) { const k = DICT.indexOf(n); if (k >= 0) b.mo[k] = v; } };
let L = [], job = 0, need = 0, load = null, beats = [], pend = [];
/** 声音那边送来的数据：先是音符和弓次，后来一段一段补弓速 */
const feed = ({ data: m }) => { if (m.id !== job) { if (m.id > job) pend.push(m); return; } if (m.op === 'rec') { Object.assign(MO.players, m.all); MO.n = m.n; need -= Object.keys(m.all).length; if (need <= 0 && load) start(load); } else if (m.op === 'seg') for (const [p, v] of m.out) MO.fill(p, m.i0, v); };
function start(m) {
  load = null; try {
    const M = Object.fromEntries(Object.entries(m.metas).map(([k, v]) => [k, unpack(v)])), by = {}; for (const n of m.notes) for (const w of n.w) (by[n.s + w] ??= []).push(n); const info = [], arms = {}, W = { beats, level: 0 };
    L = m.list.map(({ s, i, key, pos }, j) => { const g = new T.Group(); g.position.set(pos.x, pos.y, pos.z); g.rotation.y = pos.rot; const p = new Player(s, i, M[key], g, null, { crew }); p.pos = pos; p.fin = m.fin; p.score(by[s + i] || []); const c = p.items.chair; let chair = null; g.updateMatrixWorld(true); if (c) { chair = [c.kindName, c.matrixWorld.toArray()]; g.remove(c); delete p.items.chair; }
      p.update(0, 1, W); p.its = Object.values(p.items); if (p.its.length > NI) throw new Error('too many instrument parts: ' + s); if (p.bp && p.stk) (arms[s] ??= {})[i] = p.stk.map((x, k) => [x.a, +(p.bp[k]?.[2] ?? 1).toFixed(3)]);
      info.push({ items: Object.entries(p.items).map(([k, o]) => [k, o.kindName]), chair, ev: i === 1 ? p.ev.map(e => ({ t: e.t, e: e.e, v: e.v })) : null }); if (j % 4 === 3) postMessage({ op: 'at', id: job, n: 4 }); return p; });
    const A = new Float32Array(L.length * SIZE); L.forEach((p, j) => write(p, j, A, j * SIZE)); postMessage({ op: 'ready', id: job, info, arms, A, n: L.length }, [A.buffer]);
  } catch (e) { postMessage({ op: 'bad', id: job, err: e.message + '\n' + e.stack }); }
}
/** 一人的结果：[第几位, 身体画不画, 入场时走到哪里(有没有, x, y, z), 身体的位置 16, 表情 5, 各件乐器(画不画, 位置 16), 骨骼 636] */
function write(p, j, A, o) { p.group.updateMatrixWorld(true); const b = p.body, c = p.cur; A[o] = j; A[o + 1] = b.model.visible ? 1 : 0; A[o + 2] = c ? 1 : 0; if (c) { A[o + 3] = c.x; A[o + 4] = c.y; A[o + 5] = c.z; } b.model.matrixWorld.toArray(A, o + 6); A.set(b.mo, o + 22); p.its.forEach((q, k) => { const a = o + 27 + k * 17; A[a] = q.visible ? 1 : 0; q.matrixWorld.toArray(A, a + 1); }); bones(b, A, o + 27 + NI * 17); }
/** 入场：K 是这次要精算的时刻（没有就不算），u 是此刻在前后两次精算之间走了几成。位置按比例取中间，眨眼照此刻算 */
function between(p, j, K, u, t, W, A, o) {
  for (const [tb, dt, w] of K) { const c = p.A || new Float32Array(SIZE); p.A = p.B; p.B = c; p.enter(w, tb, dt, W); write(p, j, c, 0); } const a = p.A, b = p.B; A.set(b, o); p.blink(t + p.lag); A.set(p.body.mo, o + 22); if (u >= 1 || !a) return;
  const mid = (i, e) => { for (; i < e; i++) A[o + i] = a[i] + (b[i] - a[i]) * u; }; if (a[2] && b[2]) mid(3, 6); mid(6, 22); for (let k = 0; k < NI; k++) { const i = 27 + k * 17; if (a[i] && b[i]) mid(i + 1, i + 17); } mid(27 + NI * 17, SIZE);
}
onmessage = ({ data: m }) => {
  if (m.op === 'frame') { if (m.id !== job) return; const W = { beats, level: m.level }, A = m.A; let n = 0; for (const [j, dt, u] of m.q) { const p = L[j]; if (u === undefined) { p.update(m.t, dt, W); write(p, j, A, n++ * SIZE); } else between(p, j, dt, u, m.t, W, A, n++ * SIZE); } postMessage({ op: 'frame', id: job, t: m.t, A, n }, [A.buffer]); }
  else if (m.op === 'leave') { for (const p of L) { p.leaveWalk(); p.A = p.B = null; } }
  else if (m.op === 'load') { job = m.id; L = []; load = m; beats = m.beats; MO.players = {}; MO.data = {}; need = m.need; for (const p of m.ports) p.onmessage = feed; const q = pend; pend = []; q.forEach(x => feed({ data: x })); if (need <= 0 && load) start(load); }
};
