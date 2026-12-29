// 提琴族与弓、竖琴。琴的坐标：原点在琴码顶端，+x 指向琴头，+y 离开面板，+z 为高音弦一侧
import { Geo, MAT as M, V, curve } from './geo.js';
const OUT = [[0, 0], [.4, 14], [2, 30], [9, 58], [18, 75], [32, 91], [52, 101], [74, 104], [94, 102], [112, 95], [124, 87.5], [131, 85], [133.5, 82], [136, 76], [142, 69], [152, 62], [168, 57], [188, 56], [208, 58.5], [222, 63.5], [229, 69], [232, 74.5], [234.5, 76], [240, 74.5], [250, 76], [266, 81], [284, 84], [300, 82.5], [316, 75.5], [331, 63], [343, 46], [351, 27], [354.4, 13], [355, 0]];
const BASS = [[0, 0], [.4, 14], [2, 30], [9, 56], [18, 74], [32, 91], [52, 102], [74, 106], [94, 104], [112, 97], [124, 90], [131, 88], [133.5, 85], [136, 78], [142, 71], [152, 64], [168, 59], [188, 58], [208, 60], [222, 65], [229, 69], [232, 73.5], [234.5, 75], [240, 73.5], [250, 74], [266, 73.5], [282, 70], [298, 62], [313, 51], [327, 38], [339, 27], [348, 19], [353.4, 12], [355, 0]];
export const FIDDLE = {
  violin: { L: .355, W: 1, rib: .031, arch: .0155, neck: .131, stop: .195, sl: .328, h: .033, nut: .0165, br: .038, head: 1, mat: [M.spruce, M.varnish] },
  viola: { L: .41, W: 1.0, rib: .037, arch: .017, neck: .148, stop: .222, sl: .37, h: .037, nut: .0185, br: .044, head: 1.12, mat: [M.varnish2, M.darkvarn] },
  cello: { L: .755, W: .99, rib: .118, arch: .026, neck: .28, stop: .4, sl: .69, h: .09, nut: .025, br: .078, head: 1.75, pin: .3, mat: [M.spruce, M.varnish] },
  double_bass: { L: 1.12, W: 1.03, rib: .2, arch: .036, neck: .45, stop: .62, sl: 1.05, h: .16, nut: .034, br: .13, head: 2.6, pin: .2, bass: 1, mat: [M.varnish2, M.darkvarn] },
};
export function fiddle(kind) {
  const p = FIDDLE[kind], g = new Geo, k = p.L / .355, out = (p.bass ? BASS : OUT).map(([x, w]) => [x / 1000 * k - p.stop + 0, w / 1000 * k * p.W]);   // x=0 处为琴码
  const x0 = -p.stop + 0, hx = x => (x - x0) / p.L, top = -p.h, e = .0025 * Math.sqrt(k), [mt, mb] = p.mat;
  const S = [-1, -.985, -.955, -.945, -.925, -.8, -.62, -.42, -.2, 0, .2, .42, .62, .8, .925, .945, .955, .985, 1], n = out.length - 1;
  const arch = (x, s) => { const t = hx(x), f = Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 1.35) ** .8; return p.arch * f * (1 - Math.min(1, Math.abs(s) / .95) ** 2) ** 1.15; };
  const pur = (i, j) => Math.abs(Math.abs(S[j]) - .95) < .006 ? .12 : 1;
  // 面板、背板（带弧度和镶线）、侧板
  const ov = i => i === 0 ? -e : i === n ? e : 0;
  g.grid(n, S.length - 1, (i, j) => V(out[i][0] + ov(i), top - p.arch + arch(out[i][0], S[j]), S[j] * (out[i][1] + e)), mt, pur);
  g.grid(n, S.length - 1, (i, j) => V(out[i][0] + ov(i), top - p.arch - p.rib - e * 1.6 - arch(out[i][0], S[j]) * .85, S[j] * (out[i][1] + e)), mb, pur);
  for (const s of [-1, 1]) { g.grid(n, 1, (i, j) => V(out[i][0], top - p.arch - j * p.rib, s * out[i][1]), mb); for (const y of [top - p.arch, top - p.arch - p.rib - e * 1.6]) g.tube(out.map(([x, w], i) => V(x + ov(i), y, s * (w + e))), e * .62, mt === M.spruce ? mb : mt, 5, false); }
  // f 孔
  const fy = (x, z) => { let i = 0; while (i < n - 1 && out[i + 1][0] < x) i++; const w = out[i][1] + e; return top - p.arch + arch(x, z / w) + .0006 * k; };
  for (const s of [-1, 1]) { const fp = [[-.032, .038], [-.036, .043], [-.034, .048], [-.027, .049], [-.016, .044], [0, .036], [.016, .028], [.026, .0235], [.033, .0245], [.035, .0295], [.031, .034]].map(([x, z]) => [x * k, z * k * p.W]); const c = curve(fp.map(([x, z]) => [x, 0, z * s]), 30); c.forEach(q => q.y = fy(q.x, q.z)); g.tube(c, t => k * (.0006 + .0017 * Math.sin(Math.PI * t) ** .6), M.ebony, 5); for (const q of [c[0], c.at(-1)]) g.ball(q.x, q.y, q.z, .0032 * k, M.ebony, 1, .25, 1, 8); }
  // 琴颈、指板、琴头
  const nx = p.sl, bx = x0 + p.L, ny = -p.nut * .1, wN = .012 * (k > 2 ? k * .62 : k), wB = wN * 1.75, fbEnd = nx - (nx + .0) * .83;
  const fbY = x => ny - (nx - x) / nx * p.h * .15;               // 指板随弦向琴码方向略低
  g.grid(10, 8, (i, j) => { const x = nx + (fbEnd - nx) * i / 10, w = wN + (wB - wN) * i / 10, a = (j / 8 - .5) * 2; return V(x, fbY(x) - w * .32 * a * a, a * w); }, M.ebony);
  g.grid(10, 1, (i, j) => { const x = nx + (fbEnd - nx) * i / 10, w = wN + (wB - wN) * i / 10; return V(x, fbY(x) - w * .32 - .004 * k, (j ? -1 : 1) * w); }, M.ebony);
  for (const s of [-1, 1]) g.grid(10, 1, (i, j) => { const x = nx + (fbEnd - nx) * i / 10, w = wN + (wB - wN) * i / 10; return V(x, fbY(x) - w * .32 - j * .004 * k, s * w); }, M.ebony);
  g.grid(10, 8, (i, j) => { const t = i / 10, x = nx - .002 + (bx - .012 * k - nx) * t, w = (wN + (wB - wN) * t * .5) * .97, a = j / 8 * Math.PI, dp = (.014 + (t > .85 ? (t - .85) * .09 : 0)) * (k > 2 ? k * .7 : k); return V(x, fbY(x) - w * .32 - .004 * k - Math.sin(a) * dp, Math.cos(a) * w); }, mb);
  g.box(bx - .004 * k, (fbY(bx) - .01 * k + top - p.arch - p.rib) / 2, 0, .018 * k, Math.abs(fbY(bx) - .01 * k - top + p.arch + p.rib), wB * 1.35, mb);
  g.box(nx + .002 * k, ny - .0025 * k, 0, .005 * k, .008 * k, wN * 2, M.ebony);
  const H = .0135 * p.head * 1.15, hw = wN * .95, hl = .062 * p.head; g.push(nx + .004 * k, ny - .006 * k, 0, 0, 0, -16);
  for (const s of [-1, 1]) g.slab([[0, .001], [hl, -.004 * p.head], [hl + .012 * p.head, -.012 * p.head], [hl, -.021 * p.head], [0, -.022 * p.head]], .005 * p.head, mb), g.p.at(-1).translate(0, 0, s * hw * .78);
  g.box(hl / 2, -.019 * p.head, 0, hl, .006 * p.head, hw * 1.8, mb);
  const sc = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * Math.PI * 4.6, r = .0165 * p.head * (1 - i / 50) ** .9; sc.push(V(hl + .012 * p.head - Math.cos(a + 1.9) * r, -.012 * p.head + Math.sin(a + 1.9) * r - .003 * p.head, 0)); }
  for (const s of [-1, 0, 1]) g.tube(sc.map((q, i) => V(q.x, q.y, s * (hw * .45 + i / 44 * hw * .55))), t => .0052 * p.head * (1 - .45 * t), mb, 6);
  g.ball(sc.at(-1).x, sc.at(-1).y, 0, .005 * p.head, mb, 1, 1, 3.4 * hw / (.012 * p.head));
  for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, x = hl * (.18 + .22 * i), y = -.011 * p.head, r = p.bass ? .006 : .0036 * Math.min(k, 1.8); g.cyl(V(x, y, -s * hw * 1.05), V(x, y, s * (hw + .014 * p.head)), r * .8, r, p.bass ? M.brass : M.ebony, 7); g.ball(x, y, s * (hw + .02 * p.head), .0092 * Math.min(p.head, 1.9), p.bass ? M.brass : M.ebony, 1, .95, .42, 9); }
  g.pop();
  // 琴码、系弦板、弦
  const bw = p.br / 2, by = z => -((z / bw) ** 2) * bw * .32;
  const feet = top + arch(0, .2) - p.arch; g.push(0, 0, 0, 0, 90, 0);
  g.slab([[-bw * 1.08, feet], [-bw * .62, feet], [-bw * .5, feet + p.h * .22], [0, feet + p.h * .34], [bw * .5, feet + p.h * .22], [bw * .62, feet], [bw * 1.08, feet], [bw * 1.0, feet + p.h * .2], [bw * .72, feet + p.h * .42], [bw * 1.05, feet + p.h * .55], [bw * .95, by(bw) - .001], [bw * .5, by(bw * .5) - .0005], [0, -.0005], [-bw * .5, by(bw * .5) - .0005], [-bw * .95, by(bw) - .001], [-bw * 1.05, feet + p.h * .55], [-bw * .72, feet + p.h * .42], [-bw, feet + p.h * .2]], .003 * Math.min(k, 3), M.maple, [[[-bw * .3, feet + p.h * .52], [0, feet + p.h * .44], [bw * .3, feet + p.h * .52], [0, feet + p.h * .68]]]); g.pop();
  const tx = -.055 * k, te = x0 + .006 * k, ty = -p.h * .45, tz = x => .0095 * k + (x - te) / (tx - te) * .009 * k * p.W;
  g.grid(8, 6, (i, j) => { const x = te + (tx - te) * i / 8, a = j / 3 - 1, y0 = top - p.arch * .55 + (ty - top + p.arch * .55) * (i / 8) ** .7; return V(x, y0 - a * a * .004 * k, a * tz(x)); }, M.ebony);
  g.cyl(V(te, top - p.arch * .55, 0), V(x0 - .004 * k, top - p.arch - .004, 0), .0022 * k, .0022 * k, M.ebony, 6); g.ball(x0 - .004 * k, top - p.arch - p.rib * .5, 0, .006 * k, M.ebony, .8);
  const zs = [-1, -.34, .34, 1]; g.strings = zs.map(q => [V(0, by(q * bw * .84), q * bw * .84), V(nx, ny + .0012 * k - Math.abs(q) * .0015, q * wN * .72)]);
  zs.forEach((q, i) => { const r = [.00065, .00058, .00048, .0004][i] * (k > 2 ? 1.7 : 1), [a, b] = g.strings[i]; g.tube([V(tx, ty - q * q * .002, q * .0065 * k), a, b, V(nx + hl * (.18 + .2 * i), ny - .014 * p.head - .016 * p.head * i / 4, q * hw * .4)], r, M.string, 4, false); });
  if (kind === 'violin' || kind === 'viola') { g.ball(x0 + .035 * k, top + .004, -.043 * k, .038 * k, M.ebony, .82, .17, .98, 14); g.cyl(V(x0 - .003, top - p.arch - p.rib, -.02), V(x0 - .003, top, -.02), .002, .002, M.nickel, 6); g.cyl(V(x0 - .003, top - p.arch - p.rib, -.034), V(x0 - .003, top, -.034), .002, .002, M.nickel, 6);
    const y = top - p.arch - p.rib - .028; g.tube(curve([[x0 + .05 * k, y + .006, -.1 * k], [x0 + .035 * k, y, -.05 * k], [x0 + .05 * k, y - .002, 0], [x0 + .035 * k, y, .05 * k], [x0 + .05 * k, y + .008, .1 * k]], 16), .0085, M.rubber, 6); for (const s of [-1, 1]) g.cyl(V(x0 + .05 * k, y + .006, s * .1 * k), V(x0 + .055 * k, y + .034, s * .1 * k), .003, .003, M.nickel, 6); }
  if (p.pin) { const y = top - p.arch - p.rib * .5; g.cyl(V(x0 + .01, y, 0), V(x0 - .035, y, 0), .016, .012, M.ebony, 10); g.cyl(V(x0, y, 0), V(x0 - p.pin, y, 0), .005, .004, M.steel, 7); }
  const geo = g.build(); geo.userData = { strings: g.strings, back: top - p.arch - p.rib - p.arch * .85, x0, L: p.L, sl: p.sl, pin: p.pin ? V(x0 - p.pin, top - p.arch - p.rib * .5, 0) : null, fb: fbY, wN }; return geo;
}
/** 弓：原点在弓根毛的起点，+x 指向弓尖，毛在 -y 面 */
export function bow(kind) {
  const [L, H, w] = { violin: [.65, 1, 1], viola: [.645, 1.1, 1.05], cello: [.6, 1.2, 1.2], double_bass: [.56, 1.35, 1.45] }[kind], g = new Geo;
  g.box(L / 2, 0, 0, L, .0009, .0095 * w, M.hair);
  const st = []; for (let i = 0; i <= 18; i++) { const t = i / 18; st.push(V(-.05 + t * (L + .055), .021 * H - .0145 * H * Math.sin(Math.PI * Math.min(1, t * 1.02)) * .75, 0)); }
  g.tube(st, t => .0043 * H * (1 - .38 * t), M.pernambuco, 8);
  g.slab([[L - .004, .0005], [L + .006, .0005], [L + .013, .004], [L + .012, .022 * H], [L - .002, .024 * H], [L + .002, .012]], .0075 * w, M.pernambuco); g.box(L + .001, 0, 0, .012, .0016, .0085 * w, M.ivory);
  g.slab([[-.004, .0004], [.0, .004], [-.004, .017 * H], [-.05, .017 * H], [-.05, .002]], .011 * w, M.ebony); g.box(-.001, .004, 0, .008, .009, .0125 * w, M.silver); g.ball(-.027, .009, 0, .0032, M.ivory, 1, 1, 1.9);
  g.cyl(V(-.05, .021 * H, 0), V(-.066, .021 * H, 0), .0045 * H, .0045 * H, M.silver, 8); g.cyl(V(.0, .0205 * H, 0), V(.045, .019 * H, 0), .0051 * H, .005 * H, M.silver, 8); g.cyl(V(-.018, .021 * H, 0), V(.003, .0206 * H, 0), .0056 * H, .0056 * H, M.rubber, 8);
  const o = g.build(); o.userData = { L }; return o;
}
/** 竖琴：原点在底座中心地面，+z 朝演奏者（音箱一侧），弦在 yz 平面 */
export function harp() {
  const g = new Geo, au = M.gold;
  g.slab([[-.24, -.36], [.24, -.36], [.27, .12], [.2, .3], [-.2, .3], [-.27, .12]], .1, M.walnut); g.p.at(-1).rotateX(Math.PI / 2).translate(0, .07, 0);
  for (const [x, z] of [[-.2, -.3], [.2, -.3], [-.18, .24], [.18, .24]]) g.ball(x, .03, z, .035, au);
  const sb = t => V(0, .14 + 1.22 * t, .26 + .36 * t), rw = t => .19 - .125 * t;                                             // 共鸣箱：下宽上窄
  g.grid(14, 10, (i, j) => { const t = i / 14, a = j / 10 * Math.PI, q = sb(t), w = rw(t); return V(Math.cos(a) * w, q.y - Math.sin(a) * w * .22, q.z + Math.sin(a) * w * .95); }, M.walnut);
  g.grid(14, 2, (i, j) => { const t = i / 14, q = sb(t), w = rw(t); return V((j - 1) * w, q.y, q.z); }, M.spruce); g.tube([sb(0), sb(1)], .008, M.walnut, 6);
  g.lathe([[.1, .075], [.13, .08], [.17, .06], [.2, .062], [.23, .045], [1.5, .036], [1.55, .05], [1.6, .048], [1.66, .068], [1.74, .06], [1.8, .066], [1.83, .03]], au, 20); g.p.at(-1).rotateZ(Math.PI / 2).rotateX(-.05).translate(0, 0, -.37);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; g.cyl(V(Math.cos(a) * .041, .26, -.37 - .013 + Math.sin(a) * .041), V(Math.cos(a) * .034, 1.49, -.445 + Math.sin(a) * .034), .005, .005, au, 5); }
  const nk = curve([[0, 1.75, -.45], [0, 1.79, -.33], [0, 1.72, -.15], [0, 1.58, .05], [0, 1.5, .25], [0, 1.52, .42], [0, 1.5, .55], [0, 1.4, .63]], 40);
  g.tube(nk, t => .032 + .016 * Math.sin(Math.PI * t), au, 10); for (const s of [-1, 1]) g.tube(nk.slice(2, 37).map(q => V(s * .034, q.y - .012, q.z)), .022, M.brass, 6);
  g.str = []; for (let i = 0; i < 47; i++) { const u = i / 46, t = .95 - .9 * u, a = sb(t), b = nk[Math.round(36 - 33 * u)]; const top = V(.03, b.y - .02, b.z), col = i % 7 === 3 ? M.redfelt : i % 7 === 0 ? M.ink : M.felt; g.tube([V(0, a.y, a.z), top], .0004 + .0011 * u, col, 4, false); g.str.push([V(0, a.y, a.z), top]); g.cyl(V(.03, top.y, top.z), V(.055, top.y, top.z), .003, .004, M.nickel, 5); }
  for (let i = 0; i < 7; i++) { const a = (i - 3) * .28; g.tube([V(Math.sin(a) * .2, .09, .2 + Math.cos(a) * .08), V(Math.sin(a) * .33, .08, .28 + Math.cos(a) * .13), V(Math.sin(a) * .36, .11, .3 + Math.cos(a) * .15)], .009, M.brass, 6); }
  const o = g.build(); o.userData = { strings: g.str }; return o;
}
