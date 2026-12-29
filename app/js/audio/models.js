// 发声的物理模型：每个类是一件能持续发声的乐器（一位乐师），逐采样计算
// 统一接口：run(out, off, n, f, lev, env)
//   f   目标频率（Hz，已含揉弦和音准修正）  lev 力度 0..1（决定弓压、气压、音色）  env 起奏/收音包络 0..1
export const SR = 48000;
const SZ = 4096, MASK = SZ - 1;                       // 最长 85 ms，够到 12 Hz
const rnd = s => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s; };
const NS = 1 / 2147483648;

// 三次拉格朗日分数延时，写指针 w 指向最新样本之后
function rd(b, w, d) {
  const di = Math.floor(d), x = d - di, i = w - di;
  const a = b[(i + 1) & MASK], c = b[i & MASK], e = b[(i - 1) & MASK], g = b[(i - 2) & MASK];
  const x1 = x + 1, xm = x - 1, x2 = x - 2;
  return a * (-x * xm * x2 / 6) + c * (x1 * xm * x2 / 2) + e * (-x1 * x * x2 / 2) + g * (x1 * x * xm / 6);
}

// 换音：手指盖上或抬起音孔、按下活塞、落在指板上，管长（弦长）在十来毫秒内从旧值换到新值，中间一小段两个长度同时起作用，
// 旧的驻波散掉、新的驻波建立，音量会轻轻一凹。不能把长度连续拉过去，那是滑音，听起来就是电子琴的弯音轮（Almeida 等 2009 测长笛按键：一次开合约 10–16 毫秒）
const slur = (m, T) => { m.od = m.c > .3 ? m.od : m.d; m.c = m.od ? 1 : 0; m.dc = 1 / Math.max(1, T * SR); m.d = 0; };
/** 弓弦：弦上行波（弓到琴码、弓到弦枕两段）+ 松香的热摩擦。
 *  摩擦规律取自 Smith & Woodhouse (2000) 与 Serafin, Avanzini & Rocchesso (2003)：能粘住就跟着弓走，粘不住就滑动，
 *  滑动发热让松香变软、摩擦系数下降，冷下来又升高，所以摩擦力和速度之间有滞回。弦的扭转吸收一部分能量。
 *  速度都以弓速为单位，力以 2×弦阻抗×弓速为单位。 */
export class Bowed {
  constructor(p = {}, seed = 1) {
    this.p = { beta: .085, cut: 35, loss: .988, noise: .05, force: .12, tors: .1, mus: .85, mud: .22, heat: 10, tau: .15, ...p };
    this.br = new Float64Array(SZ); this.nk = new Float64Array(SZ); this.w = 0; this.seed = seed * 7919 | 1; this.lp = 0; this.dir = 1; this.d = 0; this.ev = 0; this.T = 0; this.nz = 0; this.F = 0; this.dr = 0;
    this.vk = 1; this.fk = 1; this.bk = 1; this.hold = 0; this.b0 = 0;   // 右手此刻的弓速、弓压、触弦点相对标准值的倍数；hold：换弓时弓毛留在弦上的压力
  }
  slur(T) { slur(this, T); }
  /** 起弓：弦上先放一个小幅的亥姆霍兹行波，amt 越小，粘滑运动锁定得越慢，起音越“毛”。dir 为 1 是下弓，-1 是上弓；keep 是弦上原有振动留下的比例 */
  attack(f, lev, amt = .35, dir = -this.dir, keep = .3) {
    this.dir = dir; const { br, nk, w } = this, b = this.p.beta * (1.12 - .25 * lev), T = SR / f, v = (.05 + .2 * lev) * this.dir * amt, J = v / b;
    const n = Math.min(SZ - 8, Math.ceil(T) + 4), fr = x => x - Math.floor(x);
    for (let k = 0; k < n; k++) { const i = (w - k) & MASK; br[i] = br[i] * keep + J * (fr(.02 - k / T) - .5); nk[i] = nk[i] * keep - J * (fr(.02 - k / T - b) - .5); }
    this.ev = keep > .5 ? this.ev : v; this.lp = br[w] * .5; this.T *= .3;
  }
  run(o, off, n, f, lev, env) {
    const { br, nk, p } = this; let { w, seed, lp, nz, T: tp } = this; let c = this.c || 0; const dc = this.dc || 0, od = this.od || 0;
    // 滤波器在基频处的相位延迟要从弦长里扣掉
    const om = 2 * Math.PI * f / SR, pole = Math.exp(-om * p.cut * (.8 + .5 * lev) * Math.sqrt(this.fk));   // 弓压是决定音色明暗的主要因素（Schoonderwaldt 2009）
    const pd = Math.atan2(pole * Math.sin(om), 1 - pole * Math.cos(om)) / om;
    const L = SR / f, dn = L - pd - 2; let d = this.d || dn; const dd = (dn - d) / n;
    const V = .05 + .2 * lev, vb1 = env * V * this.vk * this.dir; let v = this.ev; const dv = (vb1 - v) / n;
    const be1 = p.beta * (1.12 - .25 * lev) * this.bk; let beta = this.b0 || be1; const dbe = (be1 - beta) / n, g = p.loss * (1 - pole) * (1 - (env < .02 ? .06 : 0));
    // 弓压取在 Schelleng 上限的一个固定比例处；弓毛并不均匀，压力有细小起伏
    const F1 = V * p.force * (.75 + .5 * lev) / (be1 * (p.mus - p.mud)) * this.fk * Math.min(1, Math.max(this.hold, env * 1.6)); let F = this.F; const dF = (F1 - F) / n;
    const q = p.heat * beta / (V * V + 1e-6) / (p.tau * L), cool = Math.exp(-1 / (p.tau * L)), ws = 1 / (1 + p.tors), dm = p.mus - p.mud;
    for (let i = 0; i < n; i++) {
      d += dd; v += dv; F += dF; beta += dbe;
      const db = d * beta, dk = d - db;
      lp = g * rd(br, w, db) + pole * lp;
      let nx = rd(nk, w, dk); if (c > 0) { nx += c * (rd(nk, w, Math.max(4, od - db)) - nx); c -= dc; } const bre = -lp, nre = -nx, need = (v - bre - nre) * ws;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; nz += .35 * (seed * NS - nz);
      const lim = F * (1 + p.noise * nz * 3) * (p.mud + dm / (1 + tp * tp));
      let nv = need;
      if (need > lim) nv = lim; else if (need < -lim) nv = -lim;
      if (nv !== need) { const sl = (need - nv) / ws; tp += q * Math.abs(sl * nv); if (tp > 6) tp = 6; }
      tp *= cool;
      w = (w + 1) & MASK; nk[w] = bre + nv; br[w] = nre + nv;
      o[off + i] += lp;
    }
    this.c = c > 0 ? c : 0; this.w = w; this.seed = seed; this.lp = lp; this.d = dn; this.ev = vb1; this.F = F1; this.nz = nz; this.T = tp; this.b0 = be1;
  }
}

/** 单簧管：簧片 + 圆柱管（闭管，奇次谐波为主） */
export const KICK = { reed: .9, cone: 1, soft: .6 };
export class Reed {
  constructor(p = {}, seed = 1) { this.p = { off: .7, slope: -.34, refl: .95, noise: .022, pole: .32, ...p }; this.b = new Float64Array(SZ); this.w = 0; this.seed = seed * 7919 | 1; this.lp = 0; this.d = 0; this.pm = 0; this.nz = 0; this.hp = 0; this.px = 0; }
  slur(T) { slur(this, T); }
  /** 吐音：舌头离开簧片前，嘴里的气压已经到位，簧片一放开，管里立刻有一个基音的波来回跑。没有这一下，短音要等振动自己慢慢长起来，音符结束了还没响 */
  attack(f, lev, amt, keep = 0) { this.soft = .35; if (!f || keep >= .5) return; const { b, w } = this, N = SR / f / 2, A = (.52 + .36 * lev) * KICK.reed; for (let i = 0; i < SZ; i++) { const u = i / N, k = Math.sin(Math.PI * u); b[(w - i) & MASK] = i < 2 * N + 4 ? A * Math.sign(k) * Math.abs(k) ** .6 : 0; } this.lp = 0; }
  run(o, off, n, f, lev, env) {
    const { b, p } = this; let { w, seed, lp, nz } = this; let c = this.c || 0; const dc = this.dc || 0, od = this.od || 0;
    const om = 2 * Math.PI * f / SR, so = this.soft = (this.soft || 0) * Math.exp(-n / SR / .015), p0 = p.pole * (1.15 - .45 * lev), pole = p0 + (.9 - p0) * so;
    const pd = Math.atan2(pole * Math.sin(om), 1 - pole * Math.cos(om)) / om;
    const dn = SR / f / 2 - pd - 1; let d = this.d || dn; const dd = (dn - d) / n;
    // 圆柱管只留奇次泛音，这是低音区“空”的来源；簧片关得比开得急、音孔漏气，又会带进偶次泛音。低音区很弱，中间的喉音区变多，用上高音键以后奇偶几乎没有差别（新南威尔士大学 Wolfe 的测量）
    const ev = (p.even ?? 1) * (.05 + .1 * Math.min(1, Math.max(0, (f / (p.brk ?? 330) - 1) / .35)) + .17 * Math.min(1, Math.max(0, (f / (p.brk ?? 330) - 1.25) / .25))) * (.9 + .2 * lev), ku = 1 - Math.exp(-om * 1.2); let u = this.u || 0;
    const p1 = env * (.52 + .36 * lev); let pm = this.pm; const dp = (p1 - pm) / n; const slope = p.slope * (1 - .25 * lev), offs = p.off, g = p.refl * (1 - pole), nzg = p.noise;
    for (let i = 0; i < n; i++) {
      d += dd; pm += dp;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; nz += .3 * (seed * NS - nz);
      const br = pm * (1 + nz * nzg * 3);
      let x = rd(b, w, d); if (c > 0) { x += c * (rd(b, w, od) - x); c -= dc; } lp = g * x + pole * lp;
      const pdif = -lp - br; let r = offs + slope * pdif; if (r > 1) r = 1; else if (r < -1) r = -1;
      w = (w + 1) & MASK; b[w] = br + pdif * r;
      u += ku * (x - u); o[off + i] += x + ev * x * u * 2.2;
    }
    this.c = c > 0 ? c : 0; this.w = w; this.seed = seed; this.lp = lp; this.d = dn; this.pm = p1; this.nz = nz; this.u = u;
  }
}

// 圆锥管的尖端截掉了一段，长度是固定的：音越高、管越短，它占的比例越大。这样谐波里的缺口固定在某个频率附近，不会跟着音高跑，这就是双簧乐器“嗓音”固定的来源之一
const posOf = (p, f) => p.fc ? Math.min(.36, Math.max(.17, p.pos * (f / p.fc) ** .45)) : p.pos;
/** 双簧（双簧管、英国管、大管）：簧片 + 圆锥管，用两段延时近似圆锥 */
export class Cone {
  constructor(p = {}, seed = 1) { this.p = { off: .467, slope: .563, refl: .954, noise: .02, pole: .233, pos: .27, p0: .6, p1: .286, ...p }; this.a = new Float64Array(SZ); this.b = new Float64Array(SZ); this.w = 0; this.seed = seed * 7919 | 1; this.lp = 0; this.d = 0; this.pm = 0; this.nz = 0; }
  slur(T) { slur(this, T); }
  /** 新音开始时口型先收一下（管里的高次共鸣被压住），基音站稳了再放开，免得跳到高八度 */
  attack(f, lev, amt, keep = .1) { const { a, b } = this; for (let i = 0; i < SZ; i++) { a[i] *= keep; b[i] *= keep; } this.soft = keep >= .5 ? .75 : KICK.soft; if (!f || keep >= .5) return; const w = this.w, D = SR / f, da = D * (1 - posOf(this.p, f)), A = (this.p.p0 + this.p.p1 * lev) * KICK.cone; for (let i = 0; i < D + 8; i++) { a[(w - i) & MASK] += A * Math.sin(2 * Math.PI * i / D); b[(w - i) & MASK] -= A * Math.sin(2 * Math.PI * (i + da) / D); } this.lp = 0; }
  run(o, off, n, f, lev, env) {
    const { a, b, p } = this; let { w, seed, lp, nz } = this; let c = this.c || 0; const dc = this.dc || 0, od = this.od || 0;
    const om = 2 * Math.PI * f / SR, so = this.soft = (this.soft || 0) * Math.exp(-n / SR / .02), p0 = p.pole * (1.15 - .45 * lev), pole = p0 + (.92 - p0) * so;
    const pd = Math.atan2(pole * Math.sin(om), 1 - pole * Math.cos(om)) / om;
    const dn = SR / f - pd - 2; let d = this.d || dn; const dd = (dn - d) / n;
    const p1 = env * (p.p0 + p.p1 * lev); let pm = this.pm; const dp = (p1 - pm) / n; const slope = p.slope, offs = p.off, g = p.refl * (1 - pole), nzg = p.noise, pos = posOf(p, f);
    for (let i = 0; i < n; i++) {
      d += dd; pm += dp;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; nz += .3 * (seed * NS - nz);
      const br = pm * (1 + nz * nzg * 3);
      const da = d * (1 - pos), db = d * pos;
      let x = rd(a, w, da); if (c > 0) x += c * (rd(a, w, od * (1 - pos)) - x); lp = g * x + pole * lp;
      let y = rd(b, w, db); if (c > 0) { y += c * (rd(b, w, od * pos) - y); c -= dc; } const t = -lp, out = t - y;
      const pdif = br - out; let r = offs + slope * pdif; if (r > 1) r = 1; else if (r < -1) r = -1;
      w = (w + 1) & MASK; b[w] = t; a[w] = br - pdif * r - t;
      o[off + i] += t - .45 * y;   // 传到外面的声音是喇叭口和音孔一起辐射的，锥顶反射造成的缺口不会完全抵消
    }
    this.c = c > 0 ? c : 0; this.w = w; this.seed = seed; this.lp = lp; this.d = dn; this.pm = p1; this.nz = nz;
  }
}

/** 长笛：气流射向吹孔边缘，气流延迟与管内驻波互相锁定 */
export class Jet {
  constructor(p = {}, seed = 1) { this.p = { asym: .46, jr: .62, er: .69, jrf: .65, noise: .06, pole: .5, ...p }; this.j = new Float64Array(SZ); this.b = new Float64Array(SZ); this.w = 0; this.seed = seed * 7919 | 1; this.lp = 0; this.d = 0; this.pm = 0; this.nz = 0; this.dx = 0; this.dy = 0; }
  slur(T) { slur(this, T); }
  attack(f, lev, amt = .5, keep = 0) { this.soft = .6; if (!keep) this.lp = this.dx = this.dy = 0; const T = SR / f, { b, j, w } = this; for (let k = 0; k < Math.min(SZ - 4, T + 3); k++) { const i = (w - k) & MASK, x = amt * Math.sin(2 * Math.PI * k / T); b[i] = b[i] * keep + x; j[i] = j[i] * keep + .3 * x; } }
  run(o, off, n, f, lev, env) {
    const { j, b, p } = this; let { w, seed, lp, nz, dx, dy } = this; let c = this.c || 0; const dc = this.dc || 0, od = this.od || 0;
    const om = 2 * Math.PI * f / SR, so = this.soft = (this.soft || 0) * Math.exp(-n / SR / .02), p0 = p.pole - .12 * lev, pole = p0 + (.92 - p0) * so;
    const pd = Math.atan2(pole * Math.sin(om), 1 - pole * Math.cos(om)) / om;
    const lead = Math.atan2(Math.sin(om), 1 - Math.cos(om)) - Math.atan2(.995 * Math.sin(om), 1 - .995 * Math.cos(om));
    const dn = SR / f - pd - 1 + lead / om; let d = this.d || dn; const dd = (dn - d) / n, asym = p.asym;
    const p1 = env * (.85 + .4 * lev); const ev = -(p.even ?? 1) * Math.min(.8, .3 * (520 / f) ** 1.2) * (.5 + .8 * lev), ku = 1 - Math.exp(-om * 1.2); let u = this.u || 0;   // 气流没有正对吹孔边缘，偏在一侧，偶次泛音就多；低音区第二泛音几乎和基音一样强
    let pm = this.pm; const dp = (p1 - pm) / n, g = 1 - pole, nzg = p.noise * (1.1 - .5 * lev), er = p.er, jrf = p.jrf, jr = p.jr;
    for (let i = 0; i < n; i++) {
      d += dd; pm += dp;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; nz += .4 * (seed * NS - nz);
      const br = pm * (1 + nz * nzg);
      let x = rd(b, w, d); if (c > 0) { x += c * (rd(b, w, od) - x); c -= dc; } lp = g * x + pole * lp;
      const t = lp; dy = t - dx + .995 * dy; dx = t;    // 去直流
      const pdj = br - jrf * dy;
      const jx = rd(j, w, Math.max(2, d * jr)) + asym;
      let y = jx * (jx * jx - 1); if (y > 1) y = 1; else if (y < -1) y = -1;
      w = (w + 1) & MASK; j[w] = pdj; b[w] = y + er * dy;
      u += ku * (x - u); o[off + i] += x + ev * x * u * 1.6;
    }
    this.c = c > 0 ? c : 0; this.w = w; this.seed = seed; this.lp = lp; this.d = dn; this.pm = p1; this.nz = nz; this.dx = dx; this.dy = dy; this.u = u;
  }
}

/** 铜管：嘴唇是一个被气压推动的弹簧振子，管内声波在强奏时会变陡（铜管“亮”起来的原因） */
export class Lip {
  constructor(p = {}, seed = 1) { this.p = { Q: 7, open: .42, k0: -8, k1: -20, p0: .35, p1: .65, refl: .82, noise: .012, pole: .45, steep: 3, ...p }; this.b = new Float64Array(SZ); this.w = 0; this.seed = seed * 7919 | 1; this.lp = 0; this.d = 0; this.pm = 0; this.nz = 0; this.y1 = 0; this.y2 = 0; this.z1 = 0; this.z2 = 0; this.dx = 0; this.dy = 0; this.sh = new Float64Array(SZ); }
  slur(T) { slur(this, T); }
  attack() {}
  run(o, off, n, f, lev, env) {
    const { b, sh, p } = this; let { w, seed, lp, nz, y1, y2, z1, z2, dx, dy } = this; let c = this.c || 0; const dc = this.dc || 0, od = this.od || 0;
    const om = 2 * Math.PI * f / SR, pole = p.pole * (1.1 - .35 * lev);
    const pd = Math.atan2(pole * Math.sin(om), 1 - pole * Math.cos(om)) / om;
    const lead = Math.atan2(Math.sin(om), 1 - Math.cos(om)) - Math.atan2(.997 * Math.sin(om), 1 - .997 * Math.cos(om));   // 去直流滤波器的相位
    const dn = SR / f - pd - 1 + lead / om; let d = this.d || dn; const dd = (dn - d) / n;
    const r = Math.exp(-om / (2 * p.Q)), a1 = 2 * r * Math.cos(om), a2 = -r * r, gl = (1 - r * r) / 2;
    const p1 = env * (p.p0 + p.p1 * lev), op0 = p.open, kk = p.k ?? p.k0 + p.k1 * lev; let pm = this.pm; const dp = (p1 - pm) / n, g = p.refl * (1 - pole), nzg = p.noise, st = p.steep * lev * lev;
    for (let i = 0; i < n; i++) {
      d += dd; pm += dp;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; nz += .3 * (seed * NS - nz);
      const br = pm * (1 + nz * nzg * 3);
      let x = rd(b, w, d); if (c > 0) { x += c * (rd(b, w, od) - x); c -= dc; } lp = g * x + pole * lp; dy = lp - dx + .997 * dy; dx = lp;
      const dpz = br - dy;                            // 嘴唇两侧压差
      const y = gl * (dpz - z2) + a1 * y1 + a2 * y2; y2 = y1; y1 = y; z2 = z1; z1 = dpz;
      let op = op0 + y * kk; if (op < 0) op = 0; else if (op > 1) op = 1; op *= op;
      w = (w + 1) & MASK; const bo = op * br + (1 - op) * dy; b[w] = bo;
      sh[w] = bo - dy * .3;
      const dl = 24 - st * 14 * (bo - .3); o[off + i] += rd(sh, w, dl < 2 ? 2 : dl > 60 ? 60 : dl);
    }
    this.c = c > 0 ? c : 0; this.w = w; this.seed = seed; this.lp = lp; this.d = dn; this.pm = p1; this.nz = nz; this.y1 = y1; this.y2 = y2; this.z1 = z1; this.z2 = z2; this.dx = dx; this.dy = dy;
  }
}
