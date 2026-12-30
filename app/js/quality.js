// 自动画质：电脑跟不上就降低分辨率、少换几位高精度乐手，宽裕了再升回来。手动选了画质就不管
/** 每一档：[分辨率倍数, 高精度乐手人数, 几帧更新一次影子] */
export const STEPS = [[1, 9, 2], [.85, 9, 3], [.7, 7, 3], [.6, 5, 4]];
const LOW = 27, HIGH = 55;                                    // 每秒低于、高于多少帧才调
export class Quality {
  constructor(set) { this.set = set; this.on = true; this.reset(); }
  reset() { this.k = 0; this.bad = this.good = 0; this.block = -1; this.age = 99; this.clear(); }
  clear() { this.t = this.w = 0; this.d = []; }
  /** 每帧调用：dt 离上一帧多少秒，work 其中脚本占了多少秒 */
  tick(dt, work) {
    if (!this.on) return; if (dt > 1.5) { this.clear(); this.bad = 0; return; }      // 切走窗口又回来
    this.t += dt; this.d.push(dt); this.w += work; if (this.t < 1 || this.d.length < 3) return; const fps = 1 / this.d.sort((a, b) => a - b)[this.d.length >> 1], cpu = this.w / this.t;      // 看中间那一帧，偶尔顿一下不算慢
    this.clear(); this.age++;
    this.bad = fps < LOW ? this.bad + 1 : 0; this.good = fps > HIGH ? this.good + 1 : 0;
    if (this.bad >= 2 && this.k < STEPS.length - 1 && cpu < .75) { if (this.age < 12 && this.up) this.block = this.k; this.go(this.k + 1, false); }      // 脚本占满时间时，降分辨率没有用
    else if (this.good >= 8 && this.k > 0 && this.k - 1 !== this.block) this.go(this.k - 1, true);      // 升上去马上又掉下来的那一档不再试
  }
  go(k, up) { this.k = k; this.up = up; this.age = this.bad = this.good = 0; this.set(...STEPS[k]); }
}
