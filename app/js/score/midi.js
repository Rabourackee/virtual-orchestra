import { assignSections } from './roster.js';
// 读标准 MIDI 文件，转成和 MusicXML 一样的内部总谱（每拍一个四分音符，不分小节反复）
export function loadMIDI(data) {
  const u = data instanceof Uint8Array ? data : new Uint8Array(data);
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  if (dv.getUint32(0) !== 0x4d546864) throw new Error('不是 MIDI 文件');
  const ntrk = dv.getUint16(10), div = dv.getUint16(12);
  if (div & 0x8000) throw new Error('不支持 SMPTE 计时的 MIDI');
  let p = 8 + dv.getUint32(4);
  const tempi = [], times = [], streams = new Map(); let title = '', end = 0;
  for (let t = 0; t < ntrk && p + 8 <= u.length; t++) {
    const id = dv.getUint32(p), len = dv.getUint32(p + 4); let i = p + 8; const e = i + len; p = e;
    if (id !== 0x4d54726b) { t--; continue; }
    let tick = 0, run = 0, name = ''; const prog = {}, open = {};
    const vl = () => { let v = 0, b; do { b = u[i++]; v = v << 7 | b & 127; } while (b & 128); return v; };
    const get = ch => { const k = t + ':' + ch; if (!streams.has(k)) streams.set(k, { track: t, ch, get name() { return this._n(); }, _n: () => name, program: prog[ch] ?? 0, notes: [], cc: [] }); return streams.get(k); };
    while (i < e) {
      tick += vl(); let st = u[i]; if (st & 128) i++; else st = run;
      if (st === 0xff) { const ty = u[i++], l = vl(), s = i; i += l;
        if (ty === 0x51) tempi.push({ q: tick / div, bpm: 6e7 / (u[s] << 16 | u[s + 1] << 8 | u[s + 2]) });
        else if (ty === 0x58) times.push({ q: tick / div, time: [u[s], 1 << u[s + 1]] });
        else if (ty === 3) { name = new TextDecoder().decode(u.subarray(s, s + l)).trim(); if (t === 0) title = name; }
        else if (ty === 0x2f) break; continue; }
      if (st === 0xf0 || st === 0xf7) { i += vl(); continue; }
      run = st; const k = st >> 4, ch = st & 15, a = u[i++], b = (k === 12 || k === 13) ? 0 : u[i++];
      if (k === 9 && b) (open[ch + ':' + a] ??= []).push({ q: tick / div, vel: b / 127 });
      else if (k === 8 || k === 9) { const o = open[ch + ':' + a]?.shift(); if (o) { get(ch).notes.push({ q: o.q, dur: Math.max(.03, tick / div - o.q), midi: a, vel: o.vel }); end = Math.max(end, tick / div); } }
      else if (k === 12) { prog[ch] = a; if (streams.has(t + ':' + ch)) get(ch).program = a; }
      else if (k === 11 && (a === 11 || a === 1 || a === 7)) get(ch).cc.push({ q: tick / div, c: a, v: b / 127 });
    }
  }
  // 小节
  const measures = []; times.sort((a, b) => a.q - b.q); let q = 0, k = 0, time = [4, 4];
  while (q < end - 1e-6 || !measures.length) {
    while (k < times.length && times[k].q <= q + 1e-6) time = times[k++].time;
    const len = time[0] * 4 / time[1]; measures.push({ number: String(measures.length + 1), len, nominal: len, fill: len, time, marks: [], q0: q }); q += len;
  }
  const at = qq => { let lo = 0, hi = measures.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (measures[m].q0 <= qq + 1e-9) lo = m; else hi = m - 1; } return lo; };
  for (const t of tempi) { const m = at(t.q); measures[m].marks.push({ k: 'tempo', q: t.q - measures[m].q0, bpm: t.bpm }); }
  const parts = [...streams.values()].filter(s => s.notes.length).map((s, n) => {
    const perc = s.ch === 9, p = { id: 'M' + n, name: s.name || '', abbr: '', group: '', instruments: {}, program: perc ? null : s.program, percussion: perc, hasLyrics: false, staves: 1, measures: measures.map(() => []), fromMidi: true };
    for (const x of s.notes) { const m = at(x.q); p.measures[m].push({ t: 'n', q: x.q - measures[m].q0, dur: x.dur, midi: perc ? undefined : x.midi, unpitched: perc, drum: perc ? x.midi : undefined, vel: x.vel, voice: '1', staff: 1 }); }
    return p;
  });
  if (!parts.length) throw new Error('这个 MIDI 里没有音符');
  assignSections(parts);
  if (/^(control|conductor|tempo|master|track|untitled|midi|seq)|^\W*$/i.test(title) || parts.some(p => p.name && p.name === title.replace(/[\s:]+$/, ''))) title = '';
  return { title, movement: '', composer: '', parts, measures, tempi: [], warnings: [], fromMidi: true };
}
