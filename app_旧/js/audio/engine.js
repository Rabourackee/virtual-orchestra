// 边算边放：工作线程提前合成，主线程按时间排好播放；每个声部有自己的音量，可独奏、静音
import { SR } from './models.js'; import { hallIR, wetOf } from './hall.js'; import { detectLang } from './lyrics.js';
const CH = SR / 2, AHEAD = 10, GAIN = .16;               // 半秒一块，提前算 10 秒（块数 20）
export class Engine {
  constructor() { this.time = 0; this.playing = false; this.want = false; this.ep = 0; this.secs = []; this.g = {}; this.vol = {}; this.mute = new Set(); this.solo = new Set(); this.workers = []; this.reverb = 1; this.master = 1; this.onstate = () => { }; }
  init() {
    if (this.ctx) return; const c = this.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'playback' }), ir = hallIR(); this.dry = c.createGain(); this.wet = c.createGain(); this.out = c.createGain(); this.out.gain.value = GAIN * this.master;
    const b = c.createBuffer(2, ir[0].length, SR); b.copyToChannel(ir[0], 0); b.copyToChannel(ir[1], 1); const cv = c.createConvolver(); cv.normalize = false; cv.buffer = b; this.wg = c.createGain(); this.wg.gain.value = this.reverb;
    // 混响输入：左右各混入一部分对侧
    const sp = c.createChannelSplitter(2), mg = c.createChannelMerger(2); this.wet.connect(sp); for (const [i, o, v] of [[0, 0, .65], [1, 0, .35], [1, 1, .65], [0, 1, .35]]) { const g = c.createGain(); g.gain.value = v; sp.connect(g, i); g.connect(mg, 0, o); } mg.connect(cv); cv.connect(this.wg); this.wg.connect(this.out); this.dry.connect(this.out);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .18; this.out.connect(lim); this.an = c.createAnalyser(); this.an.fftSize = 2048; lim.connect(this.an); this.an.connect(c.destination);
    c.onstatechange = () => { if (c.state === 'interrupted' || (c.state === 'suspended' && this.playing && !this.hold)) c.resume(); };
  }
  static jobs(P) { const lang = detectLang(P.notes.map(n => n.ly).filter(Boolean)); return [...new Set(P.notes.map(n => n.s))].map(s => { const notes = P.notes.filter(n => n.s === s); return { s, notes, curves: Object.fromEntries([...new Set(notes.map(n => n.part))].map(k => [k, P.curves[k]])), seats: P.seats[s], lang, w: notes.reduce((q, n) => q + (n.d + .15) * n.w.length, 0) }; }).sort((a, b) => b.w - a.w); }
  static pool(jobs, n) { const W = Array.from({ length: Math.min(n, jobs.length) }, () => ({ w: new Worker(new URL('./synth.worker.js', import.meta.url), { type: 'module' }), load: 0, jobs: [] })); for (const j of jobs) { const q = W.reduce((a, b) => a.load <= b.load ? a : b); q.jobs.push(j); q.load += j.w; } return W; }
  load(P) {
    this.stopAll(); for (const w of this.workers) w.w.terminate(); this.P = P; this.ep++; const jobs = Engine.jobs(P); this.secs = jobs.map(j => j.s); this.workers = Engine.pool(jobs, Math.max(2, Math.min(10, (navigator.hardwareConcurrency || 8) / 2 | 0))); this.of = {}; this.time = 0; this.reset(0);
    for (const w of this.workers) { for (const j of w.jobs) this.of[j.s] = w.w; w.w.onmessage = e => this.got(e.data); w.w.onerror = e => this.onstate('error', e.message); w.w.postMessage({ op: 'load', jobs: w.jobs, t: 0, ep: this.ep }); } this.ask();
  }
  reset(t) { this.base = t; this.buf = {}; this.req = {}; this.sent = {}; this.fly = {}; for (const s of this.secs) { this.buf[s] = new Map(); this.req[s] = 0; this.sent[s] = 0; this.fly[s] = 0; } this.src?.forEach(x => { try { x.stop(); } catch { } }); this.src = new Set(); }
  /** 请求接下来的块 */
  ask() { const k0 = Math.floor((this.now() - this.base) / .5), end = Math.ceil((this.P.duration + 3 - this.base) / .5); for (const s of this.secs) while (this.fly[s] < 3 && this.req[s] < Math.min(k0 + AHEAD * 2, end)) this.fly[s]++, this.of[s].postMessage({ op: 'run', s, k: this.req[s]++, n: CH, ep: this.ep }); }
  got(m) { if (m.op !== 'chunk' || m.ep !== this.ep) return; this.fly[m.s]--; if (m.err && !this.bad?.[m.s]) { (this.bad ??= {})[m.s] = 1; console.error('声部出错 ' + m.err); this.onstate('error', m.err); } let b = 0; if (m.any) { if (this.ctx) { b = this.ctx.createBuffer(2, CH, SR); b.copyToChannel(m.L, 0); b.copyToChannel(m.R, 1); } else b = [m.L, m.R]; } this.buf[m.s].set(m.k, b); this.ask(); }
  ready() { let r = 1e9; const end = Math.ceil((this.P.duration + 3 - this.base) / .5); for (const s of this.secs) { let k = this.sent[s]; while (this.buf[s].has(k)) k++; r = Math.min(r, k >= end ? 1e9 : k); } return this.base + r * .5 - this.now(); }   // 已备好的秒数
  now() { return this.playing ? Math.max(this.base, this.ctx.currentTime - this.t0) : this.time; }
  /** 听到的时间（扣掉声卡延迟），给画面用 */
  heard() { return this.playing ? this.now() - (this.ctx.outputLatency || .02) : this.time; }
  bus(s) { if (this.g[s]) return this.g[s]; const c = this.ctx, g = c.createGain(), w = c.createGain(); w.gain.value = wetOf(s); g.connect(this.dry); g.connect(w); w.connect(this.wet); g.gain.value = this.level(s); return this.g[s] = g; }
  level(s) { return this.mute.has(s) || (this.solo.size && !this.solo.has(s)) ? 0 : this.vol[s] ?? 1; }
  mix() { for (const s in this.g) this.g[s].gain.setTargetAtTime(this.level(s), this.ctx.currentTime, .04); if (this.ctx) { this.out.gain.setTargetAtTime(GAIN * this.master, this.ctx.currentTime, .04); this.wg.gain.setTargetAtTime(this.reverb, this.ctx.currentTime, .04); } }
  play() { this.init(); this.ctx.resume(); this.want = true; if (this.time >= this.P.duration) this.seek(0); for (const s of this.secs) for (const [k, b] of this.buf[s]) if (Array.isArray(b)) { const q = this.ctx.createBuffer(2, CH, SR); q.copyToChannel(b[0], 0); q.copyToChannel(b[1], 1); this.buf[s].set(k, q); } this.tick(); }
  pause() { this.want = false; if (this.playing) { const t = this.now(); this.playing = false; this.seek(t); } this.onstate('pause'); }
  stopAll() { this.playing = false; this.want = false; this.src?.forEach(x => { try { x.stop(); } catch { } }); }
  seek(t) { const go = this.want; this.playing = false; t = Math.max(0, Math.min(this.P.duration, t)); this.time = t; this.ep++; this.reset(t); for (const w of this.workers) w.w.postMessage({ op: 'seek', t }); this.ask(); this.want = go; }
  /** 每帧或定时调用 */
  tick() {
    if (!this.P) return; if (this.want && !this.playing) { const r = this.ready(); if (r > 1.6) { this.t0 = this.ctx.currentTime + .12 - this.time; this.playing = true; this.onstate('play'); } else this.onstate('buffer', Math.max(0, r / 1.6)); }
    if (this.playing) {
      const t = this.now(); if (t > this.P.duration + 2.5) { this.pause(); this.seek(0); this.onstate('end'); return; }
      if (this.ready() < .05) { this.want = true; this.seek(t); this.slow = (this.slow || 0) + 1; this.onstate('buffer', 0); return; }
      for (const s of this.secs) { const g = this.bus(s); while (this.sent[s] * .5 + this.base < t + 2.5 && this.buf[s].has(this.sent[s])) { const k = this.sent[s]++, b = this.buf[s].get(k); this.buf[s].delete(k); if (!b) continue; const x = this.ctx.createBufferSource(); x.buffer = b; x.connect(g); const at = this.t0 + this.base + k * .5; if (at >= this.ctx.currentTime) x.start(at); else if (this.ctx.currentTime - at < .5) x.start(0, this.ctx.currentTime - at); this.src.add(x); x.onended = () => this.src.delete(x); } }
    } this.ask();
  }
  /** 导出整首曲子为 WAV */
  async export(on) {
    const jobs = Engine.jobs(this.P).filter(j => this.level(j.s) > 0), N = Math.ceil((this.P.duration + 3) * SR / CH) * CH, D = [0, 1].map(() => new Float32Array(N)), W = [0, 1].map(() => new Float32Array(N)), pool = Engine.pool(jobs, 6); let done = 0; const tot = jobs.length * N / CH;
    try { await Promise.all(pool.map(p => new Promise((ok, no) => { p.w.onerror = e => no(new Error(e.message)); let left = 0; const q = p.jobs.map(j => ({ s: j.s, k: 0 })); const next = s => { const o = q.find(x => x.s === s); if (o.k < N / CH) p.w.postMessage({ op: 'run', s, k: o.k++, n: CH, ep: 0 }); }; left = p.jobs.length * N / CH; p.w.onmessage = ({ data: m }) => { if (m.op === 'loaded') { for (const j of p.jobs) { next(j.s); next(j.s); } return; } if (m.err) return no(new Error(m.err)); if (m.any) { const v = this.level(m.s), w = wetOf(m.s) * v, o = m.k * CH; for (let i = 0; i < CH; i++) { D[0][o + i] += m.L[i] * v; D[1][o + i] += m.R[i] * v; W[0][o + i] += m.L[i] * w; W[1][o + i] += m.R[i] * w; } } on(++done / tot * .93); if (!--left) ok(); else next(m.s); }; p.w.postMessage({ op: 'load', jobs: p.jobs, t: 0 }); }))); } finally { pool.forEach(p => p.w.terminate()); }
    const oc = new OfflineAudioContext(2, N, SR), ir = hallIR(), mk = a => { const b = oc.createBuffer(2, N, SR); b.copyToChannel(a[0], 0); b.copyToChannel(a[1], 1); const s = oc.createBufferSource(); s.buffer = b; s.start(); return s; }; for (let i = 0; i < N; i++) { const l = W[0][i], r = W[1][i]; W[0][i] = .65 * l + .35 * r; W[1][i] = .65 * r + .35 * l; }
    const irb = oc.createBuffer(2, ir[0].length, SR); irb.copyToChannel(ir[0], 0); irb.copyToChannel(ir[1], 1); const cv = oc.createConvolver(); cv.normalize = false; cv.buffer = irb; const wg = oc.createGain(); wg.gain.value = this.reverb; mk(D).connect(oc.destination); mk(W).connect(cv); cv.connect(wg); wg.connect(oc.destination); const b = await oc.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1); on(.98); let pk = 1e-6; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); const g = .89 / pk * 32767, H = new DataView(new ArrayBuffer(44)), st = (o, s) => [...s].forEach((c, i) => H.setUint8(o + i, c.charCodeAt(0))); st(0, 'RIFF'); H.setUint32(4, 36 + N * 4, true); st(8, 'WAVEfmt '); H.setUint32(16, 16, true); H.setUint16(20, 1, true); H.setUint16(22, 2, true); H.setUint32(24, SR, true); H.setUint32(28, SR * 4, true); H.setUint16(32, 4, true); H.setUint16(34, 16, true); st(36, 'data'); H.setUint32(40, N * 4, true); const q = new Int16Array(N * 2); for (let i = 0; i < N; i++) { q[2 * i] = l[i] * g; q[2 * i + 1] = r[i] * g; } on(1); return new Blob([H, q], { type: 'audio/wav' });
  }
}
