// 乐师的演奏动作：由乐谱事件推算弓、指、呼吸、敲击，再用 rig.js 摆出姿势
// 坐标：演奏者面朝 +z，+x 是其左手边，原点在座位中心地面
import * as T from '../../lib/three.core.js';
import { Body } from './body.js';
import { make } from './instruments.js';
import { FIDDLE } from './inst_strings.js';
import { TIMP, GLOCK, XYLO, CHIME, keyX } from './inst_perc.js';
import { FIXED } from './entrance.js'; import { PLAY } from './play.js'; import { PERCPLAY, STK, PLACE } from './perc.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** x、y 两轴定方向 */
const frame = (x, y) => { x = x.clone().normalize(); const z = x.clone().cross(y).normalize(), yy = z.clone().cross(x); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, yy, z)); };
const I = new T.Quaternion(), hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const OPEN = { violin: [55, 62, 69, 76], viola: [48, 55, 62, 69], cello: [36, 43, 50, 57], double_bass: [28, 33, 38, 43] };
const KIND = { violin1: 'violin', violin2: 'violin', violin_solo: 'violin', viola: 'viola', cello: 'cello', cello_solo: 'cello', double_bass: 'double_bass' };
export const kindOf = s => KIND[s] || s, stands = s => STANDS.test(s);
export const isSinger = s => /^(solo_|choir_)/.test(s);
const STANDS = /^(solo_|choir_|violin_solo|timpani|bass_drum|snare|cymbals|triangle|tambourine|tamtam|glockenspiel|xylophone|tubular_bells|conductor|double_bass|sus_cymbal|tenor_drum|woodblock|castanets|whip|ratchet|sleigh_bells|maracas|cowbell|anvil|crotales|vibraphone|marimba)/;
/** 弦乐：给每个音定弦、把位、手指、弓的起止 */
function bowTrack(ns, kind) {
  const op = OPEN[kind], L = 1; let s = .15, dir = 1, last = -9, str = 1, hand = 2, prev = null;
  return ns.map((n, i) => {
    const end = n.t + n.d, slur = prev && (n.leg || n.cont) && n.t - (prev.t + prev.d) < .06 && n.art !== 'pizz'; let st = str;
    if (!(slur && n.midi >= op[str] && n.midi - op[str] < 9)) { st = 0; for (let i = 0; i < 4; i++) if (n.midi >= op[i] + (kind === 'double_bass' ? 0 : 0)) st = i; if (n.midi - op[st] > 0 && st < 3 && false) st++; }
    const semi = Math.max(0, n.midi - op[st]); if (semi > 0 && (semi < hand - .6 || semi > hand + 5.4)) hand = clamp(semi - 1.5, 1, 30); str = st;
    const fin = semi === 0 ? -1 : clamp(Math.round((semi - hand + .5) / 1.6), 0, 3);
    if (!slur) { if (n.t - last > .35) { let c = 0; if (n.qm > .01) for (let j = i; j < ns.length && ns[j].m === n.m && j < i + 12; j++) if (j === i || !ns[j].leg) c++; dir = c % 2 ? -1 : 1; if (dir > 0 && s > .5) s = .2; else if (dir < 0 && s < .5) s = .7; } else dir = -dir;   // 和声音用同一条规则：下一个强拍落在下弓
      if (s < .12) dir = 1; if (s > .9) dir = -1; }
    const v = clamp(.28 + n.v * .55, .2, .95), room = dir > 0 ? .96 - s : s - .04, len = Math.min(room * (slur ? .5 : .97), v * Math.min(n.d, 3) * (n.d < .25 ? 1.2 : .8) + .03), s0 = s; s += dir * len; last = end; prev = n;
    return { t: n.t, e: end, s0, s1: s, st, semi, hand, fin, v: n.v, art: n.art, trem: n.trem || n.fast, midi: n.midi };
  });
}
const find = (a, t) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; a[m].t <= t ? l = m + 1 : h = m; } return l - 1; };
const TB = [34, 46, 53, 58, 62, 65, 70, 72, 74, 77, 82]; const slidePos = m => { for (let p = 0; p < 7; p++) if (TB.includes(m + p)) return p; return 2; };
const mouthOf = (ly = '') => { const v = (ly.toLowerCase().match(/[aeiouyäöüàèéìòù]/) || ['a'])[0]; return /[aàä]/.test(v) ? [1, 0] : /[eéè]/.test(v) ? [.62, 0] : /[oöò]/.test(v) ? [.72, .55] : /[uüù]/.test(v) ? [.4, .9] : [.4, 0]; };

export class Player {
  constructor(section, no, meta, group, mat, opt = {}) {
    Object.assign(this, { section, no, group, mat, opt }); this.body = new Body(meta, opt.crew); group.add(this.body.model); this.seed = hash(no * 7.3 + section.length * 3.1 + section.charCodeAt(0)); this.lag = (hash(no * 3.7 + 1) - .5) * .03; this.kind = kindOf(section); this.items = {}; this.stand = STANDS.test(section); this.s = {}; this.ev = [];
    const m = (k, g) => { const o = new T.Mesh(make(g, true), mat); o.kindName = g; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = true; group.add(o); this.items[k] = o; return o; };
    const k = this.kind; if (FIDDLE[k]) { m('inst', k); m('bow', 'bow:' + k); } else if (/^(flute|piccolo|oboe|english_horn|clarinet|bass_clarinet|bassoon|contrabassoon|trumpet|trombone|horn|tuba|harp|piano|celesta|organ|timpani|bass_drum|snare|triangle|tamtam|glockenspiel|xylophone|tubular_bells|tambourine|saxophone|harpsichord|sus_cymbal|tenor_drum|woodblock|castanets|ratchet|sleigh_bells|cowbell|anvil|crotales|vibraphone|marimba)$/.test(k)) m('inst', k);
    if (k === 'whip') { m('cl', 'slat'); m('cr', 'slat'); } if (k === 'maracas') { m('cl', 'maraca'); m('cr', 'maraca'); } if (k === 'ratchet') m('cr', 'crank'); if (k === 'trumpet' || k === 'horn' || k === 'tuba') for (const i of k === 'tuba' ? [0, 1, 2, 3] : [0, 1, 2]) m('v' + i, k === 'horn' ? 'horn_lever' : 'trumpet_piston'); if (k === 'trombone') m('slide', 'trombone_slide'); if (k === 'cymbals') { m('cl', 'cymbal'); m('cr', 'cymbal'); }
    const st = STK[k]?.m; if (st) { m('sl', st); m('sr', st); } const s1 = { bass_drum: 'm:bass', triangle: 'm:beater', tamtam: 'm:gong', conductor: 'm:baton' }[k]; if (s1) m('sr', s1);
    if (/^choir/.test(section)) m('book', 'folder'); if (!this.stand) m('chair', /piano|celesta|organ|harp$|harpsi/.test(k) ? 'bench' : 'chair'); if (k === 'double_bass') m('chair', 'stool');
    this.seatH = this.stand ? 0 : .48; const b = this.body, H = b.meta.H; this.sit = V(0, .48 + .095 * H / 1.7, -.03); this.up = b.meta.R.pelvis.P.clone();
    this.floor();
  }
  detail(hi) { for (const o of Object.values(this.items)) o.geometry = make(o.kindName, !hi); }
  /** 放好不动的东西 */
  floor() {
    const { items: it, kind: k } = this; if (it.chair) it.chair.position.set(0, k === 'double_bass' ? 0 : 0, k === 'double_bass' ? -.16 : 0);
    const z = { piano: .36, celesta: .34, organ: .34 }[k]; if (z) it.inst.position.set(0, 0, z); if (k === 'harp') { it.inst.rotation.set(0, Math.PI, 0); }
    const w = { timpani: -.0, bass_drum: .45, snare: .42, triangle: .28, tamtam: .75, glockenspiel: .33, xylophone: .33, tubular_bells: .42 }[k]; if (w !== undefined) it.inst.position.set({ tamtam: .32, bass_drum: .3, triangle: .05 }[k] || 0, 0, w);
    if (PLACE[k]) it.inst.position.set(PLACE[k][0], 0, PLACE[k][1]);
    if (k === 'bass_drum') it.inst.rotation.y = -.5;
  }
  score(notes) { this.ns = notes; this.ev = FIDDLE[this.kind] ? bowTrack(notes, this.kind) : notes.map(n => ({ ...n, e: n.t + n.d })); let c = 0; for (const e of this.ev) e.k = c++; this.s = {}; this.hook(); }
  /** 距离现在：上一个、当前、下一个事件，以及"准备好"的程度 */
  now(t) { const a = this.ev, i = find(a, t), c = i >= 0 ? a[i] : null, n = a[i + 1], on = c && t < c.e; const since = c ? Math.max(0, t - (!n && this.fin ? Math.max(c.e, this.fin.hold + this.seed * .8) : c.e)) : 99, till = n ? n.t - t : 99; return { i, c, n, on, since, till, ready: on || (c && since + till < 6) ? 1 : Math.max(ease(1 - (till - .9) / 2.4), ease(1 - (since - .8) / 2.6)) }; }
  sm(k, v, dt, r = 9) { const o = this.s[k]; if (o === undefined || dt > .5) return this.s[k] = v?.clone ? v.clone() : v; const a = 1 - Math.exp(-dt * r); if (typeof v === 'number') return this.s[k] = o + (v - o) * a; v.isQuaternion ? o.slerp(v, a) : o.lerp(v, a); return o; }
  update(t, dt, world) { const w = this.walkP; if (w && this.free) this.arrive(w, t, dt, world); else this.play(t, dt, world); }
  play(t, dt, world) {
    const w = this.walkP; t += this.lag; this.sv = this.stand && this.kind !== 'double_bass' ? 1 : this.fin ? ease((t - this.fin.rise - this.seed * 1.1 - .25) / (1.15 + this.seed * .4)) : 0; if (w && (!this.stand || this.kind === 'double_bass')) this.sv = 1 - w.sit; const N = this.now(t), b = this.body, ctx = { t, dt, N, w: world, e: this.sm('en', N.on ? N.c.v : 0, dt, 4) };
    const f = this.playFn ??= this['do_' + (FIDDLE[this.kind] ? (/violin|viola/.test(this.kind) ? 'fiddle' : 'cello') : isSinger(this.section) ? 'sing' : /^(flute|piccolo)$/.test(this.kind) ? 'flute' : /^(oboe|english_horn|clarinet)$/.test(this.kind) ? 'pipe' : /^(piano|celesta|organ|harpsichord)$/.test(this.kind) ? 'keys' : STK[this.kind] ? 'sticks' : this.kind)]; f.call(this, ctx);
    // 眨眼
    if (w?.l) this.stepFeet(w); this.blink(t); b.apply();
  }
  blink(t) { const b = this.body, bl = (((t * .27 + this.seed * 7) % 1) + 1) % 1, k = bl < .035 ? Math.sin(bl / .035 * Math.PI) : 0; b.morph('blinkL', k); b.morph('blinkR', k); }
  // —— 入场：走路、上台阶、转身、坐下。脚踩在哪里、什么时候抬，由 entrance.js 排好，这里只负责把腿接上去 ——
  get free() { return FIXED.test(this.kind); }
  /** 身体原点该放在哪里、朝哪边：站着时骨盆在原点前面 standZ。迈出去的脚（sw）刚离地时慢慢放开、快落地时慢慢算进来，身体就不会一步一沉 */
  origin(w, dt) { const z = this.stand && this.kind !== 'double_bass' ? 0 : this.standZ, s = Math.sin(w.yaw), c = Math.cos(w.yaw), b = this.body, R = b.meta.R, lim = (b.meta.len.thigh + b.meta.len.calf) * .996, hx = Math.abs(R.thigh_l.P.x), top = R.pelvis.P.y, hip = R.thigh_l.P.y - top, an = R.foot_l.P.y; let y = 9; const F = {}, hi = Math.max(w.l.y, w.r.y) - .05; const sw = [];
    for (const [k, sg] of [['l', 1], ['r', -1]]) { const f = w[k], dx = f.x - w.x, dz = f.z - w.z, lx = dx * c - dz * s, lz = dx * s + dz * c, roll = clamp((-lz - .06) / .34, 0, 1) * .62 * w.move * Math.max(0, 1 - (f.k || 0) * 2), need = hi + hip + top - f.y - an - Math.sqrt(Math.max(.2, lim * lim - lz * lz)), p = Math.max(f.p, Math.min(1.05, roll + ease(-lz / .16) * clamp(need / .15, 0, 1.2) * Math.max(0, 1 - (f.k || 0) * 2) * w.move)), heel = Math.max(0, p) * .15; F[k] = { x: lx, z: lz + R.foot_l.P.z + Math.max(0, p) * .05, y: f.y + an + heel, a: f.a - w.yaw, p }; const h = Math.hypot(lx - sg * hx, F[k].z - R.thigh_l.P.z); const m = f.y + an + heel + Math.sqrt(Math.max(.2, lim * lim - h * h)) - hip; f.k ? sw.push([m, Math.max(1 - ease(f.k / .4), ease((f.k - .25) / .75))]) : y = Math.min(y, m); }
    let gy = Math.min(y - top, this.tread(w)); for (const [m, e] of sw) if (m - top < gy) { gy += (m - top - gy) * e; y = Math.min(y, gy + top); } const g0 = this.gy; if (g0 === undefined || Math.abs(g0 - gy) > .5) this.gy = gy; else this.gy = Math.min(g0 + (gy - g0) * (1 - Math.exp(-dt * 26)), y - top + .004); for (const k of ['l', 'r']) { F[k].y -= this.gy; F[k].z += z; } this.ff = F; return { x: w.x - s * z, y: this.gy, z: w.z - c * z }; }
  /** 脚底的高度：下台阶时跟着迈出去的脚慢慢降，上台阶时等后脚离地再升 */
  tread(w) { const a = w.l.k || 0, b = w.r.k || 0, S = a > b ? w.l : w.r, P = S === w.l ? w.r : w.l, y = P.k ? P.fy : P.y; if (!S.k) return Math.min(w.l.y, w.r.y); const a0 = Math.min(S.fy, y), a1 = Math.min(S.ty, y); return mix(a0, a1, ease(a1 > a0 ? S.k * 1.4 : S.k)); }      // 一只脚还没落稳、另一只已经抬起时，看快落地的那只
  gait(o) { const F = this.ff, w = this.walkP, d = (F.l.z - F.r.z) * w.move; return { ...o, twist: (o.twist || 0) * (1 - w.move * .5) - d * .16, yaw: (o.yaw || 0) * (1 - w.move) + d * .1, pitch: (o.pitch || 0) * (1 - w.move * .7) + .05 * w.move, roll: (o.roll || 0) * (1 - w.move * .7), lean: (o.lean || 0) * (1 - w.move * .4) + .03 * w.move + (this.free ? 0 : (w.bow || 0) * .6) }; }
  stepFeet(w) { if (w.sit > 0) return; for (const [k, s] of [['l', 1], ['r', -1]]) { const f = this.ff[k]; this.body.leg(k, V(f.x, f.y, f.z), V(s * .1 + Math.sin(f.a) * .6, .05, 1), f.a, f.p); } }
  /** 乐器留在原地、只有人走进来的（打击乐、竖琴、键盘、指挥）：走路时两臂自然摆动，到了再过渡到演奏姿势 */
  arrive(w, t, dt, world) {
    const b = this.body, it = this.items, H = ['sl', 'sr'].filter(k => it[k]), snap = () => ({ D: Object.fromEntries(b.meta.order.map(n => [n, b.D[n].clone()])), p: b.P.pelvis.clone(), it: H.map(k => [it[k].position.clone(), it[k].quaternion.clone()]) }), k = w.mix; let A, B;
    if (k > 0) { this.walkP = { sit: w.sit }; this.play(t, dt, world); this.walkP = w; B = snap(); if (k >= 1) { b.apply(); this.settle(w); return; } }
    if (w.l) { this.freePose(w, t); this.stepFeet(w); if (H.length) { const h = V(-.055, -.02, .02).applyQuaternion(I), at = b.P.hand_r.clone().add(V(0, -.075, .02)), d = V(.04, -.42, 1).normalize(); H.forEach((n, i) => { const q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), d.clone().add(V(.03 * i, 0, 0)).normalize()); it[n].quaternion.copy(q); it[n].position.copy(at).addScaledVector(d, -.07).add(V(.012 * i, .006 * i, 0)); }); } }
    A = snap(); if (B) { for (const n of b.meta.order) b.D[n].copy(A.D[n]).slerp(B.D[n], k); b.P.pelvis.copy(A.p).lerp(B.p, k); H.forEach((n, i) => { it[n].position.copy(A.it[i][0]).lerp(B.it[i][0], k); it[n].quaternion.copy(A.it[i][1]).slerp(B.it[i][1], k); }); }
    b.apply(); this.settle(w);
  }
  settle(w) { const m = this.body.model, L = this.local; if (!w.l || !L) { m.position.set(0, 0, 0); m.quaternion.identity(); return; } m.position.copy(L.p); m.quaternion.copy(L.q); for (const k of ['sl', 'sr']) { const o = this.items[k]; if (o && w.mix < 1) { const e = 1 - w.mix, q = new T.Quaternion().slerp(L.q, 1); o.position.applyQuaternion(q).add(L.p); o.quaternion.premultiply(q); } } }
  freePose(w, t) {
    const b = this.body, F = this.ff, z = this.stand ? 0 : this.standZ, s = this.seed * 6.28, d = (F.l.z - F.r.z) * w.move, bow = w.bow || 0, p = this.up.clone(); p.z = z + (this.stand ? this.up.z : 0) - .1 * bow; p.y -= .03 * bow; b.dt = 1;
    b.torso(p, this.gait({ lean: .02 + bow * .85, pitch: .02 + bow * .4, twist: Math.sin(t * .6 + s) * .02, yaw: Math.sin(t * .5 + s) * .08 * (1 - bow) }));
    for (const [k, g] of [['r', -1], ['l', 1]]) { const u = (k === 'l' ? b.P.upperarm_l : b.P.upperarm_r), sw = -g * d * .34; b.arm(k, V(u.x + g * .075, u.y - .555 + Math.abs(sw) * .12, u.z + .05 + sw + bow * .1), V(-g * .03, -1, .22 + sw * .9), V(-g, 0, .1), V(g * .5, 0, -1), { palm: 1, curls: k === 'r' && (this.items.sr || this.items.sl) ? [.6, .75, .8, .8] : [.22, .28, .32, .36], thumb: k === 'r' && this.items.sr ? .5 : .2 }); }
  }
  /** 入场的某一刻。w 为空：还没进场，不画 */
  enter(w, t, dt, world) {
    const g = this.group, p = this.pos, fx = this.free, inn = !!w; if (fx) { this.body.model.visible = inn; for (const k of ['sl', 'sr']) if (this.items[k]) this.items[k].visible = inn; } else g.visible = inn; if (!w) { this.cur = null; return; }
    if (w.done) { if (this.walkP) { this.leaveWalk(); } this.update(t, dt, world); return; } this.walkP = w; const o = this.origin(w, dt); this.cur = { x: w.x, y: o.y, z: w.z };
    if (fx) { const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -p.rot); this.local = { p: V(o.x - p.x, o.y - p.y, o.z - p.z).applyQuaternion(q), q: new T.Quaternion().setFromAxisAngle(V(0, 1, 0), w.yaw - p.rot) }; } else { g.position.set(o.x, o.y, o.z); g.rotation.y = w.yaw; }
    this.update(t, dt, world);
  }
  /** 入场结束，全部归位 */
  leaveWalk() { const g = this.group, p = this.pos; this.walkP = this.local = this.cur = null; this.gy = undefined; g.position.set(p.x, p.y, p.z); g.rotation.y = p.rot; g.visible = this.body.model.visible = true; for (const k of ['sl', 'sr']) if (this.items[k]) this.items[k].visible = true; this.body.model.position.set(0, 0, 0); this.body.model.quaternion.identity(); }
  legs(o = {}) { const b = this.body, R = b.meta.R, y = R.foot_l.P.y, w = o.w ?? .15, z = o.z ?? .4, v = this.sv, db = this.kind === 'double_bass'; if (v >= 1 && this.stand) { for (const [c, s] of [['l', 1], ['r', -1]]) { const p = (c === 'l' ? R.foot_l : R.foot_r).P.clone(); p.x = s * (o.w ?? .11); p.z += (o.dz ?? 0) * s; b.leg(c, p, V(s * .15, 0, 1), s * .18); } return; }
    const pull = ease(v * 2.5), F = this.standZ, sw = .125; for (const [c, s, zz] of [['l', 1, z], ['r', -1, o.zr ?? z]]) b.leg(c, V(s * mix(w, sw, pull), y + (o.yf?.[c] || 0) * (1 - pull) + .02 * Math.sin(pull * Math.PI), mix(zz, F + (c === 'l' ? R.foot_l : R.foot_r).P.z, pull)), V(s * .12, .25 * (1 - v), 1), s * (o.yl ?? .15)); }
  get standZ() { return this.kind === 'double_bass' ? .02 : .17; }
  base(c, o) { if (this.walkP?.l) o = this.gait(o); this.body.dt = c.dt; const { t } = c, s = this.seed * 6.28, v = this.stand && !o.sit ? 1 : this.sv, sway = Math.sin(t * 1.1 + s) * .012 + Math.sin(t * .43 + s * 2) * .015; const br = Math.sin(t * 1.5 + s) * .5 + .5, p = (this.stand && !o.sit ? this.up : this.sit).clone(); if (o.dp) p.add(o.dp); let lean = o.lean || 0, pitch = o.pitch || 0; if (v > 0 && v < 1 || v >= 1 && (o.sit || !this.stand)) { p.lerp(this.up.clone().setZ(this.standZ), v); const k = Math.sin(v * Math.PI); p.z += k * .03; lean = mix(lean, .02, v) + k * .42; pitch = mix(pitch, .02, v) - k * .2; } this.body.torso(p, { ...o, pitch, lean: lean + sway * .6, side: (o.side || 0) * (this.stand && !o.sit ? 1 : 1 - v) + sway * (1 + c.e), shrug: (o.shrug || 0) + br * .012 + (o.inhale || 0) * .09 }); }
  place(k, q, p) { const o = this.items[k]; o.quaternion.copy(q); o.position.copy(p); o.visible = true; return o; }
  inhale(N) { return N.till < .45 && N.since > .12 ? Math.sin(clamp(1 - N.till / .45, 0, 1) * Math.PI * .8) : 0; }
  /** 眼睛看哪儿：多数时候看谱，乐句开头看指挥 */
  gaze(c) { return this.sm('gz', hash(Math.floor(c.t / 2.7 + this.seed * 9)) > .62 || (c.N.till < .6 && c.N.since > .5) ? 1 : 0, c.dt, 5); }

  // —— 小提琴、中提琴 ——
  do_fiddle(c) {
    const { N, dt, t } = c, b = this.body, K = FIDDLE[this.kind], g = this.items.inst.geometry.userData, r = this.sm('rd', N.ready, dt, 5), va = this.kind === 'viola', e = N.on ? N.c : (N.till < .5 ? N.n : N.c) || N.n, pizz = this.sm('pz', e?.art === 'pizz' ? 1 : 0, dt, 9), gz = this.gaze(c);
    const en = c.e; this.base(c, { lean: .05 + en * .06, twist: mix(0, .06, r) + Math.sin(t * .9 + this.seed * 6) * .05 * en, yaw: mix(-.12 * (1 - gz), .42 - gz * .2, r), pitch: mix(.18, .16, r), roll: mix(0, -.2, r), side: .03 * r, shL: r * .22, inhale: this.inhale(N) }); this.legs({ z: .36, zr: .3 });
    if (this.stand) this.legs({ w: .13 });
    // 琴：夹在左肩和下巴之间；休息时竖在左腿上
    const dir = V(.70, -.06, .72), top = V(-.34, 1, .02), Qp = frame(dir, top), chin = b.point('head', b.meta.mouth.clone().add(V(.012, -.066, -.022)), V()), Pp = chin.sub(V(g.x0 + .045 * K.L / .355, -K.h + .018, -.034).applyQuaternion(Qp));
    const Qr = frame(V(.12, .97, -.1), V(.25, .1, 1)), knee = b.P.calf_l, Pr = (this.stand ? V(.24, .98, .16) : V(knee.x + .03, knee.y + .07, knee.z - .1)).sub(V(g.x0, -K.h - .03, 0).applyQuaternion(Qr));
    const q = Qp.clone().slerp(Qr, 1 - r), p = Pr.lerp(Pp, r); p.y += Math.sin(r * Math.PI) * .03; this.place('inst', q, p); const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv = (x, y, z) => V(x, y, z).applyQuaternion(q);
    // 左手
    const hand = this.sm('hd', e ? e.hand : 2, dt, 11), st = this.sm('st', e ? e.st : 1, dt, 12), x1 = K.sl * 2 ** (-(hand - .6) / 12), vib = N.on && e.semi > 0 && e.e - e.t > .3 ? Math.sin(t * 36 + this.seed * 6) * .0028 * (.5 + e.v) : 0;
    const cu = [0, 1, 2, 3].map(i => this.sm('f' + i, N.on && e.fin === i ? .62 : .5 - i * .02, dt, 26)), z = mix(-.008, .007, st / 3), pos = loc(x1 - .034 * K.L / .355 + vib, g.fb(x1) + .004, z);
    const fl = dv(-.16, .52, -.62), nl = dv(.1, -.62, -.6); if (r > .02) b.arm('l', pos, fl, nl, V(.1, -1, .22), { curl: .55, curls: cu, thumb: .35, spread: .05, finger: 'middle' });
    if (r <= .5) b.arm('l', loc(K.sl - .035, -.022, 0), V(-.55, .25, .5), V(-.4, -.1, -.6), V(.7, -.8, -.2), { palm: 1, curls: [.5, .5, .5, .5], thumb: .3 });
    this.bowing(c, r, pizz, e, loc, dv, q, g, K, 1);
  }
  /** 运弓。sd=+1：弓根在 +z 侧（小提琴）；-1：在 -z 侧（大提琴） */
  bowing(c, r, pizz, e, loc, dv, q, g, K, sd) {
    const { N, dt, t } = c, b = this.body, L = this.items.bow.geometry.userData.L, sts = g.strings, st = this.sm('bs', e ? e.st : 1, dt, 14), i0 = Math.min(2, Math.floor(st)), sf = st - i0, S = V().lerpVectors(sts[i0][0], sts[i0 + 1][0], sf), ang = (st - 1.5) * (sd > 0 ? .27 : .22);
    let s = .4, lift = .035; if (e) { if (N.on || (N.c === e && N.since < .4)) { const u = clamp((t - e.t) / Math.max(.05, e.e - e.t), 0, 1); s = mix(e.s0, e.s1, u); if (e.trem) s = clamp(e.s0, .55, .85) + Math.sin(t * 70 + this.seed * 9) * .025; lift = N.on ? 0 : ease(N.since / .35) * .05; } else s = e.s0; if (!N.on && N.till < .4) lift = mix(0, .05, ease(N.till / .35)); }
    s = this.sm('sp', s, dt, N.on ? 40 : 11); lift = this.sm('lf', lift, dt, 22);
    const cx = K.sl * .085, contact = V(cx, S.y + .0012, S.z), bd = V(0, sd > 0 ? -Math.sin(ang) * 1 : Math.sin(ang), -sd * Math.cos(ang)), bu = V(0, Math.cos(ang), sd > 0 ? -Math.sin(ang) : Math.sin(ang)); bu.y = Math.abs(bu.y);
    // 弓与该弦相切：弓面沿琴码弧线转动
    contact.addScaledVector(bu, lift); const Qb = q.clone().multiply(frame(bd, bu)), Pb = loc(contact.x, contact.y, contact.z).sub(V(s * L, 0, 0).applyQuaternion(Qb));
    // 休息和拨弦时的弓
    const hipR = sd > 0 ? V(-.2, this.stand ? .95 : .66, .24) : V(-.33, this.stand ? .9 : .66, .24), Qr = sd > 0 ? frame(V(.25, .6, .75), V(-.3, .7, -.5)) : frame(V(.1, -.55, .8), V(0, .8, .5));
    const bs = this.sm('br', r, dt, 8); let Q = Qr.clone().slerp(Qb, bs), P = hipR.lerp(Pb, bs);
    if (pizz > .01) { const pk = N.c ? Math.exp(-(t - N.c.t) * 9) * (t >= N.c.t ? 1 : 0) : 0, pc = loc(K.sl * .3, S.y + .004 + pk * .02, S.z + sd * pk * .02), Q2 = q.clone().multiply(frame(V(.55, .55, sd * .6), V(.2, .7, -sd * .5))), P2 = pc.clone().add(dv(-.01, .06, sd * .05)); Q = Q.slerp(Q2, pizz * bs); P = P.lerp(P2, pizz * bs); this.place('bow', Q, P);
      if (pizz * bs > .5) { b.arm('r', pc, dv(sd > 0 ? .5 : -.5, -.35, -sd * .7), dv(-.35 * sd, -.75, -sd * .3), sd > 0 ? V(-1, -.35, .1) : V(-1, .1, -.1), { curl: .3, curls: [.28 + pk * .3, .6, .75, .8], thumb: .4, finger: 'index' }); return; } }
    this.place('bow', Q, P); const bx = (x, y, z) => V(x, y, z).applyQuaternion(Q).add(P), bv = (x, y, z) => V(x, y, z).applyQuaternion(Q);
    // 右手：手指搭在弓杆上
    const wr = clamp((s - .5) * .8, -.4, .4) * bs, f = sd > 0 ? bv(.42 - wr * .7, -.42, .8) : bv(.25 - wr * .6, -.4, .88), n = sd > 0 ? bv(.34, -.92, -.3) : bv(.2, -.85, -.4); if (sd > 0) f.applyAxisAngle(bv(1, 0, 0), 0);
    b.arm('r', bx(-.012, .004,   .006), f, n, sd > 0 ? V(-1, -.55 + ang * 1.2, -.05) : V(-1, .15 - ang, -.15), { curl: .42, curls: [.36, .44, .46, .36], thumb: .75, finger: 'middle', spread: .04 });
    const ms = b.miss, ax = bv(1, 0, 0); this.items.bow.position.sub(ms.clone().multiplyScalar(1 - bs)).addScaledVector(ax, -ms.dot(ax) * bs);   // 手臂够不到时弓跟着手走
  }
  // —— 大提琴、低音提琴 ——
  do_cello(c) {
    const { N, dt, t } = c, b = this.body, K = FIDDLE[this.kind], g = this.items.inst.geometry.userData, db = this.kind === 'double_bass', r = this.sm('rd', N.ready, dt, 5), e = N.on ? N.c : (N.till < .5 ? N.n : N.c) || N.n, pizz = this.sm('pz', e?.art === 'pizz' ? 1 : 0, dt, 9), gz = this.gaze(c), en = c.e;
    const hi = e ? clamp((e.hand - 8) / 14, 0, 1) : 0, reach = this.sm('rc', hi, dt, 4);
    this.base(c, { sit: db, dp: db ? V(0, .30, -.12) : V(0, 0, 0), lean: (db ? .16 : .04) + en * .07 + reach * .16, twist: Math.sin(t * .8 + this.seed * 6) * .05 * en, yaw: mix(-.05, -.12, gz), pitch: .12 + .1 * (1 - gz), roll: -.05 }); if (db) { const y = b.meta.R.foot_l.P.y; b.leg('l', V(.2, y + .16, .26), V(.5, .1, 1), .3); b.leg('r', V(-.22, y, .22), V(-.4, 0, 1), -.35); } else this.legs({ w: .27, z: .3, yl: .4 });
    const pin = db ? V(.1, .006, .5) : V(.03, .006, .66), dir = db ? V(.10, .955, -.27) : V(.11, .87, -.47), q = frame(dir, db ? V(-.38, .25, .9) : V(-.06, .4, .9)), p = pin.clone().sub(V(g.pin.x, g.pin.y, 0).applyQuaternion(q)); this.place('inst', q, p); if (db) { /* 琴身靠在身体左前方 */ }
    const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv = (x, y, z) => V(x, y, z).applyQuaternion(q), k = K.sl / .69;
    const hand = this.sm('hd', e ? e.hand : 3, dt, 11), st = this.sm('st', e ? e.st : 1, dt, 12), x1 = Math.max(K.sl * .24, K.sl * 2 ** (-(hand - .2) / 12)), long = N.on && e.semi > 0 && e.e - e.t > .3, vib = long ? Math.sin(t * 33 + this.seed * 6) * .006 * (.4 + e.v) : 0, cu = [0, 1, 2, 3].map(i => this.sm('f' + i, N.on && e.fin === i ? .58 : .46, dt, 24)), sz = g.strings[1][1].z;
    b.arm('l', loc(x1 - .05 + vib, g.fb(x1) + .006, mix(.012, -.012, 1 - st / 3) * k), dv(.08, -.42, -.9), dv(0, -.9, .35), V(1, .12, .1), { curl: .5, curls: cu, thumb: .5, spread: .09 });
    this.bowing(c, r, pizz, e, loc, dv, q, g, K, -1);
  }
  // —— 横吹 ——
  do_flute(c) {
    const { N, dt, t } = c, b = this.body, pic = this.kind === 'piccolo', k = pic ? .5 : 1, r = this.sm('rd', N.ready, dt, 5), en = c.e; this.base(c, { lean: .04 + en * .05, twist: -.1 * r + Math.sin(t * .9 + this.seed * 5) * .06 * en, yaw: .16 * r, pitch: .08, roll: -.09 * r, inhale: this.inhale(N), shR: .1 * r }); this.legs({ z: .34 });
    const M = b.point('head', b.meta.mouth, V()), Q1 = frame(V(-.965, -.17, .17), V(-.1, 1, .12)), P1 = M.clone().add(V(0, -.0145, .004)), Q2 = frame(V(-.72, .1, .6), V(0, 1, 0)), P2 = V(.17, .72, .22), q = Q2.slerp(Q1, r), p = P2.lerp(P1, r); this.place('inst', q, p); this.lips(N, .12);
    const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), cu = this.fing(c); b.arm('l', loc(.27 * k + (pic ? .02 : 0), .013, 0), V(-.28, .75, -.42), V(-.2, -.3, -1), V(.5, -1, .1), { curl: .5, curls: cu[0], thumb: .5 }); b.arm('r', loc(.42 * k + (pic ? .015 : 0), .013, 0), V(.3, .45, .75), V(.1, -.75, .5), V(-.8, -1, -.1), { curl: .42, curls: cu[1], thumb: .55 });
  }
  lips(N, p = .15) { this.body.morph('pucker', N.on || N.till < .3 ? p * 2 : p); this.body.morph('jawOpen', this.inhale(N) * .2); }
  /** 两手的手指开合：由音高决定的伪指法 */
  fing(c, a = .5, up = .36) { const e = c.N.on ? c.N.c : c.N.till < .3 ? c.N.n : c.N.c, m = e ? e.midi : 60, o = []; for (let i = 0; i < 8; i++) o.push(this.sm('g' + i, (hash(m * 1.7 + i * 5.3) > .42 || i < (84 - m) / 4 ? a : up), c.dt, 28)); return [o.slice(0, 4), o.slice(4)]; }
  // —— 竖吹：双簧管、英国管、单簧管 ——
  do_pipe(c) {
    const { N, dt, t } = c, b = this.body, cl = this.kind === 'clarinet', eh = this.kind === 'english_horn', r = this.sm('rd', N.ready, dt, 5), en = c.e, wag = Math.sin(t * .8 + this.seed * 5) * .06 * en; this.base(c, { lean: .05 + en * .05, twist: wag, yaw: -wag * .5, pitch: .1, inhale: this.inhale(N) }); this.legs({ z: .36 });
    const M = b.point('head', b.meta.mouth, V()), a = (cl ? .96 : eh ? 1.05 : .8) - en * .1 + Math.sin(t * 1.1 + this.seed * 3) * .04 * en, dir = V(wag, -Math.sin(a), Math.cos(a)), Q1 = frame(dir, V(0, Math.cos(a), Math.sin(a))), P1 = M.clone().addScaledVector(dir, -.008), Q2 = frame(V(-.12, -.62, .7), V(0, .7, .7)), P2 = V(.06, .98, .2), q = Q2.slerp(Q1, r), p = P2.lerp(P1, r); this.place('inst', q, p); this.lips(N, .1);
    const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv = (x, y, z) => V(x, y, z).applyQuaternion(q), k = eh ? 1.22 : 1, cu = this.fing(c, .5, .38); b.arm('l', loc((cl ? .25 : .2) * k, .016, 0), dv(-.35, .25, 1), dv(0, -1, .1), V(.8, -1, 0), { curl: .48, curls: cu[0], thumb: .6 }); b.arm('r', loc((cl ? .45 : .42) * k, .017, 0), dv(-.35, .25, -1), dv(0, -1, -.1), V(-.8, -1, 0), { curl: .48, curls: cu[1], thumb: .6 });
  }
  /** 用演奏者坐标建的管乐：位置随嘴 */
  blow(c, o) { const { N, dt, t } = c, b = this.body, r = this.sm('rd', N.ready, dt, 5), en = c.e, wag = Math.sin(t * .7 + this.seed * 5) * .04 * en; this.base(c, { lean: (o.lean ?? .02) + en * .03, twist: wag + (o.twist || 0), yaw: (o.yaw || 0), pitch: o.pitch ?? .06, roll: o.roll || 0, inhale: this.inhale(N), ...o.tor }); this.legs({ z: o.z ?? .34, w: o.w }); const M = b.point('head', b.meta.mouth, V()), E = (x, y) => new T.Quaternion().setFromEuler(new T.Euler(x, y, 0, 'YXZ')), q = E(mix(o.rx ?? .5, o.px || 0, r) + (o.rise || 0) * -en * .1, wag + (o.ry || 0)), P2 = o.rest || M.clone().add(V(.02, -.32, .02)); const p = P2.clone().lerp(M.clone().add(V(0, 0, .002)), r); this.place('inst', q, p); this.lips(N, o.lip ?? .2); return { r, q, p, loc: (x, y, z) => V(x, y, z).applyQuaternion(q).add(p), dv: (x, y, z) => V(x, y, z).applyQuaternion(q) }; }
  do_bass_clarinet(c) { const f = this.blow(c, { pitch: .1, w: .24, rest: this.body.P.head.clone().add(V(.03, -.02, .14)), rx: 0, lip: .1 }), cu = this.fing(c); this.body.arm('l', f.loc(0, -.24, .175), f.dv(-1, .3, .1), f.dv(-.1, 0, -1), V(.8, -1, 0), { curl: .48, curls: cu[0], thumb: .6 }); this.body.arm('r', f.loc(0, -.5, .195), f.dv(1, .2, .1), f.dv(.1, 0, -1), V(-.8, -1, 0), { curl: .48, curls: cu[1], thumb: .6 }); }
  do_bassoon(c) { const f = this.blow(c, { pitch: .05, twist: -.06, rest: this.body.P.head.clone().add(V(.02, -.02, .17)), rx: 0, lip: .12 }), cu = this.fing(c); this.body.arm('l', f.loc(.0, -.04, .165), f.dv(-1, .1, .25), f.dv(.1, .1, -1), V(.7, -1, .1), { curl: .48, curls: cu[0], thumb: .5 }); this.body.arm('r', f.loc(-.15, -.4, .052), f.dv(.6, -.1, .75), f.dv(.8, .1, -.5), V(-.9, -.3, -.5), { curl: .45, curls: cu[1], thumb: .5 }); }
  do_contrabassoon(c) { const f = this.blow(c, { pitch: .05, w: .27, rest: this.body.P.head.clone().add(V(0, -.02, .15)), rx: 0, lip: .12 }), cu = this.fing(c); this.body.arm('l', f.loc(.02, -.3, .262), f.dv(-1, .1, .1), f.dv(0, .1, -1), V(.8, -1, 0), { curl: .48, curls: cu[0], thumb: .5 }); this.body.arm('r', f.loc(.0, -.58, .262), f.dv(1, .1, .1), f.dv(0, .1, -1), V(-.8, -1, 0), { curl: .48, curls: cu[1], thumb: .5 }); }
  do_trumpet(c) { const f = this.blow(c, { px: .1, rise: 1, rest: V(.04, 1.0 + .16 * this.sv, .17), rx: 1.05, lip: .25 }), v = this.valves(c); this.body.arm('l', f.loc(.012, -.05, .24), f.dv(.1, .1, 1), f.dv(-1, 0, .15), V(.7, -1, 0), { palm: 1, curls: [.62, .62, .62, .62], thumb: .5 }); this.body.arm('r', f.loc(.007, .046, .24), f.dv(.72, .1, .55), f.dv(.25, -1, 0), V(-.8, -1, 0), { curl: .4, curls: v, thumb: .5 }); }
  valves(c, a = .5) { const e = c.N.on ? c.N.c : c.N.till < .2 ? c.N.n : c.N.c, m = e ? e.midi : 60; return [0, 1, 2, 3].map(i => this.sm('v' + i, i < 3 && hash(m * 2.3 + i) > .5 ? a : .36, c.dt, 30)); }
  do_trombone(c) { const e = c.N.on ? c.N.c : c.N.till < .35 ? c.N.n : c.N.c, sl = this.sm('sl', e ? slidePos(e.midi) * .078 : 0, c.dt, 16), f = this.blow(c, { px: .14, rise: 1, rest: V(.02, .98, .2), rx: .75, twist: -.08, lip: .25 }), o = this.items.slide; const sp = Math.min(sl, .5); o.quaternion.copy(f.q); o.position.copy(f.loc(0, 0, sp)); this.body.arm('l', f.loc(.004, -.045, .13), f.dv(-.35, .1, 1), f.dv(-1, 0, -.3), V(.8, -1, 0), { palm: 1, curls: [.45, .62, .62, .62], thumb: .5 }); this.body.arm('r', f.loc(0, -.04, .225 + sp), f.dv(.75, .1, .6), f.dv(.6, 0, -.75), V(-.9, -.6, 0), { curl: .4, curls: [.4, .42, .7, .75], thumb: .6 }); }
  do_horn(c) { const f = this.blow(c, { px: 0, pitch: .06, twist: -.05, rest: this.body.P.head.clone().add(V(.02, -.18, .14)), rx: .15, lip: .22 }), v = this.valves(c, .55); this.body.arm('l', f.loc(-.02, -.09, .215), f.dv(-.9, .15, .1), f.dv(-.1, -.5, -.75), V(.9, -.8, .1), { curl: .45, curls: v, thumb: .5 }); this.body.arm('r', f.loc(-.245, -.235, .045), f.dv(.6, .1, .8), f.dv(1, 0, -.5), V(-1, -.2, -.5), { palm: 1, curls: [.12, .12, .14, .18], thumb: .2 }); }
  do_tuba(c) { const f = this.blow(c, { px: 0, pitch: .02, w: .2, rest: this.body.P.head.clone().add(V(0, -.02, .13)), rx: 0, lip: .3 }), v = this.valves(c, .5); this.body.arm('l', f.loc(.12, -.36, .26), f.dv(-.5, .5, .6), f.dv(-.7, 0, -.4), V(1, -.5, 0), { palm: 1, curls: [.4, .4, .4, .4], thumb: .4 }); this.body.arm('r', f.loc(-.04, -.24, .3), f.dv(.7, .0, .6), f.dv(.3, -1, .1), V(-1, -.4, -.1), { curl: .4, curls: v, thumb: .4 }); }
  // —— 竖琴 ——
  do_harp(c) {
    const { N, dt, t } = c, b = this.body; this.base(c, { lean: .04, twist: -.05, yaw: .22, pitch: .1 }); this.legs({ w: .26, z: .34, yl: .3 }); const tilt = .30, q = new T.Quaternion().setFromEuler(new T.Euler(tilt, Math.PI, 0, 'YXZ')), p = V(-.13, .02, .99); this.place('inst', q, p); const S = this.items.inst.geometry.userData.strings;
    for (const [h, s] of [['r', -1], ['l', 1]]) { let e = null, i = N.i; for (let k = 0; k < 14 && i >= 0; k++, i--) if ((this.ev[i].midi < 60) === (h === 'l') || this.ev.length < 3) { e = this.ev[i]; break; } let x = N.n && N.till < .3 && (N.n.midi < 60) === (h === 'l') ? N.n : e; const m = this.sm('m' + h, x ? x.midi : h === 'l' ? 50 : 70, dt, 9), u = clamp((103 - m) / 78, 0, 1) * 46, st = S[Math.round(u)], pk = e ? Math.exp(-(t - e.t) * 6) * (t > e.t ? 1 : 0) : 0, at = V().lerpVectors(st[0], st[1], .42).applyQuaternion(q).add(p).add(V(s * (.004 + pk * .05), pk * .01, -pk * .02)); b.arm(h, at, V(-s * .25, -.12, 1), V(-s, -.1, -.2), V(s * .9, .05, -.2), { curl: .45, curls: [.4 + pk * .4, .45 + pk * .4, .5 + pk * .4, .55], thumb: .2 }); }
  }
  // —— 键盘 ——
  do_keys(c) {
    const { N, dt, t } = c, b = this.body, k = this.kind, z0 = this.items.inst.position.z, off = k === 'piano' ? 0 : k === 'celesta' ? keyX(84) : keyX(66), y = k === 'piano' ? .745 : k === 'celesta' ? .725 : .82; this.base(c, { lean: .1 + c.e * .08, twist: Math.sin(t * .7) * .05 * c.e, pitch: .22, dp: V(0, .02, 0) }); this.legs({ w: .13, z: .5 }); this.ks ??= [];
    const act = []; for (let i = N.i, n = 0; i >= 0 && n < 24; i--, n++) { const e = this.ev[i]; if (t < e.e + .05) act.push(e); } for (const [h, s] of [['l', 1], ['r', -1]]) { let L = act.filter(e => (e.midi < 60) === (h === 'l')); if (!L.length && N.n && N.till < .4 && (N.n.midi < 60) === (h === 'l')) L = [N.n]; const c0 = L.length ? L.reduce((a, e) => a + e.midi, 0) / L.length : null, m = this.sm('k' + h, c0 ?? this.s['k' + h] ?? (h === 'l' ? 52 : 70), dt, 14), dn = L.some(e => t >= e.t && t < e.e) ? 1 : 0, d = this.sm('d' + h, dn, dt, 30), hit = L.length && t >= L[0].t ? Math.exp(-(t - L[0].t) * 10) : 0; const cu = [0, 1, 2, 3].map(i => .38 + (L.some(e => Math.round((e.midi - m) / 2 * -s) + 1 === i || L.length === 1 && i === 1) ? .12 * d : -.05)); b.arm(h, V(keyX(m) - off, y + .012 - d * .008 + (1 - d) * .012 + hit * .004, z0 + .06), V(-s * .08, -.12, 1), V(0, -1, -.1), V(s * .7, -.8, -.4), { curl: .4, curls: cu, thumb: .25, spread: .08 }); }
  }
  // —— 双手持槌 ——
  target(e) { const k = this.kind, P = this.items.inst.position; if (k === 'timpani') { const R = this.rank ??= [...new Set(this.ev.map(e => e.midi))].sort((a, b) => a - b), j = R.length > 4 ? clamp(Math.floor((e.midi - 38) / 5), 0, 3) : R.length < 3 ? 1 + R.indexOf(e.midi) : R.indexOf(e.midi), d = TIMP[clamp(j, 0, 3)], l = Math.hypot(d.x, d.z); return V(d.x * (1 - d.r * .72 / l), d.y + .012, d.z * (1 - d.r * .72 / l)).add(P); } if (k === 'snare') return V(0, .912, 0).add(P); const B = { glockenspiel: GLOCK, xylophone: XYLO, tubular_bells: CHIME }[k], ks = Object.keys(B).map(Number), m = clamp(e.midi, ks[0], ks.at(-1)), o = B[m]; return V(o.x, o.y + .008, o.z).add(P); }
  /** 某只手上一次、下一次敲击；滚奏时两手快速交替 */
  hits(h) { return this['h' + h] ??= this.ev.filter((e, i) => (i % 2 === (h === 'l' ? 1 : 0)) || e.trem || e.d > 99); }
  do_sticks(c) {
    const { t, dt, N } = c, b = this.body, k = this.kind, chime = k === 'tubular_bells'; const aim = N.on ? N.c : N.till < 1 ? N.n : N.c || N.n, tw = aim ? Math.atan2(this.target(aim).x, Math.max(.3, this.target(aim).z)) : 0, ty = this.sm('ty', tw * .7, dt, 6); this.base(c, { lean: .08 + c.e * .05, twist: ty, pitch: .2, yaw: ty * .2 }); this.legs({ w: .15 });
    for (const [h, s] of [['l', 1], ['r', -1]]) {
      const H = this.hits(h), i = find(H, t), a = H[i], n = H[i + 1], roll = N.on && N.c.trem; let T1 = this.sm('x' + h, aim ? this.target(roll ? N.c : n && n.t - t < .35 ? n : a || n || aim) : V(s * .1, 1, .4), dt, 14).clone(), up; T1.x += s * (chime ? 0 : .035); if (k === 'timpani') { const lo = .30 + .34 * .93 - T1.z; if (lo > 0) T1.z += lo; }   // 槌柄要在身体前面，离身体近的鼓就敲远一点的位置
     
      if (roll) up = .035 + .03 * Math.sin(t * 2 * Math.PI * 7.5 + (s > 0 ? Math.PI : 0)); else { const ta = a ? t - a.t : 9, tn = n ? n.t - t : 9, v = n && tn < .5 ? n.v : a ? a.v : .4, hgt = .08 + v * .26; up = tn < .16 ? hgt * Math.sin(clamp(tn / .16, 0, 1) * Math.PI / 2) : Math.min(hgt * Math.sin(clamp(ta / .14, 0, 1) * Math.PI / 2), hgt * .5 + hgt * .5 * ease(1 - (Math.min(tn, 1) - .16) / .3)); }
      const L = chime ? .24 : k === 'snare' ? .38 : .34, base = V(k === 'timpani' ? T1.x * .8 + s * .13 : T1.x + s * .1, T1.y + .07, T1.z - L * .93), head = V(T1.x, T1.y + up, T1.z - up * .12); if (chime) { base.set(T1.x - .06 * s, T1.y - .02, T1.z - .3); head.set(T1.x, T1.y - .01, T1.z - .02 - up * .7); } base.y += up * .28; const dir = head.sub(base).normalize(), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir); this.place('s' + h, q, base); b.arm(h, base.clone().addScaledVector(dir, .02), dir.clone().add(V(-s * .1, -.05, 0)), V(-s * .35, -1, 0), V(s * .8, -.7, -.5), { palm: 1, curls: [.6, .75, .8, .8], thumb: .5 });
    }
  }
  /** 单手敲：大鼓、三角铁、大锣 */
  strike(c, at, away, base0, o = {}) { const { t, N } = c, a = N.c, n = N.n, ta = a ? t - a.t : 9, tn = n ? n.t - t : 9, v = n && tn < .8 ? n.v : a ? a.v : .4, amp = (o.amp ?? .3) * (.35 + v), roll = N.on && a.trem; const u = roll ? .12 + .12 * Math.sin(t * 2 * Math.PI * (o.rate || 6)) : tn < .28 ? Math.sin(clamp(tn / .28, 0, 1) * Math.PI / 2) : Math.max(.25, Math.sin(clamp(ta / .3, 0, 1) * Math.PI / 2) * ease(1.4 - ta)); const head = at.clone().addScaledVector(away, u * amp), base = base0.clone().addScaledVector(away, u * amp * .55), dir = head.sub(base).normalize(), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir); this.place('sr', q, base); this.body.arm('r', base.clone().addScaledVector(dir, .02), dir, o.n || V(.4, -1, 0), V(-.9, -.6, -.4), { palm: 1, curls: [.6, .75, .8, .8], thumb: .5 }); }
  rel(k, x, y, z) { return V(x, y, z).applyQuaternion(this.items[k].quaternion).add(this.items[k].position); }
  do_bass_drum(c) { this.base(c, { lean: .06, twist: .15, pitch: .1, yaw: .1 }); this.legs({ w: .15 }); const f = this.rel('inst', -.232, 1.02, .12), nrm = V(-1, 0, 0).applyQuaternion(this.items.inst.quaternion); this.strike(c, f.clone().addScaledVector(nrm, .042), nrm.clone().add(V(0, .3, -.2)).normalize(), f.clone().addScaledVector(nrm, .1).add(V(-.04, -.02, -.3))); this.body.arm('l', this.rel('inst', -.1, 1.45, 0), V(.2, .1, 1), V(0, -1, 0), V(1, -.4, 0), { palm: 1, curls: [.2, .2, .2, .2], thumb: .3 }); }
  do_tamtam(c) { this.base(c, { lean: .05, twist: .2, pitch: .05, yaw: .1 }); this.legs({ w: .15 }); const f = this.rel('inst', .0, 1.0, .03); this.strike(c, f.clone().add(V(-.05, 0, -.05)), V(-.5, .1, -.85), f.clone().add(V(-.18, -.02, -.33)), { amp: .35, rate: 5 }); this.body.arm('l', this.rel('inst', .2, 1.45, .0), V(.1, .5, 1), V(0, -.3, 1), V(1, -.4, 0), { palm: 1, curls: [.2, .2, .2, .2] }); }
  do_triangle(c) { this.base(c, { lean: .05, pitch: .08, twist: .05 }); this.legs({ w: .15 }); const f = this.rel('inst', -.0, 1.003, .145); this.strike(c, f.clone().add(V(0, .012, 0)), V(-.3, .9, -.1), f.clone().add(V(-.13, .06, -.12)), { amp: .09, rate: 9 }); this.body.arm('l', this.rel('inst', .0, 1.21, .03), V(-.4, .3, .8), V(-.6, -.3, -.4), V(.9, -.7, 0), { palm: 1, curls: [.5, .6, .6, .6] }); }
  do_tambourine(c) { this.base(c, { lean: .05, pitch: .12 }); this.legs({ w: .15 }); const { t, N } = c, tr = N.on && N.c.trem, sh = tr ? Math.sin(t * 60) * .012 : 0, q = frame(V(-.75, .5, -.2), V(0, .6, .8)), p = V(.13 + sh, 1.18, .36); this.place('inst', q, p); const ta = N.c ? t - N.c.t : 9, tn = N.till, u = tr ? 1 : tn < .14 ? tn / .14 : clamp(ta / .16, 0, 1) * ease(1.6 - ta * .6); this.body.arm('l', p.clone().add(V(.06, -.1, -.02)), V(-.2, .85, .3), V(-1, -.1, .1), V(.8, -1, 0), { palm: 1, curls: [.5, .5, .5, .5] }); this.body.arm('r', p.clone().add(V(-.03 - u * .14, .02 + u * .03, 0)), V(.6, .5, .5), V(1, -.4, 0), V(-.9, -.8, 0), { curl: .2, curls: [.2, .2, .2, .2] }); }
  do_cymbals(c) { const { t, N } = c; this.base(c, { lean: .03, pitch: .06 }); this.legs({ w: .17 }); const ta = N.c ? t - N.c.t : 99, tn = N.till, v = tn < 1 ? N.n?.v ?? .5 : N.c?.v ?? .5, g = tn < .24 ? 1 - (1 - tn / .24) ** 2 : tn < .9 ? mix(.3, 1, ease((.9 - tn) / .6)) : ta < 2.4 ? mix(.95 * Math.sin(clamp(ta / .32, 0, 1) * Math.PI / 2), .3, ease((ta - 1.2) / 1.2)) : .3, w = .012 + g * (.22 + v * .45), rs = this.sm('cy', tn < 2 || ta < 2.5 ? 1 : 0, c.dt, 4), y = mix(.95, 1.26, rs) + (ta < 2 ? .16 * ease(ta / .7) * (1 - ease((ta - 1) / 1)) : 0), sl = tn < .3 ? tn * .5 : -Math.min(ta, .3) * .35; for (const [h, s] of [['l', 1], ['r', -1]]) { const o = clamp(g * 1.5, 0, 1), q = frame(V(s, .04 + .2 * o, .02 + .1 * o), V(0, 1, 0)), p = V(s * w * .5, y - s * sl * .3, .36); this.place('c' + h, q, p); this.body.arm(h, p.clone().add(V(s * .062, .012, 0)), V(-s * .15, .35, .9), V(-s, -.1, 0), V(s * .9, -.6, -.2), { palm: 1, curls: [.75, .8, .8, .8], thumb: .5 }); } }
  // —— 歌唱 ——
  do_sing(c) {
    const { t, N, dt } = c, b = this.body, solo = /^solo/.test(this.section), e = N.on ? N.c : null, [j, p] = e ? mouthOf(e.ly || this.lastly) : [0, 0]; if (e?.ly) this.lastly = e.ly; const at = e ? ease((t - e.t) / .07) * ease((e.e - t) / .09 + .15) : 0; const ja = this.sm('jw', e ? at * j * (.35 + e.v * .5) + (e.midi > 76 ? .15 : 0) : this.inhale(N) * .35, dt, 26); b.morph('jawOpen', ja * .75); b.morph('pucker', this.sm('pk', p * at, dt, 18)); b.morph('browUp', this.sm('bu', e ? .25 + e.v * .4 : 0, dt, 4)); const en = c.e, gz = this.gaze(c);
    this.base(c, { lean: .01, twist: Math.sin(t * .5 + this.seed * 6) * .06 * (solo ? 1.4 : .5), pitch: solo ? -.02 - en * .05 : mix(.12, 0, Math.max(gz, en)), inhale: this.inhale(N), yaw: Math.sin(t * .31 + this.seed * 9) * .08 }); this.legs({ w: .12, dz: solo ? .05 : 0 });
    if (!solo) { const S = b.P.spine_03, r = this.sm('rd', N.ready, dt, 3), q = new T.Quaternion().setFromEuler(new T.Euler(mix(-.9, -.75, r), 0, 0)), P = V(0, mix(S.y - .24, S.y - .07, r), S.z + .33); this.place('book', q, P); for (const [h, s] of [['l', 1], ['r', -1]]) b.arm(h, P.clone().add(V(s * .13, -.012, -.03).applyQuaternion(q)), V(-s * .5, .15, .8), V(-s * .1, .9, .3), V(s * .7, -1, -.1), { palm: 1, curls: [.15, .15, .18, .2], thumb: .1 }); }
    else { const S = b.P.spine_03, g = this.sm('gs', e ? .35 + e.v * .75 : .1, dt, 1.4), w = Math.sin(t * .6 + this.seed * 5) * .04; for (const [h, s] of [['l', 1], ['r', -1]]) { const k = h === 'l' ? g : g * .75; b.arm(h, V(s * mix(.13, .34, k) + w, mix(S.y - .38, S.y - .16, k), S.z + mix(.2, .36, k)), V(-s * mix(.8, -.1, k), mix(-.2, .15, k), .7), V(-s * .5, mix(-.2, .7, k), mix(-.8, .1, k)), V(s * .8, -1, -.3), { palm: 1, curls: [.2, .24, .28, .32], thumb: .2 }); } }
  }
  // —— 指挥 ——
  /** 打拍图：按拍号和实际速度决定一小节打几下。拍子太快就合并，几拍子用几拍子的图式；每一下的落点和真正的拍子同时 */
  ictus(w) {
    if (this.ict) return this.ict; const B = w.beats || [], by = []; for (const b of B) { if (!by.length || b.n === 1 || b.m !== by.at(-1)[0].m) by.push([]); by.at(-1).push(b); } const o = []; let red = 1, was = 0;
    // 图式：每一下 [横向, 高低, 弹起]；x 正为内侧（指挥左边）
    const PAT = { 1: [[0, 0, .24, -.05]], 2: [[0, 0, .15, -.05], [-.075, .035, .25, .02]], 3: [[0, 0, .1], [-.13, .02, .12], [-.04, .06, .2]], 4: [[0, 0, .1], [.1, .015, .1], [-.14, .02, .12], [-.04, .06, .2]], 5: [[0, 0, .1], [.09, .015, .08], [.03, .02, .1], [-.14, .02, .12], [-.04, .06, .2]], 6: [[0, 0, .09], [.06, .012, .06], [.12, .018, .1], [-.09, .02, .07], [-.16, .025, .11], [-.04, .06, .19]] };
    by.forEach((b, i) => { const of = b[0].of || b.length, last = b.at(-1), nx = by[i + 1]?.[0].t ?? last.t + (b.length > 1 ? last.t - b.at(-2).t : .8), q = (nx - b[0].t) / b.length, th = (x, on) => q < (on ? x * 1.07 : x * .97);      // 换打法留一点余地，免得在两种图式之间来回跳
      if (i === by.length - 1 && i) { o.push({ t: b[0].t, x: 0, y: 0, h: .1, n: 1 }); return; }
      if (of !== was) { red = 1; was = of; } const full = b.length === of; if (of === 4) red = th(.255, red === 4) ? 4 : th(.505, red >= 2) ? 2 : 1; else if (of === 2) red = th(.31, red === 2) ? 2 : 1; else if (of === 3) red = th(.37, red === 3) ? 3 : 1; else if (of === 6) red = th(.42, red === 3) ? 3 : 1; else red = 1;
      const n = Math.max(1, Math.round(of / red)), pat = PAT[n] || PAT[4]; b.forEach((x, j) => { const k = (x.n || j + 1) - 1; if (k % red) return; const c = Math.floor(k / red), p = n > 6 ? (c === 0 ? PAT[4][0] : c === n - 1 ? PAT[4][3] : [c < n / 2 ? .05 + .03 * c : -.1 - .02 * (c - n / 2), .02, .08]) : pat[Math.min(c, pat.length - 1)]; o.push({ t: x.t, x: p[0], y: p[1], h: p[2] * (n === 1 && q * of > .9 ? 1.1 : 1), n: c + 1, dx: p[3] || 0 }); }); });
    return this.ict = o;
  }
  do_conductor(c) {
    const { t, w, dt } = c, b = this.body, B = this.ictus(w), F = this.fin || { hold: 1e9, turn: 1e9, bow: 1e9, cue: 1e9, back: 1e9, bow2: 1e9 }, i = find(B, t); let lv = this.sm('lv', w.level ?? .4, dt, 1.8);
    const a = B[i], n = B[i + 1]; let x = 0, y = 0; const arc = u => Math.sqrt(Math.sin(Math.PI * clamp(u, 0, 1)) ** 2 + .02) - .1414;
    if (a && n) { const u = clamp((t - a.t) / (n.t - a.t), 0, 1), e = ease(u); y = mix(a.y, n.y, e) + a.h * 1.15 * arc(u ** (a.h > .18 ? 1.1 : .95)); x = mix(a.x, n.x, e) + (a.dx || 0) * Math.sin(Math.PI * u); }
    else if (n) { const u = clamp((t - n.t + 1.3) / 1.3, 0, 1); y = .4 * (u < .62 ? ease(u / .62) : 1 - ((u - .62) / .38) ** 2); lv = Math.max(lv, .5 * ease(u * 3)); }   // 起拍前抬手预备
    else { const e = t - a.t, E = F.hold - 1.2 - a.t, u = clamp((t - (E + a.t)) / .5, 0, 1); y = .26 * ease(e / .9) - .15 * ease((e - 1.5) / (E - 1.5)) + (u > 0 && u < 1 ? .05 * Math.sin(u * Math.PI * 2) : 0); x = -.05 * ease(e / 2) + (u > 0 ? .05 * Math.sin(Math.min(1, u) * Math.PI) : 0); lv = Math.max(lv, .45); }   // 最后的和弦：抬起来托住，随着声音慢慢落，收音时画一个小圈
    if (n && B[0].t + 3 > t) lv = Math.max(lv, .75 * ease((t - B[0].t + 1.3) / .5));
    const down = ease((t - F.hold) / 1.7), run = t > B[0].t - 2 ? 1 : 0, amp = (.6 + lv * .75) * run, sz = this.sm('am', amp, dt, 3) * (1 - down), tw = (Math.sin(t * .37) * .28 + Math.sin(t * .91) * .1) * (1 - down);
    // 谢幕：转身、鞠躬、请乐团起立、再转回来鞠躬
    const T1 = ease((t - F.turn) / 1.5), T2 = ease((t - F.cue + 1.1) / 1.1), T3 = ease((t - F.back) / 1.3), ang = Math.PI * T1 - 2.25 * T2 + 2.25 * T3, bw = (t0, d) => ease((t - t0) / .9) * (1 - ease((t - t0 - .9 - d) / 1.1)), bow = Math.max(bw(F.bow, .75), bw(F.bow2, 1.1)), lift = ease((t - F.cue) / .9) * (1 - ease((t - F.cue - 2.5) / 1.1)), st = Math.max(...[[F.turn, 1.5], [F.cue - 1.1, 1.1], [F.back, 1.3]].map(([s, d]) => t > s && t < s + d ? (t - s) / d : 0));
    this.group.rotation.y = Math.PI + ang; const br = down * Math.sin(t * 1.3) * .01;
    this.base(c, { lean: .05 + lv * .07 * (1 - down) + y * sz * -.1 + bow * .85 + br, dp: V(0, -.03 * bow, -.1 * bow), twist: tw * .6 * sz, yaw: tw * .6 + lift * .25 * Math.sin((t - F.cue) * 2), pitch: .05 * (1 - down) - .04 * down + bow * .42, shrug: .04 * sz });
    { const y0 = b.meta.R.foot_l.P.y; for (const [k, s, o] of [['l', 1, 0], ['r', -1, .25]]) { const p = b.meta.R['foot_' + k].P.clone(); p.x = s * mix(.16, .1, down); const u = st ? (st * 2 + o * 2) % 1 : 0; p.y = y0 + (st ? .035 * Math.sin(u * Math.PI) : 0); b.leg(k, p, V(s * .15, 0, 1), s * .18); } }
    const S = b.P.spine_03, cx = -.24, cy = S.y - .1, r = V(cx + x * sz, cy + y * sz - .1 * (1 - sz) * 2 * (1 - down), S.z + .42), l = this.sm('lh', V(.26 - x * sz * (lv > .5 ? 1 : .35), cy - .02 + (lv > .5 ? y * sz : .05 + Math.sin(t * .8) * .06) - .12 * (1 - sz), S.z + .4), dt, 12); const rv = r.applyAxisAngle(V(0, 1, 0), tw * .4 * sz), lvv = l.clone().applyAxisAngle(V(0, 1, 0), tw * .4 * sz);
    const sh = b.P.upperarm_r, sl = b.P.upperarm_l, sideR = V(sh.x - .07, sh.y - .56, sh.z + .05 + bow * .1), sideL = V(sl.x + .07, sl.y - .56, sl.z + .05 + bow * .1), upR = V(-.42, S.y - .02 + .1 * lift, S.z + .36), upL = V(.42, S.y + .02 + .1 * lift, S.z + .36), arcv = V(0, 0, .12 * Math.sin(down * Math.PI));
    rv.lerp(sideR, down).add(arcv).lerp(upR, lift); lvv.lerp(sideL, down).add(arcv).lerp(upL, lift);
    const bd = V(.28 - x * .5, .22 + (y - .1) * .9 * sz, 1).lerp(V(.05, -.75, .75), down).lerp(V(-.35, .5, .8), lift).normalize(), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), bd); this.place('sr', q, rv);
    b.arm('r', rv, V(.25, .05 + (y - .1) * .5, 1).lerp(V(.03, -1, .22), down).lerp(V(-.45, .4, .8), lift), V(.25, -1, 0).lerp(V(1, 0, .1), down).lerp(V(.5, .8, -.1), lift), V(-1, -.7, -.1).lerp(V(-.5, 0, -1), down).lerp(V(-.6, -1, -.2), lift), { palm: 1, curls: [.45, .65, .7, .7], thumb: .55 });
    b.arm('l', lvv, V(-.35, .35, 1).lerp(V(-.03, -1, .22), down).lerp(V(.45, .4, .8), lift), V(-.35, -.8 + lv * .3, .1).lerp(V(-1, 0, .1), down).lerp(V(-.5, .85, -.1), lift), V(1, -.7, -.1).lerp(V(.5, 0, -1), down).lerp(V(.6, -1, -.2), lift), { palm: 1, curls: [.15, .22, .28, .32].map(k => k + .1 * down * (1 - lift)), thumb: .2 }); b.morph('browUp', lv * .4 * (1 - down) + lift * .3);
  }
}
Object.assign(Player.prototype, PLAY, PERCPLAY);   // 弦乐、木管、小号、圆号、定音鼓改用声音程序导出的数据
