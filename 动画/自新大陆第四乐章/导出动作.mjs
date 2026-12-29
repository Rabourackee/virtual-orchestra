// 把声音程序里每位乐师的“手”导出来：弓速、弓向、触弦点、音高（含揉弦）、每个音每一弓每一下敲击的真实时刻。只跑控制部分，不算声音
import { readFileSync, writeFileSync } from 'fs'; import { loadMusicXML } from './程序快照/js/score/musicxml.js'; import { perform } from './程序快照/js/score/performance.js';
const A = './程序快照/js/audio/'; let src = readFileSync(A + 'orchestra.js', 'utf8'); if (!src.includes('export { Player, PolyPlayer }')) writeFileSync(A + 'orchestra_rec.js', src + '\nexport { Player, PolyPlayer };\n');
const O = await import(A + 'orchestra_rec.js'), { SR } = await import(A + 'models.js'); for (const k in O.HISS) delete O.HISS[k]; for (const k in O.TILT) delete O.TILT[k];
const P = perform(await loadMusicXML(readFileSync('乐谱.mxl'))), STEP = 384, HZ = SR / STEP, N = Math.ceil((P.duration + 2) * HZ), out = { hz: HZ, n: N, players: {} }, bins = []; let off = 0; const r4 = x => Math.round(x * 1e4) / 1e4;
const by = {}; for (const n of P.notes) for (const w of n.w) (by[n.s + '|' + w] ??= []).push(n);
for (const [key, ns] of Object.entries(by)) { const [s, w] = key.split('|');
  if (s === 'cymbals') { out.players[s + w] = { notes: ns.map(n => [r4(n.t), r4(n.t + n.d), n.midi, r4(n.v), 0, 0, 0]), pizz: [] }; continue; }
  if (s === 'timpani') { const p = new O.PolyPlayer('timpani', 1, ns); out.players[s + w] = { hits: p.L.map(x => [r4(x.t), x.midi, r4(x.v), x.roll ? 1 : 0, r4(x.e)]) }; continue; }
  const p = new O.Player(s, +w, ns, P.curves), rec = { notes: p.L.map(x => [r4(x.t), r4(x.e), x.n.midi, r4(x.n.v), x.n.leg ? 1 : 0, x.n.short ? 1 : 0, x.n.ac ? 1 : 0]), pizz: p.pl.map(x => [r4(x.t), r4(x.e), x.n.midi, r4(x.n.v)]) };
  if (p.S) { rec.strokes = p.S.map(x => [r4(x.a), r4(x.b), x.dir, x.conn ? 1 : 0, r4(x.n.v), x.n.short ? 1 : 0, x.n.ac ? 1 : 0, x.mid ? 1 : 0]);
    const vel = new Int16Array(N), bet = new Uint8Array(N), cen = new Int8Array(N), frc = new Uint8Array(N); let sv = 0, c = 0, last = null;
    p.m = { dir: 1, vk: 1, fk: 1, bk: 1, hold: 0, attack(f, l, a, d) { this.dir = d; }, slur() { }, run(o, b, m, f, lev, env) { sv += env * (.05 + .2 * lev) * this.vk * this.dir; c++; last = [f, .085 * (1.12 - .25 * lev) * this.bk, this.fk]; } };
    const o = new Float64Array(STEP); let k = 0; for (let i = 0; i < N; i++) { sv = 0; last = null; p.render(o, i * STEP, STEP); vel[i] = Math.round(sv / (STEP / 32) * 5000); if (last) { const t = i / HZ; while (k + 1 < p.L.length && p.L[k + 1].t <= t) k++; bet[i] = Math.min(255, last[1] * 1500); frc[i] = Math.min(255, last[2] * 80); const ct = 1200 * Math.log2(last[0] / (440 * 2 ** ((p.L[k].n.midi - 69) / 12))) - p.det; cen[i] = Math.abs(ct) > 63 ? 0 : Math.round(ct * 2); } }
    rec.off = off; for (const a of [vel, bet, cen, frc]) { bins.push(Buffer.from(a.buffer)); off += a.byteLength; } if (off % 2) { bins.push(Buffer.alloc(1)); off++; } }
  out.players[s + w] = rec; }
writeFileSync('程序快照/motion/motion.json', JSON.stringify(out)); writeFileSync('程序快照/motion/motion.bin', Buffer.concat(bins)); const v = out.players.violin11; console.log('人', Object.keys(out.players).length, '字节', off, '秒率', HZ, '\n小提琴1 弓', v.strokes.slice(0, 14).map(x => x.join(',')).join(' | '));
const S = v.strokes, D = S.map(x => x[1] - x[0]).sort((a, b) => a - b); console.log('弓数', S.length, '时长 中位', D[D.length >> 1], '最长', D.at(-1), '拨', v.pizz.length);
