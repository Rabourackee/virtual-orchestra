// 动作数据线程：先交出全部音符、弓次、敲击时刻，再一段一段补上弓速等细节；从正在播放的地方先算
import { Recorder, HZ } from './motion.js';
let R = [], N = 0, SEG = 0, done = null, from = 0, job = 0;
const step = id => { if (id !== job) return; let s = -1; for (let k = 0; k < SEG; k++) { const j = (from + k) % SEG; if (!done[j]) { s = j; break; } } if (s < 0) return postMessage({ op: 'done', id }); done[s] = 1; const L = 20 * HZ, i0 = s * L, n = Math.min(L, N - i0), out = [], tr = []; for (const r of R) { const v = r.run(i0, n); if (v) { out.push([r.id, v]); for (const a of Object.values(v)) tr.push(a.buffer); } } postMessage({ op: 'seg', id, i0, n, out }, tr); setTimeout(step, 0, id); };
onmessage = ({ data: m }) => {
  if (m.op === 'load') { job = m.id; N = Math.ceil(m.dur * HZ); SEG = Math.ceil(N / (20 * HZ)); done = new Uint8Array(SEG); from = 0; const all = {}; R = []; for (const j of m.jobs) { const r = new Recorder(j.s, j.w, j.notes, j.curves, j.lang); all[r.id] = r.rec; if (r.p) R.push(r); } postMessage({ op: 'rec', id: job, all, n: N }); if (R.length) setTimeout(step, 0, job); else postMessage({ op: 'done', id: job }); }
  else if (m.op === 'from') from = Math.max(0, Math.min(SEG - 1, Math.floor(m.t / 20)));
};
