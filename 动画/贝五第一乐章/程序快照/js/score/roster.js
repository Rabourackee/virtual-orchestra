// 把乐谱里的声部名（英、德、意、法、中）对应到乐团里的声部
// key: 乐团声部；players: 默认席位数；family: 摆位和配色用
export const SECTIONS = {
  piccolo:      { zh: '短笛', family: 'wood', players: 1 },
  flute:        { zh: '长笛', family: 'wood', players: 4 },
  oboe:         { zh: '双簧管', family: 'wood', players: 4 },
  english_horn: { zh: '英国管', family: 'wood', players: 1 },
  clarinet:     { zh: '单簧管', family: 'wood', players: 4 },
  bass_clarinet:{ zh: '低音单簧管', family: 'wood', players: 1 },
  bassoon:      { zh: '大管', family: 'wood', players: 4 },
  contrabassoon:{ zh: '低音大管', family: 'wood', players: 1 },
  horn:         { zh: '圆号', family: 'brass', players: 8 },
  trumpet:      { zh: '小号', family: 'brass', players: 4 },
  trombone:     { zh: '长号', family: 'brass', players: 3 },
  tuba:         { zh: '大号', family: 'brass', players: 1 },
  timpani:      { zh: '定音鼓', family: 'perc', players: 1 },
  bass_drum:    { zh: '大鼓', family: 'perc', players: 1 },
  snare:        { zh: '小军鼓', family: 'perc', players: 1 },
  cymbals:      { zh: '镲', family: 'perc', players: 1 },
  triangle:     { zh: '三角铁', family: 'perc', players: 1 },
  tambourine:   { zh: '铃鼓', family: 'perc', players: 1 },
  tamtam:       { zh: '大锣', family: 'perc', players: 1 },
  glockenspiel: { zh: '钟琴', family: 'perc', players: 1 },
  xylophone:    { zh: '木琴', family: 'perc', players: 1 },
  tubular_bells:{ zh: '管钟', family: 'perc', players: 1 },
  harp:         { zh: '竖琴', family: 'keys', players: 2 },
  celesta:      { zh: '钢片琴', family: 'keys', players: 1 },
  piano:        { zh: '钢琴', family: 'keys', players: 1 },
  organ:        { zh: '管风琴', family: 'keys', players: 1 },
  violin1:      { zh: '第一小提琴', family: 'strings', players: 16 },
  violin2:      { zh: '第二小提琴', family: 'strings', players: 14 },
  viola:        { zh: '中提琴', family: 'strings', players: 12 },
  cello:        { zh: '大提琴', family: 'strings', players: 10 },
  double_bass:  { zh: '低音提琴', family: 'strings', players: 8 },
  violin_solo:  { zh: '独奏小提琴', family: 'solo', players: 1 },
  cello_solo:   { zh: '独奏大提琴', family: 'solo', players: 1 },
  solo_s:       { zh: '女高音独唱', family: 'solo', players: 1 },
  solo_a:       { zh: '女中音独唱', family: 'solo', players: 1 },
  solo_t:       { zh: '男高音独唱', family: 'solo', players: 1 },
  solo_b:       { zh: '男低音独唱', family: 'solo', players: 1 },
  choir_s:      { zh: '合唱女高音', family: 'choir', players: 20 },
  choir_a:      { zh: '合唱女低音', family: 'choir', players: 20 },
  choir_t:      { zh: '合唱男高音', family: 'choir', players: 16 },
  choir_b:      { zh: '合唱男低音', family: 'choir', players: 16 },
};

// 顺序要紧：越具体的越靠前
const RULES = [
  ['contrabassoon', /sarrusophon|contra ?-?bassoon|double bassoon|kontrafagott|contrafagott|contre-?basson|低音大管|低音巴松|倍低音管/],
  ['double_bass', /double ?bass|contrabass|contrabbass|kontrab|contreb|string bass|^(d\.?|c\.?|k\.?) ?b\.?$|^db\.|^cb\.|^basso?$|^bassi$|^bässe|低音提琴|倍大提琴/],
  ['bass_clarinet', /bass ?-?clarinet|bassklarinette|clarinetto basso|clarone|clarinette basse|低音单簧管/],
  ['english_horn', /english horn|cor anglais|engl(isch|\.)? ?-?horn|corno inglese|英国管/],
  ['piccolo', /piccolo(?! ?(trumpet|clar))|kleine fl|ottavino|petite fl|短笛/],
  ['bass_drum', /bass ?drum|gro(ß|ss)e trommel|gran ?cassa|grosse caisse|cassa|大鼓/],
  ['snare', /snare|side drum|kleine trommel|tamburo(?! ?basco)|caisse claire|military drum|小军鼓|小鼓/],
  ['tambourine', /tambourin|tamburin|schellen|tambour de basque|铃鼓/],
  ['tamtam', /tam-? ?tam|gong|锣/],
  ['cymbals', /cymbal|becken|piatti|cinelli|镲|钹/],
  ['triangle', /triang|dreieck|三角铁/],
  ['glockenspiel', /glock|campanelli|jeu de timbres|钟琴/],
  ['xylophone', /xylo|marimba|木琴/],
  ['tubular_bells', /tubular|chimes|bells|glocken|campane|cloches|管钟/],
  ['timpani', /timp|pauk|timb(ales|\.)|定音鼓/],
  ['violin_solo', /(solo ?-?viol(in|on)|viol(in|ino|on) ?(solo|principale))|独奏小提琴/],
  ['cello_solo', /solo ?-?(violon)?cello|cello solo|独奏大提琴/],
  ['violin2', /(viol(in|ino|ini|ine|inen|ins|on|ons|\.)?|vln\.?|vl\.?|vn\.?|geige) ?s? ?(2|ii|second)|(2|ii|second|zweite)\.? ?(viol|geig)|第二小提琴/],
  ['violin1', /viol(in|on(?!c))|vln|^vl\.|^vn\.|geige|小提琴/],
  ['cello', /cell|violonc|^vlc|^vc|大提琴/],
  ['viola', /viola|viole|bratsch|^alto(s)?\.? ?\(str|^vla|^br\.|中提琴/],
  ['oboe', /oboe|oboi|hautb|^ob\b|双簧管/],
  ['flute', /flute|flöte|floete|flaut|flût|^fl\b|长笛/],
  ['clarinet', /clar|klar|^cl\b|单簧管|黑管/],
  ['bassoon', /bassoon|fagot|basson|^bsn|^fg|大管|巴松/],
  ['trombone', /trombon|posaun|^tbn|^trb|^pos\b|长号/],
  ['tuba', /(?<!wagner ?-?)tuba|ophicl|bombard|euphon|大号/],
  ['trumpet', /trump|trompet|tromb[ae]\b|cornet|flugel|^tpt|^tr\b|小号|短号/],
  ['horn', /horn|hörner|corn[oi]|^cor[s]?\b|^hn|wagner|圆号|法国号/],
  ['harp', /harp|harf|^arpa|竖琴/],
  ['celesta', /celest|钢片琴/],
  ['organ', /organ|orgel|orgue|管风琴/],
  ['piano', /piano|klavier|^pno|cembalo|harpsi|钢琴/],
];

const VOICE = [
  ['s', /sopran|treble|canto\b|discant|女高音/],
  ['a', /mezzo|contralto|^alto?\b|\balt(o|us|i)?\b|女低音|女中音/],
  ['t', /tenor|男高音/],
  ['b', /bariton|\bbass(o|i|us|es|e)?\b|男低音|男中音/],
];
const CHOIR = /choir|chor|coro|chœur|choeur|合唱|satb/;
const SOLO = /solo|soli|独唱/;

const GM = p => {                                   // 名字认不出时按 MIDI 音色号猜
  if (p < 0) return null;
  if (p < 8) return 'piano';
  return { 8: 'celesta', 9: 'glockenspiel', 11: 'xylophone', 12: 'xylophone', 13: 'xylophone', 14: 'tubular_bells', 16: 'organ', 17: 'organ', 18: 'organ', 19: 'organ', 20: 'organ',
    40: 'violin1', 41: 'viola', 42: 'cello', 43: 'double_bass', 44: 'violin1', 45: 'violin1', 46: 'harp', 47: 'timpani', 48: 'violin1', 49: 'violin1', 52: 'choir_s', 53: 'choir_s', 54: 'choir_s',
    56: 'trumpet', 57: 'trombone', 58: 'tuba', 59: 'trumpet', 60: 'horn', 61: 'horn', 68: 'oboe', 69: 'english_horn', 70: 'bassoon', 71: 'clarinet', 72: 'piccolo', 73: 'flute' }[p] ?? null;
};

export function matchSection(text) {
  const t = (text || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!t) return null;
  for (const [k, re] of RULES) if (re.test(t)) return k;
  return null;
}

/** 给每个声部加上 section；parts: [{name, group, instruments, program}] */
export function assignSections(parts) {
  // 人声：先认出声部，再判断独唱还是合唱
  const voices = [];
  for (const p of parts) {
    const n = (p.name || '').toLowerCase(), g = (p.group || '').toLowerCase();
    const all = n + ' ' + g;
    const inst = Object.values(p.instruments || {}).map(i => i.name + ' ' + (i.sound || '')).join(' ').toLowerCase();
    const vocal = CHOIR.test(all) || SOLO.test(g) || p.hasLyrics || /voice|vocal|choir|sopran|tenor voice/.test(inst);
    const v = VOICE.find(([, re]) => re.test(n));
    if (v && (vocal || v[0] === 's') && !matchVoiceFalse(n)) { p._v = v[0]; voices.push(p); }
    else if (CHOIR.test(n)) { p._v = 'mixed'; voices.push(p); }
    else if (p.hasLyrics && !matchSection(n)) { p._v = 's'; voices.push(p); }
  }
  const seen = {};
  for (const p of voices) {
    const all = ((p.name || '') + ' ' + (p.group || '')).toLowerCase();
    const same = voices.filter(q => q._v === p._v).length;
    seen[p._v] = (seen[p._v] || 0) + 1;
    let solo = SOLO.test(all) ? true : CHOIR.test(all) ? false : (same > 1 && seen[p._v] === 1);
    if (p._v === 'mixed') p.section = 'choir_mixed';
    else p.section = (solo ? 'solo_' : 'choir_') + p._v;
    delete p._v;
  }
  for (const p of parts) {
    if (p.section) continue;
    const insts = Object.values(p.instruments || {});
    p.section = matchSection(p.name) || matchSection(insts[0]?.name) || matchSection(p.abbr) ||
      (p.percussion ? 'percussion' : null) || (/perc|schlag|batter|打击/i.test(p.name) ? 'percussion' : null) || GM(p.program ?? -1);
    // 两个都写成 “Violin” 的谱子：第二个算二提
    if (!p.section) p.section = null;
  }
  const v1 = parts.filter(p => p.section === 'violin1');
  if (v1.length > 1 && !parts.some(p => p.section === 'violin2'))
    for (const p of v1.slice(Math.ceil(v1.length / 2))) p.section = 'violin2';
  return parts;
}
const matchVoiceFalse = n => /trom|clar|sax|flute|flöte|viol|horn|posaun|drum|bassoon|record|oboe/.test(n);

/** 声部名里的席位编号，如 “Flute 1 2”、“Horn III, IV”、“2 Oboes” */
export function seatNumbers(name, count) {
  const n = (name || '').toLowerCase().replace(/\b(in|en|a) [a-h](b|#|♭|♯| ?flat| ?sharp)?\b/g, '');
  const roman = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8 };
  const lead = /^(\d) +[a-zß-ü]/.exec(n);
  if (lead) return Array.from({ length: Math.min(+lead[1], 8) }, (_, i) => i + 1);
  let nums = [...n.matchAll(/\b(\d|viii|vii|vi|iv|v|iii|ii|i)\b/g)].map(m => roman[m[1]] ?? +m[1]).filter(x => x > 0 && x <= 8);
  if (nums.length === 2 && /\d ?[-–] ?\d/.test(n) && nums[1] > nums[0]) nums = Array.from({ length: nums[1] - nums[0] + 1 }, (_, i) => nums[0] + i);
  if (nums.length) return [...new Set(nums)];
  return /s\b|oboi|flauti|fagotti|corni|trombe|flöten|hörner|trompeten|posaunen|klarinetten|clarinetti/.test(n) ? [1, 2] : count ? [1] : [1];
}
