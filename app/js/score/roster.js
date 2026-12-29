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
  saxophone:    { zh: '萨克斯管', family: 'wood', players: 4 },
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
  sus_cymbal:   { zh: '吊镲', family: 'perc', players: 1 },
  tenor_drum:   { zh: '中鼓', family: 'perc', players: 1 },
  woodblock:    { zh: '木鱼', family: 'perc', players: 1 },
  castanets:    { zh: '响板', family: 'perc', players: 1 },
  whip:         { zh: '鞭板', family: 'perc', players: 1 },
  ratchet:      { zh: '棘轮', family: 'perc', players: 1 },
  sleigh_bells: { zh: '雪橇铃', family: 'perc', players: 1 },
  maracas:      { zh: '沙锤', family: 'perc', players: 1 },
  cowbell:      { zh: '牛铃', family: 'perc', players: 1 },
  anvil:        { zh: '铁砧', family: 'perc', players: 1 },
  crotales:     { zh: '古钹', family: 'perc', players: 1 },
  vibraphone:   { zh: '颤音琴', family: 'perc', players: 1 },
  marimba:      { zh: '马林巴', family: 'perc', players: 1 },
  harp:         { zh: '竖琴', family: 'keys', players: 2 },
  celesta:      { zh: '钢片琴', family: 'keys', players: 1 },
  harpsichord:  { zh: '羽管键琴', family: 'keys', players: 1 },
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
  ['continuo', /continuo|basso cont|b\. ?c\.$|通奏低音/],
  ['bass_clarinet', /contra(bass|-?alto)[ -]?(klar|clar)/],
  ['trumpet', /^clarin[oi]\b|flicorno|flugel/],
  ['harpsichord', /harpsi|cembalo|clavecin|clavicemb|virginal|spinet|羽管键琴|大键琴|拨弦古钢琴/],
  ['double_bass', /violone|低音维奥尔/],
  ['saxophone', /sax|萨克斯/],
  ['sus_cymbal', /sus(p|pended)?\.? ?cym|cym\w*,? ?\(?sus|hängend|piatto sosp|cymbale susp|吊镲|吊钹/],
  ['cymbals', /finger cym|hi-?hat|crash|ride cym/],
  ['crotales', /crotal|antique cym|cymbales antiques|古钹/],
  ['sleigh_bells', /sleigh|jingle|schellen(?!tr)|sonagli|grelots|雪橇铃/],
  ['cowbell', /cow ?-?bell|herdengl|kuhgl|cencerro|牛铃/],
  ['anvil', /anvil|amboss|incudine|enclume|brake drum|铁砧/],
  ['whip', /whip|slap ?stick|peitsche|frusta|fouet|holzklapper|鞭/],
  ['ratchet', /ratchet|rassel\b|\bratsche|raganella|crécelle|棘轮/],
  ['castanets', /castan|castag|kastagn|nacchere|响板/],
  ['woodblock', /wood ?-?block|holzblock|temple ?-?bl|clave[s]?\b|bloc(k)? (de )?bois|legno$|木鱼|梆/],
  ['maracas', /marac|shaker|cabasa|guiro|沙锤/],
  ['tenor_drum', /tenor drum|tom-? ?tom|rührtrommel|rollier|tamburo rull|tambourin (de )?provenc|field drum|bongo|conga|timbale\b|中鼓/],
  ['vibraphone', /vibra(ph|h)|颤音琴/],
  ['marimba', /marimba|马林巴/],
  ['contrabassoon', /sarrusophon|contra ?-?bassoon|double bassoon|kontrafagott|contrafagott|contre-?basson|kontraf\.|低音大管|低音巴松|倍低音管/],
  ['double_bass', /double ?bass|contrabass|contrabbass|kontrab|contreb|string bass|^(d\.?|c\.?|k\.?) ?b\.?$|^db\.|^cb\.|^basso?$|^bassi$|^bässe|低音提琴|倍大提琴/],
  ['bass_clarinet', /(contra)?bass ?-?clarinet|clarinet,? ?\(?bass|contra-?alto clar|bassklarinette|clarinetto basso|clarone|clarinette basse|低音单簧管/],
  ['english_horn', /english horn|heckelphon|bass oboe|hautbois baryton|cor anglais|engl(isch|\.)? ?-?horn|corno inglese|英国管/],
  ['piccolo', /piccolo(?! ?(trumpet|clar))|kleine fl|ottavino|petite fl|短笛/],
  ['bass_drum', /bass ?drum|gro(ß|ss)e trommel|gran ?cassa|grosse caisse|cassa|大鼓/],
  ['snare', /snare|side drum|kleine trommel|tamburo(?! ?basco)|caisse claire|military drum|小军鼓|小鼓/],
  ['tambourine', /tambourin|tamburin|schellentr|tambour de basque|铃鼓/],
  ['tamtam', /tam-? ?tam|gong|锣/],
  ['cymbals', /cymbal|becken|piatti|cinelli|镲|钹/],
  ['triangle', /triang|dreieck|三角铁/],
  ['glockenspiel', /glock|campanelli|jeu de timbres|钟琴/],
  ['xylophone', /xylo|木琴/],
  ['tubular_bells', /tubular|chimes|\bbells|glocken|campane|cloches|管钟/],
  ['timpani', /timp|pauk|timb(ales|\.)|定音鼓/],
  ['violin_solo', /(solo ?-?viol(in|on)(?!c)|viol(in|ino|on) ?(solo|principale)|(principal|konzert|concertante?) ?-?(viol(?!on?c|a)|geig)|violin[oe]? concert)|独奏小提琴/],
  ['cello_solo', /solo ?-?(violon)?cello|cello solo|独奏大提琴/],
  ['violin2', /(viol(in|ino|ini|ine|inen|ins|on|ons|\.)?|vln\.?|vl\.?|vn\.?|geige) ?s? ?(2|ii|second)|(2|ii|second|zweite)\.? ?(viol|geig)|第二小提琴/],
  ['violin1', /viol(in|on(?!c))|vln|^vl\.|^vn\.|geige|小提琴/],
  ['cello', /cell|violonc|viola da gamba|baryton\b|^vlc|^vc|大提琴/],
  ['viola', /viola(?! da gamba)|viole|bratsch|^alto(s)?\.? ?\(str|^vla|^br\.|中提琴/],
  ['oboe', /oboe|oboi|hautb|^ob\b|双簧管/],
  ['flute', /flute|flöte|floete|flaut|flût|traverso|recorder|blockfl|^fl\b|长笛|竖笛/],
  ['clarinet', /clar|klar|basset|^cl\b|单簧管|黑管/],
  ['bassoon', /bassoon|fagot|basson|^bsn|^fg|大管|巴松/],
  ['trombone', /trombon|posaun|^tbn|^trb|^pos\b|长号/],
  ['tuba', /(?<!wagner ?-?)tuba|ophicl|bombard|euphon|baritone horn|cimbasso|serpent|sousaph|大号/],
  ['trumpet', /trump|trompet|tromb[ae]\b|\btromb\.|cornet|flugel|fliscorno|clarin[oi]\b|bugle|^tpt|^tr\b|小号|短号/],
  ['horn', /horn|hörner|corn[oi]|^cor[s]?\b|^hn|wagner|圆号|法国号/],
  ['harp', /harp|harf|^arpa|guitar|gitarre|chitarra|mandolin|竖琴|吉他|曼陀/],
  ['celesta', /celest|钢片琴/],
  ['organ', /organ|orgel|orgue|管风琴/],
  ['piano', /piano|klavier|^pno|keyboard|钢琴/],
];

const VOICE = [
  ['s', /sopran|treble|canto\b|discant|女高音/],
  ['a', /mezzo|contralto|^alto?\b|\balt(o|us|i)?\b|女低音|女中音/],
  ['t', /tenor|男高音/],
  ['b', /bariton|\bbass(o|i|us|es|e)?\b|男低音|男中音/],
];
const CHOIR = /\bchoir|\bchor(us|ale|)?\b|chöre|\bcoro\b|chœur|choeur|ripien|合唱|satb/;
const SOLO = /solo|soli|独唱/;

const GM = p => {                                   // 名字认不出时按 MIDI 音色号猜
  if (p < 0) return null;
  if (p === 6 || p === 7) return 'harpsichord'; if (p >= 24 && p < 32) return 'harp'; if (p >= 64 && p < 68) return 'saxophone';
  return { 8: 'celesta', 9: 'glockenspiel', 11: 'vibraphone', 12: 'marimba', 13: 'xylophone', 14: 'tubular_bells', 16: 'organ', 17: 'organ', 18: 'organ', 19: 'organ', 20: 'organ',
    40: 'violin1', 41: 'viola', 42: 'cello', 43: 'double_bass', 44: 'violin1', 45: 'violin1', 46: 'harp', 47: 'timpani', 48: 'violin1', 49: 'violin1', 52: 'choir_s', 53: 'choir_s', 54: 'choir_s',
    56: 'trumpet', 57: 'trombone', 58: 'tuba', 59: 'trumpet', 60: 'horn', 61: 'horn', 68: 'oboe', 69: 'english_horn', 70: 'bassoon', 71: 'clarinet', 72: 'piccolo', 73: 'flute', 74: 'flute', 75: 'flute', 110: 'violin1', 112: 'crotales', 113: 'cowbell', 115: 'woodblock', 116: 'bass_drum', 117: 'tenor_drum', 118: 'tenor_drum' }[p] ?? (p < 8 ? 'piano' : null);
};

export function matchSection(text) {
  const t = (text || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!t) return null;
  for (const [k, re] of RULES) if (re.test(t)) return k;
  return null;
}

/** 给每个声部加上 section；parts: [{name, group, instruments, program}] */
export function assignSections(parts) {
  for (const p of parts) p.name = (p.name || '').replace(/[\s:：;,]+$/, '');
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
    else if (p.hasLyrics && (!matchSection(n) || /^(voice|vocal|canto|gesang|chant|人声)/.test(n))) { p._v = 's'; voices.push(p); }
  }
  const seen = {}, kinds = new Set(voices.map(p => p._v)).size;
  // 同一组名字原样出现两遍（女高、女低、男高、男低，再来一遍），又都没写明：前一组是独唱，后一组是合唱
  const tag = p => ((p.name || '') + ' ' + (p.group || '')).toLowerCase(), half = voices.length / 2;
  const twice = kinds >= 3 && half === kinds && voices.every((p, i) => !SOLO.test(tag(p)) && !CHOIR.test(tag(p)) && (i < half || tag(p) === tag(voices[i - half])));
  for (const p of voices) {
    const all = ((p.name || '') + ' ' + (p.group || '')).toLowerCase();
    const same = voices.filter(q => q._v === p._v).length;
    seen[p._v] = (seen[p._v] || 0) + 1;
    // 没写明独唱还是合唱：四部齐全或同声部又分一二，就是合唱；只有一两个人声，就是独唱（咏叹调、二重唱）
    const named = voices.some(q => SOLO.test(((q.name || '') + ' ' + (q.group || '')).toLowerCase()));
    const solo = twice ? voices.indexOf(p) < half : SOLO.test(all) ? true : CHOIR.test(all) || p._v === 'mixed' ? false : named ? kinds < 3 && voices.length < 4 : !(kinds >= 3 || (same > 1 && voices.length > 2));
    if (p._v === 'mixed') p.section = 'choir_mixed';
    else p.section = (solo ? 'solo_' : 'choir_') + p._v;
    delete p._v;
  }
  for (const p of parts) {
    if (p.section) continue;
    const insts = Object.values(p.instruments || {});
    p.section = matchSection(p.name) || matchSection(insts[0]?.name) || matchSection(p.abbr) ||
      (p.percussion ? 'percussion' : null) || (/perc|schlag|batter|打击/i.test(p.name) ? 'percussion' : null) || GM(p.program ?? -1);
    // 只写 “Bass” 又没有歌词，是低音提琴；MIDI 里笼统的“弦乐”音色按音域分给五个声部
    if (/^bass(es)?$/i.test(p.name) && parts.some(q => /viol|cello|vc/i.test(q.name))) p.section = 'double_bass';
    else if (p.fromMidi && !matchSection(p.name) && (p.program === 48 || p.program === 49 || p.program === 44 || p.program === 45)) { const m = p.measures.flat().filter(e => e.midi != null).map(e => e.midi).sort((a, b) => a - b), k = m[m.length >> 1] ?? 70; p.section = k > 69 ? 'violin1' : k > 63 ? 'violin2' : k > 55 ? 'viola' : k > 43 ? 'cello' : 'double_bass'; }
    // 两个都写成 “Violin” 的谱子：第二个算二提
    if (!p.section) p.section = null;
  }
  for (const p of parts) if (p.section === 'violin1' && /(3|iii|third|dritte|4|iv)\b/.test((p.name || '').toLowerCase()) && !/div/i.test(p.name)) p.section = 'violin2';   // 三个小提琴声部：第三部交给二提的人分开拉
  const v1 = parts.filter(p => p.section === 'violin1');
  if (v1.length > 1 && !parts.some(p => p.section === 'violin2'))
    for (const p of v1.slice(Math.ceil(v1.length / 2))) p.section = 'violin2';
  return parts;
}
const matchVoiceFalse = n => /trom|clar|sax|flute|flöte|viol|continuo|horn|posaun|drum|bassoon|record|oboe/.test(n);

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

/** 乐谱上的乐器和台上实际使用的乐器不同（稀有乐器由最接近的乐器代替，或本来就由同一批人兼任）*/
const ALT = [[/sarrusophon/, '萨吕斯管'], [/d.?amore/, '柔音双簧管'], [/heckelphon/, '黑克尔管'], [/basset/, '巴塞特单簧管'], [/cornet/, '短号'], [/flugel|fliscorno/, '富鲁格号'], [/wagner/, '瓦格纳大号'], [/euphon|baritone horn|tenor ?-?tuba/, '次中音号'], [/ophicl|serpent|cimbasso/, '古低音铜管'], [/recorder|blockfl/, '竖笛'], [/violone/, '维奥龙'], [/gamba/, '古大提琴'], [/hunting|caccia/, '猎号'], [/bongo|conga|tom/, '手鼓、通通鼓'], [/temple/, '木鱼组'], [/guiro|cabasa|shaker/, '刮瓜、摇响器'], [/guitar|mandolin|gitarre|chitarra|吉他|曼陀/, '吉他、曼陀铃'], [/hi-?hat/, '踩镲']];
export const altName = n => ALT.find(([re]) => re.test((n || '').toLowerCase()))?.[1];
