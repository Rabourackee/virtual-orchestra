// 自写的小总谱，用来检查读谱：反复、跳房子、移调、连音、渐强、颤音、震音、歌词
import { writeFileSync } from 'fs';
const parts = [
  ['P1', 'Flutes 1 2', ''], ['P2', 'Clarinet in B♭', ''], ['P3', 'Horns 1 2 in F', ''], ['P4', 'Timpani', ''],
  ['P5', 'Soprano', 'Chorus'], ['P6', 'Bass', 'Chorus'], ['P7', 'Violin I', ''], ['P8', 'Violoncello', ''], ['P9', 'Contrabass', '']];
const pitch = (s, o, a = 0) => `<pitch><step>${s}</step>${a ? `<alter>${a}</alter>` : ''}<octave>${o}</octave></pitch>`;
const note = (p, d, x = '', pre = '') => `<note>${pre}${p}<duration>${d}</duration><voice>1</voice><type>${{ 2: 'quarter', 4: 'half', 8: 'whole', 1: 'eighth' }[d]}</type>${x}</note>`;
const tr = { P2: '<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>', P3: '<transpose><diatonic>-4</diatonic><chromatic>-7</chromatic></transpose>', P9: '<transpose><diatonic>0</diatonic><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>' };
const body = {
  P1: [note(pitch('C', 5), 8) + note(pitch('E', 5), 8, '', '<chord/>'), note(pitch('G', 5), 8, '<notations><ornaments><trill-mark/></ornaments></notations>'), note(pitch('F', 5), 8), note(pitch('C', 5), 8)],
  P4: Array(4).fill(note(pitch('C', 3), 8, '<notations><ornaments><tremolo type="single">3</tremolo></ornaments></notations>')),
  P5: ['Freu', 'de', 'schö', 'ner'].map((t, i) => note(pitch('E', 5), 8, `<lyric><syllabic>${i % 2 ? 'end' : 'begin'}</syllabic><text>${t}</text></lyric>`)),
  P7: [note(pitch('C', 5), 8, '<notations><tied type="start"/></notations>', '').replace('<voice>', '<tie type="start"/><voice>'), note(pitch('C', 5), 8, '').replace('<voice>', '<tie type="stop"/><voice>'), [1, 1, 1, 1].map(() => note(pitch('A', 4), 2, '<notations><articulations><staccato/></articulations></notations>')).join(''), note(pitch('C', 5), 8)],
};
const def = Array(4).fill(note(pitch('C', 4), 8));
let x = '<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd"><score-partwise version="4.0"><work><work-title>Test &amp; Check</work-title></work><part-list>';
for (const [id, n, g] of parts) { if (id === 'P5') x += '<part-group type="start" number="1"><group-name>Chorus</group-name></part-group>'; x += `<score-part id="${id}"><part-name>${n}</part-name></score-part>`; if (id === 'P6') x += '<part-group type="stop" number="1"/>'; }
x += '</part-list>';
for (const [id] of parts) {
  x += `<part id="${id}">`; const b = body[id] || def;
  for (let m = 0; m < 4; m++) {
    x += `<measure number="${m + 1}">`;
    if (m === 0) x += `<attributes><divisions>2</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>${tr[id] || ''}</attributes>` + (id === 'P1' ? '<direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>120</per-minute></metronome></direction-type></direction>' : '') + '<direction><direction-type><dynamics><p/></dynamics></direction-type></direction><direction><direction-type><wedge type="crescendo"/></direction-type></direction>';
    if (m === 1) x += '<barline location="left"><ending number="1" type="start"/></barline>';
    if (m === 2) x += '<barline location="left"><ending number="2" type="start"/></barline><direction><direction-type><wedge type="stop"/></direction-type></direction><direction><direction-type><dynamics><f/></dynamics></direction-type></direction>';
    x += b[m];
    if (m === 1) x += '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>';
    if (m === 2) x += '<barline location="right"><ending number="2" type="stop"/></barline>';
    x += '</measure>';
  }
  x += '</part>';
}
writeFileSync(new URL('./test.musicxml', import.meta.url), x + '</score-partwise>');
