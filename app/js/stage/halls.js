// 两座音乐厅的尺寸、观众席、声学数据。不依赖三维库，声音线程和画面用同一份。单位米；指挥在原点，观众主要在 +z 方向，舞台地面为 y=0
// 维也纳金色大厅：48.8 × 19.1 × 17.75 米、约 15000 立方米（musikverein.at；Beranek）。柏林爱乐音乐厅：按 1:500 平面图和纵剖面量的，约 60 × 55 米，顶棚最高处离舞台 22 米，反射板离舞台 12 米（berliner-philharmoniker.de）
const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
export const VI = { hw: 9.55, back: -19.1, wall: -22.3, rear: 26.5, floor: -1, top: 16.75, edge: 2.7, balc: 6.35, by: 4.75, loge: 6.95, ly: -.55, rb: 19.9, gal: 23.2, gy: 10.3, aisle: [3.4, 4.55], bay: 4.88 };
function viennaSeats() {
  const S = [], q = (x, y, z, r = 0) => S.push([x, y, z, r]), P = Math.PI / 2;
  for (let k = 0, z = 4.75; z < 24.3; k++, z += .82) { if (k === 12) z += .7; for (let i = 0; i < 12; i++) q(-3.025 + i * .55, -1, z); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) q(s * (4.83 + i * .54), -1, z); }
  for (const s of [-1, 1]) { for (const x of [7.45, 8.25]) for (let z = 4.2; z < 23.8; z += .6) q(s * x, VI.ly, z, s * P);
    for (let r = 0; r < 3; r++) for (let z = -17.2; z < 19.7; z += .57) if (Math.abs(((z + 17.2 + 100 * VI.bay) % (VI.bay * 2)) - VI.bay) > .5) q(s * (6.98 + r * .8), VI.by + r * .3, z, s * P); }
  for (let r = 0; r < 6; r++) for (let i = 0; i < 32; i++) { const x = -8.68 + i * .56; if (Math.abs(x) < 8.3 && Math.abs(Math.abs(x) - 4.2) > .5) q(x, VI.by + r * .28, 21.05 + r * .85); }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 32; i++) { const x = -8.68 + i * .56; if (Math.abs(Math.abs(x) - 4.2) > .5) q(x, VI.gy + r * .35, 23.9 + r * .85); } return S;
}
// —— 柏林：葡萄园式的梯田。每一块是若干排平行的座位：a、b 是第一排两端，往后每排退 pitch、升 rise；da、db 是两端每排伸出多少；aisles 是过道（从 a 端量，负数从 b 端量）
export const BL = { floor: -.75, wall: [[0, 33.5], [14.8, 35.5], [24, 15], [28, -1], [28, -8], [24.8, -15], [17, -29], [0, -31]], stage: [[0, 3], [6.5, 1.9], [10.8, -.2], [12.6, -1.6], [12.3, -13.8], [9, -17.9], [0, -19.9]],
  roof: (x, z) => 13 + 9 * Math.exp(-Math.abs(z + 2) / 16) - .004 * x * x };
export const BLOCKS = [
  { id: 'A', a: [0, 6.2], b: [9.2, 2.89], n: 9, pitch: .92, rise: .24, y: -.75, da: 0, db: 0, aisles: [[0, .7], [4.9, 6], [-1.1, 0]], open: [[0, 99]] },
  { id: 'B', a: [0, 16.4], b: [15, 11], n: 7, pitch: .92, rise: .3, y: 2, da: 0, db: -.35, aisles: [[0, .7], [4.9, 6], [-1.1, 0]], open: [[4.9, 6]] },
  { id: 'C', a: [1.9, 24.02], b: [12.4, 20.24], n: 8, pitch: .92, rise: .42, y: 4.7, da: .33, db: -.55, aisles: [[2.9, 4]], open: [[2.9, 4]] },
  { id: 'D', a: [17.6, 11.6], b: [12.1, 31], n: 5, pitch: .92, rise: .5, y: 8, da: 0, db: 0, aisles: [[0, 1.1], [9.4, 10.4], [-1.1, 0]] },
  { id: 'E', a: [12.8, -14], b: [14.4, 5.2], n: 6, pitch: .9, rise: .36, y: 2, da: 0, db: 0, aisles: [[0, 1.1], [9.2, 10.2], [-1.1, 0]] },
  { id: 'F', a: [20.2, -13.5], b: [21.6, 9.2], n: 5, pitch: .92, rise: .5, y: 6.3, da: 0, db: 0, aisles: [[0, 1], [11.1, 12.4], [-1.1, 0]], open: [[11.1, 12.4]] },
  { id: 'H', a: [0, -20.6], b: [9, -18.4], n: 4, pitch: .9, rise: .35, y: 3.3, da: 0, db: 0, aisles: [[0, .5], [4.2, 5.3], [-.9, 0]] },
  { id: 'K', a: [0, -26.4], b: [11, -23.7], n: 4, pitch: .9, rise: .4, y: 5.9, da: 0, db: 0, aisles: [[0, .5], [4.2, 5.3], [-.9, 0]] },
].map(o => { const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], L = Math.hypot(dx, dz), u = [dx / L, dz / L]; let m = [-u[1], u[0]]; if (m[0] * (o.a[0] + o.b[0]) / 2 + m[1] * ((o.a[1] + o.b[1]) / 2 + 6) < 0) m = [-m[0], -m[1]]; const q = { ...o, L, u, m, len: k => L + (o.da + o.db) * k, neg: s => s, pt: (k, s, d = 0) => [o.a[0] + m[0] * (o.pitch * k + d) + u[0] * (s - o.da * k), o.a[1] + m[1] * (o.pitch * k + d) + u[1] * (s - o.da * k)], yk: k => o.y + o.rise * k };
  // 过道固定在同一条直线上（从第一排的 a 端量起）
  q.ais = k => o.aisles.map(([p, r]) => p < 0 || r <= 0 && p < 0 ? [q.len(k) + p, q.len(k) + r] : p === 0 ? [0, r] : [p + o.da * k, r + o.da * k]); return q; });
export const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
export const mirror = P => [...P, ...P.slice().reverse().filter(p => p[0] !== 0).map(([x, z]) => [-x, z])];      // 半边轮廓（从中线到中线）补成整个
function berlinSeats() {
  const S = [], W = mirror(BL.wall.map(([x, z]) => [x * .975, z * .975]));
  for (const b of BLOCKS) for (let k = 0; k < b.n; k++) { const A = b.ais(k), L = b.len(k), y = b.yk(k); for (let s = .3; s < L - .25; s += .56) { if (A.some(([p, q]) => s > p - .27 && s < q + .27)) continue; const [x, z] = b.pt(k, s); if (!inside(W, x, z) || b.id === 'K' && z < -29.6) continue; for (const g of [-1, 1]) S.push([g * x, y, z, Math.atan2(g * b.m[0], b.m[1])]); } } return S;
}
const box = (w, back, rear, top, g) => [[1, 0, 0, w, g], [-1, 0, 0, w, g], [0, 0, 1, -back, g], [0, 0, -1, rear, g], [0, -1, 0, top, g]].map(([a, b, c, d, g]) => ({ n: [a, b, c], d, g }));      // 平面：n·p + d = 0，n 指向厅内
const plane = (n, p, g) => { const l = Math.hypot(...n), m = n.map(v => v / l); return { n: m, d: -(m[0] * p[0] + m[1] * p[1] + m[2] * p[2]), g }; };
// —— 乐手上场的门。x、z 门洞中心，n 从门洞指向舞台，w、h 门洞宽高，from 从哪里走来（门后的过道里，观众席看不到）；choir 是合唱团专用的门
const both = L => L.flatMap(d => [d, { ...d, x: -d.x, n: [-d.n[0], d.n[1]], from: [-d.from[0], d.from[1]] }]);
const EB = BLOCKS.find(b => b.id === 'E'), eDoor = (s, f) => { const [x, z] = EB.pt(0, s, -.68), [a, b] = EB.pt(0, f, 1.5); return { x, z, s, n: [-EB.m[0], -EB.m[1]], w: 1.4, h: 2.2, from: [a, b] }; };
export const HALLS = {
  vienna: { key: 'vienna', zh: '维也纳金色大厅', sub: '维也纳音乐协会大厅，1870 年。窄长的鞋盒形，两边墙近，侧面反射来得早，声音厚而亮', hw: VI.hw, box: { w: 2 * VI.hw, h: VI.top - VI.floor, back: VI.back, rear: VI.rear, floor: VI.floor },
    ear: { x: 0, y: .25, z: 9.7 }, rt: 2, bands: [1.18, 1.13, 1.09, 1.02, 1, .9, .8, .48, .28], onset: .02, wet: 1, near: [.51, .41], planes: box(VI.hw, VI.back, VI.rear, VI.top, .8), seats: viennaSeats, start: { x: 4, z: 12, y: -1, yaw: 0 },
    doors: both([{ x: VI.hw, z: -7.63, n: [-1, 0], w: 1.4, h: 2.35, from: [11.4, -5.6] }, { x: VI.hw, z: -1.99, n: [-1, 0], w: 1.4, h: 2.35, from: [11.4, -4.2] }, { x: VI.hw, z: -18.45, n: [-1, 0], w: .9, h: 2.35, from: [11.4, -16.6], choir: true }]),
    faces: [[[-5, .95, 3.4], [-3, -.1, 7.4], 38], [[-4.3, 1, 3.4], [-2.4, -.1, 7.4], 38]],
    cams: { 观众席: [[0, 1.5, 13.6], [0, 1.2, -7], 40], 楼上: [[-5.7, 6.9, 12.5], [0, .6, -7.5], 40], 楼厅后排: [[0, 8.1, 24.6], [0, 1.6, -9], 46], 管风琴: [[0, 6.2, -5], [0, 8.2, -21], 62] }, cam: p => { let [x, y, z] = p; if (Math.abs(x) > 5.8 && y > 3.4) x = Math.sign(x) * 5.7; return [Math.max(-9, Math.min(9, x)), Math.min(y, 14), Math.max(-18.4, Math.min(25.6, z))]; } },
  berlin: { key: 'berlin', zh: '柏林爱乐音乐厅', sub: '夏隆设计，1963 年。观众席像梯田一样围着乐队，顶棚高，近处的矮墙和吊着的反射板先把声音送回来，声音清楚开阔', hw: 12.4,
    ear: { x: .9, y: .5, z: 9.4 }, rt: 1.95, bands: [1.1, 1.05, .98, .95, 1, .92, .8, .47, .28], onset: .03, wet: .79, near: [.54, .4],
    planes: [plane([-1, 0, 0], [13, 0, 0], .62), plane([1, 0, 0], [-13, 0, 0], .62), plane([-1, -.12, .1], [26, 5, 0], .5), plane([1, -.12, .1], [-26, 5, 0], .5), plane([0, 0, 1], [0, 0, -19.6], .62), plane([0, -.05, -1], [0, 5, 31], .5), plane([0, -1, 0], [0, 12, 0], .5), plane([0, -1, -.3], [0, 17.2, 10], .6), plane([0, -1, .3], [0, 17.2, -14], .6)], seats: berlinSeats, start: { x: 5.2, z: 12.2, y: .9, yaw: 0 },
    doors: both([eDoor(4.52, 6.6), eDoor(10.03, 7.9)]),
    faces: [[[-5.4, 1.3, 1.5], [-4, .2, 6.6], 38], [[-4.6, 1.3, 1.7], [-3.4, .2, 6.8], 38]],
    cams: { 观众席: [[.8, 2.3, 13.6], [0, 1.2, -7], 40], 楼上: [[-20, 9.4, 13.5], [0, .6, -6.5], 40], 乐队背后: [[1.2, 6.2, -21.6], [0, .6, 0], 52], 高处看全厅: [[0, 11.6, 29.5], [0, 1, -6], 56], 管风琴: [[1, 6.2, -2], [14.6, 9.6, -18], 58] }, cam: ([x, y, z]) => { if (Math.abs(x) < 8.5 && z > -13 && z < 3.6 && y > 11) y = 11; if (Math.abs(x) < 2.4 && z > 24) y = Math.max(y, 9.8); return [x, Math.min(y, 13), Math.max(-28, Math.min(32.5, z))]; } },
};
let H = HALLS.vienna; const SL = {}; export const hall = () => H; export const setHall = k => H = HALLS[k] || H; export const seatList = () => SL[H.key] ??= H.seats(); export { hash };
