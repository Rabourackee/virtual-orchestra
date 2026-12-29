// 按名字生成乐器几何体（同一种只算一次）
import { Geo } from './geo.js';
import { fiddle, bow, harp } from './inst_strings.js';
import * as W from './inst_wind.js';
import * as P from './inst_perc.js'; import * as X from './inst_extra.js';
const F = { violin: () => fiddle('violin'), viola: () => fiddle('viola'), cello: () => fiddle('cello'), double_bass: () => fiddle('double_bass'), harp,
  flute: () => W.flute(), piccolo: () => W.flute(true), oboe: () => W.oboe(), english_horn: () => W.oboe(true), clarinet: W.clarinet, bass_clarinet: W.bass_clarinet, bassoon: () => W.bassoon(), contrabassoon: () => W.bassoon(true),
  trumpet: W.trumpet, trombone: W.trombone, trombone_slide: W.trombone_slide, trumpet_piston: W.trumpet_piston, horn_lever: W.horn_lever, horn: W.horn, tuba: W.tuba,
  ...Object.fromEntries('timpani bass_drum snare cymbal triangle tambourine tamtam glockenspiel xylophone tubular_bells piano bench celesta organ chair stand podium music_desk folder stool'.split(' ').map(k => [k, P[k]])),
  ...Object.fromEntries('vibraphone marimba crotales sus_cymbal tenor_drum woodblock castanets slat ratchet crank sleigh_bells maraca cowbell anvil saxophone harpsichord'.split(' ').map(k => [k, X[k]])), 'm:smith': X.hammer,
  ...Object.fromEntries(Object.entries(P.mallets).map(([k, f]) => ['m:' + k, f])) };
export const NAMES = [...Object.keys(F), 'bow:violin', 'bow:viola', 'bow:cello', 'bow:double_bass'];
const C = {};
/** lo=true：远景用的省面版本 */
export function make(k, lo = false) { const id = k + lo; if (C[id]) return C[id]; Geo.lo = lo; try { return C[id] = k.startsWith('bow:') ? bow(k.slice(4)) : F[k](); } finally { Geo.lo = false; } }
