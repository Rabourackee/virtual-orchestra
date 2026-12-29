// 把 LilyPond 源谱（Mutopia 等）转成 MusicXML：由各曲目的脚本调用，见 tools/dvorak9_4.mjs
// 支持相对音高、反复、三连音、和弦、分声部、倚音、震音、颤音、连线、强弱和常见奏法；提示音（cue）和分谱专用内容会跳过
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, STEPS = 'cdefgab', ALT = { '': 0, s: 1, f: -1, ss: 2, x: 2, ff: -2 };
export const Q = 480;                                                   // 一拍的刻度数
const TOK = /\s+|%[^\n]*|"(?:[^"\\]|\\.)*"|#'\([^)]*\)|#\((?:[^()]|\([^()]*\))*\)|#'?[-\w.]+|#"[^"]*"|\\[A-Za-z]+(?:-[a-z]+)*|\\[<>!()\\]|<<|>>|[-^_](?:[.>^_|+-])|[-^_](?=[\\"])|[rRs](?![a-zA-Z])|[a-g](?:ss|ff|s|f|x)?(?![a-zA-Z])[',]*[!?]*|\d+(?:\/\d+)?\.*|\*\d+(?:\/\d+)?|:\d+|[{}<>|~()\[\]=.]|[A-Za-z][\w]*/gy;
export function lex(src) { const o = []; TOK.lastIndex = 0; while (TOK.lastIndex < src.length) { const at = TOK.lastIndex, m = TOK.exec(src); if (!m) throw new Error('读不懂：' + src.slice(at, at + 60)); if (!/^(\s|%)/.test(m[0])) o.push(m[0]); } return o; }
const DYNS = /^\\(p{1,4}|f{1,4}|m[pf]|sf|sfz|fz|ffz|fp|fpp|fzp|sfp|rfz)$/, NOARG = /^\\(partcombine\w*|scoreDynamicsOff|noBeam|scoreBreak|partPageBreak|once|oneVoice|voice\w+|in[A-F]f?|commonConductor|stopSlurSpan|break|pageBreak)$/, FN = { '\\ub': 0, '\\db': 0, '\\div': 0 };
/** 解析一个声部，返回按时间排好的事件（刻度为单位） */
export function readLy(body, base, opt = {}) {
  const T = lex(body); let i = 0, ref = base, dur = Q, trans = 0, ev = [] , ser = 0; const warn = [];
  const oct = s => (s.match(/'/g) || []).length - (s.match(/,/g) || []).length;
  const pitch = (t, r) => { const m = /^([a-g])(ss|ff|s|f|x)?([',]*)/.exec(t), st = STEPS.indexOf(m[1]); let d = r + (((st - r) % 7) + 7) % 7; if (d - r > 3) d -= 7; d += 7 * oct(m[3]); return { d, midi: 12 * Math.floor(d / 7) + PC[m[1]] + ALT[m[2] || ''] + 12 }; };   // d：从最低 C 数起的音级
  const duration = () => { const st = { v: dur, m: 1 }; if (/^\d/.test(T[i] || '')) { const m = /^(\d+)(\.*)$/.exec(T[i++]); dur = Q * 4 / +m[1] * (2 - Math.pow(.5, m[2].length)); st.v = dur; } while (/^\*/.test(T[i] || '')) { const [a, b = 1] = T[i++].slice(1).split('/').map(Number); st.m *= a / b; } return st; };
  const markup = () => { let s = ''; for (;;) { const t = T[i]; if (t[0] === '"') { i++; return s + t.slice(1, -1); } if (t === '{') { let d = 0; do { if (T[i] === '{') d++; else if (T[i] === '}') d--; else s += ' ' + T[i].replace(/"/g, ''); i++; } while (d); return s; } i++; if (t[0] !== '\\' && t[0] !== '#') return s + t; } };
  const post = (n, at, k, vo) => { for (;;) { const t = T[i]; if (t == null) return; let m;
    if (t === '(') { n.so = 1; i++; } else if (t === ')') { n.sc = 1; i++; } else if (t === '~') { n.tie = true; i++; } else if (/^[\[\]]$/.test(t) || t === '\\(' || t === '\\)') i++;
    else if (/^[-^_][.>^_|+-]$/.test(t)) { n.arts.push({ '.': 'staccato', '>': 'accent', '^': 'strong-accent', '-': 'tenuto', '|': 'staccatissimo', '_': 'detached-legato', '+': 'stopped' }[t[1]]); i++; }
    else if (/^:\d+$/.test(t)) { n.trem = +t.slice(1); i++; }
    else if (DYNS.test(t)) { ev.push({ k: 'd', t: at, v: t.slice(1) }); i++; } else if (t === '\\<' || t === '\\>') { ev.push({ k: 'w', t: at, v: t[1] === '<' ? 1 : -1 }); i++; } else if (t === '\\!') { ev.push({ k: 'w', t: at, v: 0 }); i++; }
    else if (t === '\\fermata') { n.ferm = true; i++; } else if (t === '\\prall') { n.orn = 'inverted-mordent'; i++; } else if (t === '\\mordent') { n.orn = 'mordent'; i++; } else if (t === '\\trill') { n.trill = true; i++; }
    else if (t === '\\startTrillSpan') { ev.push({ k: 'ts', t: at, on: 1 }); i++; } else if (t === '\\stopTrillSpan') { ev.push({ k: 'ts', t: at, on: 0 }); i++; }
    else if (t === '\\pizz' || t === '\\arco') { ev.push({ k: 'x', t: at, s: t === '\\pizz' ? 'pizz.' : 'arco' }); i++; } else if (t in FN || t === '\\noBeam') i++; else if (t === '\\rest') { n.rest = true; i++; }
    else if (/^[-^_]$/.test(t)) { i++; if (T[i] === '\\tag') { i += 2; if (T[i - 1] !== "#'score") post({ arts: [] }, at, k, vo); } else if (T[i] === '\\markup') { i++; const s = markup(); if (/arco|pizz|sord/.test(s)) ev.push({ k: 'x', t: at, s }); } else if (T[i][0] === '"') { const s = T[i++].slice(1, -1); if (/arco|pizz|sord/.test(s)) ev.push({ k: 'x', t: at, s }); } }
    else return; } };
  // 一段音乐：从时刻 at 开始、时值乘 k，返回结束时刻
  const music = (at, k, vo, mode) => { const t = T[i++];
    if (t === '{') { while (T[i] !== '}') at = music(at, k, vo, mode); i++; return at; }
    if (t === '<<') { let end = at, v = vo, s = at; while (T[i] !== '>>') { if (T[i] === '\\\\') { i++; v++; continue; } s = music(at, k, v, mode); end = Math.max(end, s); } i++; return end; }
    if (t === '<') { const ns = []; let r = ref; while (T[i] !== '>') { if (/^[a-g]/.test(T[i])) { const p = pitch(T[i++], r); r = p.d; if (!ns.length) ref = p.d; ns.push(p.midi); } else i++; } i++; return note(ns, at, k, vo, mode); }
    if (/^[a-g]([sfx]|$|['",!?])/.test(t) && !/^\w{3,}/.test(t)) { const p = pitch(t, ref); ref = p.d; return note([p.midi], at, k, vo, mode); }
    if (/^[rRs]$/.test(t)) return note([], at, k, vo, mode);
    if (t === '|' || t === '~' && !ev.length) return at;
    if (t === '~') { const l = ev.filter(e => e.k === 'n' && e.vo === vo).pop(); if (l) l.tie = true; return at; }
    if (t === '\\repeat') { const kind = T[i++], n = +T[i++]; if (kind === 'percent') return music(at, k, vo, mode); if (kind === 'unfold' || kind === 'tremolo') { const s = i, r0 = ref, d0 = dur; let e; for (let j = 0; j < n; j++) { i = s; ref = r0; dur = d0; const a = ev.length; at = music(at, k, vo, mode); e = i; if (kind === 'tremolo') for (const x of ev.slice(a)) if (x.k === 'n') { if (j) x.so = 0; if (j < n - 1) x.sc = 0; x.fast = true; } if (j && kind === 'tremolo') ev = ev.filter((x, y) => y < a || x.k === 'n'); } i = e; return at; } throw new Error('反复 ' + kind); }
    if (t === '\\times') { const [a, b] = T[i++].split('/').map(Number); return music(at, k * a / b, vo, mode); }
    if (t === '\\grace' || t === '\\acciaccatura' || t === '\\appoggiatura') { const sd = dur; music(at, k, vo, t === '\\acciaccatura' ? 2 : 1); dur = sd; return at; }
    if (t === '\\tag') { const w = T[i++]; if (w === "#'score") return music(at, k, vo, mode); const e0 = ev, tr = trans; ev = []; music(at, k, vo, mode); ev = e0; trans = tr; return at; }   // 分谱专用的内容不演奏，但相对音高照样接着算
    if (t === '\\cueWhile') { i += 3; return music(at, k, vo, mode); } if (t === '\\cueDuring') { i += 2; return music(at, k, vo, mode); }
    if (t === '\\trCueWhile') { i += 4; return music(at, k, vo, mode); } if (t === '\\transposedCueDuring') { i += 3; return music(at, k, vo, mode); }
    if (t === '\\context') { i++; return music(at, k, vo, mode); }
    if (t === '\\transposition') { const m = /^([a-g])(s|f)?([',]*)/.exec(T[i++]); trans = PC[m[1]] + ALT[m[2] || ''] + 12 * oct(m[3]) - 12; return at; }
    if (t === '\\key') { const p = T[i++], md = T[i++]; const m = /^([a-g])(s|f)?/.exec(p), F = { f: -1, c: 0, g: 1, d: 2, a: 3, e: 4, b: 5 }[m[1]] + 7 * ALT[m[2] || ''] - (md === '\\minor' ? 3 : 0); ev.push({ k: 'key', t: at, f: F }); return at; }
    if (t === '\\clef') { i++; return at; } if (t === '\\ottava' || t === '\\barNumberCheck') { const n = T[i++]; if (t === '\\barNumberCheck' && opt.marks) { const b = opt.marks[n.slice(1)], g = at / (4 * Q) + 1; if (b == null || Math.abs(b - g) > 1e-6) warn.push(`小节核对不符 ${n}：应为 ${b}，得到 ${g}`); else warn.ok = (warn.ok || 0) + 1; } return at; }
    if (t === '\\bar') { i++; return at; } if (t === '\\mark') { if (T[i] === '\\markup') { i++; markup(); } else i++; return at; }
    if (t === '\\set' || t === '\\override') { while (T[i] !== '=') i++; i++; if (T[i] === '\\markup') { i++; markup(); } else i++; return at; }
    if (t === '\\unset' || t === '\\revert') { i++; while (T[i] === '.' || /^#'/.test(T[i]) || /^[A-Z]\w+$/.test(T[i]) || T[i] === 'shortInstrumentName') i++; return at; }
    if (t === '\\once') return at; if (NOARG.test(t)) return at;
    // 有的记号写在音之前或小节线之后
    if (/^\\[<>!]$/.test(t) || DYNS.test(t) || /^[\[\]()]$/.test(t) || /^\\(ub|db|arco|pizz|div|stopTrillSpan|startTrillSpan)$/.test(t) || /^[-^_]/.test(t)) { i--; const l = ev.filter(e => e.k === 'n' && e.vo === vo).pop() || { arts: [] }; post(l, l.t ?? at, k, vo); return at; }
    throw new Error('不认识的记号 ' + t + ' … ' + T.slice(i - 4, i + 6).join(' ')); };
  const note = (ns, at, k, vo, mode) => { const { v, m } = duration(), len = v * m * k, n = { k: 'n', t: at, d: len, w: v, tup: k !== 1, ns: ns.map(x => x + trans), vo, arts: [], id: ser++ }; if (mode) { post(n, at, k, vo); if (n.ns.length) ev.push({ ...n, g: mode, d: 0 }); return at; }
    post(n, at, k, vo); if (n.rest) n.ns = []; ev.push(n); return at + len; };
  let at = 0; while (i < T.length) at = music(at, 1, 1, 0);
  return { ev, len: at, warn };
}
const SH = [['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0]], FL = [['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), TY = [[1920, 'whole'], [960, 'half'], [480, 'quarter'], [240, 'eighth'], [120, '16th'], [60, '32nd'], [30, '64th']], type = w => (TY.find(x => w >= x[0]) || TY[6])[1];
/** 写成 MusicXML。parts: [{name, program, ev, len, perc}]，tempi: [{t, bpm, words}]，小节固定 bar 刻度 */
export function writeXML({ title, movement, composer, rights, parts, tempi, labels = [], bar = 4 * Q, beats = 4 }) {
  const N = Math.max(...parts.map(p => Math.round(p.len / bar))); let o = `<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0"><work><work-title>${esc(title)}</work-title></work><movement-title>${esc(movement)}</movement-title><identification><creator type="composer">${esc(composer)}</creator><rights>${esc(rights)}</rights></identification><part-list>`;
  parts.forEach((p, i) => { o += `<score-part id="P${i + 1}"><part-name>${esc(p.name)}</part-name><score-instrument id="P${i + 1}-I1"><instrument-name>${esc(p.inst || p.name)}</instrument-name></score-instrument></score-part>`; }); o += '</part-list>\n';
  parts.forEach((p, pi) => { const B = Array.from({ length: N }, () => ({ dir: [], v: {} })), at = t => { const m = Math.min(N - 1, Math.floor(t / bar + 1e-6)); return [m, Math.round(t - m * bar)]; };
    const spans = []; for (const e of p.ev.filter(e => e.k === 'ts').sort((a, b) => a.t - b.t || a.on - b.on)) { if (e.on) spans.push([e.t, 1e12]); else if (spans.length) spans[spans.length - 1][1] = Math.min(spans[spans.length - 1][1], e.t); }
    let open = false; const D = []; for (const e of p.ev.filter(e => 'dwx'.includes(e.k)).sort((a, b) => a.t - b.t || (a.k === 'w' ? (a.v ? 1 : -1) : 0) - (b.k === 'w' ? (b.v ? 1 : -1) : 0))) { if (e.k === 'd') { if (open) D.push({ t: e.t, x: '<wedge type="stop"/>' }); open = false; const v = { ffz: 'sffz', fpp: 'sfpp', fzp: 'sfp' }[e.v] || e.v; D.push({ t: e.t, x: `<dynamics><${v}/></dynamics>` }); } else if (e.k === 'w') { if (open) D.push({ t: e.t, x: '<wedge type="stop"/>' }); open = !!e.v; if (e.v) D.push({ t: e.t, x: `<wedge type="${e.v > 0 ? 'crescendo' : 'diminuendo'}"/>` }); } else D.push({ t: e.t, x: `<words>${esc(e.s)}</words>` }); }
    for (const d of D) { const [m, q] = at(d.t); B[m].dir.push({ q, x: `<direction><direction-type>${d.x}</direction-type><offset>${q}</offset></direction>` }); }
    if (!pi) for (const x of labels) { const [m, q] = at(x.t); B[m].dir.push({ q, x: `<direction placement="below"><direction-type><words>${esc(x.words)}</words></direction-type><offset>${q}</offset></direction>` }); }   // 只给人看，速度以下面的数字为准
    if (!pi) for (const x of tempi) { const [m, q] = at(x.t); B[m].dir.push({ q, x: `<sound tempo="${x.bpm.toFixed(2)}"><offset>${q}</offset></sound>` }); }
    for (const e of p.ev.filter(e => e.k === 'key')) { const [m] = at(e.t); B[m].key = e.f + (p.keyShift || 0); } let fif = 0;
    // 三连音里的 :8 直接写成一个个音；长音跨小节用连线
    const ns = []; for (const e of p.ev.filter(e => e.k === 'n')) { if (!e.ns.length) continue; const tl = spans.some(([a, b]) => e.t >= a - 1 && e.t < b - 1); if (tl) e.trill = true;
      if (e.trem && e.tup) { const u = Q * 4 / e.trem, c = Math.round(e.w / u); for (let j = 0; j < c; j++) ns.push({ ...e, t: e.t + e.d * j / c, d: e.d / c, w: u, trem: 0, arts: j ? e.arts.filter(a => a === 'staccato') : e.arts, tie: false }); } else ns.push(e); }
    const byV = {}; for (const e of ns) (byV[e.vo] ??= []).push(e);
    for (const vo in byV) { let tied = new Set(); const L = byV[vo].sort((a, b) => a.t - b.t || (b.g ? 1 : 0) - (a.g ? 1 : 0) || a.id - b.id);
      for (const e of L) { let t = e.t, left = e.d, first = true; do { const [m, q] = at(t), d = Math.min(left, bar - q), lastSeg = left - d < 1; (B[m].v[vo] ??= []).push({ q, d: Math.round(t + d) - Math.round(t), e, first, last: lastSeg, ts: (first ? new Set(e.ns.filter(x => tied.has(x))) : new Set(e.ns)) }); t += d; left -= d; first = false; } while (left > .5); if (!e.g) tied = new Set(e.tie ? e.ns : []); } }
    o += `<part id="P${pi + 1}">\n`; B.forEach((b, m) => { o += `<measure number="${m + 1}">`; if (!m) o += `<attributes><divisions>${Q}</divisions><key><fifths>${b.key ?? 0}</fifths></key><time><beats>${beats}</beats><beat-type>4</beat-type></time></attributes>`; else if (b.key != null) o += `<attributes><key><fifths>${b.key}</fifths></key></attributes>`; fif = b.key ?? fif;
      for (const d of b.dir.sort((x, y) => x.q - y.q)) o += d.x;
      const vs = Object.keys(b.v); let first = true; for (const vo of vs) { if (!first) o += `<backup><duration>${bar}</duration></backup>`; first = false; let q = 0; for (const s of b.v[vo]) { const e = s.e; if (s.q > q) { o += `<forward><duration>${s.q - q}</duration></forward>`; q = s.q; }
        e.ns.forEach((mi, c) => { const [st, al] = (fif < 0 ? FL : SH)[((mi % 12) + 12) % 12]; o += '<note>' + (e.g ? `<grace${e.g === 2 ? ' slash="yes"' : ''}/>` : '') + (c ? '<chord/>' : '') + (p.perc ? `<unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>` : `<pitch><step>${st}</step>${al ? `<alter>${al}</alter>` : ''}<octave>${Math.floor(mi / 12) - 1}</octave></pitch>`) + (e.g ? '' : `<duration>${s.d}</duration>`) + (s.ts.has(mi) ? '<tie type="stop"/>' : '') + (!s.last || e.tie ? '<tie type="start"/>' : '') + `<voice>${vo}</voice><type>${type(e.g ? 240 : s.first && s.last ? e.w : s.d)}</type>`;
          let y = ''; if (!c) { if (s.last && e.sc) y += '<slur type="stop"/>'; if (s.first && e.so) y += '<slur type="start"/>'; } const ar = s.first ? e.arts.filter(a => a && a !== 'stopped') : []; if (ar.length) y += '<articulations>' + ar.map(a => `<${a}/>`).join('') + '</articulations>'; let or = ''; if (e.trem) { const f = { eighth: 1, '16th': 2, '32nd': 3 }[type(e.w)] || 0; const k = Math.log2(e.trem / 4) - f; if (k > 0) or += `<tremolo type="single">${k}</tremolo>`; } if (e.trill) or += '<trill-mark/>'; if (e.orn && s.first) or += `<${e.orn}/>`; if (or) y += `<ornaments>${or}</ornaments>`; if (e.ferm && s.last) y += '<fermata/>'; o += (y ? `<notations>${y}</notations>` : '') + '</note>'; }); q += e.g ? 0 : s.d; } if (q < bar) o += `<forward><duration>${bar - q}</duration></forward>`; }
      if (!vs.length) o += `<note><rest measure="yes"/><duration>${bar}</duration><voice>1</voice></note>`; o += '</measure>\n'; }); o += '</part>\n'; });
  return o + '</score-partwise>\n';
}
