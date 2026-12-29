// 检查每件乐器的网格：有没有坏点、面数多少
import { register } from 'module'; register('./three-loader.mjs', import.meta.url);
const { make, NAMES } = await import('../app/js/stage/instruments.js'); let bad = 0, o = [];
for (const lo of [false, true]) for (const k of NAMES) { const g = make(k, lo), a = g.attributes.position.array; let n = 0; for (const v of a) if (!(v === v)) n++; if (n) { bad++; console.log('坏点', k, lo, n, a.length); } o.push(k + (lo ? '(远)' : '') + ' ' + g.index.count / 3); }
console.log(o.join('  ')); console.log(bad ? '有坏网格' : '全部正常'); process.exit(bad ? 1 : 0);
