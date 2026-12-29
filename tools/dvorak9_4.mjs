// 德沃夏克第九交响曲第四乐章：读 Mutopia 的 LilyPond 源谱，写成乐团能演奏的 MusicXML。node tools/dvorak9_4.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'fs'; import { readLy, writeXML, Q } from './ly2xml.mjs'; import { TEMPI, LABELS } from './dvorak9_4_tempo.mjs';
const D = '下载/dvorak9/x/Sym9-lys/', src = Object.fromEntries(['woods', 'brass', 'strings', 'percussion'].map(f => [f, readFileSync(D + f + '.notesF.ily', 'utf8')]));
const marks = Object.fromEntries([...readFileSync(D + 'header.ily', 'utf8').matchAll(/^(\w+mF) = (\d+)/gm)].map(m => [m[1], +m[2]]));
const P = [['Flute 1', 'woods', 'fluteI'], ['Flute 2', 'woods', 'fluteII'], ['Oboe 1', 'woods', 'oboeI'], ['Oboe 2', 'woods', 'oboeII'], ['Clarinet 1', 'woods', 'clarinetI'], ['Clarinet 2', 'woods', 'clarinetII'], ['Bassoon 1', 'woods', 'bassoonI'], ['Bassoon 2', 'woods', 'bassoonII'],
  ['Horn 1', 'brass', 'hornI'], ['Horn 2', 'brass', 'hornII'], ['Horn 3', 'brass', 'hornIII'], ['Horn 4', 'brass', 'hornIV'], ['Trumpet 1', 'brass', 'trumpetI'], ['Trumpet 2', 'brass', 'trumpetII'], ['Trombone 1', 'brass', 'tromboneI'], ['Trombone 2', 'brass', 'tromboneII'], ['Trombone 3', 'brass', 'bassTrombone'],
  ['Timpani', 'percussion', 'timpani'], ['Cymbals', 'percussion', 'cymbal'], ['Violin I', 'strings', 'violinI'], ['Violin II', 'strings', 'violinII'], ['Viola', 'strings', 'viola'], ['Violoncello', 'strings', 'cello'], ['Contrabass', 'strings', 'bass']];
export function load() { return P.map(([name, f, v]) => { const s = src[f], a = s.search(new RegExp('^' + v + 'mF\\s*=', 'm')); if (a < 0) throw new Error('缺 ' + v); let j = s.indexOf('{', a), k = j, d = 0; do { if (s[k] === '%') while (s[k] !== '\n') k++; if (s[k] === '{') d++; else if (s[k] === '}') d--; k++; } while (d);
  const r = /\\relative\s+c([',]*)/.exec(s.slice(a, j)), ref = 7 * (3 + (r ? (r[1].match(/'/g) || []).length - (r[1].match(/,/g) || []).length : 0)); let b = s.slice(j + 1, k - 1); if (name === 'Cymbals') b = b.replace(/cymc/g, 'c');
  // 源谱把 E 调、降 E 调小号写成了低八度移调（C 调小号却是对的）；真正的小号高大三度、小三度
  if (/^Trumpet/.test(name)) b = b.replace(/\\transposition (ef|e)\b/g, "\\transposition $1'");
  const x = readLy(b, ref, { marks }); return { name, ...x, keyShift: /^Clarinet/.test(name) ? 3 : 0, perc: name === 'Cymbals' }; }); }
if (process.argv[1].endsWith('dvorak9_4.mjs')) {
  const parts = load(); for (const p of parts) { console.log(p.name.padEnd(12), '小节', p.len / Q / 4, '音', p.ev.filter(e => e.k === 'n' && e.ns.length).length, '小节核对通过', p.warn.ok || 0, p.warn.length ? p.warn.join('；') : ''); if (p.name === 'Cymbals') for (const e of p.ev) if (e.k === 'n' && e.ns.length) e.ns = [72]; }
  const O = 'scores/Dvořák,_Antonín/Symphony_No.9,_Op.95/4'; mkdirSync(O, { recursive: true });
  writeFileSync(O + '/Dvorak_Op.95_4.musicxml', writeXML({ title: 'Symphony No. 9 “From the New World”', movement: 'Allegro con fuoco', composer: 'Antonín Dvořák', rights: 'Typeset by Keith OHara for the Mutopia Project from N. Simrock 1894, CC BY-SA 3.0; converted to MusicXML with a tempo plan added', parts, tempi: TEMPI, labels: LABELS }));
}
