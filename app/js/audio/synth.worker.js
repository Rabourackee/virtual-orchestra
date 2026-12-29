// 声部合成线程：每个线程负责几个声部，按要求一段一段算
import { SectionSynth, setCalibration } from './orchestra.js'; import CAL from './calibration.js'; import { arrange } from '../stage/layout.js'; import { setHall } from '../stage/halls.js';
setCalibration(CAL); const S = new Map();
onmessage = ({ data: m }) => {
  if (m.op === 'load') { S.clear(); setHall(m.hall); if (m.all) arrange(m.all); for (const j of m.jobs) { const y = new SectionSynth(j.s, j.notes, j.curves, { seats: j.seats, lang: j.lang, arm: j.arm }); y.near = !!m.near; y.seek(m.t || 0); S.set(j.s, y); } postMessage({ op: 'loaded', ep: m.ep, groups: Object.fromEntries([...S].map(([s, y]) => [s, y.groups])) }); }
  else if (m.op === 'seek') for (const y of S.values()) y.seek(m.t);
  else if (m.op === 'run') { const y = S.get(m.s); if (!y) return; const L = new Float32Array(m.n), R = new Float32Array(m.n), G = y.near ? y.groups.map(() => new Float32Array(m.n)) : []; let any = false, err; try { for (let i = 0; i < m.n; i += 4800) { const c = Math.min(4800, m.n - i), [l, r, g] = y.render(c); if (!y.silent) any = true; L.set(l, i); R.set(r, i); G.forEach((o, j) => o.set(g[j], i)); } } catch (e) { any = false; err = m.s + '：' + e.message; } postMessage({ op: 'chunk', err, s: m.s, k: m.k, ep: m.ep, any, L: any ? L : null, R: any ? R : null, G: any ? G : null }, any ? [L.buffer, R.buffer, ...G.map(g => g.buffer)] : []); }
};
