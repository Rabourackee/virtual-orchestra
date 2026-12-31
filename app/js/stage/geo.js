// 几何工具：所有乐器用同一种材质，颜色、金属度、粗糙度、木纹写在顶点里，一件乐器只画一次
import * as T from '../../lib/three.core.js';
/** 把几块网格接成一块（属性相同、都有索引） */
function mergeGeometries(L) { const g = new T.BufferGeometry(), I = []; let o = 0; for (const q of L) { for (const i of q.index.array) I.push(i + o); o += q.attributes.position.count; } for (const k in L[0].attributes) { const w = L[0].attributes[k].itemSize, a = new Float32Array(o * w); let at = 0; for (const q of L) { a.set(q.attributes[k].array, at); at += q.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(a, w)); } g.setIndex(I); return g; }
const c = (hex, metal, rough, grain = 0) => ({ c: new T.Color(hex), m: metal, r: rough, g: grain });
export const MAT = {
  varnish: c(0x7a2f10, 0, .28, .5), varnish2: c(0x8c4417, 0, .3, .5), darkvarn: c(0x4a1c0b, 0, .3, .4), spruce: c(0xb4662a, 0, .3, .8), maple: c(0xc79a62, 0, .5, .5), ebony: c(0x0d0b0a, 0, .35, 0), pernambuco: c(0x5a1f0c, 0, .35, .3),
  hair: c(0xe9e4d4, 0, .8), string: c(0xb8b4a8, .9, .35), brass: c(0xd9a441, 1, .2), gold: c(0xe0b45a, 1, .16), silver: c(0xdadde0, 1, .16), nickel: c(0xb9bcc0, 1, .28), copper: c(0xb8653a, 1, .3), bronze: c(0xb08538, 1, .32),
  black: c(0x0a0a0b, 0, .12), gren: c(0x141110, 0, .3), rubber: c(0x151515, 0, .8), reed: c(0xd8bd80, 0, .6), rosewood: c(0x5a1a14, 0, .35, .6), oak: c(0x8a5a2c, 0, .5, .8), walnut: c(0x3d2314, 0, .45, .6), redwood: c(0x5a2115, 0, .3, .5),
  ivory: c(0xf4f1e6, 0, .3), felt: c(0xeae6dc, 0, .95), redfelt: c(0x7a1010, 0, .95), skin: c(0xf1ebdc, 0, .55), white: c(0xf6f5f0, 0, .7), paper: c(0xf4f0e2, 0, .85), ink: c(0x2a2826, 0, .9), steel: c(0x4a4c50, .8, .4), stand: c(0x111113, .2, .5), seat: c(0x1b1b1e, 0, .85), carpet: c(0x5b1318, 0, .95), iron: c(0xc79a3f, .7, .45),
};
export const V = (x, y, z) => new T.Vector3(x, y, z);
export class Geo {
  static lo = false;            // 远景版本：减少分段，省掉细小零件
  constructor() { this.p = []; this.M = new T.Matrix4(); this.st = []; }
  push(...a) { this.st.push(this.M.clone()); this.M.multiply(mat(...a)); return this; }
  pop() { this.M = this.st.pop(); return this; }
  add(g, m, col) {
    if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, k = new Float32Array(n * 3), q = new Float32Array(n * 3), l = new Float32Array(n * 3), P = g.attributes.position, C = g.attributes.color;
    for (let i = 0; i < n; i++) { const s = C && col ? C.getX(i) : 1; k[3 * i] = m.c.r * s; k[3 * i + 1] = m.c.g * s; k[3 * i + 2] = m.c.b * s; q[3 * i] = m.m; q[3 * i + 1] = m.r; q[3 * i + 2] = m.g; l[3 * i] = P.getX(i); l[3 * i + 1] = P.getY(i); l[3 * i + 2] = P.getZ(i); }
    g.setAttribute('color', new T.BufferAttribute(k, 3)); g.setAttribute('mrg', new T.BufferAttribute(q, 3)); g.applyMatrix4(this.M); this.p.push(g); return this;
  }
  box(x, y, z, w, h, d, m) { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return this.add(g, m); }
  ball(x, y, z, r, m, sx = 1, sy = 1, sz = 1, n = 10) { if (Geo.lo) { if (r * Math.max(sx, sy, sz) < .005) return this; n = Math.max(5, n * .5 | 0); } const g = new T.SphereGeometry(r, n, Math.max(Geo.lo ? 3 : 5, n * .7 | 0)); g.scale(sx, sy, sz); g.translate(x, y, z); return this.add(g, m); }
  /** 沿 a→b 的圆柱（可变粗细） */
  cyl(a, b, r1, r2, m, n = 10, cap = true) { return this.tube([a, b], [r1, r2], m, n, cap); }
  /** 绕 X 轴旋转体，prof=[[x,r],...] */
  lathe(prof, m, n = 24) { if (Geo.lo) { n = Math.max(6, n * .42 | 0); if (prof.length > 14) prof = prof.filter((_, i) => i % 3 === 0 || i === prof.length - 1); } const g = new T.LatheGeometry(prof.map(([x, r]) => new T.Vector2(Math.max(r, 1e-5), x)), n); g.rotateZ(-Math.PI / 2); flip(g, prof[0][0] > prof.at(-1)[0]); return this.add(g, m); }
  /** 沿折线/曲线的管子；r 为数、数组或函数(0..1) */
  tube(pts, r, m, n = 8, cap = true) {
    if (Geo.lo) { const big = typeof r === 'number' ? r : Array.isArray(r) ? Math.max(...r) : Math.max(r(0), r(.5), r(1)); if (big < .0024 && pts[0].distanceTo(pts.at(-1)) < .1) return this; n = big < .003 ? 3 : Math.max(4, n * .5 | 0); if (pts.length > 9) { const st = pts.length > 24 ? 4 : 2, idx = pts.map((_, i) => i).filter(i => i % st === 0 || i === pts.length - 1), q = pts, r0 = r, L = pts.length - 1; pts = idx.map(i => q[i]); r = typeof r0 === 'number' ? r0 : Array.isArray(r0) ? idx.map(i => r0[i]) : idx.map(i => r0(i / L)); } }
    const N = pts.length, rad = i => typeof r === 'function' ? r(i / (N - 1)) : Array.isArray(r) ? r[i] : r, pos = [], idx = [], tan = pts.map((p, i) => pts[Math.min(N - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
    let u = Math.abs(tan[0].y) < .9 ? V(0, 1, 0) : V(1, 0, 0); u.sub(tan[0].clone().multiplyScalar(u.dot(tan[0]))).normalize();
    for (let i = 0; i < N; i++) { u.sub(tan[i].clone().multiplyScalar(u.dot(tan[i]))).normalize(); const v = tan[i].clone().cross(u), R = rad(i); for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI, q = pts[i].clone().addScaledVector(u, Math.cos(a) * R).addScaledVector(v, Math.sin(a) * R); pos.push(q.x, q.y, q.z); } if (i) for (let k = 0; k < n; k++) { const a = (i - 1) * n + k, b = (i - 1) * n + (k + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } }
    if (cap) for (const [i, s] of [[0, 1], [N - 1, 0]]) { const o = pos.length / 3; for (let k = 0; k < n; k++) pos.push(pos[3 * (i * n + k)], pos[3 * (i * n + k) + 1], pos[3 * (i * n + k) + 2]); for (let k = 1; k < n - 1; k++) s ? idx.push(o, o + k + 1, o + k) : idx.push(o, o + k, o + k + 1); }
    return this.add(raw(pos, idx), m);
  }
  /** 平面多边形拉伸：pts=[[x,y]]，沿 z 厚 d */
  slab(pts, d, m, holes = []) { const s = new T.Shape(pts.map(p => new T.Vector2(...p))); for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(...p)))); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -d / 2); return this.add(g, m); }
  /** 网格曲面 f(i,j)→Vector3；shade(i,j) 可调明暗 */
  grid(nu, nv, f, m, shade) { if (Geo.lo && nu * nv > 40) { const a = Math.max(2, nu * .5 | 0), b = Math.max(2, nv * .34 | 0), f0 = f; const f1 = f0, u0 = nu, v0 = nv; f = (i, j) => f1(Math.round(i * u0 / a), Math.round(j * v0 / b)); nu = a; nv = b; shade = null; }
    const pos = [], idx = [], col = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(i, j); pos.push(q.x, q.y, q.z); const s = shade ? shade(i, j) : 1; col.push(s, s, s); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } } const g = raw(pos, idx); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return this.add(g, m, true); }
  ring(x, r, t, m, n = 24) { if (Geo.lo) { if (t < .0022 && r < .05) return this; n = Math.max(8, n * .5 | 0); } const g = new T.TorusGeometry(r, t, Geo.lo ? 4 : 6, n); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); return this.add(g, m); }
  build() { const g = mergeGeometries(this.p); g.computeBoundingSphere(); return g; }
}
function raw(pos, idx) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function flip(g, yes) { if (!yes) return; const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } g.computeVertexNormals(); }
/** 平移 + 欧拉角（度）+ 缩放 */
export function mat(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { const D = Math.PI / 180; return new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx * D, ry * D, rz * D, 'YXZ')), V(s, s, s)); }
/** 过点的平滑曲线 */
export const curve = (pts, n = 32, closed = false) => new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), closed, 'centripetal').getPoints(n);
/** 直段加圆弧拐弯的管路：pts 为拐点，R 为拐弯半径 */
export function pipe(pts, R, seg = 7) {
  const P = pts.map(p => V(...p)), o = [P[0]];
  for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), la = a.length(), lb = b.length(); a.normalize(); b.normalize(); const d = Math.min(R, la * .5, lb * .5), s = P[i].clone().addScaledVector(a, d), e = P[i].clone().addScaledVector(b, d); for (let k = 0; k <= seg; k++) { const t = k / seg, q = s.clone().multiplyScalar((1 - t) ** 2).addScaledVector(P[i], 2 * t * (1 - t)).addScaledVector(e, t * t); o.push(q); } }
  o.push(P.at(-1)); return o;
}
export function instrumentMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, metalness: 1, roughness: 1 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mrg; varying vec3 vMrg; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMrg=mrg; vObj=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vMrg; varying vec3 vObj;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if(vMrg.z>.01){float w=n3(vObj*vec3(9.,60.,60.));float g=n3(vObj*vec3(25.,700.,700.)+w*4.);diffuseColor.rgb*=1.+vMrg.z*(.55*(g-.5)+.7*(w-.5));}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*vMrg.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*vMrg.x;');
  };
  return m;
}
