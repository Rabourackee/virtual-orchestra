// 全团的身体一起画：每人的骨骼写成贴图里的一行，一帧只上传一次；同一个人物模型的几位乐手一次画完。
// 姿势直接由 rig.js 算好的 D（旋转）、P（位置）得出，不再经过几千个骨头节点。画出来和逐个蒙皮一样
import * as T from 'three'; import { bones } from './body.js';
export const DICT = ['jawOpen', 'blinkL', 'blinkR', 'pucker', 'browUp'], NM = DICT.length + 1, OFF = -60;
const PARS = `attribute vec4 skinIndex, skinWeight; attribute float aR; uniform highp sampler2D tB; vec4 b0, b1, b2;
  void bones() { ivec4 j = ivec4(skinIndex) * 3; int r = int(aR + .5); vec4 w = skinWeight;
    #define B(k) (w.x * texelFetch(tB, ivec2(j.x + k, r), 0) + w.y * texelFetch(tB, ivec2(j.y + k, r), 0) + w.z * texelFetch(tB, ivec2(j.z + k, r), 0) + w.w * texelFetch(tB, ivec2(j.w + k, r), 0))
    b0 = B(0); b1 = B(1); b2 = B(2); }\n`;
export class Crew {
  constructor(scene) { this.g = new T.Group(); scene.add(this.g); this.sets = new Map(); this.uB = { value: null }; this.list = []; this.free = []; this.rows = 0; this.grow(8);
    const old = scene.onBeforeRender; scene.onBeforeRender = (...a) => { old.apply(scene, a); this.fill(); }; }
  /** 贴图至少能放下 n 个人 */
  grow(n) {
    if (n <= this.rows) return; const W = 53 * 3, B = new Float32Array(W * n * 4), M = new Float32Array(NM * n); if (this.B) { B.set(this.B); M.set(this.M); } for (let i = this.rows; i < n; i++) { M[i * NM] = 1; for (let j = 0; j < 53; j++) for (let k = 0; k < 3; k++) B[(i * W + j * 3 + k) * 4 + k] = 1; this.free.push(i); }
    this.rows = n; this.W = W; this.B = B; this.M = M; this.tB?.dispose(); this.tM?.dispose(); const tex = (a, w, f) => { const t = new T.DataTexture(a, w, n, f, T.FloatType); t.needsUpdate = true; return t; };
    this.uB.value = this.tB = tex(B, W, T.RGBAFormat); this.tM = tex(M, NM, T.RedFormat); for (const s of this.sets.values()) for (const m of s.m) if (m.morphTexture) m.morphTexture = this.tM; }
  /** 一位乐手占一行 */
  add(body) { if (!this.free.length) this.grow(this.rows * 2); body.row = this.free.shift(); this.M.fill(0, body.row * NM + 1, (body.row + 1) * NM); this.list.push(body); }
  /** 后台线程算好的一人：表情和骨骼 */
  row(b, A, m, o) { this.M.set(A.subarray(m, m + NM - 1), b.row * NM + 1); this.B.set(A.subarray(o, o + 636), b.row * this.W * 4); this.dirty = true; }
  clear() { for (const b of this.list) this.free.push(b.row); this.free.sort((a, b) => a - b); this.list = []; }
  /** 某个人物模型（近景或远景）的一套网格 */
  look(meta) {
    let s = this.sets.get(meta); if (s) return s; s = { n: 0, m: [], warm: 0, X: null, R: null }; meta.scene.traverse(o => { if (!o.isSkinnedMesh) return; const G = o.geometry, g = new T.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(G.index); g.morphAttributes = G.morphAttributes; g.morphTargetsRelative = G.morphTargetsRelative; const mo = !!G.morphAttributes.position;
      if (mo && DICT.some((k, i) => o.morphTargetDictionary[k] !== i)) throw new Error('morph order: ' + meta.key);
      const mat = this.dress(o.material.clone(), mo), m = new T.InstancedMesh(g, mat, 1); m.name = o.name; if (mo) m.morphTexture = this.tM; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.frustumCulled = false; m.renderOrder = o.renderOrder; if (o.castShadow) m.customDepthMaterial = this.dress(new T.MeshDepthMaterial(), mo); m.count = 0; m.visible = false; this.g.add(m); s.m.push(m); });
    this.room(s, 8); this.sets.set(meta, s); return s; }
  /** 一套网格共用位置和行号 */
  room(s, n) { const X = new T.InstancedBufferAttribute(new Float32Array(n * 16), 16), R = new T.InstancedBufferAttribute(new Float32Array(n), 1); if (s.X) { X.array.set(s.X.array); R.array.set(s.R.array); } for (const a of [X, R]) a.setUsage(T.DynamicDrawUsage); s.cap = n; s.X = X; s.R = R; for (const m of s.m) { m.instanceMatrix = X; m.geometry.setAttribute('aR', R); } }
  dress(mat, mo) { mat.onBeforeCompile = s => { s.uniforms.tB = this.uB; const put = (a, b) => { s.vertexShader = s.vertexShader.replace(`#include <${a}>`, b); }; s.vertexShader = PARS + s.vertexShader;
    put('morphinstance_vertex', mo ? `bones(); float morphTargetInfluences[MORPHTARGETS_COUNT]; float morphTargetBaseInfluence = 1.; for (int i = 0; i < MORPHTARGETS_COUNT; i++) morphTargetInfluences[i] = texelFetch(morphTexture, ivec2(i + 1, int(aR + .5)), 0).r;` : 'bones();');
    put('skinnormal_vertex', 'objectNormal = vec3(dot(b0.xyz, objectNormal), dot(b1.xyz, objectNormal), dot(b2.xyz, objectNormal));'); put('skinning_vertex', '{ vec4 q = vec4(transformed, 1.); transformed = vec3(dot(b0, q), dot(b1, q), dot(b2, q)); }'); }; mat.customProgramCacheKey = () => 'crew' + mo; return mat; }
  /** 画之前：把看得见的人分到各自的网格里 */
  fill() {
    for (const s of this.sets.values()) s.n = 0; const put = (s, e, r) => { if (s.n >= s.cap) this.room(s, s.cap * 2); s.X.array.set(e, s.n * 16); s.R.array[s.n++] = r; };
    for (const b of this.list) { const o = b.model; if (o.visible && o.parent?.visible) put(this.look(b.look), o.matrixWorld.elements, b.row); }
    for (const s of this.sets.values()) { if (s.warm > 0) { s.warm--; put(s, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, OFF, 0, 1], 0); } const v = s.n > 0; for (const m of s.m) { m.count = s.n; m.visible = v; } if (v) for (const [a, k] of [[s.X, 16], [s.R, 1]]) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * k); a.needsUpdate = true; } }
    if (this.dirty) { this.dirty = false; this.tB.needsUpdate = this.tM.needsUpdate = true; }
  }
  write(b) { bones(b, this.B, b.row * this.W * 4); this.dirty = true; }
  morph(b, n, v) { const k = DICT.indexOf(n); if (k >= 0) { this.M[b.row * NM + 1 + k] = v; this.dirty = true; } }
}
