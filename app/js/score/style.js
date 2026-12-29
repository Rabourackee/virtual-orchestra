// 弓法、吐音和音色：每个音怎么开始、怎么连到下一个音、用弓的哪一段、揉不揉弦。声音的物理模型和乐手的动作读的是同一组数。
// 返回 { len(d) 实际发声的长度, short 是否短促, par 写到音符上的参数 }
//   bs 弓法名  cp 触弦点（大于 1 靠近指板、柔和；小于 1 靠近琴码、明亮）  vb 揉弦深浅  sa 起音快慢  bt 咬弦的力气  hk 与前一个音同一弓向  dn 指定下弓/上弓
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, r2 = x => Math.round(x * 100) / 100;
const colour = (c, era, L) => ({ cp: r2(clamp(1 + .16 * c.warm + .22 * c.pale - .2 * c.bril - .06 * c.heavy, .75, 1.35)), vb: r2(clamp((1 + .3 * c.warm + .15 * c.lyr - .55 * c.pale - .1 * c.light) * era.vib, .2, 1.45)), sa: r2(clamp(1 + .45 * c.warm + .4 * c.pale - .3 * c.marc - .25 * c.bril, .55, 1.8)), bt: r2(clamp(.9 * c.marc + .5 * c.bril + .4 * c.heavy - .4 * c.warm - .5 * c.pale, -.6, 1.2)) });
const strong = a => a.accent || a['strong-accent'];
/** 附点节奏：长音是短音的三倍（或更多），两个音拉在同一弓里、中间停一下（勾弓），短音稍稍靠后 */
const dotted = n => { const x = n.nx; return x && !n.slurOut && !x.slurIn && x.dur > 0 && Math.abs(n.q + n.dur - x.q) < .02 && n.dur / x.dur > 2.6 && n.dur / x.dur < 7.5 && x.dur <= .5 && n.dur <= 3; };
export function style({ col: c, ioi, span, L, n, era, en, cls, bpm }) {
  const a = n.arts || {}, sp = a.staccatissimo || a.spiccato, st = a.staccato || c.stac && !n.slurOut && !n.slurIn && n.dur <= 1, ten = a.tenuto, acc = strong(a), P = colour(c, era, L), slurred = n.slurIn || n.slurOut, R = (bs, len, short, x = {}) => ({ len, short, par: { bs, ...P, ...x } });
  const pd = n.pv && dotted(n.pv);
  if ((st || sp) && slurred) return R('port', d => d * .74, false, { hk: n.slurIn ? 1 : undefined, sa: r2(P.sa * 1.1) });                    // 连线下的点：一弓里轻轻断开
  if (st || sp || a['detached-legato']) {
    if (ten || a['detached-legato']) return R('port', d => Math.min(.5, d * .78), false);
    if (ioi < .1) return R('saut', d => Math.max(.045, d * .55), true);                                                      // 极快：弓自己跳
    if (!acc && L < .76 && ioi < .45 || sp && L < .6) return R('spic', d => Math.min(sp ? .13 : .17, d * (sp ? .38 : .46)), true, { sa: r2(P.sa * .9) });                 // 离弦跳弓
    return R('mart', d => Math.min(sp ? .2 : .3, d * (sp ? .45 : .56)), true, { bt: r2(P.bt + .5) });                         // 弓在弦上，咬住再放
  }
  if (n.slurOut) return R('leg', d => d + .015, false, { sa: r2(P.sa * 1.05) });
  if (dotted(n)) return R('hook', d => d * (.8 - .08 * c.marc), false, n.slurIn ? {} : { bt: r2(P.bt + .15) });
  if (pd) return R('hook', d => d * .82, true, { hk: 1 });
  if (acc && ioi > .3 && L > .6) return R('mart', d => Math.max(d - .1, d * .84), false, { bt: r2(P.bt + .6), dn: n.pv && strong(n.pv.arts || {}) && ioi > .42 ? 1 : undefined });        // 连着的重音：每个都抬弓重下
  if (ioi < .135 && !n.slurIn) return L < .55 && c.lyr < .55 ? R('saut', d => d * .66, true) : R('det', d => d * .9, false);
  if (ten || c.lyr > .55 && c.marc < .4) return R('ten', d => d * .985, false);
  if (ioi < .5 && !n.slurIn && c.light > .3 && L < .72) return R('det', d => d * (1 - .3 * era.light - .1 * c.light), false, { sa: r2(P.sa * .9) });        // 古典风格的快速分弓：音和音之间透一点气
  if (c.marc > .5 && ioi < .8) return R('mart', d => Math.max(d - .1, d * .85), false, { bt: r2(P.bt + .25) });
  return R('det', d => Math.max(d - .07, d * .91), false);
}
/** 管乐和人声：舌头的轻重、音和音之间断多少 */
export function windStyle({ col: c, ioi, span, L, n, era, kind }) {
  const a = n.arts || {}, sp = a.staccatissimo || a.spiccato, st = a.staccato || c.stac && !n.slurOut && !n.slurIn && n.dur <= 1, ten = a.tenuto || a['detached-legato'], vox = /^(solo_|choir_)/.test(kind), P = colour(c, era, L); delete P.cp; P.bt = r2(clamp(P.bt, -.5, .9)); const R = (bs, len, short, x = {}) => ({ len, short, par: { bs, ...P, ...x } });
  if (vox) return R(st || sp ? 'stac' : 'sing', st || sp ? d => Math.min(.34, d * .62) : n.slurOut ? d => d + .015 : d => Math.max(d - .05, d * .94), !!(st || sp));
  if ((st || sp) && (n.slurIn || n.slurOut)) return R('port', d => d * .76, false);
  if (st || sp) return R('stac', d => ten ? d * .78 : Math.min(sp ? .15 : .26, d * (sp ? .42 : .52)), true, { bt: r2(P.bt + .15) });
  if (n.slurOut) return R('leg', d => d + .015, false);
  if (ten || c.lyr > .55) return R('ten', d => d * .975, false);
  if (c.light > .3 && ioi < .5) return R('tong', d => d * (1 - .24 * era.light - .1 * c.light), false);
  return R('tong', d => Math.max(d - .09, d * .88), false);
}
