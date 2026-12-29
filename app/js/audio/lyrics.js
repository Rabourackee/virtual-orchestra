// 歌词音节 → 音素。按正字法规则处理德、拉丁、意、英语；输出 {on:[辅音], v:[元音, 滑向的元音?], co:[辅音]}
const V = 'aeiouyäöüàèéìòùæœáíóúâêô';
export function detectLang(texts) {
  const t = ' ' + texts.join(' ').toLowerCase() + ' '; const n = re => (t.match(re) || []).length;
  const s = { de: n(/ (und|der|die|das|ist|ein|nicht|dem|des|zu|wir|sie|den|ich|dei|al) /g) + n(/sch|[äöüß]/g), la: n(/ (et|in|no|do|mi|ne|de|ter|ri|cum|qui|lux|san|ctus|glo|e|ky|son|us|um|am) /g), en: n(/ (the|and|of|thou|thy|he|shall|to|is|for|with|lord|a) /g) + n(/th|sh/g), it: n(/ (che|di|il|la|per|del|non|amor|mio|core|gli) /g) + n(/gli|zz|cch/g) };
  return Object.entries(s).sort((a, b) => b[1] - a[1])[0][1] > 0 ? Object.entries(s).sort((a, b) => b[1] - a[1])[0][0] : 'la';
}
const RULE = {
  de: [['tsch', 't S'], ['sch', 'S'], ['chs', 'k s'], ['ch', '#ch'], ['ck', 'k'], ['ph', 'f'], ['pf', 'p f'], ['qu', 'k v'], ['ng', 'N'], ['nk', 'N k'], ['tz', 't s'], ['th', 't'], ['dt', 't'], ['ß', 's'], ['äu', 'O>i'], ['eu', 'o>i'], ['ei', 'a>i'], ['ai', 'a>i'], ['ey', 'a>i'], ['au', 'a>u'], ['ie', 'i'], ['aa', 'a'], ['ee', 'e'], ['oo', 'o'], ['ä', 'E'], ['ö', 'O'], ['ü', 'U'], ['y', 'U'], ['z', 't s'], ['v', 'f'], ['w', 'v'], ['x', 'k s'], ['c', 'k'], ['q', 'k'], ['j', 'j']],
  la: [['sch', 's k'], ['sc(?=[eiæœ])', 'S'], ['ch', 'k'], ['cc(?=[eiæœ])', 't S'], ['c(?=[eiæœ]|ae|oe)', 't S'], ['ph', 'f'], ['th', 't'], ['gn', 'n j'], ['g(?=[eiæœ])', 'd Z'], ['qu', 'k w'], ['ae', 'e'], ['oe', 'e'], ['æ', 'e'], ['œ', 'e'], ['au', 'a>u'], ['x', 'k s'], ['z', 'd z'], ['y', 'i'], ['j', 'j'], ['h', ''], ['c', 'k'], ['q', 'k'], ['ng', 'N g']],
  it: [['gli', 'l j i'], ['sc(?=[ei])', 'S'], ['ch', 'k'], ['gh', 'g'], ['c?ci(?=[aou])', 't S'], ['g?gi(?=[aou])', 'd Z'], ['c?c(?=[ei])', 't S'], ['g?g(?=[ei])', 'd Z'], ['gn', 'n j'], ['qu', 'k w'], ['zz', 't s'], ['z', 'd z'], ['h', ''], ['c', 'k'], ['y', 'i'], ['ai', 'a>i'], ['au', 'a>u']],
  en: [['tch', 't S'], ['igh', 'a>i'], ['eigh', 'e>i'], ['ough', 'o'], ['augh', 'o'], ['wh', 'w'], ['wr', 'r'], ['kn', 'n'], ['ph', 'f'], ['th', 'T'], ['sh', 'S'], ['ch', 't S'], ['ck', 'k'], ['ng', 'N'], ['qu', 'k w'], ['ee', 'i'], ['ea', 'i'], ['oo', 'u'], ['ou', 'a>u'], ['ow', 'o>u'], ['oa', 'o>u'], ['ai', 'e>i'], ['ay', 'e>i'], ['oi', 'o>i'], ['oy', 'o>i'], ['ie', 'i'], ['ew', 'u'], ['au', 'o'], ['aw', 'o'], ['a(?=[^aeiouy ]e$)', 'e>i'], ['i(?=[^aeiouy ]e$)', 'a>i'], ['o(?=[^aeiouy ]e$)', 'o>u'], ['u(?=[^aeiouy ]e$)', 'u'], ['(?<=.[^aeiouy]?[^aeiouy])e$', ''], ['^y', 'j'], ['(?<=^[^aeiou]+)y$', 'a>i'], ['y', 'i'], ['c(?=[ei])', 's'], ['c', 'k'], ['x', 'k s'], ['j', 'd Z'], ['g(?=[ei])', 'd Z']],
};
const VOW = { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u' }; const VS = new Set(['a', 'e', 'i', 'o', 'u', 'E', 'O', 'U', '@']);
const strip = s => s.toLowerCase().replace(/[àáâ]/g, 'a').replace(/[èéê]/g, 'e').replace(/[ìíî]/g, 'i').replace(/[òóô]/g, 'o').replace(/[ùúû]/g, 'u').replace(/[^a-zäöüßæœ]/g, '');
const comp = {}; for (const k in RULE) comp[k] = RULE[k].map(([p, o]) => [new RegExp(p, 'y'), o]);
const cache = new Map();
export function syllable(text, syl, lang) {
  const key = lang + syl + text; let c = cache.get(key); if (c) return c; let s = strip(text), out = [], i = 0;
  const weak = lang === 'de' && (syl === 'end' || syl === 'middle' || (syl === 'begin' && /^(ge|be|er|ver|zer|ent)$/.test(s)));
  if (lang === 'de' && /^s[tp]/.test(s)) { out.push('S'); i = 1; }
  while (i < s.length) {
    let hit = false; for (const [re, o] of comp[lang]) { re.lastIndex = i; const m = re.exec(s); if (m) { if (m[0].length === 0) continue; let q = o; if (o === '#ch') q = out.length && ['a', 'o', 'u', 'a>u'].includes(out[out.length - 1]) ? 'x' : 'C'; if (q) out.push(...q.split(' ')); i += m[0].length; hit = true; break; } }
    if (hit) continue; const ch = s[i], nx = s[i + 1], pv = s[i - 1];
    if (VOW[ch]) out.push(ch === 'e' && weak && lang === 'de' ? '@' : ch === 'e' && nx && !V.includes(nx) && s[i + 2] && lang === 'de' ? 'E' : VOW[ch]);
    else if (ch === pv && !V.includes(ch)) { /* 双写辅音只发一次 */ }
    else if (ch === 'h') { if (!pv || !V.includes(pv)) out.push('h'); }
    else if (ch === 's') out.push(lang === 'de' && nx && V.includes(nx) && (!pv || V.includes(pv)) ? 'z' : 's');
    else out.push(ch); i++;
  }
  // 归成：声母、元音、韵尾
  const isV = x => VS.has(x[0]) && (x.length === 1 || x[1] === '>'); let a = out.findIndex(isV); if (a < 0) { out.push('@'); a = out.length - 1; } let b = a; const vs = []; while (b < out.length && isV(out[b])) vs.push(...out[b++].split('>'));
  let co = out.slice(b).filter(x => !isV(x)); if (lang === 'de') { co = co.filter((x, k) => !(x === 'r')); if (co.length) { const l = co.length - 1; co[l] = { b: 'p', d: 't', g: 'k', z: 's', v: 'f' }[co[l]] || co[l]; } }
  let on = out.slice(0, a); if (vs.length > 2 || (vs.length === 2 && lang !== 'de' && vs[0] === 'i')) { if (vs[0] === 'i' || vs[0] === 'u') { on.push(vs[0] === 'i' ? 'j' : 'w'); vs.shift(); } }
  c = { on: on.slice(-3), v: vs.slice(0, 2), co: co.slice(0, 3) }; cache.set(key, c); return c;
}
