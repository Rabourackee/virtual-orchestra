import { parseXML } from './xml.js';
import { unzip } from './unzip.js';
import { assignSections } from './roster.js';

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const BEAT = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25, '32nd': 0.125 };
export const DYN = { pppp: .06, ppp: .12, pp: .22, p: .35, mp: .47, mf: .58, f: .72, ff: .86, fff: .95, ffff: 1 };

export async function loadMusicXML(data) {
  let text;
  if (typeof data === 'string') text = data;
  else {
    const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (u8[0] === 0x50 && u8[1] === 0x4b) {
      const files = await unzip(u8);
      let path = null;
      if (files.has('META-INF/container.xml')) {
        const c = parseXML(new TextDecoder().decode(await files.get('META-INF/container.xml')()));
        path = c.child('container')?.child('rootfiles')?.child('rootfile')?.attr('full-path');
      }
      if (!path || !files.has(path)) path = [...files.keys()].find(k => /\.(musicxml|xml)$/i.test(k) && !k.startsWith('META-INF'));
      if (!path) throw new Error('压缩包里没有找到乐谱');
      text = decodeText(await files.get(path)());
    } else text = decodeText(u8);
  }
  return readScore(parseXML(text));
}
function decodeText(u8) {
  if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8);
  if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8);
  return new TextDecoder('utf-8').decode(u8);
}

function readScore(root) {
  let sp = root.child('score-partwise');
  if (!sp && root.child('score-timewise')) sp = partwise(root.child('score-timewise'));
  if (!sp) throw new Error('这个文件不是 MusicXML 总谱');
  const credits = sp.all('credit').flatMap(c => c.all('credit-words').map(w => w.text.trim())).filter(Boolean);
  const score = {
    title: sp.child('work')?.val('work-title') || credits[0] || '', movement: sp.val('movement-title') || '',
    composer: (sp.child('identification')?.all('creator') || []).find(c => c.attr('type') === 'composer')?.text.trim() || '',
    parts: [], measures: [], tempi: [], warnings: [],
  };
  const byId = {}, groups = [];
  for (const c of sp.child('part-list').children) {
    if (c.name === 'part-group') {
      if (c.attr('type') === 'start') groups.push({ n: c.attr('number', '1'), name: c.val('group-name') || c.val('group-abbreviation') || '' });
      else { const k = groups.findLastIndex(g => g.n === c.attr('number', '1')); if (k >= 0) groups.splice(k, 1); }
    } else if (c.name === 'score-part') {
      const instruments = {};
      for (const s of c.all('score-instrument')) instruments[s.attr('id')] = { name: s.val('instrument-name') || '', sound: s.val('instrument-sound') || '' };
      let program = null, percussion = false;
      for (const m of c.all('midi-instrument')) {
        const o = instruments[m.attr('id')] || {};
        if (m.has('midi-program')) { o.program = m.num('midi-program') - 1; program ??= o.program; }
        if (m.has('midi-unpitched')) o.unpitched = m.num('midi-unpitched') - 1;
        if (m.val('midi-channel') === '10') percussion = true;
      }
      const p = { id: c.attr('id'), name: (c.val('part-name') || '').replace(/\s+/g, ' '), abbr: c.val('part-abbreviation') || '',
        group: groups.map(g => g.name).filter(Boolean).join(' '), instruments, program, percussion, hasLyrics: false, staves: 1, measures: [] };
      byId[p.id] = p; score.parts.push(p);
    }
  }
  for (const xp of sp.all('part')) { const p = byId[xp.attr('id')]; if (p) readPart(xp, p, score); }
  score.parts = score.parts.filter(p => p.measures.length);
  if (!score.parts.length) throw new Error('乐谱里没有任何声部');
  // 小节长度：以各声部里最长的为准；没有内容的用拍号
  for (const m of score.measures) m.len = m.fill > 1e-6 ? m.fill : m.nominal;
  assignSections(score.parts);
  return score;
}

/** 按小节排的 MusicXML（timewise）转成按声部排的 */
function partwise(tw) {
  const by = new Map(), mk = (o, name, at, children) => Object.assign(Object.create(Object.getPrototypeOf(o)), o, { name, attrs: at, children });
  for (const m of tw.all('measure')) for (const p of m.all('part')) { const id = p.attr('id'); (by.get(id) ?? by.set(id, []).get(id)).push(mk(p, 'measure', m.attrs, p.children)); }
  return mk(tw, 'score-partwise', tw.attrs, [...tw.children.filter(c => c.name !== 'measure'), ...[...by].map(([id, ms]) => mk(tw, 'part', { id }, ms))]);
}

function readPart(xp, part, score) {
  let div = 1, transpose = 0, time = [4, 4];
  xp.all('measure').forEach((xm, mi) => {
    const M = score.measures[mi] ??= { number: xm.attr('number', String(mi + 1)), nominal: 4, fill: 0, time: [4, 4], endings: null, marks: [] };
    const ev = []; part.measures.push(ev);
    let q = 0, last = 0, max = 0;
    for (const x of xm.children) switch (x.name) {
      case 'attributes': {
        if (x.has('divisions')) div = x.num('divisions', 1) || 1;
        if (x.has('staves')) part.staves = x.num('staves', 1);
        const t = x.child('time');
        if (t && t.has('beats')) time = [t.val('beats').split('+').reduce((a, b) => a + +b, 0), t.num('beat-type', 4)];
        const tr = x.child('transpose');
        if (tr) transpose = Math.round(tr.num('chromatic')) + 12 * tr.num('octave-change') + (0);
        const k = x.child('key'); if (k && k.has('fifths')) ev.push({ t: 'k', q, fifths: k.num('fifths') });
        break;
      }
      case 'backup': q = Math.max(0, q - x.num('duration') / div); break;
      case 'forward': q += x.num('duration') / div; max = Math.max(max, q); break;
      case 'note': {
        const chord = x.has('chord'), grace = x.child('grace'), dur = grace ? 0 : x.num('duration') / div;
        const at = chord ? last : q;
        if (!chord) { last = q; q += dur; max = Math.max(max, q); }
        const rest = x.has('rest'), cue = x.has('cue');
        const nots = x.all('notations');
        const fermata = nots.some(n => n.has('fermata'));
        if (fermata) M.marks.push({ k: 'fermata', q: at, end: at + dur });
        if (rest || cue) break;
        const n = { t: 'n', q: at, dur, voice: x.val('voice', '1'), staff: x.num('staff', 1), chord };
        n.flags = { eighth: 1, '16th': 2, '32nd': 3, '64th': 4 }[x.val('type')] || 0;
        const pt = x.child('pitch');
        if (pt) n.midi = STEP[pt.val('step')] + 12 * (pt.num('octave') + 1) + Math.round(pt.num('alter')) + transpose;
        else { n.unpitched = true; const u = x.child('unpitched'); n.disp = u ? (STEP[u.val('display-step')] ?? 0) + 12 * (u.num('display-octave', 4) + 1) : 60; }
        const inst = x.child('instrument'); if (inst) n.inst = inst.attr('id');
        if (grace) { n.grace = true; n.slash = grace.attr('slash') === 'yes'; n.type = x.val('type', 'eighth'); }
        for (const t of x.all('tie')) { if (t.attr('type') === 'start') n.tieStart = true; else n.tieStop = true; }
        const vel = parseFloat(x.attr('dynamics')); if (Number.isFinite(vel)) n.velPct = vel;
        for (const nn of nots) for (const y of nn.children) switch (y.name) {
          case 'slur': if (y.attr('type') === 'start') n.slurStart = (n.slurStart || 0) + 1; else if (y.attr('type') === 'stop') n.slurStop = (n.slurStop || 0) + 1; break;
          case 'articulations': for (const a of y.children) { (n.arts ??= {})[a.name] = true; if (a.name === 'caesura') M.marks.push({ k: 'caesura', q: at + dur }); } break;
          case 'ornaments': for (const a of y.children) {
            if (a.name === 'tremolo') { const k = parseInt(a.text) || 3, ty = a.attr('type', 'single'); if (ty === 'start') n.tremStart = k; else if (ty === 'stop') n.tremStop = k; else if (ty === 'unmeasured') n.trem = 3; else n.trem = k; }
            else if (a.name === 'trill-mark') n.trill = true;
            else if (/turn|mordent/.test(a.name)) n.orn = a.name;
            else if (a.name === 'wavy-line' && a.attr('type') === 'start') n.trill = true;
          } break;
          case 'technical': if (y.has('stopped')) n.muted = true; if (y.has('snap-pizzicato')) n.snap = true; if (y.has('harmonic')) n.harmonic = true; if (y.has('down-bow')) n.bow = 1; if (y.has('up-bow')) n.bow = -1; break;
          case 'arpeggiate': n.arp = y.attr('direction') === 'down' ? -1 : 1; break;
          case 'dynamics': for (const d of y.children) ev.push({ t: 'd', q: at, v: d.name, staff: n.staff }); break;
        }
        const ly = x.child('lyric');
        if (ly) { const tx = ly.val('text'); if (tx) { n.lyric = tx; n.syl = ly.val('syllabic', 'single'); part.hasLyrics = true; } }
        ev.push(n); break;
      }
      case 'direction': {
        const off = x.num('offset') / div, at = Math.max(0, q + off), staff = x.has('staff') ? x.num('staff') : 0;
        for (const dt of x.all('direction-type')) for (const y of dt.children) switch (y.name) {
          case 'dynamics': for (const d of y.children) ev.push({ t: 'd', q: at, v: d.name === 'other-dynamics' ? d.text.trim() : d.name, staff }); break;
          case 'wedge': { const ty = y.attr('type'); if (ty !== 'continue') ev.push({ t: 'w', q: at, k: ty === 'crescendo' ? 1 : ty === 'diminuendo' ? -1 : 0, n: y.attr('number', '1'), staff }); break; }
          case 'words': { const s = y.text.trim(); if (s) { ev.push({ t: 'x', q: at, s, staff }); M.marks.push({ k: 'words', q: at, s, top: x.attr('placement') !== 'below' }); } break; }
          case 'metronome': {
            const pm = parseFloat((y.val('per-minute') || '').replace(/[^\d.]+/g, ' ').trim());
            const u = BEAT[y.val('beat-unit')]; const dots = y.children.findIndex(c => c.name === 'beat-unit-dot') >= 0 ? 1.5 : 1;
            if (pm && u) M.marks.push({ k: 'metro', q: at, bpm: pm * u * dots }); break;
          }
          case 'segno': M.segno = true; break;
          case 'coda': M.coda = true; break;
          case 'pedal': ev.push({ t: 'p', q: at, on: /start|change|resume/.test(y.attr('type')), staff }); break;
          case 'octave-shift': break;   // MusicXML 的音高已经是实际音高
        }
        const s = x.child('sound'); if (s) readSound(s, M, at); break;
      }
      case 'sound': readSound(x, M, Math.max(0, q + x.num('offset') / div)); break;
      case 'barline': {
        const r = x.child('repeat'), e = x.child('ending');
        if (r) { if (r.attr('direction') === 'forward') M.repStart = true; else M.repEnd = parseInt(r.attr('times')) || 2; }
        if (e) { const nums = (e.attr('number') || '1').split(/[ ,.]+/).map(Number).filter(Boolean);
          if (e.attr('type') === 'start') M.endStart = nums; else M.endStop = nums; }
        if (x.has('fermata')) M.marks.push({ k: 'fermata', q: max, end: max });
        break;
      }
    }
    M.time = time; M.nominal = time[0] * 4 / time[1]; M.fill = Math.max(M.fill, max);
  });
}
function readSound(s, M, q) {
  const t = parseFloat(s.attr('tempo')); if (t > 0) M.marks.push({ k: 'tempo', q, bpm: t });
  if (s.attr('dacapo')) M.dacapo = true;
  if (s.attr('dalsegno')) M.dalsegno = true;
  if (s.attr('fine')) M.fine = true;
  if (s.attr('tocoda')) M.tocoda = true;
  if (s.attr('segno')) M.segno = true;
  if (s.attr('coda')) M.coda = true;
}

/** 展开反复、跳房子、D.C.、D.S.，得到实际演奏的小节顺序 */
export function playOrder(ms) {
  const n = ms.length;
  const volta = new Array(n).fill(null);               // 每小节属于第几房
  for (let i = 0; i < n; i++) if (ms[i].endStart) {
    let j = i; while (j < n && !ms[j].endStop) j++;
    if (j >= n) j = i;
    for (let k = i; k <= j; k++) volta[k] = ms[i].endStart;
  }
  const out = []; let i = 0, start = 0, pass = 1, jumped = false, toCoda = false; const done = new Set();
  let guard = 0;
  while (i < n && guard++ < n * 12) {
    const m = ms[i];
    if (m.repStart && start !== i) { start = i; pass = 1; }
    if (volta[i] && !jumped && !volta[i].includes(pass)) { i++; continue; }
    if (volta[i] && jumped) {                           // 跳回后只走最后一房
      let last = 0; for (let k = i; k < n && volta[k]; k++) last = Math.max(last, ...volta[k]);
      if (!volta[i].includes(last)) { i++; continue; }
    }
    out.push(i);
    if (jumped && m.fine) break;
    if (jumped && toCoda && m.tocoda) { const c = ms.findIndex((x, k) => k > i && x.coda); if (c > 0) { i = c; toCoda = false; continue; } }
    if (m.repEnd && !jumped && !done.has(i)) {
      if (pass < Math.max(m.repEnd, volta[i] ? Math.max(...volta[i]) + 1 : 0)) { pass++; if (pass >= m.repEnd && !volta[i]) done.add(i); if (volta[i]) done.add(i); i = start; continue; }
      done.add(i);
    }
    if (m.repEnd) { const next = volta[i + 1]; if (!next) { start = i + 1; pass = 1; } }
    else if (volta[i] && !volta[i + 1]) { start = i + 1; pass = 1; }
    if (!jumped && (m.dacapo || m.dalsegno)) {
      jumped = true; toCoda = true;
      i = m.dacapo ? 0 : Math.max(0, ms.findIndex(x => x.segno)); continue;
    }
    i++;
  }
  return out;
}
