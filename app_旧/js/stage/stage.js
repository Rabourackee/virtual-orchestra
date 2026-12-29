// 舞台：按乐谱需要的声部请乐师入座，管理远近景模型、谱架、灯光、镜头
import * as T from 'three';
import { SECTIONS } from '../score/roster.js'; import { SEATS, seat } from './layout.js'; import { instrumentMaterial, V } from './geo.js'; import { make } from './instruments.js'; import { Player } from './players.js'; import { loadPerson } from './rig.js'; import { buildRoom } from './room.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const MEN = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'], WOM = ['f1', 'f2', 'f3', 'f4', 'f5'], hash = n => { const s = Math.sin(n * 91.7 + 3.3) * 43758.5; return s - Math.floor(s); };
const LONG = /cello|double_bass|tuba|contrabassoon|trombone|timpani|bassoon|horn/;               // 需要手长的乐器不派最矮的人
const FULL = /^(violin1|violin2|viola|cello|double_bass|choir_.)$/;
export class Stage {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x0c0806); this.cam = new T.PerspectiveCamera(42, 1, .08, 120); this.mat = instrumentMaterial(); this.players = []; this.group = new T.Group(); this.scene.add(this.group); this.fr = 0; this.scene.fog = null;
    this.room = buildRoom(this.scene, this.mat); const pm = new T.PMREMGenerator(r), tmp = pm.fromScene(new RoomEnvironment(), .04); this.scene.environment = tmp.texture; this.scene.environmentIntensity = .25; r.shadowMap.needsUpdate = true;
    const env = pm.fromScene(this.scene, .015, .3, 80, { size: 256, position: V(0, 3.2, -5) }); this.scene.environment = env.texture; this.scene.environmentIntensity = .95; tmp.dispose();
  }
  size(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  /** 依乐谱安排座位；sel(section) 可限制 */
  async cast(P) {
    this.clear(); const need = [...new Set(P.notes.map(n => n.s))], list = []; for (const s of need) { const n = FULL.test(s) ? SEATS[s].length : Math.min(SEATS[s].length, Math.max(P.seats[s] || 1, 1)); for (let i = 1; i <= n; i++) list.push([s, i]); }
    let c = 0; const pick = (s, i) => { if (s === 'conductor') return 'm2'; if (s === 'solo_s') return 'f6'; if (s === 'solo_a') return 'f5'; if (s === 'solo_t') return 'm1'; if (s === 'solo_b') return 'm4'; if (/choir_[sa]/.test(s)) return WOM[(i * 3 + (i / 5 | 0) + (s === 'choir_a' ? 2 : 0)) % 5]; if (/choir_[tb]/.test(s)) return MEN[(i * 5 + (i / 6 | 0) + (s === 'choir_b' ? 1 : 0)) % 6]; c++; const w = hash(c * 1.7 + i) > .5, L = LONG.test(s) ? WOM.filter(k => k !== 'f2') : WOM; return w ? L[Math.floor(hash(c * 3.1) * L.length)] : MEN[Math.floor(hash(c * 2.3) * 6)]; };
    const keys = list.map(([s, i]) => pick(s, i)); const far = (k, s) => k + (/^(solo_|choir_)/.test(s) ? '_sing' : '_lo'), need3 = [...new Set([...keys.map((k, i) => far(k, list[i][0])), 'm2_lo'])]; const metas = Object.fromEntries(await Promise.all(need3.map(async k => [k, await loadPerson(k)])));
    const by = {}; for (const n of P.notes) for (const w of n.w) (by[n.s + w] ??= []).push(n); const inst = {}, I = (k, m) => (inst[k] ??= []).push(m.clone());
    const M = new T.Matrix4(), Q = new T.Quaternion(), Y = V(0, 1, 0), local = (p, x, y, z, ry = 0) => { const q = new T.Quaternion().setFromAxisAngle(Y, p.rot), o = V(x, y, z).applyQuaternion(q).add(V(p.x, p.y, p.z)); return M.compose(o, Q.setFromAxisAngle(Y, p.rot + ry), V(1, 1, 1)); };
    list.forEach(([s, i], j) => {
      const p = seat(s, i), g = new T.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.rot; this.group.add(g); g.updateMatrixWorld(true); const pl = new Player(s, i, metas[far(keys[j], s)], g, this.mat); pl.key = keys[j]; pl.far = far(keys[j], s); pl.pos = p; pl.hi = false; pl.score(by[s + i] || by[s + 1] || []); this.players.push(pl);
      const ch = pl.items.chair; if (ch) { ch.updateMatrixWorld(true); I(ch.geometry.uuid, ch.matrixWorld); inst[ch.geometry.uuid].geo = ch.geometry; g.remove(ch); delete pl.items.chair; }
      const desk = /^(violin1|violin2|viola|cello)$/.test(s); if (desk) { if (i % 2) { const q = seat(s, i + 1), mid = { x: (p.x + q.x) / 2, y: p.y, z: (p.z + q.z) / 2, rot: p.rot + Math.atan2(Math.sin(q.rot - p.rot), Math.cos(q.rot - p.rot)) / 2 }; I('stand', local(mid, 0, -.04, s === 'cello' ? 1.12 : .92, Math.PI)); } } else if (s === 'double_bass') I('stand', local(p, -.42, .12, 1.0, Math.PI)); else if (/timpani/.test(s)) I('stand', local(p, 0, .1, 1.3, Math.PI)); else if (/snare|cymb|triang|tamb|tamtam|bass_drum/.test(s)) I('stand', local(p, -.5, .06, .75, Math.PI + .5)); else if (/glock|xylo|tubular/.test(s)) I('stand', local(p, .1, .12, 1.0, Math.PI)); else if (s === 'harp') I('stand', local(p, .55, 0, .75, Math.PI - .5)); else if (!/^(solo|choir|piano|celesta|organ|violin_solo)/.test(s)) I('stand', local(p, /trombone|tuba|contrab|bassoon/.test(s) ? -.3 : 0, -.05, s === 'trombone' ? .95 : .8, Math.PI));
    });
    // 指挥
    const cg = new T.Group(); cg.position.set(0, .206, 0); cg.rotation.y = Math.PI; this.group.add(cg); const cd = new Player('conductor', 1, metas.m2_lo, cg, this.mat); cd.key = 'm2'; cd.far = 'm2_lo'; cd.pos = { x: 0, y: .206, z: 0, rot: Math.PI }; cd.score([]); this.players.push(cd); this.conductor = cd; const cp = { x: 0, y: 0, z: 0, rot: Math.PI }; const Pd = local(cp, 0, 0, 0, Math.PI); I('podium', Pd); I('music_desk', local(cp, 0, .12, .78, Math.PI));
    for (const k in inst) { const a = inst[k], m = new T.InstancedMesh(a.geo || make(k, true), this.mat, a.length); a.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); }
    // 整体强弱，给指挥和灯光参考
    const N = Math.ceil(P.duration * 10) + 20, lv = new Float32Array(N); for (const n of P.notes) { const w = n.v * Math.sqrt(n.w.length); for (let i = Math.floor(n.t * 10), e = Math.min(N - 1, (n.t + n.d) * 10); i < e; i++) lv[i] += w; } this.lv = lv.map(v => Math.min(1, v / 34)); this.P = P; this.beats = P.beats; this.sing = need.some(s => /choir/.test(s));
    this.upd(0, 1, true); this.lod(); return this.players.length;
  }
  clear() { for (const p of this.players) p.body.model.traverse(o => o.skeleton?.dispose()); this.group.traverse(o => o.isInstancedMesh && o.dispose()); this.group.clear(); this.players = []; this.focus = null; }
  world(t) { return { beats: this.beats, level: this.lv?.[Math.max(0, Math.min(this.lv.length - 1, Math.floor(t * 10)))] || 0 }; }
  /** 更新动作：镜头外的不算，远处的隔帧算 */
  upd(t, dt, all) {
    this.fr++; const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)), w = this.world(t), sp = new T.Sphere(); this.shown = 0;
    this.players.forEach((p, i) => { sp.center.set(p.pos.x, p.pos.y + 1, p.pos.z); sp.radius = /piano|harp|timpani|double_bass|organ/.test(p.section) ? 2.6 : 1.25; const vis = all || f.intersectsSphere(sp); p.group.visible = vis; if (!vis) return; this.shown++; const d = p.dist = this.cam.position.distanceTo(sp.center), k = all ? 1 : d < 7 ? 1 : d < 14 ? 2 : 3; p.acc = (p.acc || 0) + dt; if ((this.fr + i) % k) return; p.update(t, p.acc, w); p.acc = 0; });
  }
  /** 离镜头最近的几位换成高精度模型 */
  async lod() { if (this.lodBusy) return; this.lodBusy = true; try { const c = this.cam.position, a = this.players.filter(p => p.group.visible).map(p => [p, c.distanceTo(V(p.pos.x, p.pos.y + 1.2, p.pos.z))]).filter(x => x[1] < 6.5).sort((x, y) => x[1] - y[1]).slice(0, this.hiMax ?? 9).map(x => x[0]), S = new Set(a); for (const p of this.players) if (p.hi && !S.has(p)) { p.body.setModel(await loadPerson(p.far)); p.hi = false; p.detail(false); p.body.apply(); } for (const p of a) if (!p.hi) { const m = await loadPerson(p.key); if (!this.players.includes(p)) return; p.body.setModel(m); p.hi = true; p.detail(true); p.body.apply(); } } finally { this.lodBusy = false; } }
  render() { if (this.fr % (this.shEvery ?? 2) === 0) this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.cam); }
  pick(x, y) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x, y), this.cam); let b = null, bd = 1e9; for (const p of this.players) for (const h of [.7, 1.15, 1.5]) { const s = new T.Sphere(V(p.pos.x, p.pos.y + h, p.pos.z), .33), q = r.ray.intersectSphere(s, V()); if (q) { const d = q.distanceTo(r.ray.origin); if (d < bd) { bd = d; b = p; } } } return b; }
}
