// 离线渲染：node tools/render.mjs <乐谱> <输出.wav> [起始秒] [结束秒] [只要的声部,逗号分隔]
// 每次只算十几秒，边算边写临时文件，所以整首交响曲也用不了多少内存。线程数用环境变量 THREADS 指定
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads'; import { readFileSync, openSync, writeSync, readSync, closeSync, unlinkSync } from 'fs';
import { SectionSynth, setCalibration } from '../app/js/audio/orchestra.js'; import CAL from '../app/js/audio/calibration.js'; import { detectLang } from '../app/js/audio/lyrics.js';
import { SR, fft } from './dsp_util.mjs'; import { arrange } from '../app/js/stage/layout.js'; import { hallIR, wetOf } from '../app/js/audio/hall.js';
const B = 131072, C = B * 6;                                           // 一段 16 秒
if (!isMainThread) {
  setCalibration(CAL); arrange(workerData.all); const Y = workerData.jobs.map(j => { const y = new SectionSynth(j.s, j.notes, j.curves, { seats: j.seats, lang: j.lang }); y.seek(j.a); return { y, s: j.s, wet: wetOf(j.s), e: 0, pk: 0, nan: 0 }; });
  parentPort.on('message', m => { if (m === 'end') return parentPort.postMessage(Y.map(({ s, e, pk, nan }) => ({ s, e, pk, nan })));
    const o = workerData.o; o.forEach(x => x.fill(0)); for (const q of Y) for (let i = 0; i < m; i += 4096) { const c = Math.min(4096, m - i), [l, r] = q.y.render(c); if (q.y.silent) continue; for (let k = 0; k < c; k++) { const a = l[k], b = r[k]; if (!(a === a && b === b)) { q.nan++; continue; } o[0][i + k] += a; o[1][i + k] += b; o[2][i + k] += a * q.wet; o[3][i + k] += b * q.wet; q.e += a * a + b * b; q.pk = Math.max(q.pk, Math.abs(a), Math.abs(b)); } }
    parentPort.postMessage(1); });
} else {
  const { loadMusicXML } = await import('../app/js/score/musicxml.js'), { loadMIDI } = await import('../app/js/score/midi.js'), { perform } = await import('../app/js/score/performance.js');
  const [file, out, a0 = '0', b0 = '1e9', only] = process.argv.slice(2); const d = readFileSync(file); const score = /\.midi?$/i.test(file) ? loadMIDI(d) : await loadMusicXML(d), P = perform(score); const a = +a0, b = Math.min(+b0, P.duration), T0 = Date.now();
  const lang = detectLang(P.notes.map(n => n.ly).filter(Boolean)); const secs = [...new Set(P.notes.map(n => n.s))].filter(s => !only || only.split(',').includes(s)); const jobs = secs.map(s => { const notes = P.notes.filter(n => n.s === s && n.t < b && n.t + n.d > a - 1); return { s, notes, curves: Object.fromEntries([...new Set(notes.map(n => n.part))].map(k => [k, P.curves[k]])), seats: P.seats[s], a, b, lang, w: notes.reduce((q, n) => q + n.d * n.w.length, 0) }; }).filter(j => j.notes.length).sort((x, y) => y.w - x.w);
  const n = Math.round((b - a) * SR), N = n + SR * 2, K = Math.ceil(N / C); console.log(P.title, '|', (b - a).toFixed(1) + '秒', jobs.length + '个声部', '语言', lang);
  const T = Math.min(+(process.env.THREADS || 6), jobs.length), bin = Array.from({ length: T }, () => ({ w: 0, jobs: [], o: Array.from({ length: 4 }, () => new Float32Array(new SharedArrayBuffer(C * 4))) })); for (const j of jobs) { const q = bin.reduce((x, y) => y.w < x.w ? y : x); q.w += j.w; q.jobs.push(j); }
  const W = bin.map(q => new Worker(new URL(import.meta.url), { workerData: { all: P.seats, jobs: q.jobs, o: q.o } })), ask = (w, m) => new Promise((ok, no) => { w.once('message', ok); w.removeAllListeners('error'); w.once('error', no); w.postMessage(m); });
  const o = Array.from({ length: 4 }, () => new Float32Array(C)), re = new Float64Array(2 * B), im = new Float64Array(2 * B), q0 = new Float32Array(C * 2); let mem = 0;
  const ir = hallIR().map(h => { const re = new Float64Array(2 * B), im = new Float64Array(2 * B); re.set(h.subarray(0, B)); fft(re, im); return [re, im]; }), tail = [new Float64Array(B), new Float64Array(B)];
  const tmp = out + '.tmp', fd = openSync(tmp, 'w'); let pk = 1e-9; const t = Date.now();
  for (let k = 0; k < K; k++) {
    const m = Math.max(0, Math.min(C, n - k * C)); o.forEach(x => x.fill(0)); if (m) { await Promise.all(W.map(w => ask(w, m))); for (const { o: r } of bin) for (let c = 0; c < 4; c++) for (let i = 0; i < C; i++) o[c][i] += r[c][i]; }
    for (let c = 0; c < 2; c++) for (let p = 0; p < C; p += B) { re.fill(0); im.fill(0); const H = ir[c], u = o[2 + c], v = o[3 - c]; for (let i = 0; i < B; i++) re[i] = .65 * u[p + i] + .35 * v[p + i]; fft(re, im); for (let i = 0; i < 2 * B; i++) { const r = re[i] * H[0][i] - im[i] * H[1][i]; im[i] = -(re[i] * H[1][i] + im[i] * H[0][i]); re[i] = r; } fft(re, im); for (let i = 0; i < B; i++) { o[c][p + i] += re[i] / (2 * B) + tail[c][i]; tail[c][i] = re[B + i] / (2 * B); } }
    const L = Math.min(C, N - k * C), q = q0.subarray(0, L * 2); for (let i = 0; i < L; i++) { q[2 * i] = o[0][i]; q[2 * i + 1] = o[1][i]; pk = Math.max(pk, Math.abs(o[0][i]), Math.abs(o[1][i])); } writeSync(fd, new Uint8Array(q0.buffer, 0, L * 8)); mem = Math.max(mem, process.memoryUsage().rss);
    if (k % 20 === 19) console.log(`${((k + 1) / K * 100).toFixed(0)}%`, ((Date.now() - t) / 1000).toFixed(0) + 's');
  }
  closeSync(fd); const lv = {}; for (const w of W) { for (const q of await ask(w, 'end')) lv[q.s] = (10 * Math.log10(q.e / n + 1e-12)).toFixed(1) + '/' + (20 * Math.log10(q.pk + 1e-9)).toFixed(1) + (q.nan ? ' NaN!' + q.nan : ''); w.terminate(); }
  const g = .89 / pk * 32767, r = openSync(tmp, 'r'), f = openSync(out, 'w'), h = Buffer.alloc(44), by = N * 4; h.write('RIFF'); h.writeUInt32LE(36 + by, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(by, 40); writeSync(f, h);
  const buf = new Float32Array(1 << 20), u8 = new Uint8Array(buf.buffer); for (let c; (c = readSync(r, u8, 0, u8.length, null)) > 0;) { const q = new Int16Array(c / 4); for (let i = 0; i < q.length; i++) q[i] = Math.round(buf[i] * g); writeSync(f, new Uint8Array(q.buffer)); } closeSync(r); closeSync(f); unlinkSync(tmp);
  console.log('峰值', (20 * Math.log10(pk)).toFixed(1) + 'dB', '用时', ((Date.now() - T0) / 1000).toFixed(1) + 's', '内存', (mem / 1e6).toFixed(0) + 'MB'); console.log(lv);
}
