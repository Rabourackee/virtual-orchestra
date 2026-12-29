// 列出乐谱里每一段力度对应的时间，并量出音频每 0.1 秒的响度：node tools/loud.mjs <乐谱> [音频.wav] > json
import { readFileSync, openSync, readSync } from 'fs'; import { loadMusicXML } from '../app/js/score/musicxml.js'; import { perform } from '../app/js/score/performance.js';
const [f, w] = process.argv.slice(2), P = perform(await loadMusicXML(readFileSync(f))), o = { dur: P.duration, beats: P.beats.map(b => [+b.t.toFixed(2), b.num, b.n]) };
if (w) { const fd = openSync(w, 'r'), n = 4800, b = Buffer.alloc(n * 4); o.db = []; for (let p = 44, r; (r = readSync(fd, b, 0, b.length, p)) === b.length; p += r) { const a = new Int16Array(b.buffer, b.byteOffset, n * 2); let e = 0; for (const v of a) e += v * v; o.db.push(+(10 * Math.log10(e / a.length / 32768 ** 2 + 1e-9)).toFixed(1)); } }
console.log(JSON.stringify(o));
