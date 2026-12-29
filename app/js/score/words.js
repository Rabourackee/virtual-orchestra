// 乐谱上的文字：速度、速度变化、性格。意、德、法、英
/** 绝对速度：[词, 每分钟拍数, 快慢类别 0 慢 – 1 快] */
export const ABS = [
  [/ziemlich langsam|nicht zu langsam|adagio (non|ma non)/, 64, .12],
  [/larghissimo|grave\b|äußerst langsam|très lent/, 44, 0], [/larghetto/, 63, .1], [/adagietto/, 66, .1], [/adagio|sehr langsam/, 56, 0], [/\blargo\b|breit(?! ge| ma)/, 50, 0], [/\blento|langsam(?!er)|\blent\b|\bslow(?!er)/, 54, 0],
  [/andantino/, 80, .3], [/andante|gehend|ruhig(?!er| ge)/, 74, .25], [/sostenuto(?! e)|gemessen/, 66, .15], [/maestoso|majestueux|feierlich/, 88, .45], [/moderato|mäßig|modéré|gemächlich|\bmoderate/, 96, .5], [/allegretto|assez anim|assez vif|etwas bewegt/, 106, .65],
  [/tempo di min|menuett?o? *$|tempo di menuetto/, 116, .5], [/tempo di valse|walzer|valse/, 168, .8], [/tempo di marcia|marcia(?! fun)|marsch/, 112, .7],
  [/prestissimo/, 192, 1], [/presto|très vif|sehr schnell|sehr lebhaft/, 172, 1], [/vivacissimo/, 176, 1], [/vivac|\bvivo|lebhaft|\bvif\b|\banimé|bewegt|\blively/, 144, .95],
  [/allegro assai|allegro molto|molto allegro|allegro viv/, 148, 1], [/allegro (ma non|non|mod|maest|giusto|commodo|comodo)/, 122, .85], [/allegro|schnell(?!er)|rasch(?!er)|\bfast(?!er)/, 134, .95],
];
/** 相对变化：乘在当时的速度上 */
export const REL = [
  [/(meno mosso|langsamer|weniger bewegt|moins (vite|vif|animé)|più lento|piu lento|più tranquillo|più adagio|slower|ruhiger|etwas zurück)/, .76], [/meno (presto|allegro|vivo)/, .8], [/(più|piu) (mosso|allegro|presto|vivo|animato|moto|stretto)|schneller|bewegter|plus (vite|vif|animé)|belebter|faster/, 1.16],
  [/tranquillo|tranquille|calme|beruhig/, .9], [/largamente|\bpesante\b.*tempo|élargi|breiter/, .86], [/(un )?poco sostenuto|\bsostenuto e/, .9], [/\banimato|con moto$|animez|\bagitato/, 1.08], [/\britenuto|\briten\b|retenu|zurückhalt/, .82], [/con anima/, 1.03],
];
/** 渐变：到头时的倍数 */
export const RAMP = [[/\b(rit|rall|ritard|slentando|ralent|cédez|rallent|ritardando|verlangs|nachlassen|zögernd)/, .74], [/\b(allarg|largando)/, .76], [/\b(calando|morendo|smorz|perdend)/, .86], [/\b(accel|string|affrett|serrez|pressez|drängend|beschleun|incalz|eilend|stretto)/, 1.3], [/allmählich wieder|wieder (ins|im) (schnell|alt|erst)/, 'first']];
export const BACK = /a tempo|tempo i\b|i\.? tempo|tempo primo|tempo 1|im tempo|au mouv|1er mouv|in tempo|tempo giusto|l.istesso|hauptzeitmaß|zeitmaß/;
/** 性格：lyr 抒情，warm 暖，bril 亮，light 轻，heavy 重，pale 淡，marc 清楚的头 */
export const CHAR = [
  [/dolciss/, { lyr: .5, warm: .8, light: .4 }], [/dolce|doux|zart|lieblich|innig/, { lyr: .4, warm: .6, light: .25 }], [/espr|ausdruck|cantab|cantando|chanté|gesang|appassion|passion|con anima|con amore/, { lyr: .5, warm: .7, lead: .3 }], [/semplice|naïf|einfach/, { lyr: .3, pale: .3 }],
  [/misterio|mystér|sotto voce|mezza voce|geheimnis|lontano|velato/, { pale: .8, light: .3 }], [/tranquill|calm|ruhig/, { lyr: .3, warm: .3 }], [/marcat|marc\b|marc\.|markiert|martel|energ|risol|deciso|hervor|en dehors/, { marc: .8, bril: .4, lead: .2 }], [/con fuoco|con brio|brill|con forza|tutta forza|feroce|furios|impetuos|éclat|con bravura|fuoco/, { bril: .8, marc: .5 }],
  [/pesante|schwer|lourd(?!eur)|wuchtig|breit|gezogen|sonor/, { heavy: .8, warm: .3 }], [/legg|leicht|léger|scherz|grazios|gracieu|giocos|spiccat|kurz|saltat/, { light: .8 }], [/staccat|stacc\b|stacc\.|secco|\bsec\b/, { light: .5, stac: 1 }], [/legat|gebunden|lié/, { lyr: .25, leg: 1 }], [/maestoso|nobil|grandios|festiv/, { heavy: .5, bril: .4 }], [/solo|1\. solo|soli\b/, { lead: .35 }],
];
const lc = s => s.toLowerCase().replace(/\s+/g, ' ').trim();
export function absTempo(s) { s = lc(s); if (/^(sempre|poco) (marc|legg)/.test(s)) return null; for (const [re, b, k] of ABS) if (re.test(s)) return { bpm: b, cls: k }; return null; }
/** 一个速度文字的意思；没有速度含义返回 null */
export function tempoWord(s) {
  s = lc(s); const po = /poco|etwas|ein wenig|un peu/.test(s), mo = /molto|sehr|très|assai/.test(s);
  for (const [re, x] of RAMP) if (re.test(s) && !/^ben|senza/.test(s)) return x === 'first' ? { ramp: 1, to: 'first' } : { ramp: po && !/poco a poco/.test(s) ? 1 + (x - 1) * .55 : mo ? 1 + (x - 1) * 1.35 : x, long: /poco a poco|allmählich|peu à peu|gradual/.test(s) };
  for (const [re, x] of REL) if (re.test(s)) return { rel: po ? 1 + (x - 1) * .85 : mo ? 1 + (x - 1) * 1.3 : x, first: /maestoso/.test(s) };
  if (BACK.test(s)) return { back: /i\b|primo|1|istesso|haupt|erst/.test(s) ? 'first' : 'last' };
  const a = absTempo(s); return a ? { word: a } : null;
}
export function charWord(s) { s = lc(s); const o = {}; let hit = false; for (const [re, c] of CHAR) if (re.test(s)) { hit = true; for (const k in c) o[k] = Math.max(o[k] || 0, c[k]); } return hit ? o : null; }
