import { double } from './doubling.js';
import { balance } from './balance.js';
import { playOrder, DYN } from './musicxml.js';
import { SECTIONS, matchSection, seatNumbers, altName } from './roster.js';
import { eraOf, strings, ERAS } from './forces.js';
import { interpret } from './interpret.js';
import { breathe } from './breath.js';
import { style, windStyle } from './style.js';

const PERC = new Set(Object.keys(SECTIONS).filter(k => SECTIONS[k].family === 'perc')), POLY = new Set(['piano', 'harp', 'celesta', 'organ', 'harpsichord', ...PERC]);
const STR = new Set(['violin1', 'violin2', 'viola', 'cello', 'double_bass', 'violin_solo', 'cello_solo']);
const VOX = /^(solo_[satb]|choir_[satb])$/;
const GMDRUM = { 27: 'whip', 31: 'snare', 35: 'bass_drum', 36: 'bass_drum', 37: 'snare', 38: 'snare', 39: 'whip', 40: 'snare', 41: 'tenor_drum', 43: 'tenor_drum', 45: 'tenor_drum', 47: 'tenor_drum', 48: 'tenor_drum', 50: 'tenor_drum', 42: 'cymbals', 44: 'cymbals', 46: 'cymbals', 49: 'cymbals', 51: 'sus_cymbal', 52: 'tamtam', 53: 'sus_cymbal', 55: 'cymbals', 56: 'cowbell', 57: 'cymbals', 59: 'sus_cymbal', 54: 'tambourine', 58: 'ratchet', 60: 'tenor_drum', 61: 'tenor_drum', 62: 'tenor_drum', 63: 'tenor_drum', 64: 'tenor_drum', 65: 'tenor_drum', 66: 'tenor_drum', 67: 'cowbell', 68: 'cowbell', 69: 'maracas', 70: 'maracas', 73: 'ratchet', 74: 'ratchet', 75: 'woodblock', 76: 'woodblock', 77: 'woodblock', 80: 'triangle', 81: 'triangle', 83: 'sleigh_bells', 85: 'castanets' };

/** 把总谱变成一场演出：先定编制，再通读总谱决定怎么演，最后落实成每个音什么时候、由谁、多强、用什么奏法演奏。
 *  声音和动作都只看这里的结果，所以看到的和听到的是同一个决定 */
export function perform(score, opt = {}) {
  const order = opt.repeats === false ? score.measures.map((_, i) => i) : playOrder(score.measures);
  const Q0 = []; let Q = 0;
  for (const m of order) { Q0.push(Q); Q += score.measures[m].len; }
  const totalQ = Q, era = opt.era || eraOf(score);
  const notes = [], curves = {}, seats = {}, warnings = [...score.warnings];
  const used = {};                                     // 已占用的席位
  const list = [], own = new Set(score.parts.map(p => p.section));
  for (const part of score.parts) {
    if (!part.section) {                                 // 认不出的声部不丢掉：按音域请最接近的乐器来演
      const ms = part.measures.flat().filter(e => e.t === 'n' && e.midi != null).map(e => e.midi).sort((a, b) => a - b); if (!ms.length) continue; const m = ms[ms.length >> 1]; part.section = m > 79 ? 'flute' : m > 62 ? 'clarinet' : m > 50 ? 'horn' : m > 40 ? 'bassoon' : 'tuba'; warnings.push(`认不出声部“${part.name || '未命名'}”，按音域请${SECTIONS[part.section].zh}来演`); }
    { const alt = altName(part.name); if (alt && part.measures.some(m => m.some(e => e.t === 'n')) && SECTIONS[part.section] && !alt.includes(SECTIONS[part.section].zh)) (score.subs ??= new Set()).add(`${alt}由${SECTIONS[part.section].zh}代替`); }
    if (part.section === 'percussion') splitPercussion(part, list, warnings);
    else if (part.section === 'choir_mixed') splitChoir(part, list);
    else if (part.section === 'continuo') {               // 通奏低音：大提琴、低音提琴拉低音，羽管键琴照着和声补和弦
      if (!own.has('cello')) list.push({ part, section: 'cello', pick: e => e.staff !== 2 || part.staves < 2, sub: ':vc' });
      if (!own.has('double_bass')) list.push({ part, section: 'double_bass', pick: null, sub: ':cb', shift: -12 });
      if (!own.has('harpsichord')) list.push({ part, section: 'harpsichord', pick: null, sub: ':cemb', fill: part.staves < 2 });
    } else list.push({ part, section: part.section, pick: null });
  }
  const pool = strings(era, list);
  // 所有声部的力度记号，按演奏顺序展开；某个声部漏标时用来参考别人
  const allD = []; order.forEach((mi, k) => { for (const part of score.parts) { const M = part.measures[mi] || []; for (const e of M) if (e.t === 'd' && DYN[(e.v || '').toLowerCase()]) allD.push({ q: Q0[k] + e.q, v: DYN[e.v.toLowerCase()], p: part, end: M.some(w => w.t === 'w' && w.k && w.q < e.q - .01 && w.q > e.q - 4.01) }); } }); allD.sort((a, b) => a.q - b.q);
  const R = [];
  for (const L of list) {
    const { part, section, pick } = L, S = SECTIONS[section], str = STR.has(section), vox = VOX.test(section), poly = POLY.has(section);
    let mine; const max = pool[section] || (section.startsWith('choir') ? Math.round(S.players * ({ baroque: .45, classical: .7 }[era] || 1)) : S.players);
    const u = used[section] ??= new Set();
    if (str || section.startsWith('choir')) mine = range(1, max);
    else if (poly || section.startsWith('solo')) mine = [section === 'harp' ? Math.min(2, u.size + 1) : 1];
    else {
      mine = seatNumbers(part.name, 1);
      let width = 1, on = 0; const ch = {};
      for (const m of part.measures) { const c = new Map(); for (const e of m) if (e.t === 'n' && !e.grace) { const k = e.q.toFixed(3); c.set(k, (c.get(k) || 0) + 1); } for (const v of c.values()) { on++; for (let k = 2; k <= v; k++) ch[k] = (ch[k] || 0) + 1; } }
      const few = /\d/.test(part.name) && mine.length === 1 ? on * .05 : 0; for (const k in ch) if (ch[k] > few) width = Math.max(width, +k);      // “长笛 1”里偶尔出现的双音不算两个人
      while (mine.length < Math.min(width, 4)) mine.push(Math.max(...mine) + 1);
      if (mine.some(x => u.has(x))) { let k = Math.max(0, ...u); mine = mine.map(() => ++k); }
    }
    if (!str && !vox) mine = [...new Set(mine.map(x => (x - 1) % S.players + 1))];
    for (const x of mine) u.add(x);
    seats[section] = Math.max(seats[section] || 0, ...mine);
    const id = part.id + (pick ? ':' + section : '') + (L.sub || '');
    R.push({ ...L, id, mine, str, vox, poly, pl: mine.length, solo1: str && /\bsolo\b/i.test(part.name) && !/_solo/.test(section), ...readLine(part, section, pick, order, score, Q0, { str, allD, shift: L.shift || 0 }) });
  }
  if (!R.length || !R.some(r => r.M.length)) return { title: score.title, composer: score.composer, notes: [], curves: {}, beats: [], seats: {}, duration: 0, lead: 0, warnings };
  for (const r of R) if (r.fill) realizeBass(r, R, order, score, Q0);
  divide(R, order, Q0, score);
  const I = interpret({ score, order, Q0, totalQ, R: R.filter(r => r.M.length), era }), T = I.T;
  R.filter(r => r.M.length).forEach((r, i) => { const res = playLine(r, i, score, I, T, order, Q0); curves[r.id] = res.curve; for (const n of res.notes) { n.part = r.id; notes.push(n); } });
  notes.sort((a, b) => a.t - b.t || a.midi - b.midi);
  if (I.style.dbl) double(notes, seats);
  balance(notes);
  for (const n of notes) if (n.rg) { n.gd = (n.gd || 0) + n.rg; delete n.rg; }
  breathe(notes, I);
  const beats = [];
  order.forEach((mi, k) => { const m = score.measures[mi], unit = 4 / m.time[1]; const comp = m.time[1] >= 8 && m.time[0] % 3 === 0 && m.time[0] > 3 ? 3 : 1;
    const of = Math.round(m.time[0] / comp) || 1, cnt = Math.ceil(m.len / (unit * comp) - 1e-6), up = k === 0 && cnt < of ? of - cnt : 0;   // 弱起小节从后几拍算起
    for (let b = 0, n = 1 + up; b < m.len - 1e-6; b += unit * comp, n++) beats.push({ t: T(Q0[k] + b), m: mi, n, of, num: m.number }); });
  const lead = opt.lead ?? 6.5;                        // 开头留出指挥起拍
  for (const n of notes) n.t += lead;
  for (const b of beats) b.t += lead;
  for (const c of Object.values(curves)) for (const p of c) p[0] += lead;
  const duration = notes.reduce((a, n) => Math.max(a, n.t + n.d), 0) + 3.5;
  const plan = summary(I, R.filter(r => r.M.length), T, lead, Q0, order, score);
  return { title: [score.title, score.movement].filter((x, i, a) => x && a.indexOf(x) === i).join(' · '), composer: score.composer, notes, curves, beats, seats, duration, lead, era, plan, subs: [...(score.subs || [])], eraZh: ERAS[era].zh, warnings: [...new Set(warnings)] };
}
/** 给导播、指挥和界面看的演奏方案（秒） */
function summary(I, R, T, lead, Q0, order, score) {
  const t = q => T(q) + lead, K = order.length, line = []; let last = null;
  for (let k = 0; k < K; k++) { const ids = R.map((r, i) => i).filter(i => I.role[i][k] >= 1).map(i => R[i].section), sec = [...new Set(R.map((r, i) => i).filter(i => I.role[i][k] === .5).map(i => R[i].section))], key = [...new Set(ids)].sort().join() + '|' + sec.join(); if (key !== last) { line.push({ t: t(Q0[k]), k, lead: [...new Set(ids)], main: R[I.lead[k]].section, no: Math.min(...R[I.lead[k]].mine), second: sec }); last = key; } }
  return { era: I.era, cls: I.cls, fixed: I.fixed, line, segs: I.seg.map(s => ({ t: t(s.q0), t1: t(s.q1), bar: score.measures[order[s.k0]].number, bpm: Math.round(s.bpm), what: s.what, lyr: +s.lyr.toFixed(2), en: +s.en.toFixed(2), lead: R[s.lead].section, lim: s.lim })), phr: I.phr.map(p => ({ t: t(p.q0), t1: t(p.q1), pk: t(p.pk), s: R[p.r]?.section })), log: I.log.map(x => ({ ...x, t: t(x.q), q: undefined })), bars: Q0.map((q, k) => ({ t: t(q), en: +I.en[k].toFixed(3), lyr: +I.lyr[k].toFixed(3), num: score.measures[order[k]].number })) };
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

function splitPercussion(part, list, warnings) {
  const kinds = new Map();
  const kind = n => {
    if (n.drum != null) return GMDRUM[n.drum] ?? null;
    const i = part.instruments[n.inst]; let k = matchSection(i?.name) || matchSection((i?.sound || '').replace(/[.\-]/g, ' ')) || (i?.unpitched != null ? GMDRUM[i.unpitched] : null);
    if (!k && Object.keys(part.instruments).length <= 1) k = matchSection(part.name);
    return k;
  };
  for (const m of part.measures) for (const e of m) if (e.t === 'n') { const k = kind(e); if (!k) warnings.push(`打击乐声部“${part.name}”里有认不出的乐器`); else kinds.set(k, 1); }
  for (const k of kinds.keys()) list.push({ part, section: k, pick: n => kind(n) === k });
}
function splitChoir(part, list) {
  const two = part.staves > 1;
  // 每小节里：上谱表分女高、女低，下谱表分男高、男低；同一谱表按声部号或音高分
  for (const m of part.measures) for (let st = 1; st <= (two ? 2 : 1); st++) {
    const ns = m.filter(e => e.t === 'n' && (!two || e.staff === st)), vs = [...new Set(ns.map(n => n.voice))].sort((a, b) => a - b);
    const names = two ? (st === 1 ? ['s', 'a'] : ['t', 'b']) : ['s', 'a', 't', 'b'];
    if (vs.length >= names.length) for (const n of ns) n._c = names[Math.min(names.length - 1, vs.indexOf(n.voice))];
    else { const by = new Map(); for (const n of ns) { const k = n.q.toFixed(3) + n.voice; (by.get(k) ?? by.set(k, []).get(k)).push(n); }
      for (const g of by.values()) { g.sort((a, b) => b.midi - a.midi); g.forEach((n, i) => { n._c = g.length === 1 ? '*' : names[Math.min(names.length - 1, Math.floor(i * names.length / g.length))]; }); } }
    for (const n of ns) n._names = names;
  }
  for (const v of two || part.measures.flat().some(n => n._c && n._c !== '*') ? ['s', 'a', 't', 'b'] : ['s'])
    list.push({ part, section: 'choir_' + v, pick: n => n._c === v || (n._c === '*' && n._names.includes(v)) });
}


const NOSW = new Set(['timpani', ...PERC]);
/** 同一个弦乐或合唱声部写成几行时，按每小节实际有几行在动来分人；只有一行时大家一起 */
function divide(R, order, Q0, score) {
  const by = {}; for (const r of R) if (r.str || r.section.startsWith('choir')) (by[r.section] ??= []).push(r);
  for (const L of Object.values(by)) { if (L.length < 2) { if (L[0].solo1) L[0].pl = 1; continue; } const K = order.length, act = L.map(r => { const a = new Uint8Array(K); let k = 0; for (const n of r.M) { while (k + 1 < K && Q0[k + 1] <= n.q + 1e-6) k++; for (let j = k; j < K && Q0[j] < n.q + n.dur - 1e-6; j++) a[j] = 1; } return a; });
    for (let j = 0; j < L.length; j++) { const a = act[j]; for (let k = 1; k < K; k++) if (!a[k] && a[k - 1] && a.subarray(k, k + 3).some(x => x)) a[k] = 1; }      // 只歇一两小节的，人不重新分
    const all = L[0].mine, solo = L.findIndex(r => r.solo1);
    L.forEach((r, j) => { r.who = k => { if (j === solo) return [all[0]]; const on = L.map((_, i) => i).filter(i => act[i][k] && i !== solo), p = solo >= 0 && act[solo][k] ? all.slice(1) : all, i = Math.max(0, on.indexOf(j)), c = on.length || 1; return p.slice(Math.floor(i * p.length / c), Math.max(Math.floor(i * p.length / c) + 1, Math.floor((i + 1) * p.length / c))); }; r.pl = j === solo ? 1 : Math.max(1, Math.round(all.length / Math.max(1, L.length))); }); }
}
/** 通奏低音的和弦：每拍看其他声部正在响的音，右手在中间音区补三四个音，尽量少移动 */
function realizeBass(r, R, order, score, Q0) {
  const others = R.filter(x => x !== r && !x.fill && x.M.length && !PERC.has(x.section)), bass = r.M.filter(n => !n.grace), out = [...bass.map(n => ({ ...n, slurIn: false, slurOut: false, staff: 2, vr: 1, vn: 2 }))]; let last = [60, 64, 67], lastPc = '';
  const ns = others.flatMap(o => o.M.filter(n => !n.grace && n.midi != null)).concat(bass).sort((a, b) => a.q - b.q); let i0 = 0;
  order.forEach((mi, k) => { const m = score.measures[mi], u = m.time[1] === 8 && m.time[0] % 3 === 0 ? 1.5 : m.time[1] === 8 ? m.len : m.time[1] === 2 ? 2 : 1; for (let b = 0; b < m.len - 1e-6; b += u) { const q = Q0[k] + b, e = Math.min(q + u, Q0[k] + m.len), pc = new Float64Array(12); while (i0 < ns.length && ns[i0].q + 8 < q) i0++; let any = false; for (let i = i0; i < ns.length && ns[i].q < e - 1e-6; i++) { const n = ns[i], a = Math.max(q, n.q), z = Math.min(e, n.q + n.dur); if (z > a + 1e-6) { pc[n.midi % 12] += (z - a) * (a - q < .01 ? 1.6 : .8); if (bass.includes(n)) any = true; } }
    if (!any) { lastPc = ''; continue; } const best = [...pc.keys()].filter(p => pc[p] > 0).sort((a, b) => pc[b] - pc[a]).slice(0, 4).filter((p, i, a) => i < 3 || pc[p] > pc[a[0]] * .45), key = [...best].sort((a, b) => a - b).join(); if (key === lastPc) { for (const n of out.slice(-last.length)) if (n.chd) n.dur += e - q; continue; } lastPc = key;
    const v = best.map(p => { let x = 53 + ((p - 53) % 12 + 12) % 12, c = [x, x + 12].filter(y => y < 77); return c.sort((a, b) => Math.min(...last.map(l => Math.abs(l - a))) - Math.min(...last.map(l => Math.abs(l - b))))[0]; }).sort((a, b) => a - b); last = v; v.forEach((y, i) => out.push({ t: 'n', q, dur: e - q, midi: y, staff: 1, voice: '1', chord: i > 0, qm: b, m: mi, vr: 0, vn: 2, chd: 1, arp: v.length > 2 && b === 0 ? 1 : 0, flags: 0 })); } });
  r.M = out.sort((a, b) => a.q - b.q || (a.staff - b.staff)); r.realized = true;
}
// —— 一个声部 ——
const SF = /^(sf|sfz|sffz|fz|rf|rfz|sfp|sfpp|fp)$/;
/** 读一个声部：按演奏顺序铺开，得到音符（连音线已合并）、力度曲线、重音 */
function readLine(part, section, pick, order, score, Q0, { str, allD = [], shift = 0 }) {
  // 1. 按演奏顺序铺开
  const N = [], D = [], W = [], acc = [], words = []; let fifths = 0, pizz = false, mute = false, who = null, tech = null, sul = null; const open = {};
  order.forEach((mi, k) => {
    const base = Q0[k], evs = [...(part.measures[mi] || [])].map((e, i) => [e, i]).sort((a, b) => a[0].q - b[0].q || (a[0].t === 'n') - (b[0].t === 'n') || a[1] - b[1]).map(x => x[0]);
    const voices = [...new Set(evs.filter(e => e.t === 'n' && !e.grace && (!pick || pick(e))).map(e => e.staff * 100 + +e.voice))].sort((a, b) => a - b);
    for (const e of evs) {
      const q = base + e.q;
      if (e.t === 'n') { if (pick && !pick(e)) continue;
        N.push({ ...e, ...(shift && e.midi != null ? { midi: e.midi + shift < 28 ? e.midi : e.midi + shift } : {}), tech: tech || undefined, sul: sul ?? undefined, q, qm: e.q, m: mi, pizz, mute: mute || e.muted, who, fifths, vr: Math.max(0, voices.indexOf(e.staff * 100 + +e.voice)), vn: voices.length || 1 }); }
      else if (e.t === 'k') fifths = e.fifths;
      else if (e.t === 'd') { const v = (e.v || '').toLowerCase(); if (DYN[v]) D.push({ q, v: DYN[v] }); else if (SF.test(v)) { acc.push({ q, s: /^sff/.test(v) ? .19 : .14 }); if (/p$/.test(v)) { D.push({ q, v: DYN.f, tmp: true }); D.push({ q: q + .4, v: /pp$/.test(v) ? DYN.pp : DYN.p }); } } }
      else if (e.t === 'w') { const key = e.n + '/' + e.staff; if (e.k) open[key] = { q, k: e.k }; else if (open[key]) { W.push({ q0: open[key].q, q1: q, k: open[key].k }); delete open[key]; } }
      else if (e.t === 'x') {
        const s = e.s.toLowerCase(); words.push({ q, s: e.s });
        if (/sul pont|am steg|ponticello|au chevalet/.test(s)) tech = 'pont'; else if (/sul tasto|flautando|griffbrett|sur la touche/.test(s)) tech = 'tasto'; else if (/col legno/.test(s) && !/tratto/.test(s)) tech = 'legno'; else if (/naturale|\bnat\b|\bord\b|ordinario|modo ord|gewöhnlich|position nat|\barco\b/.test(s)) tech = null;
        if (/sul g|g.?saite|sul iv/.test(s)) sul = 0; else if (/sul d\b/.test(s)) sul = 1; else if (sul != null && /sul|naturale|dim|loco/.test(s)) sul = null;
        if (/pizz/.test(s)) pizz = true; if (/\barco\b|bogen/.test(s)) pizz = false;
        if (/con sord|mit dämpf|sourdine(?!s? ôt)|con sourd|mettez.*sourd|gestopft|muted|bouch/.test(s)) mute = true; if (/senza sord|sans sourd|ôtez|ohne dämpf|via sord|open|offen/.test(s)) mute = false;
        if (/\bcresc/.test(s)) W.push({ q0: q, q1: null, k: 1 }); else if (/\b(dim|decresc|morendo|calando|perdendo)/.test(s)) W.push({ q0: q, q1: null, k: -1 });
        if (/^(1\.?|i\.?|1°|1º|solo|1\.? ?solo|i\.? solo)$/.test(s)) who = 'one'; else if (/^(2\.?|ii\.?)$/.test(s)) who = 'two'; else if (/^(a ?2|à ?2|zu ?2|a ?due|tutti|unis\.?)/.test(s)) who = 'all';
      }
    }
  });
  // 2. 力度曲线
  // 电子乐谱常漏标力度：休止之后重新进来、自己没有记号，而同时别的声部都标了同一个力度，就跟着他们
  D.sort((a, b) => a.q - b.q);
  { let end = 0; const add = []; for (const n of N) { if (n.grace) continue; if (n.q - end >= 1.99 && !D.some(d => d.q > end - .01 && d.q < n.q + 1.01)) {
      const near = allD.filter(d => d.p !== part && !(d.end && d.q > n.q + .51) &&      // 同一小节里渐强、渐弱的终点不算：那是别人句子的收尾，不是这里的起点
        d.q > n.q - .51 && d.q < n.q + 2.01), own = [...D, ...add].filter(d => d.q <= n.q).sort((a, b) => a.q - b.q).pop()?.v;
      if (near.length && own != null && Math.max(...near.map(d => d.v)) - Math.min(...near.map(d => d.v)) < .14) { const v = near[0].v; if (Math.abs(v - own) > .2) add.push({ q: n.q, v }); } } end = Math.max(end, n.q + n.dur); } D.push(...add); }
  D.sort((a, b) => a.q - b.q); W.sort((a, b) => a.q0 - b.q0);
  const endQ = Q0.length ? Q0[Q0.length - 1] + score.measures[order[order.length - 1]].len : 0;
  const pts = []; let cur = .5, w = 0;
  if (D.length) cur = D[0].v; pts.push([0, cur]);
  const items = [...D.map(d => ({ q: d.q, d })), ...W.map(x => ({ q: x.q0, w: x }))].sort((a, b) => a.q - b.q || (a.w ? 1 : -1));
  let busy = -1;
  for (const it of items) {
    if (it.d) { if (it.q < busy - 1e-6) continue; pts.push([it.q, cur], [it.q, it.d.v]); cur = it.d.v; }
    else { const x = it.w; if (x.q0 < busy - 1e-6) continue;
      const next = D.find(d => d.q > x.q0 + 1e-6); let q1 = x.q1 ?? Math.min(next ? next.q : endQ, x.q0 + 32);
      let target = next && next.q >= q1 - .26 && next.q <= q1 + 2.01 && (next.v - cur) * x.k > 0 ? next.v : Math.max(.12, Math.min(.95, cur + x.k * (x.q1 == null ? .25 : .16)));
      pts.push([x.q0, cur]); const D0 = q1 - x.q0, dv = target - cur;
      if (D0 >= 6 && Math.abs(dv) > .12) for (const u of [.25, .45, .6, .75, .88]) pts.push([x.q0 + D0 * u, cur + dv * (dv > 0 ? u ** 1.75 : 1 - (1 - u) ** 1.25)]);      // 长的渐强先压住，力气留到最后一段；长的渐弱先放一点，再慢慢收
      pts.push([q1, target]); cur = target; busy = q1; }
  }
  // 真人换力度不是拨开关：换之前半拍就开始准备，拍点上到位八成，再用一拍站稳
  { const raw = pts.splice(0), at = (i, q) => { const a = raw[i], b = raw[i + 1]; return !b ? a[1] : b[0] > a[0] ? a[1] + (b[1] - a[1]) * (q - a[0]) / (b[0] - a[0]) : a[1]; };
    for (let i = 0; i < raw.length; i++) { const [q, v] = raw[i], n = raw[i + 1]; if (n && Math.abs(n[0] - q) < 1e-6 && Math.abs(n[1] - v) > .03) { const D = n[1] - v, p = raw[i - 1], z = raw[i + 2], le = Math.min(.5, p ? (q - p[0]) * .5 : 0), la = Math.min(1, z ? (z[0] - q) * .5 : 1); if (le > 0) pts.push([q - le, at(i - 1, q - le)]); pts.push([q, v + D * .2], [q, v + D * .8], [q + la, at(i + 1, q + la)]); i++; } else pts.push(raw[i]); } }
  const level = q => { let v = pts[0][1]; for (let i = 0; i < pts.length; i++) { if (pts[i][0] <= q + 1e-6) v = pts[i][1]; else { const a = pts[i - 1]; if (a && pts[i][0] > a[0]) v = a[1] + (pts[i][1] - a[1]) * (q - a[0]) / (pts[i][0] - a[0]); break; } } return v; };
  let li = 0; const lev = q => { if (pts.length < 40) return level(q); while (li > 0 && pts[li][0] > q) li--; while (li + 1 < pts.length && pts[li + 1][0] <= q + 1e-6) li++; const a = pts[li], b = pts[li + 1]; return b && b[0] > a[0] ? a[1] + (b[1] - a[1]) * Math.max(0, q - a[0]) / (b[0] - a[0]) : a[1]; };
  const accAt = new Map(acc.map(a => [a.q.toFixed(3), a.s]));

  // 3. 连音线合并；圆滑线状态
  const tied = new Map(), M = [];
  let slur = {};
  for (const n of N) {
    const key = n.staff + '/' + n.voice, tk = n.midi + '/' + n.staff;
    if (n.tieStop && !n.grace) { const p = tied.get(tk); if (p && Math.abs(p.q + p.dur - n.q) < .02) { p.dur += n.dur; p.arts = p.arts || n.arts; if (n.slurStop) { slur[key] = Math.max(0, (slur[key] || 0) - n.slurStop); p.slurOut = false; } if (n.slurStart) { slur[key] = (slur[key] || 0) + n.slurStart; p.slurOut = true; } if (!n.tieStart) tied.delete(tk); continue; } }
    if (n.chord && M.length) { n.slurIn = M[M.length - 1].slurIn; n.slurOut = M[M.length - 1].slurOut; if (n.slurStart || n.slurStop) slur[key] = Math.max(0, (slur[key] || 0) + (n.slurStart || 0) - (n.slurStop || 0)); }
    else { n.slurIn = (slur[key] || 0) > 0; slur[key] = Math.max(0, (slur[key] || 0) + (n.slurStart || 0) - (n.slurStop || 0)); n.slurOut = slur[key] > 0; }
    if (n.tieStart) tied.set(tk, n);
    M.push(n);
  }
  return { M, pts, lev, accAt, words, endQ };
}

/** 演奏一个声部：分给乐师，按演奏方案定下每个音的时刻、长短、奏法、音色 */
function playLine(P, ri, score, I, T, order, Q0) {
  const { M, section, mine, str, vox, poly, part } = P, { lev, accAt } = P;
  // 一句里的起伏加进力度：主角幅度大，陪衬跟着呼吸但幅度小；长音中间也照着走
  const amp = q => { const r = I.roleAt(ri, q), k = I.barOf(q); return (.022 + .05 * I.lyr[k]) * (r >= 1 ? 1 : r > 0 ? .75 : .45) * I.style.swell * (section.startsWith('solo_') ? .8 : 1); }, V = (q, v) => clamp(v + (NOSW.has(section) ? 0 : amp(q) * I.arch(q) * (1 - .5 * Math.max(0, v - .75) / .25)));
  const pts = []; { const src = P.pts, end = P.endQ, qs = new Set(src.map(p => p[0])); let i = 0; const st = .5; for (let q = 0; q <= end + st; q += st) { while (i < src.length && src[i][0] <= q + 1e-6) { pts.push([src[i][0], V(src[i][0], src[i][1])]); i++; } if (!qs.has(q) && q <= end) pts.push([q, V(q, P.lev(q))]); } for (; i < src.length; i++) pts.push(src[i]); }
  const curve = pts.map(([q, v]) => [T(q), +v.toFixed(4)]), lv = q => V(q, lev(q)), cut = q => { const c = I.cuts.find(c => Math.abs(c.q - q) < .02); return c ? c.gap * .9 + .04 : 0; };
  // 同一条旋律线里前后音的关系，决定弓法和吐音
  { const by = {}; for (const n of M) if (!n.grace && !n.chord) (by[n.vr] ??= []).push(n); for (const L of Object.values(by)) L.forEach((n, i) => { n.nx = L[i + 1]; n.pv = L[i - 1]; }); }
  const out = [];
  const groups = new Map(); for (const n of M) { const g = n.q.toFixed(4) + '/' + n.vr + (n.grace ? 'g' + M.indexOf(n, 0) : ''); if (n.grace && n.chord) { const l = [...groups.values()].pop(); if (l) { l.push(n); continue; } } (groups.get(g) ?? groups.set(g, []).get(g)).push(n); }
  let grace = []; const prevEnd = {}; let tr2 = null;
  for (const g of groups.values()) {
    if (g[0].grace) { grace.push(g); continue; }
    const n0 = g[0], q = n0.q, dur = Math.max(...g.map(x => x.dur)), pool = P.who ? P.who(I.barOf(q)) : mine, k = pool.length;
    let set = pool;
    if (!poly && n0.vn > 1) { const a = Math.floor(n0.vr * k / n0.vn), b = Math.max(a + 1, Math.floor((n0.vr + 1) * k / n0.vn)); set = pool.slice(Math.min(a, k - 1), Math.max(b, 1)); if (!set.length) set = [pool[k - 1]]; }
    let L = lv(q); if (section.startsWith('solo_')) L = .27 + .74 * L;      // 独唱要越过乐队，“弱”也唱得实（对照卡拉扬《贝九》：原来弱唱段低了 5–8 分贝）
    if (!poly && !str && !section.startsWith('choir') && g.length === 1 && n0.vn === 1 && k > 1) {
      if (n0.who === 'one') set = [mine[0]]; else if (n0.who === 'two') set = [mine[1]]; else if (n0.who !== 'all' && L < .66) set = [mine[0]];
      if (set.length === 1) L += .05;                    // 独奏时吹得实一点，免得和齐奏之间落差太大
    }
    const sorted = [...g].sort((a, b) => b.midi - a.midi), c = sorted.length;
    const assign = sorted.map((_, i) => poly || c === 1 ? set : set.length >= c ? set.filter((_, j) => Math.floor(j * c / set.length) === i) : [set[Math.min(set.length - 1, i % set.length)]]);
    const t0 = T(q), t1 = T(q + dur) - cut(q + dur), span = t1 - t0;
    const col = I.colour(ri, q), role = I.roleAt(ri, q), nq = n0.nx ? n0.nx.q : 1e9, ioi = nq < 1e8 ? T(nq) - t0 : 9, ctx = { col, role, ioi, span, L, n: n0, T, kind: section, era: I.style, cls: I.cls, bpm: I.bpmAt(q), en: I.en[I.barOf(q)] };
    const a = n0.arts || {}, stacc = a.staccato, spicc = a.staccatissimo || a.spiccato, ten = a.tenuto, detached = a['detached-legato'];
    let boost = (a.accent ? .08 : 0) + (a['strong-accent'] ? .13 : 0) + (accAt.get(q.toFixed(3)) || 0); boost *= 1.25 - .45 * L;      // 本来就响的时候，重音能加的余地小
    const onBeat = Math.abs(q - Math.round(q)) < .01 ? .015 : -.01;
    const sy = n0.trem || n0.tremStart || n0.tremStop ? null : str && !n0.pizz ? style(ctx) : !poly ? windStyle(ctx) : null; if (sy?.boost) boost += sy.boost;
    const len = d => sy ? sy.len(d) : spicc ? Math.min(.16, d * .4) : stacc ? Math.min(.28, d * (ten || detached ? .75 : .5)) : n0.slurOut ? d + .015 : ten ? d * .98 : Math.max(d - .09, d * .88);
    const rg = poly && !/piano|celesta|harp|organ/.test(section) ? 0 : (role >= 1 ? 1.3 : role > 0 ? .3 : -1.1 * Math.min(1, .5 + I.lyr[I.barOf(q)])) * (section === 'timpani' ? 0 : 1), sty = { ...(sy?.par || {}), rg };
    const mk = (n, i, t, d, extra) => out.push({ s: section, w: assign[i], midi: n.midi ?? n.disp ?? 60, t, d: Math.max(.03, d), v: clamp((n.vel ?? L) + boost + onBeat), ac: boost > .01 ? boost : undefined, art: n.pizz && str ? (n.snap ? 'snap' : 'pizz') : 'arco', leg: n.slurIn && !stacc && !spicc, short: sy ? sy.short : !!(stacc || spicc), ...sty, ...(n.tech ? { tech: n.tech } : {}), ...(n.sul != null ? { sul: n.sul } : {}), ...(n.harmonic ? { flag: 1 } : {}), ...(n.bow ? { dn: n.bow } : {}), mute: n.mute || undefined, m: n.m, qm: n.qm, ...(vox ? { ly: n.lyric, syl: n.syl, cont: !n.lyric || undefined } : {}), ...extra });
    // 倚音
    if (grace.length) { const gd = Math.min(.1, .35 / grace.length, 60); grace.forEach((gg, gi) => gg.sort((x, y) => y.midi - x.midi).forEach((x, i) => { const t = t0 - gd * (grace.length - gi); if (t > 0) out.push({ s: section, w: poly || gg.length === 1 ? set : assign[Math.min(i, assign.length - 1)], midi: x.midi ?? 60, t, d: gd, v: clamp(L - .03), art: n0.pizz && str ? 'pizz' : 'arco', leg: gi > 0, m: n0.m, ...(vox ? { cont: true } : {}) }); })); grace = []; }
    const reps = (k, fl) => Math.pow(.5, k + (fl || 0));
    if (n0.tremStart) { tr2 = { g, assign, t0, q, k: n0.tremStart, fl: n0.flags, dur, sorted, L }; continue; }
    if (tr2 && n0.tremStop) {
      const total = T(q + dur) - tr2.t0, r = Math.max(.075, T(tr2.q + reps(tr2.k, tr2.fl)) - tr2.t0), cnt = Math.max(2, Math.round(total / r)), dd = total / cnt;
      for (let i = 0; i < cnt; i++) { const src = i % 2 ? sorted : tr2.sorted; src.forEach((n, j) => mk(n, Math.min(j, assign.length - 1), tr2.t0 + i * dd, dd + .01, { leg: i > 0, fast: true })); }
      tr2 = null; continue;
    }
    if (n0.trem) {
      const r = T(q + reps(n0.trem, n0.flags)) - t0;
      if (r < .082 || section === 'timpani' && n0.trem >= 3 || (poly && r < .1)) sorted.forEach((n, i) => mk(n, i, t0, n0.slurOut || n0.tieStart ? span : span * .97, { trem: true, leg: false }));
      else { const cnt = Math.max(1, Math.round(span / r)); for (let i = 0; i < cnt; i++) sorted.forEach((n, j) => mk(n, j, t0 + i * span / cnt, span / cnt * .86, { leg: false, fast: true })); }
      continue;
    }
    if (n0.trill && n0.midi != null) {
      if (PERC.has(section) && !/glock|xylo|vibra|marimba|crot|bells/.test(section)) { sorted.forEach((n, i) => mk(n, i, t0, span, { trem: true })); continue; }
      const up = upper(n0.midi, n0.fifths), cnt = Math.max(3, Math.round(span / .072) | 1), dd = span / cnt;
      for (let i = 0; i < cnt; i++) mk(n0, 0, t0 + i * dd, dd + .012, { midi: i % 2 ? up : n0.midi, leg: i > 0 || n0.slurIn, fast: true }); continue;
    }
    if (n0.orn && n0.midi != null) {
      const up = upper(n0.midi, n0.fifths), dn = lower(n0.midi, n0.fifths), o = n0.orn, x = n0.midi, dd = Math.min(.09, span / 6);
      const seq = o === 'mordent' ? [x, dn, x] : o === 'inverted-mordent' ? [x, up, x] : o.startsWith('inverted') ? [dn, x, up, x] : [up, x, dn, x];
      seq.forEach((mm, i) => mk(n0, 0, t0 + i * dd, i === seq.length - 1 ? len(span) - i * dd : dd + .01, { midi: mm, leg: i > 0, fast: i < seq.length - 1 })); continue;
    }
    sorted.forEach((n, i) => { const e = T(n.q + n.dur) - cut(n.q + n.dur) - t0; mk(n, i, t0 + (n.arp ? (n.arp > 0 ? c - 1 - i : i) * Math.min(.045, .3 / c) : 0), len(e), a['strong-accent'] ? { d: len(e) * .85 } : {}); });
  }
  if (tr2) tr2.sorted.forEach((n, i) => out.push({ s: section, w: tr2.assign[i], midi: n.midi ?? 60, t: tr2.t0, d: T(tr2.q + tr2.dur) - tr2.t0, v: tr2.L, art: 'arco', trem: true, m: n.m }));
  if (poly) for (const n of out) if (PERC.has(section)) n.w = [1];
  return { notes: out, curve };
}
const clamp = v => Math.max(.05, Math.min(1, v));
const scale = f => { const s = new Set(); for (let i = -1; i < 6; i++) s.add((((i + f) * 7) % 12 + 12) % 12); return s; };
const upper = (m, f = 0) => scale(f).has((m + 1) % 12) && !scale(f).has((m + 2) % 12) ? m + 1 : scale(f).has((m + 2) % 12) ? m + 2 : m + 1;
const lower = (m, f = 0) => scale(f).has((m + 11) % 12) ? m - 1 : m - 2;
