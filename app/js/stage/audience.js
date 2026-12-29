// 观众：十二个人物各三种坐姿，把“坐着听、抬手、合掌、起立、站着合掌”烘焙成一叠关键姿势，存进贴图，由着色器按每个座位自己的节奏混合
import * as T from 'three'; import { loadPerson, Body } from './rig.js'; import { crowd } from '../finale.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z); let sd = 7; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647, mix = (a, b, t) => a + (b - a) * t;
const POSE = [{ lean: -.1, pitch: .06, h: 0 }, { lean: -.04, pitch: .1, yaw: .12, h: 1 }, { lean: -.12, pitch: .02, yaw: -.14, roll: .06, h: 2 }];
const TINT = [0x14161c, 0x1b2233, 0x2a2c30, 0x3a2f28, 0x4a1820, 0x24382f, 0x55504a, 0x6b6257, 0x2d3f5c, 0x5c3a4a, 0x7a7468, 0x191512, 0x3d4650, 0x6a2a24];
export const FR = 13;      // 0 听；1、2 抬手途中；3 坐着张开；4 坐着合拢；5–12 起立的四个阶段，各有张开和合拢
/** 一个人物的一个姿势。r 抬手 0–1，c 合掌 0–1，s 起立 0–1 */
function pose(b, meta, o, r, c, s) {
  const H = b.meta.H, y = meta.R.foot_l.P.y, sit = V(0, .49 + .095 * H / 1.7, -.04), up = meta.R.pelvis.P.clone().setZ(.2), p = sit.clone().lerp(up, s); p.y += .04 * Math.sin(s * Math.PI) * -1; b.dt = 1; b.pf = null; const bend = Math.sin(s * Math.PI);
  b.torso(p, { ...o, lean: o.lean * (1 - r) + .02 * r + bend * .55, pitch: mix(o.pitch, -.02, r) - bend * .3, yaw: (o.yaw || 0) * (1 - r * .7) });
  const fz = mix(.4, .25, Math.min(1, s * 3)), fx = mix(.11, .1, s); b.leg('l', V(fx, y, fz), V(.1, .3, 1), .12); b.leg('r', V(-fx, y, mix(fz - .04, fz, s)), V(-.1, .3, 1), -.12);
  const S = b.P.spine_03, ly = .665, z = .3, v = (x, y, z) => V(x, y, z), n = x => x.normalize(), A = [];
  if (o.h === 0) for (const k of [1, -1]) A.push([v(k * .13, ly, z), v(-k * .25, -.12, 1), v(0, -1, -.1), v(k, -.5, -.4), .22, .2]);
  else { const k = o.h === 1 ? 1 : -1; A.push([v(.09, ly + (k > 0 ? .035 : 0), z - .02), v(-1, -.1, .75), v(-.05, -1, 0), v(1, -.5, -.4), .38, .3], [v(-.09, ly + (k < 0 ? .035 : 0), z - .02), v(1, -.1, .75), v(.05, -1, 0), v(-1, -.5, -.4), .38, .3]); }
  // 合掌：两掌在胸前，左掌略低、掌心斜朝上，右掌打下来；张开时约二十多厘米
  const hy = S.y + [-.04, .05, -.08][o.h], hz = S.z + .3, open = mix(.135, .006, c), dn = mix(.035, 0, c), tl = [.35, .1, .6][o.h];
  const B = [[v(open * .8, hy - dn * .5, hz), v(-.22 - tl * .2, .62, .72), v(-1, tl * .55, -.05), v(.9, -.75, -.25), .1, .12], [v(-open, hy + dn, hz), v(.22 + tl * .2, .55, .78), v(1, -tl * .55, -.05), v(-.9, -.75, -.25), .1, .12]];
  ['l', 'r'].forEach((h, i) => { const a = A[i], q = B[i], m = k => a[k].clone().lerp(q[k], r), at = m(0); at.z += Math.sin(r * Math.PI) * .05; b.arm(h, at, n(m(1).add(v(0, .001, 0))), n(m(2)), m(3), { palm: 1, curls: [0, 1, 2, 3].map(j => mix(a[4] + j * .02, q[4] + j * .015, r)), thumb: mix(a[5], q[5], r) }); }); b.apply();
}
function bake(meta, o) {
  const b = new Body(meta), P = [[0, 0, 0], [.35, 0, 0], [.7, 0, 0], [1, 0, 0], [1, 1, 0]]; for (const s of [.25, .5, .75, 1]) P.push([1, 0, s], [1, 1, s]); let mat, geo, N = 0, W = 1024, rows, tp, tn; const M = new T.Matrix4(), S = new T.Matrix4(), v = V(), r = V(), hf = T.DataUtils.toHalfFloat;
  P.forEach(([a, c, s], f) => { pose(b, meta, o, a, c, s); b.model.updateMatrixWorld(true); b.model.traverse(m => { if (!m.isSkinnedMesh) return; m.skeleton.update(); const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, I = g.attributes.skinIndex, wt = g.attributes.skinWeight, bm = m.skeleton.boneMatrices;
    if (!f) { mat = m.material; N = p.count; rows = Math.ceil(N / W); tp = new Uint16Array(W * rows * FR * 4); tn = new Uint16Array(W * rows * FR * 4); geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('uv', g.attributes.uv.clone()); if (g.index) geo.setIndex(g.index.clone()); }
    for (let i = 0; i < N; i++) { const e = S.elements.fill(0); for (let k = 0; k < 4; k++) { const w = wt.getComponent(i, k); if (!w) continue; const j = I.getComponent(i, k) * 16; for (let q = 0; q < 16; q++) e[q] += w * bm[j + q]; } M.multiplyMatrices(m.bindMatrixInverse, S).multiply(m.bindMatrix).premultiply(m.matrixWorld); v.fromBufferAttribute(p, i).applyMatrix4(M); r.fromBufferAttribute(n, i).transformDirection(M); const k = (f * rows * W + i) * 4; tp[k] = hf(v.x); tp[k + 1] = hf(v.y); tp[k + 2] = hf(v.z); tn[k] = hf(r.x); tn[k + 1] = hf(r.y); tn[k + 2] = hf(r.z); if (!f) { v.toArray(geo.attributes.position.array, i * 3); r.toArray(geo.attributes.normal.array, i * 3); } } }); });
  const tex = a => { const t = new T.DataTexture(a, W, rows * FR, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }; b.model.traverse(m => m.skeleton?.dispose()); return { g: geo, mat, rows, tp: tex(tp), tn: tex(tn), N };
}
export async function audience(scene, seats, E) {
  const keys = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6'], G = new T.Group(), time = { value: 0 }, L = [], C0 = crowd(E, seats); const metas = await Promise.all(keys.map(k => loadPerson(k + '_lo')));
  metas.forEach((m, i) => POSE.forEach(o => { const K = bake(m, { ...o, lean: o.lean + (i % 3 - 1) * .02 }), M = K.mat.clone(), cells = m.cells.map((n, k) => /^cloth/.test(n) ? k : -1).filter(k => k >= 0); M.onBeforeCompile = s => { s.uniforms.uT = time; s.uniforms.tP = { value: K.tp }; s.uniforms.tN = { value: K.tn };
    s.vertexShader = `uniform float uT; uniform highp sampler2D tP, tN; attribute vec4 aC; attribute vec2 aD;
      vec3 K(highp sampler2D t, int f) { return texelFetch(t, ivec2(gl_VertexID % 1024, f * ${K.rows} + gl_VertexID / 1024), 0).xyz; }
      vec3 kr, kc; float kn, k1, ks, kf; int kb;
      void keys() { float dt = uT - aC.x; kr.x = clamp((dt + .62) / .57, 0., 1.); kr.x = kr.x * kr.x * (3. - 2. * kr.x) * 3.; kn = floor(min(kr.x, 2.999)); k1 = kr.x - kn;
        float ph = max(dt, 0.) / aC.y + .35 * (sin(aC.z * max(dt, 0.) + aC.w) - sin(aC.w)); kc.x = dt < -.05 ? 0. : pow(.5 + .5 * cos(6.2831853 * ph), 1.4); if (dt < 0.) kc.x = smoothstep(-.12, 0., dt); kc.x = mix(1. - min(1., aD.y), 1., kc.x);
        ks = clamp((uT - aD.x) / 1.5, 0., 1.); ks = ks * ks * (3. - 2. * ks) * 4.; kb = int(floor(min(ks, 3.999))); kf = ks - float(kb); }
      vec3 S(highp sampler2D t, int b) { int a = b == 0 ? 3 : 3 + b * 2; return mix(K(t, a), K(t, a + 1), kc.x); }
      vec3 P(highp sampler2D t) { if (kr.x < 2.999) { int a = int(kn); return a == 2 ? mix(K(t, 2), mix(K(t, 3), K(t, 4), kc.x), k1) : mix(K(t, a), K(t, a + 1), k1); } return ks <= 0. ? S(t, 0) : mix(S(t, kb), S(t, kb + 1), kf); }\n` + s.vertexShader.replace('#include <beginnormal_vertex>', 'keys(); vec3 objectNormal = normalize(P(tN));').replace('#include <begin_vertex>', `vec3 transformed = P(tP);
      float ph = dot(instanceMatrix[3].xyz, vec3(12.99, 7.23, 3.71)), hh = max(0., transformed.y - .55) * (1. - .3 * step(.001, ks)); transformed.x += hh * .012 * sin(uT * (.35 + .2 * fract(ph)) + ph); transformed.z += hh * .009 * sin(uT * (.5 + .25 * fract(ph * 1.7)) + ph * 2.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      float cell = floor(vMapUv.x * 4.) + 4. * floor(vMapUv.y * 2.), lu = dot(diffuseColor.rgb, vec3(.3, .6, .1)); if (${cells.map(k => `abs(cell - ${k}.) < .5`).join(' || ') || 'false'}) diffuseColor.rgb = mix(vColor.rgb * (.75 + lu * 6.), diffuseColor.rgb, smoothstep(.06, .2, lu));`); }; M.customProgramCacheKey = () => 'aud' + K.rows + '/' + cells.join(); L.push({ g: K.g, M, tx: [K.tp, K.tn], at: [] }); }));
  let last = -1; seats.forEach((s, i) => { let k; do k = Math.floor(R() * L.length); while ((k / 3 | 0) === (last / 3 | 0)); last = k; L[k].at.push([s, C0[i]]); });
  const X = new T.Matrix4(), Q = new T.Quaternion(), Y = V(0, 1, 0), C = new T.Color(); for (const l of L) { if (!l.at.length) continue; const n = l.at.length, m = new T.InstancedMesh(l.g, l.M, n), a = new Float32Array(n * 4), d = new Float32Array(n * 2); l.at.forEach(([[x, y, z, r], c], i) => { const k = .96 + R() * .07; m.setMatrixAt(i, X.compose(V(x + (R() - .5) * .03, y, z), Q.setFromAxisAngle(Y, r + Math.PI + (R() - .5) * .16), V(k, k, k))); m.setColorAt(i, C.setHex(TINT[Math.floor(R() * TINT.length)]).multiplyScalar(.8 + R() * .5)); a.set([c.t0, c.P, c.w, c.ps], i * 4); d.set([c.st, .45 + .4 * c.g], i * 2); });
    l.g.setAttribute('aC', new T.InstancedBufferAttribute(a, 4)); l.g.setAttribute('aD', new T.InstancedBufferAttribute(d, 2)); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; G.add(m); }
  scene.add(G); return { dispose() { scene.remove(G); for (const l of L) { l.g.dispose(); l.M.dispose(); l.tx?.forEach(t => t.dispose()); } G.traverse(o => o.isInstancedMesh && o.dispose()); }, group: G, n: seats.length, at(t, cam) { time.value = t; const d = V(); cam.getWorldDirection(d); G.visible = d.z > -.25 || cam.position.z > 4.5; } };
}
