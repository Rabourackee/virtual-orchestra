// 声部合成线程：每个线程负责几个声部，按要求一段一段算
import { SectionSynth, setCalibration } from './orchestra.js'; import CAL from './calibration.js';
setCalibration(CAL); const S = new Map();
onmessage = ({ data: m }) => {
  if (m.op === 'load') { S.clear(); for (const j of m.jobs) { const y = new SectionSynth(j.s, j.notes, j.curves, { seats: j.seats, lang: j.lang }); y.seek(m.t || 0); S.set(j.s, y); } postMessage({ op: 'loaded', ep: m.ep }); }
  else if (m.op === 'seek') for (const y of S.values()) y.seek(m.t);
  else if (m.op === 'run') { const y = S.get(m.s); if (!y) return; const L = new Float32Array(m.n), R = new Float32Array(m.n); let any = false, err; try { for (let i = 0; i < m.n; i += 4800) { const c = Math.min(4800, m.n - i), [l, r] = y.render(c); if (!y.silent) any = true; L.set(l, i); R.set(r, i); } } catch (e) { any = false; err = m.s + '：' + e.message; } postMessage({ op: 'chunk', err, s: m.s, k: m.k, ep: m.ep, any, L: any ? L : null, R: any ? R : null }, any ? [L.buffer, R.buffer] : []); }
};
