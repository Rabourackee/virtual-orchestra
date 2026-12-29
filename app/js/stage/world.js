// 盖音乐厅用的工具：平台和台阶（同时登记成能走的地面）、墙、贴图、座椅、门
import * as T from 'three'; import { Geo, MAT as M, V } from './geo.js'; import { Terrain } from './terrain.js'; import { seatList, mirror } from './halls.js';
let sd = 1; export const R = () => (sd = sd * 16807 % 2147483647) / 2147483647; export const D = Math.PI / 180;
export const col = (hex, metal = 0, rough = .8, g = 0) => ({ c: new T.Color(hex), m: metal, r: rough, g });
export function tex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
/** 长条木地板 */
export const planks = (base, rx, ry, n = 8) => tex(1024, 1024, (g, w, h) => { const pw = w / n; for (let i = 0; i < n; i++) { let y = -R() * 500; while (y < h) { const L = 420 + R() * 500, l = base[2] + (R() - .5) * 5.5; g.fillStyle = `hsl(${base[0] + (R() - .5) * 5} ${base[1]}% ${l}%)`; g.fillRect(i * pw, y, pw, L); for (let k = 0; k < 46; k++) { const x = i * pw + R() * pw; g.strokeStyle = `hsla(${base[0] - 6} ${base[1]}% ${l - 9}% / ${R() * .28})`; g.lineWidth = .6 + R() * 1.4; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (R() - .5) * 9, y + L * .3, x + (R() - .5) * 9, y + L * .7, x + (R() - .5) * 6, y + L); g.stroke(); } g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(i * pw, y, pw, 1.6); y += L; } g.fillStyle = 'rgba(20,10,4,.5)'; g.fillRect(i * pw, 0, 1.5, h); } }, rx, ry);
export const std = o => new T.MeshStandardMaterial({ roughness: .6, ...o });
/** 扇形平台的轮廓；cut 是左右最远能到哪里 */
export function sector(r0, r1, a0, a1, cut = [-99, 99]) { const n = Math.ceil((a1 - a0) / 2.5), P = [], q = (r, a) => P.push([Math.max(cut[0], Math.min(cut[1], r * Math.cos(a * D))), -r * Math.sin(a * D)]); for (let i = 0; i <= n; i++) q(r1, a0 + (a1 - a0) * i / n); for (let i = n; i >= 0; i--) q(r0, a0 + (a1 - a0) * i / n); return P.filter((p, i) => Math.hypot(p[0] - P.at(i - 1)[0], p[1] - P.at(i - 1)[1]) > 1e-3); }
export class World {
  constructor(scene, mat) { this.g = new T.Group(); this.g.userData.keep = mat; scene.add(this.g); this.mat = mat; this.B = new Map(); this.geo = new Geo; this.geo2 = new Geo; this.ops = []; sd = 1; }
  walk(f) { this.ops.push(f); }
  bucket(m, cast) { const k = m.uuid + !!cast; let b = this.B.get(k); if (!b) this.B.set(k, b = { m, cast, p: [], n: [], u: [] }); return b; }
  quad(a, b, c, d, m, o = {}) { const B = this.bucket(m, o.cast), n = V().subVectors(b, a).cross(V().subVectors(d, a)).normalize(), L = a.distanceTo(b), H = a.distanceTo(d), s = o.uv || [L, H]; for (const [q, u, v] of [[a, 0, 0], [b, s[0], 0], [c, s[0], s[1]], [a, 0, 0], [c, s[0], s[1]], [d, 0, s[1]]]) { B.p.push(q.x, q.y, q.z); B.n.push(n.x, n.y, n.z); B.u.push(u + (o.u0 || 0), v + (o.v0 || 0)); } }
  /** 直立的柱体：P 是地面轮廓 [x,z]。top 或 side 为空就不画那一面；walk 时顶面能走 */
  prism(P, y0, y1, top, side, { walk = true, cast = false, under } = {}) {
    if (walk) this.walk(t => t.poly(P, y1, y0)); let A = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; }); if (A > 0) P = P.slice().reverse();
    for (const [m, y, s] of [[top, y1, 1], [under, y0, -1]]) if (m) { const B = this.bucket(m, cast), F = T.ShapeUtils.triangulateShape(P.map(p => new T.Vector2(p[0], p[1])), []); for (const f of F) { let [a, b, c] = f.map(i => P[i]); const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (cr * s > 0) [b, c] = [c, b]; for (const q of [a, b, c]) { B.p.push(q[0], y, q[1]); B.n.push(0, s, 0); B.u.push(q[0], q[1]); } } }
    if (side) P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3) this.quad(V(p[0], y0, p[1]), V(q[0], y0, q[1]), V(q[0], y1, q[1]), V(p[0], y1, p[1]), side, { cast }); });
  }
  /** 楼梯：从 a（低处 y0）走到 b（高处 y1），宽 w */
  stairs(a, b, w, y0, y1, top, side) { const n = Math.max(1, Math.ceil((y1 - y0) / .175)), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), u = [dx / L, dz / L], v = [-u[1] * w / 2, u[0] * w / 2], m = n - 1; for (let i = 0; i < m; i++) { const s = L * i / m, e = L * (i + 1) / m, q = (d, k) => [a[0] + u[0] * d + v[0] * k, a[1] + u[1] * d + v[1] * k]; this.prism([q(s, -1), q(s, 1), q(e, 1), q(e, -1)], y0 - .02, y0 + (y1 - y0) * (i + 1) / n, top, side); } }
  /** 矮墙或栏杆：沿 a→b，厚 t，挡住 y0 那一层 */
  rail(a, b, y0, y1, t, m, cap, block = [y0]) { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, v = [-dz / L * t / 2, dx / L * t / 2], P = [[a[0] - v[0], a[1] - v[1]], [b[0] - v[0], b[1] - v[1]], [b[0] + v[0], b[1] + v[1]], [a[0] + v[0], a[1] + v[1]]]; this.prism(P, y0, y1, cap || m, m, { walk: false }); for (const y of block) this.walk(T => T.line(a, b, y)); }
  /** 墙面：u 方向横铺，贴图以米为单位 */
  wall(a, b, y0, y1, m, o) { this.quad(V(a[0], y0, a[1]), V(b[0], y0, b[1]), V(b[0], y1, b[1]), V(a[0], y1, a[1]), m, o); }
  inst(geo, L, mat = this.mat, cast = false) { const m = new T.InstancedMesh(geo, mat, L.length), X = new T.Matrix4(), Q = new T.Quaternion(), Y = V(0, 1, 0); L.forEach(([x, y, z, r = 0, s = 1], i) => m.setMatrixAt(i, X.compose(V(x, y, z), Q.setFromAxisAngle(Y, r), V(s, s, s)))); m.frustumCulled = false; m.castShadow = cast; this.g.add(m); return m; }
  bulbs(geo, L, hex, k = 1) { const c = new T.Color(hex).multiplyScalar(k); return this.inst(geo, L, new T.MeshBasicMaterial({ color: c })); }
  /** 观众席的椅子 */
  chairs(vel, wood) { const S = this.seats = seatList(), se = new Geo; se.box(0, .44, 0, .5, .1, .46, vel); se.push(0, .78, .26, 10, 0, 0); se.box(0, 0, 0, .5, .62, .09, vel); se.box(0, .03, .055, .52, .62, .025, wood); se.pop(); for (const s of [-1, 1]) { se.box(s * .27, .4, .04, .035, .62, .5, wood); se.box(s * .27, .66, .0, .055, .03, .4, wood); } const m = this.inst(se.build(), S.map(s => [s[0], s[1], s[2], s[3]])); m.receiveShadow = false; this.walk(t => { for (const s of S) { const n = Math.sin(s[3]), c = Math.cos(s[3]); t.disc(s[0] - n * .12, s[2] - c * .12, .34, s[1]); } }); }
  spot(hex, i, p, q, ang, pen = .8, dist = 60) { const l = new T.SpotLight(hex, i, dist, ang * D, pen, 1.8); l.position.set(...p); l.target.position.set(...q); this.g.add(l, l.target); return l; }
  key(p, q, i, ang, hex = 0xfff1de) { const k = this.spot(hex, i, p, q, ang, .55); k.castShadow = true; k.shadow.mapSize.set(4096, 4096); k.shadow.bias = -.0004; k.shadow.normalBias = .03; k.shadow.camera.near = 5; k.shadow.camera.far = 48; return this.keyL = k; }
  point(hex, i, p, d = 34) { const l = new T.PointLight(hex, i, d, 1.7); l.position.set(...p); this.g.add(l); return l; }
  /** 合并同材质的面，交出整个厅 */
  done() { for (const b of this.B.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); const m = new T.Mesh(g, b.m); m.receiveShadow = true; m.castShadow = !!b.cast; this.g.add(m); } this.B.clear(); for (const [G, s] of [[this.geo, false], [this.geo2, true]]) if (G.p.length) { const m = new T.Mesh(G.build(), this.mat); m.receiveShadow = s; this.g.add(m); }
    const g = this.g, ops = this.ops; return { group: g, key: this.keyL, seats: this.seats, ops, ground(x0, z0, x1, z1) { const t = new Terrain(x0, z0, x1, z1); for (const f of ops) f(t); return t; }, dispose() { g.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.shadow?.map) o.shadow.map.dispose(); for (const m of [].concat(o.material || [])) if (m !== g.userData.keep) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); } }); g.removeFromParent(); } }; }
}
export { mirror, T, V, M, Geo };
