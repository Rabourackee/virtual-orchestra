// 编制：先弄清楚这是哪个时代、谁写的，再决定台上坐多少人。
// 弦乐人数按各时代乐团的常见规模：巴洛克十几到二十人，海顿、莫扎特三十多人，贝多芬以后用现代大乐团的满编
export const ERAS = {
  baroque:   { zh: '巴洛克', str: [8, 6, 4, 4, 2], rubato: .15, swell: .7, vib: .45, light: 1, slow: .97, dbl: false },
  classical: { zh: '古典', str: [12, 10, 8, 6, 4], rubato: .3, swell: .8, vib: .7, light: .8, slow: .96, dbl: false },
  beethoven: { zh: '古典晚期', str: [16, 14, 12, 10, 8], rubato: .4, swell: .9, vib: .85, light: .45, slow: .94, dbl: true },
  romantic:  { zh: '浪漫', str: [16, 14, 12, 10, 8], rubato: 1, swell: 1, vib: 1, light: .15, slow: .935, dbl: true },
  french:    { zh: '印象', str: [16, 14, 12, 10, 8], rubato: .8, swell: .9, vib: .85, light: .4, slow: .95, dbl: false },
  modern:    { zh: '二十世纪', str: [16, 14, 12, 10, 8], rubato: .45, swell: .9, vib: .9, light: .3, slow: .97, dbl: false },
};
const WHO = [
  [/bach|handel|händel|haendel|vivaldi|telemann|corelli|purcell|rameau|lully|couperin|albinoni|geminiani|pergolesi|scarlatti|monteverdi|schütz|charpentier, marc|biber|torelli|巴赫|亨德尔|维瓦尔第/, 'baroque'],
  [/haydn|mozart|boccherini|stamitz|gluck|salieri|cimarosa|dittersdorf|clementi|vanhal|cherubini|joseph martin kraus|海顿|莫扎特/, 'classical'],
  [/beethoven|schubert|weber|hummel|spohr|rossini|mendelssohn|arriaga|farrenc|贝多芬|舒伯特|门德尔松/, 'beethoven'],
  [/debussy|ravel|boulanger|dukas|roussel|ibert|fauré|faure|satie|delius|griffes|koechlin|德彪西|拉威尔/, 'french'],
  [/stravinsk|bart[oó]k|prokof|shostakov|hindemith|britten|copland|poulenc|milhaud|honegger|kod[aá]ly|webern|schoenberg|schönberg|\bberg\b|ives|barber|bernstein|messiaen|lutos|gershwin|walton|martin[uů]|khachatur|weill|斯特拉文斯基|巴托克|普罗科菲耶夫|肖斯塔科维奇/, 'modern'],
  [/brahms|bruckner|tcha[iï]kovsk|chaikovsk|dvo[rř][aá]k|mahler|wagner|strauss|berlioz|liszt|schumann|franck|saint-?sa|grieg|sibelius|elgar|rachmanin|rimsk|borodin|mussorg|smetana|janá|verdi|puccini|bizet|beach|chausson|scriabin|nielsen|glazun|holst|vaughan|respighi|suk\b|reger|gade|berwald|raff|bruch|chopin|joachim|smyth|price|勃拉姆斯|布鲁克纳|柴可夫斯基|德沃夏克|马勒|瓦格纳|施特劳斯|西贝柳斯/, 'romantic'],
];
/** 时代：先看作曲家；认不出时看编制（有通奏低音是巴洛克，双管无长号是古典，有大号、四圆号是浪漫派） */
export function eraOf(score) {
  const t = [score.composer, score.title, score.movement, score.file].join(' ').toLowerCase(); for (const [re, e] of WHO) if (re.test(score.composer?.toLowerCase() || '')) return e; for (const [re, e] of WHO) if (re.test(t)) return e;
  const S = {}; for (const p of score.parts) if (p.section) S[p.section] = (S[p.section] || 0) + 1;
  if (S.continuo || S.harpsichord) return 'baroque'; if (S.celesta || S.vibraphone || S.saxophone || S.xylophone) return 'modern'; if (S.tuba || S.harp || S.contrabassoon || S.english_horn || (S.horn || 0) > 2) return 'romantic'; if (S.trombone) return 'beethoven'; if (!S.clarinet && (S.horn || S.oboe)) return 'classical'; return 'romantic';
}
const ST = ['violin1', 'violin2', 'viola', 'cello', 'double_bass'];
/** 各弦乐声部的人数；谱上分部多（一个声部写成三四行）时，人数够分才行 */
export function strings(era, lists) { const base = ERAS[era].str, o = {}; ST.forEach((s, i) => { o[s] = Math.max(base[i], Math.min([16, 14, 12, 10, 8][i], 2 * lists.filter(l => l.section === s).length)); }); return o; }
