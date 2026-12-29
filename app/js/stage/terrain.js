// 能踩的地面：把厅里每一层地板栅格化（10 厘米一格，最多三层），走路时查脚下多高、前面能不能过
const UP = .37, C = .1;
export class Terrain {
  constructor(x0, z0, x1, z1) { this.x0 = x0; this.z0 = z0; this.w = Math.ceil((x1 - x0) / C); this.h = Math.ceil((z1 - z0) / C); this.L = [0, 1, 2].map(() => new Float32Array(this.w * this.h).fill(NaN)); this.B = [0, 1, 2].map(() => new Uint8Array(this.w * this.h)); this.U = [0, 1, 2].map(() => new Float32Array(this.w * this.h).fill(NaN)); }
  each(x0, z0, x1, z1, f) { const a = Math.max(0, Math.floor((x0 - this.x0) / C)), b = Math.min(this.w - 1, Math.ceil((x1 - this.x0) / C)), c = Math.max(0, Math.floor((z0 - this.z0) / C)), d = Math.min(this.h - 1, Math.ceil((z1 - this.z0) / C)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * this.w + i, this.x0 + (i + .5) * C, this.z0 + (j + .5) * C); }
  /** 加一块平台，底 y0、面 y：实心的体块会吞掉它里面的地面；同一层里高的盖住低的，相差两米左右以上算另一层 */
  poly(P, y, y0 = y) { const X = P.map(p => p[0]), Z = P.map(p => p[1]); this.each(Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z), (i, x, z) => { let c = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) c = !c; if (!c) return; for (let k = 0; k < 3; k++) { const L = this.L[k], U = this.U[k]; if (L[i] >= y - .01 && U[i] <= y + .01) return; if (L[i] <= y && L[i] >= y0 - .1) { L[i] = y; U[i] = Math.min(U[i], y0); for (let m = 0; m < 3; m++) if (m !== k && this.L[m][i] <= y && this.L[m][i] >= y0 - .1) this.L[m][i] = NaN; return; } } for (let k = 0; k < 3; k++) { const L = this.L[k], U = this.U[k]; if (Number.isNaN(L[i])) { L[i] = y; U[i] = y0; return; } if (Math.abs(L[i] - y) < 1.8) { L[i] = Math.max(L[i], y); U[i] = Math.min(U[i], y0); return; } } }); }
  /** 挡住：圆形（座位、柱子） */
  disc(x, z, r, y) { this.each(x - r, z - r, x + r, z + r, (i, a, b) => { if ((a - x) ** 2 + (b - z) ** 2 < r * r) this.mark(i, y); }); }
  mark(i, y) { this.L.forEach((L, k) => { if (Math.abs(L[i] - y) < .75) this.B[k][i] = 1; }); }
  /** 挡住：一段墙或栏杆 */
  line(a, b, y, t = .22) { const dx = b[0] - a[0], dz = b[1] - a[1], q = dx * dx + dz * dz; this.each(Math.min(a[0], b[0]) - t, Math.min(a[1], b[1]) - t, Math.max(a[0], b[0]) + t, Math.max(a[1], b[1]) + t, (i, x, z) => { const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / q)); if (Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz) < t) this.mark(i, y); }); }
  idx(x, z) { const i = Math.floor((x - this.x0) / C), j = Math.floor((z - this.z0) / C); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  /** 站在高 y 处往 (x,z) 走一步：返回新的地面高度，走不过去返回 null */
  step(x, z, y) { const i = this.idx(x, z); if (i < 0) return null; let b = null, k = -1; this.L.forEach((L, j) => { if (L[i] <= y + UP && (b === null || L[i] > b)) { b = L[i]; k = j; } }); if (b === null || this.B[k][i] || b < y - .45) return null; for (const L of this.L) if (L[i] > y + UP && L[i] < b + 1.75) return null; return b; }
  /** 身体周围一圈有没有墙：前面的台面高过膝盖，或者没有地 */
  wall(x, z, y, r = .2) { for (let a = 0; a < 8; a++) { const i = this.idx(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r); if (i < 0) return true; let any = false; for (const L of this.L) { if (L[i] <= y + UP + .02) any = true; else if (L[i] < y + 1.75) return true; } if (!any) return true; } return false; }
  free(x, z, y) { const f = this.step(x, z, y); return f === null || this.wall(x, z, f) ? null : f; }
  /** 离 (x,z) 最近、能站的地方；y 给出大概在哪一层 */
  near(x, z, y, ok = () => true) { for (let r = 0; r < 14; r += .15) for (let a = 0, n = Math.max(1, Math.ceil(r * 12)); a < n; a++) { const p = x + Math.cos(a / n * 6.2832) * r, q = z + Math.sin(a / n * 6.2832) * r, i = this.idx(p, q); if (i < 0) continue; let b = null; this.L.forEach((L, k) => { if (!Number.isNaN(L[i]) && !this.B[k][i] && (b === null || Math.abs(L[i] - y) < Math.abs(b - y))) b = L[i]; }); if (b !== null && this.free(p, q, b) !== null && ok(p, q, b)) return { x: p, y: b, z: q }; } return null; }
  /** 某处最高的地面（给镜头避让用） */
  tops(x, z) { const i = this.idx(x, z); return i < 0 ? [] : this.L.map(L => L[i]).filter(v => !Number.isNaN(v)).sort((a, b) => a - b); }
}
