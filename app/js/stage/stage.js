// 舞台：按乐谱需要的声部请乐师入座，管理远近景模型、谱架、灯光、镜头
import * as T from 'three';
import './shade.js';
import { SECTIONS } from '../score/roster.js'; import { SEATS, seat, standOf, arrange, risers } from './layout.js'; import { hall, setHall } from './halls.js'; import { World, planks, sector, std } from './world.js'; import { map } from './ground.js'; import { MO } from './play.js'; import { entrance, poseAt } from './entrance.js'; import { detectLang } from '../audio/lyrics.js'; import { audience } from './audience.js'; import { plan as finale } from '../finale.js'; import { instrumentMaterial, V } from './geo.js'; import { make } from './instruments.js'; import { Player } from './players.js'; import { Batch } from './batch.js'; import { Crew } from './crew.js'; import { Troupe, LOCAL } from './troupe.js'; import { loadPerson } from './rig.js'; import { buildRoom } from './room.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const MEN = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'], WOM = ['f1', 'f2', 'f3', 'f4', 'f5'], hash = n => { const s = Math.sin(n * 91.7 + 3.3) * 43758.5; return s - Math.floor(s); };
const LONG = /cello|double_bass|tuba|contrabassoon|trombone|timpani|bassoon|horn|marimba|harp$/;               // 需要手长的乐器不派最矮的人
const FULL = /^(violin1|violin2|viola|cello|double_bass|choir_.)$/;
export class Stage {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x0c0806); this.cam = new T.PerspectiveCamera(42, 1, .08, 120); this.mat = instrumentMaterial(); this.players = []; this.group = new T.Group(); this.scene.add(this.group); this.fr = 0; this.scene.fog = null; this.batch = new Batch(this.scene, this.mat); this.crew = new Crew(this.scene);
    this.build();
  }
  /** 盖当前选的厅，并把厅里的光收成环境光 */
  build() { const r = this.r; this.room?.dispose(); this.env?.dispose(); this.room = buildRoom(this.scene, this.mat); const pm = new T.PMREMGenerator(r), tmp = pm.fromScene(new RoomEnvironment(), .04); this.scene.environment = tmp.texture; this.scene.environmentIntensity = .25; r.shadowMap.needsUpdate = true;
    const env = this.env = pm.fromScene(this.scene, .015, .3, 80, { size: 256, position: V(0, 3.2, -5) }); this.scene.environment = env.texture; this.scene.environmentIntensity = this.room.env; tmp.dispose(); pm.dispose(); if (this.shadowSize) this.room.key.shadow.mapSize.setScalar(this.shadowSize); this.deck = null; this.ground = map(this.room, null, [], []); }
  /** 换厅：乐手和观众都要重新入座，接着要再调 cast 和 crowd */
  setHall(k) { this.clear(); this.aud?.dispose(); this.aud = null; setHall(k); this.build(); }
  /** 按编制搭乐队台阶和合唱台 */
  risers(choir) { const w = this.deck = new World(this.group, this.mat), D = this.dm ??= [std({ map: planks([29, 40, 38], .62, .4), roughness: .42 }), std({ map: planks([25, 42, 26], .3, .3, 5), roughness: .5 })], { o, cut, choir: cw } = risers(choir); for (const [a, b, p, q, h, y] of o) w.prism(sector(a, b, p, q, a > 14.8 ? [-cw, cw] : cut), y - h, y, D[0], D[1], { cast: true });
    if (choir) for (const s of [-1, 1]) { if (hall().key === 'vienna') { w.stairs([s * 8.6, -18.45], [s * 5.4, -18.45], 1.08, 0, 2.2, D[0], D[1]); w.prism([[s * 5.4, -18.99], [s * 5.4, -17.75], [s * 4.2, -18.08], [s * 4.2, -18.99]], 0, 2.2, D[0], D[1], { cast: true }); } else { const r = 15.5, a = 54 * Math.PI / 180, x = r * Math.cos(a), z = -r * Math.sin(a), u = [Math.sin(a), Math.cos(a)]; w.stairs([s * (x + u[0] * 1.75), z + u[1] * 1.75], [s * (x - u[0] * .01), z - u[1] * .01], 1.05, 0, 1.3, D[0], D[1]); } }
    const r = w.done(); this.deck.ops = r.ops; }
  size(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  /** 依乐谱安排座位；sel(section) 可限制 */
  async cast(P) {
    try { return await this.cast1(P); } catch (e) { if (this.local || !this.troupe) throw e; console.warn('pose workers failed, posing on the main thread', e); this.local = true; return this.cast1(P); }
  }
  async cast1(P) {
    this.clear(); this.veil = !this.rush; arrange(P.seats); this.risers(P.notes.some(n => /choir/.test(n.s))); const by = {}; for (const n of P.notes) for (const w of n.w) (by[n.s + w] ??= []).push(n); const need = [...new Set(P.notes.map(n => n.s))], list = []; for (const s of need) for (let i = 1; i <= SEATS[s].length; i++) if (by[s + i]) list.push([s, i]);
    const R = this.local ? null : this.troupe ??= new Troupe(), far0 = list.filter(([s]) => R && !LOCAL.test(s)).map(([s, i]) => ({ s, i })); if (R) R.share([...far0, { s: 'conductor', i: 1 }]); const to = Object.fromEntries((R?.W || []).flatMap((w, k) => w.L.map(q => [q.s + q.i, k])));
    let mf = 0, ms = false; const lang = detectLang(P.notes.map(n => n.ly).filter(Boolean)), MOT = MO.load(list.map(([s, w]) => { const notes = by[s + w]; return { s, w, to: to[s + w], notes, lang, curves: Object.fromEntries([...new Set(notes.map(n => n.part))].map(k => [k, P.curves[k]])) }; }), P.duration + 1, this.motionThreads || 4, f => { mf = f; if (ms) this.onload?.('motion', f); }, R && (id => R.ports(id))); MOT.catch(() => { }); const FIN = this.fin = finale(P.duration);
    let c = 0; const pick = (s, i) => { if (s === 'conductor') return 'm2'; if (s === 'solo_s') return 'f6'; if (s === 'solo_a') return 'f5'; if (s === 'solo_t') return 'm1'; if (s === 'solo_b') return 'm4'; if (/choir_[sa]/.test(s)) return WOM[(i * 3 + (i / 5 | 0) + (s === 'choir_a' ? 2 : 0)) % 5]; if (/choir_[tb]/.test(s)) return MEN[(i * 5 + (i / 6 | 0) + (s === 'choir_b' ? 1 : 0)) % 6]; c++; const w = hash(c * 1.7 + i) > .5, L = LONG.test(s) ? WOM.filter(k => k !== 'f2') : WOM; return w ? L[Math.floor(hash(c * 3.1) * L.length)] : MEN[Math.floor(hash(c * 2.3) * 6)]; };
    const keys = []; list.forEach(([s, i], j) => { let k = pick(s, i); if (!/^(solo|choir)/.test(s)) for (let q = 0; q < 6 && (k === keys[j - 1] || k === keys[j - 2]); q++) k = pick(s, i); keys.push(k); });      // 相邻座位不坐同一张脸
    const far = (k, s) => k + (/^(solo_|choir_)/.test(s) ? '_sing' : '_lo'), need3 = [...new Set([...keys.map((k, i) => far(k, list[i][0])), 'm2_lo'])]; const metas = Object.fromEntries(await (() => { let n = 0; this.onload?.('people', 0, `0/${need3.length}`); return Promise.all(need3.map(async k => { const m = await loadPerson(k); n++; this.onload?.('people', n / need3.length, `${n}/${need3.length}`); return [k, m]; })); })());
    if (!this.rush) for (const k of new Set([...keys, 'm2'])) this.ensure(k).catch(() => { });      // 近景人物趁后台排练动作的时候下载、传给显卡
    ms = true; this.onload?.('motion', mf); await MOT; await this.onload?.('seat', 0); const inst = {}, I = (k, m) => (inst[k] ??= []).push(m.clone());
    const M = new T.Matrix4(), Q = new T.Quaternion(), Y = V(0, 1, 0), local = (p, x, y, z, ry = 0) => { const q = new T.Quaternion().setFromAxisAngle(Y, p.rot), o = V(x, y, z).applyQuaternion(q).add(V(p.x, p.y, p.z)); return M.compose(o, Q.setFromAxisAngle(Y, p.rot + ry), V(1, 1, 1)); };
    const RP = {}; if (R) { for (const w of R.W) for (const q of w.L) { const c = q.s === 'conductor', j = c ? -1 : list.findIndex(([s, i]) => s === q.s && i === q.i); q.key = c ? 'm2_lo' : far(keys[j], q.s); q.meta = metas[q.key]; q.pos = c ? { x: 0, y: .206, z: 0, rot: Math.PI } : seat(q.s, q.i); } for (const p of await R.load({ metas, notes: P.notes, beats: P.beats, fin: FIN }, this.crew, (f, x) => this.onload?.('seat', f, x))) RP[p.section + p.no] = p; }
    const chair = (k, m) => { const g = make(k, true); I(g.uuid, m); inst[g.uuid].geo = g; };
    let at = performance.now(); for (let j = 0; j < list.length; j++) { const [s, i] = list[j], rp = RP[s + i]; if (rp) { rp.key = keys[j]; rp.far = far(keys[j], s); if (rp.chair) chair(rp.chair[0], new T.Matrix4().fromArray(rp.chair[1])); for (const o of rp.its) this.batch.add(rp.group, o); this.players.push(rp); const sd = standOf(s, i); if (sd) I('stand', local(sd.p, sd.x, sd.y, sd.z, sd.r)); continue; } if (performance.now() - at > 40) { await this.onload?.('seat', j / list.length, `${j}/${list.length}`); at = performance.now(); }
      const p = seat(s, i), g = new T.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.rot; this.group.add(g); g.updateMatrixWorld(true); const pl = new Player(s, i, metas[far(keys[j], s)], g, this.mat, { crew: this.crew }); pl.key = keys[j]; pl.far = far(keys[j], s); pl.pos = p; pl.hi = false; pl.fin = FIN; pl.score(by[s + i]); this.players.push(pl);
      const ch = pl.items.chair; if (ch) { ch.updateMatrixWorld(true); I(ch.geometry.uuid, ch.matrixWorld); inst[ch.geometry.uuid].geo = ch.geometry; g.remove(ch); delete pl.items.chair; }
      for (const o of Object.values(pl.items)) this.batch.add(g, o);
      const sd = standOf(s, i); if (sd) I('stand', local(sd.p, sd.x, sd.y, sd.z, sd.r));
    }
    // 指挥
    let cd = RP.conductor1; if (cd) for (const o of cd.its) this.batch.add(cd.group, o); else { const cg = new T.Group(); cg.position.set(0, .206, 0); cg.rotation.y = Math.PI; this.group.add(cg); cd = new Player('conductor', 1, metas.m2_lo, cg, this.mat, { crew: this.crew }); cd.pos = { x: 0, y: .206, z: 0, rot: Math.PI }; cd.fin = FIN; cd.score([]); for (const o of Object.values(cd.items)) this.batch.add(cg, o); } cd.key = 'm2'; cd.far = 'm2_lo'; this.players.push(cd); this.conductor = cd; const cp = { x: 0, y: 0, z: 0, rot: Math.PI }; const Pd = local(cp, 0, 0, 0, Math.PI); I('podium', Pd); I('music_desk', local(cp, 0, .12, .78, Math.PI));
    for (const k in inst) { const a = inst[k], m = new T.InstancedMesh(a.geo || make(k, true), this.mat, a.length); a.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); }
    // 整体强弱，给指挥和灯光参考
    const N = Math.ceil(P.duration * 10) + 20, lv = new Float32Array(N); for (const n of P.notes) { const w = n.v * Math.sqrt(n.w.length); for (let i = Math.floor(n.t * 10), e = Math.min(N - 1, (n.t + n.d) * 10); i < e; i++) lv[i] += w; } this.lv = lv.map(v => Math.min(1, v / 34)); this.P = P; this.beats = P.beats; this.sing = need.some(s => /choir/.test(s));
    this.stands = (inst.stand || []).map(m => [m.elements[12], m.elements[14]]);
    this.ground = map(this.room, this.deck, list.map(([s, i]) => [s, seat(s, i)]).concat([['conductor', { x: 0, y: 0, z: 0, rot: Math.PI }]]), (inst.stand || []).map(m => [m.elements[12], m.elements[13], m.elements[14]])); this.ground.land(0, 9, 0, hall().start);      // 走路时落脚用，趁加载页面还盖着先算好
    this.upd(0, 1, true); this.lod(); return this.players.length;
  }
  /** 台上先空着，等入场排好 */
  vacate() { for (const p of this.players) p.entry = { wait: true }; }
  /** 排好乐手入场：每人走哪扇门、哪条路、什么时候坐下。排好以后台上先空着；时间从负数走到 0，0 就是开演 */
  async enter(rest) { this.leave(); const P = this.P, L = this.players.map(p => ({ s: p.section, i: p.no, p: p.pos })), E = await entrance(L, this.stands, map(this.room, this.deck, [], []), rest); if (this.P !== P) return null; E.A.forEach((q, i) => { this.players[i].entry = q; }); return this.ent = E; }
  /** 入场结束或跳过：全部归位 */
  leave() { this.ent = null; if (this.players.some(p => p.remote && p.entry)) this.troupe.leave(); for (const p of this.players) if (p.entry) { p.entry = null; p.leaveWalk(); } for (const d of this.room.doors) d.open(0); }
  /** 观众入座（只做一次）；E 是乐曲总长，决定什么时候鼓掌 */
  async crowd(E) { this.aud?.dispose(); this.aud = null; this.aud = await audience(this.scene, this.room.seats, E, this.onload && (f => this.onload('crowd', f))); }
  /** 高精度乐手第一次上场要传贴图、编译着色器，会顿半秒到一秒，所以提前备好。加载页面盖着时（veil）放开手脚传，最后由 ready 一起画一遍；
   *  已经开演了才下载到的，隔几帧传一张，再在台下（看不见的地方）画几帧 */
  ensure(key) { return (this.warmed ??= {})[key] ??= (async () => { const m = await loadPerson(key), raf = () => new Promise(r => requestAnimationFrame(r)), tx = new Set(); m.scene.traverse(o => { for (const a of o.material ? [].concat(o.material) : []) for (const k in a) if (a[k]?.isTexture) tx.add(a[k]); }); for (const t of tx) { this.r.initTexture(t); if (this.veil) await new Promise(r => setTimeout(r)); else for (let i = 0; i < 4; i++) await raf(); } const s = this.crew.look(m); if (this.veil) { s.warm = 4; return m; } await this.r.compileAsync(this.crew.g, this.cam, this.scene); s.warm = 6; await this.frames(5); return m; })().catch(e => { delete this.warmed[key]; throw e; }); }
  async frames(k) { const n = this.drawn ?? 0; while ((this.drawn ?? 0) < n + k) await new Promise(r => requestAnimationFrame(r)); }
  /** 收起加载页面之前：等近景人物到齐（网慢就不等全，剩下的边演边补），再把台上台下所有东西完整画两遍，着色器、贴图、网格都进了显卡，开场就不顿 */
  async ready() {
    if (this.rush || !this.P) return; const P = this.P, K = [...new Set(this.players.map(p => p.key))], all = K.map(k => this.ensure(k)); let n = 0; for (const p of all) p.then(() => this.onload?.('light', ++n / (all.length + 3)), () => { }); await this.onload?.('light', 0);
    const late = s => new Promise(r => setTimeout(r, s * 1000)); await Promise.race([Promise.allSettled(all), Promise.all([Promise.any(all).catch(() => { }), late(5)]), late(20)]); if (this.P !== P) return; try { await this.paint(); } finally { this.veil = false; }
  }
  async paint() {
    const un = [], set = (o, k, v) => { const b = o[k]; if (b !== v) { un.push(() => { o[k] = b; }); o[k] = v; } }, g = new T.Group(); g.position.y = -60; for (const k of new Set(this.players.flatMap(p => Object.values(p.items).map(o => o.kindName)))) { const m = new T.Mesh(make(k), this.mat); m.castShadow = m.receiveShadow = true; g.add(m); } this.scene.add(g);
    try {
      for (const p of this.players) set(p.group, 'visible', true); for (const s of this.crew.sets.values()) s.warm = 4; this.scene.updateMatrixWorld(); this.batch.fill(); this.crew.fill(); this.scene.traverse(o => { if (!o.isMesh) return; set(o, 'frustumCulled', false); if (o.isInstancedMesh && !o.count) { set(o, 'count', 1); set(o, 'visible', true); } });
      await this.r.compileAsync(this.scene, this.cam); const gl = this.r.getContext(); for (let i = 0; i < 2; i++) { this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.cam); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let k = 0; k < 400 && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED; k++) await new Promise(r => setTimeout(r, 5)); gl.deleteSync(f); await this.onload?.('light', .9 + i * .1); }
    } finally { un.reverse().forEach(f => f()); this.scene.remove(g); this.r.shadowMap.needsUpdate = true; }
  }
  clear() { this.ent = null; this.room.doors.forEach(d => d.open(0)); MO.stop(); this.troupe?.clear(); this.crew.clear(); this.group.traverse(o => o.isInstancedMesh && o.dispose()); this.group.clear(); this.batch.clear(); this.players = []; this.focus = null; }
  world(t) { return { beats: this.beats, level: this.lv?.[Math.max(0, Math.min(this.lv.length - 1, Math.floor(t * 10)))] || 0 }; }
  /** 更新动作：镜头外的不算，远处的隔帧算 */
  upd(t, dt, all) {
    this.fr++; const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)), w = this.world(t), sp = new T.Sphere(); this.shown = 0;
    // 画面里显得小的人隔一两帧算一次；电脑忙不过来时把这条线拉近，先保证近处的人和帧数
    this.cs = (this.cs ?? 8) * .95 + (this.cpu || 8) * .05; const zm = Math.tan(this.cam.fov * Math.PI / 360) / .38 * Math.min(2.4, Math.max(1, this.cs / 9));
    const En = this.ent, te = En ? t + En.M.end : 0; if (En) this.room.doors.forEach((d, i) => d.open(En.doors[i](te)));
    if (this.aud) this.aud.at(t, En && this.greet ? { segs: this.greet, te } : null, this.cam); const R = this.troupe, rm = this.players.some(p => p.remote); if (rm) R.begin(t); this.players.forEach((p, i) => { const ew = p.entry ? poseAt(p.entry, te) : null; if (p.entry && !ew && !p.free) { p.group.visible = false; p.was = p.seen = false; if (p.remote) p.cur = null; else p.enter(null); return; } const at = ew && !ew.done && !p.free ? ew : p.pos; sp.center.set(at.x, p.pos.y + 1, at.z); sp.radius = /piano|harp|timpani|double_bass|organ|marimba|vibra/.test(p.section) ? 2.6 : 1.25; let vis = all || f.intersectsSphere(sp); if (p.free && ew && !ew.done) { sp.center.set(ew.x, p.pos.y + 1, ew.z); vis ||= f.intersectsSphere(sp); } if (p.remote) {      // 后台算：画面里的人每帧都算，画面外的隔几帧算一次，切镜头时姿势也是现成的
      p.group.visible = vis && p.seen; if (vis) this.shown++; p.acc += dt; if (!vis && (this.fr + i) % 5) return; if (p.entry) { R.walk(p, i, vis, L => poseAt(p.entry, te + L), ew?.done); p.acc = 0; } else if (R.want(p, p.acc)) p.acc = 0; return; }
      p.group.visible = vis; const was = p.was; p.was = vis; if (!vis) return; this.shown++; const d = p.dist = this.cam.position.distanceTo(sp.center), e = d * zm, k = all || !was ? 1 : e < 7 ? 1 : e < 14 ? 2 : 3; p.acc = (p.acc || 0) + dt; if (k > 1 && (this.fr + i) % k) return; p.entry ? p.enter(ew, t, p.acc, w) : p.update(t, p.acc, w); p.acc = 0; }); if (rm) R.send(t, w.level); MO.at(t);
  }
  /** 从某个机位看过去，画面里显得最大的几位 */
  big(cam, n) { cam.updateMatrixWorld(true); const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), k = Math.tan(cam.fov * Math.PI / 360) / .38, sp = new T.Sphere(V(0, 0, 0), 1.5); return this.players.filter(p => !p.entry || p.cur || p.group.visible && !p.free).map(p => { const c = p.cur || p.pos; sp.center.set(c.x, c.y + 1, c.z); return [p, cam.position.distanceTo(sp.center) * k, f.intersectsSphere(sp)]; }).filter(x => x[2] && x[1] < 7.5).sort((x, y) => x[1] - y[1]).slice(0, n).map(x => x[0]); }
  /** 离镜头近的几位换成高精度模型；next 是下一个镜头的相机，提前换好，切过去时不顿。一帧只换一位 */
  /** 每位弦乐手每一弓实际走的弓长相对常规弓长的倍数，交给声音那边 */
  arms() { const o = this.players.some(p => p.remote) ? this.troupe.arms() : {}; for (const p of this.players) if (p.bp && p.stk) (o[p.section] ??= {})[p.no] = p.stk.map((s, i) => [s.a, +(p.bp[i]?.[2] ?? 1).toFixed(3)]); return o; }
  async lod(next) { if (this.lodBusy) return; this.lodBusy = true; const G = this.group.children.length; try { const n = this.hiMax ?? 9, K = new Set(this.big(this.cam, n)); if (next) for (const p of this.big(next, n)) K.add(p); const gen = this.P; for (const p of this.players) if (p.hi !== K.has(p)) { const hi = K.has(p), m = await (hi && !this.rush ? this.ensure(p.key) : loadPerson(hi ? p.key : p.far)); if (this.P !== gen) return; p.body.setModel(m); p.hi = hi; p.detail(hi); } } finally { this.lodBusy = false; } }
  render() { if (this.fr % (this.shEvery ?? 2) === 0) this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.cam); this.drawn = (this.drawn ?? 0) + 1; }
  pick(x, y) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x, y), this.cam); let b = null, bd = 1e9; for (const p of this.players) for (const h of [.7, 1.15, 1.5]) { const s = new T.Sphere(V(p.pos.x, p.pos.y + h, p.pos.z), .33), q = r.ray.intersectSphere(s, V()); if (q) { const d = q.distanceTo(r.ray.origin); if (d < bd) { bd = d; b = p; } } } return b; }
}
