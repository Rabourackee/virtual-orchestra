import re
f='程序快照/js/shots.js'; s=open('shots_旧2.js',encoding='utf8').read()
s=s.replace("const add = (t, n, p0, l0, f0, p1 = p0, l1 = l0, f1 = f0) => L.push({ t: Math.max(0, t - .06), n, p0, l0, f0, p1, l1, f1 });",
"""// 切镜头的提前量：给主角声部的镜头比入口早一点切到，看得见起弓和吸气；全景和指挥压着拍子切
  let pre = .06, lead = null; const add = (t, n, p0, l0, f0, p1 = p0, l1 = l0, f1 = f0) => L.push({ t: t - pre, n, p0, l0, f0, p1, l1, f1, lead });
  const G = (sec, fn) => (...a) => { pre = .28; lead = sec; fn(...a); pre = .06; lead = null; };""")
i=s.index("  let k = 1;"); j=s.index("  // 自查：")
plan=r"""
  // 手部特写：坐标是演奏者自己的（x 他的左边，y 高，z 前方）：看向哪里、机位、视角
  const VL = [[.22, 1.10, .38], [.40, 1.62, .92], 35], VR = [[-.06, 1.12, .40], [-.72, 1.38, 1.05], 34], CL = [[.12, 1.18, .30], [.72, 1.42, .95], 32], CR = [[-.12, .84, .40], [-.70, 1.18, 1.2], 38], BL = [[.22, 1.62, .27], [.95, 1.75, 1.05], 34], BR = [[-.05, 1.05, .45], [-1.2, 1.4, .95], 42], WW = [[0, .98, .30], [.78, 1.42, .78], 40], HO = [[.0, 1.05, .28], [.62, 1.35, .95], 36], FL = [[-.25, 1.12, .25], [-.45, 1.5, 1.05], 38], TP = [[0, 1.12, .33], [-.6, 1.5, .95], 38], FG = [[0, 1.0, .25], [.75, 1.35, 1.05], 42];
  const H = (t, sec, no, [l, c, f]) => { const p = at(sec, no), q = p.pos, W = v => [q.x + v[0] * Math.cos(q.rot) + v[2] * Math.sin(q.rot), q.y + v[1], q.z - v[0] * Math.sin(q.rot) + v[2] * Math.cos(q.rot)], n = c.map((x, j) => l[j] + (x - l[j]) * .88); pre = .28; lead = sec; add(t, sec + no + '手', W(c), W(l), f, W(n), W(l), f); pre = .06; lead = null; Object.assign(L.at(-1), { who: p, close: true }); };
  const M = (t, s, i, o) => { pre = .28; lead = s; N(t, s, i, o); pre = .06; lead = null; };
  const V1 = G('violin1', v1), V1R = G('violin1', v1r), V2 = G('violin2', v2), VA = G('viola', va), CE = G('cello', ce), DB = G('double_bass', db), WD = G('flute', ww), WR = G('oboe', wr), BR_ = G('trumpet', br), HN = G('horn', ho), TI = G('timpani', ti);
  let k = 1; const b = n => bar(n, k), S0 = b(1);
  // —— 开场：大厅全景慢慢推近，指挥抬手起拍，弦乐齐奏动机 ——
  add(-S.PRE, '开场大全景', [0, 7.2, 18.5], [0, 1.2, -6.5], 42, [0, 3.6, 12.6], [0, 1.3, -6.8], 40); L.at(-1).ease = 1;
  C(S0 - 1.75, { a: [-.42, -.3], d: [2.9, 2.45], h: 1.65 }); shoulder(b(3));
  const pan = t => { pre = .28; lead = 'violin2'; add(t, '第二小提琴摇到中提琴', [-.8, 2.45, -.9], [-2.8, 1.0, -5.0], 44, [.2, 2.3, -.9], [2.2, 1.0, -4.8], 44); pre = .06; lead = null; };   // 动机在声部之间传递，镜头跟着摇
  pan(b(6)); M(b(14), 'violin1', 1, { a: [-.95, -.75], d: [1.9, 1.7] }); BR_(b(18)); wide(b(21));
  H(b(25), 'violin1', 1, VR); VA(b(33)); C(b(38), { a: [.55, .35], d: [2.9, 2.5] }); left(b(44)); TI(b(52)); wide(b(55));
  HN(b(59)); M(b(63), 'violin1', 1, { a: [-.6, -.9], d: 1.75 }); M(b(67), 'clarinet', 1, { a: [.8, .65], d: [1.9, 1.7] }); M(b(71), 'flute', 1, { a: [-.6, -.45], d: [1.8, 1.65] }); H(b(75), 'violin1', 1, VL); M(b(83), 'cello', 1, { a: [-.95, -.75], d: [2.0, 1.8] }); C(b(88), { a: [.2, .4], d: [2.7, 2.4] }); wide(b(94));
  V1(b(100)); CE(b(105)); WD(b(110)); right(b(117));
  // —— 呈示部反复：同样的音乐换一批人、换角度 ——
  k = 2; V1R(b(1)); M(b(6), 'violin2', 1, { a: [-.75, -.6], d: [1.9, 1.7] }); H(b(13), 'violin1', 1, VL); left(b(19));
  V1(b(25)); M(b(29), 'violin1', 5, { a: [-.75, -.95], d: 1.75 }); V2(b(33)); DB(b(38)); C(b(41), { a: [.5, .2], d: [2.9, 2.4] }); wide(b(44)); top(b(51));
  M(b(59), 'horn', 1, { a: [-.5, -.7], d: [2.2, 1.9] }); V1(b(63)); H(b(67), 'clarinet', 1, WW); H(b(71), 'flute', 1, FL); M(b(75), 'violin1', 3, { a: [-.9, -.7], d: 1.7 }); H(b(82), 'violin2', 1, VR); VA(b(88)); right(b(94));
  C(b(101), { a: [.2, .45], d: [2.8, 2.4] }); V2(b(105)); WR(b(110)); back(b(117), -1);
  // —— 展开部 ——
  k = 1; HN(b(125) - .8); shoulder(b(126)); M(b(129.5), 'clarinet', 1, { a: [.7, .55], d: 1.8 }); VA(b(132)); M(b(137), 'violin1', 1, { a: [-.8, -.55], d: 1.75 }); CE(b(143)); C(b(149), { a: [-.3, -.5], d: [2.8, 2.5] }); M(b(153), 'oboe', 1, { a: [.7, .55], d: [2.1, 1.9] }); wide(b(158)); M(b(164), 'cello', 2, { a: [-.9, -.7], d: 1.95 }); TI(b(168), -.6); left(b(171));
  V1R(b(179)); H(b(182), 'cello', 1, CR); V2(b(188)); DB(b(191));
  WD(b(195)); shoulder(b(198), -1); WR(b(204)); M(b(208), 'flute', 1, { a: [-.5, -.7], d: [1.9, 1.7] }); CE(b(212)); H(b(215), 'clarinet', 1, WW); M(b(218), 'violin1', 1, { a: [-.7, -.9], d: 1.75 }); C(b(222), { a: [.6, .4], d: [2.8, 2.5] }); wide(b(228)); M(b(233), 'oboe', 1, { a: [.7, .5], d: 1.8 }); V1R(b(241)); wide(b(248)); TI(b(251));
  // —— 再现部 ——
  M(b(253), 'violin2', 1, { a: [-.7, -.5], d: 1.75 }); M(b(258), 'oboe', 1, { a: [.7, .55], d: [2.1, 1.9] }); V1(b(261)); wide(b(264.3)); M(b(268), 'oboe', 1, { a: [.75, .5], d: [2.1, 1.55], ly: [1.05, 1.12] }); H(b(268) + 5.6, 'oboe', 1, WW);
  V2(b(269) + .28); shoulder(b(273)); M(b(277), 'bassoon', 1, { a: [-.65, -.5], d: [2.1, 1.9] }); C(b(282), { a: [-.5, -.3], d: [2.8, 2.4] }); right(b(288)); TI(b(296), -.6); wide(b(299));
  M(b(303), 'bassoon', 1, { a: [-.5, -.7], d: [2.1, 1.9] }); M(b(307), 'violin1', 1, { a: [-.6, -.9], d: 1.75 }); M(b(311), 'flute', 1, { a: [-.6, -.45], d: 1.8 }); V1R(b(315)); WR(b(319)); H(b(323), 'violin1', 1, VR); V2(b(330)); VA(b(334)); C(b(341), { a: [.2, .45], d: [2.8, 2.4] }); wide(b(346));
  V1(b(350)); V2(b(355)); H(b(359), 'double_bass', 1, BR); WD(b(362)); top(b(369));
  // —— 尾声 ——
  TI(b(374)); M(b(377), 'trumpet', 1, { a: [-.65, -.5], d: [2.0, 1.8] }); left(b(382)); HN(b(387)); wide(b(390)); BR_(b(395));
  CE(b(398)); V1R(b(402)); VA(b(406)); M(b(411), 'flute', 1, { a: [-.5, -.7], d: [1.9, 1.7] }); right(b(415)); H(b(419), 'cello', 1, CL); V1(b(423)); TI(b(427)); wide(b(431)); H(b(436), 'viola', 1, VR);
  // 木管组和弦乐组两小节一换，镜头跟着对答
  WD(b(440)); V1(b(442)); WR(b(444)); CE(b(446)); M(b(448), 'flute', 1, { a: [-.6, -.45], d: 1.8 }); V2(b(450)); WD(b(452)); left(b(456));
  M(b(461), 'cello', 1, { a: [-.95, -.75], d: [2.0, 1.8] }); right(b(466)); M(b(470), 'oboe', 1, { a: [.75, .5], d: [2.0, 1.7] }); C(b(475), { a: [.35, .15], d: [2.7, 2.3] }); wide(b(478)); TI(b(481));
  M(b(483), 'violin1', 1, { a: [-.7, -.85], d: 1.75 }); M(b(486), 'oboe', 1, { a: [.7, .55], d: [2.0, 1.8] }); BR_(b(491)); C(b(496), { a: [.35, .15], d: [2.7, 2.3] }); add(b(500), '结尾全景', [0, 2.6, 11], [0, 1.4, -7], 40, [0, 3.8, 16.5], [0, 1.9, -7], 40);
  L.sort((a, b) => a.t - b.t);
"""
s=s[:i]+plan.lstrip('\n')+s[j:]
s=s.replace("const bar = (n, k = 1) => bt[n][k - 1]","const bar = (n, k = 1) => { const i = Math.floor(n), t = bt[i][Math.min(k, bt[i].length) - 1]; return n === i ? t : t + (n - i) * .56; }")
s=s.replace("L.warn = [];","""L.warn = []; const NM = { flute: ['flute', 'oboe', 'clarinet', 'bassoon'], oboe: ['oboe', 'flute', 'clarinet', 'bassoon'], trumpet: ['trumpet', 'timpani'] };
  L.forEach((s, i) => { const e = L[i + 1]?.t ?? P.duration + 1; if (e - s.t < 1) L.warn.push(`${i} ${s.n} 太短 ${(e - s.t).toFixed(2)}`); if (!s.lead) return; const q = S.players.filter(p => (s.who ? p === s.who : (NM[s.lead] || [s.lead]).includes(p.section)) && p.ev), ev = q.flatMap(p => p.ev).filter(x => x.e > s.t && x.t < e).sort((a, b) => a.t - b.t); let on = 0, z = s.t; for (const x of ev) { on += Math.max(0, Math.min(x.e, e) - Math.max(x.t, z)); z = Math.max(z, Math.min(x.e, e)); } const first = ev.length ? Math.max(0, ev[0].t - s.t) : 99; s.busy = ev.length; s.on = on / (e - s.t); if (first > .7 || s.on < .4) L.warn.push(`${i} ${s.t.toFixed(1)} ${s.n} 主角出声 ${(s.on * 100).toFixed(0)}% 切到后 ${first.toFixed(2)} 秒才开始`); });""")
open(f,'w',encoding='utf8').write(s)
f='程序快照/js/render.js'; r=open(f,encoding='utf8').read()
if 'PRE' not in r:
  r=r.replace("const L = shots(S, P)","const PRE = S.PRE = 5; const L = shots(S, P)")   # 开场多留 5 秒大全景
  r=r.replace("act(Math.max(0, t - 3), 1); for (let k = 90; k > 0; k--) if (t - k / 30 >= 0)","act(Math.max(-PRE - 3, t - 3), 1); for (let k = 90; k > 0; k--)")
  r=r.replace("act(Math.max(0, t - 1.5), 1); for (let k = 30; k > 0; k--) act(Math.max(0, t - k / 20), 1 / 20)","act(t - 1.5, 1); for (let k = 30; k > 0; k--) act(t - k / 20, 1 / 20)")
  r=r.replace("warm(f / FPS); out","warm(f / FPS - PRE); out").replace("await draw(i / FPS, 1 / FPS)","await draw(i / FPS - PRE, 1 / FPS)")
  r=r.replace("dur: P.duration, players","dur: P.duration, pre: PRE, players")
  open(f,'w',encoding='utf8').write(r)
m=open('渲染.mjs',encoding='utf8').read()
if 'I.pre' not in m:
  m=m.replace("Math.min(+b, I.dur + 2) * FPS","Math.min(+b, I.dur + 2 + I.pre) * FPS"); open('渲染.mjs','w',encoding='utf8').write(m)

import re
s=open(f:='程序快照/js/shots.js',encoding='utf8').read()
a=s.index("  const wide = t =>"); b=s.index("  const left = t =>")
s=s[:a]+"""  let nw = 0; const wide = t => [   // 三种全景轮着用：正面偏高、偏左推近、偏右推近
    () => add(t, '正面全景', [0, 5.6, 9.6], [0, 1.2, -6.6], 44, [0, 5.0, 7.6], [0, 1.2, -6.6], 44),
    () => add(t, '正面全景偏左', [-4.6, 4.6, 8.6], [.3, 1.2, -6.0], 44, [-3.4, 4.2, 7.0], [.3, 1.2, -6.0], 44),
    () => add(t, '正面全景偏右', [5.0, 4.4, 8.4], [-.4, 1.2, -6.0], 44, [3.8, 4.0, 6.8], [-.4, 1.2, -6.0], 44)][nw++ % 3]();
"""+s[b:]
a=s.index("  const v1r = t =>"); b=s.index("  const v2 = t =>")
s=s[:a]+"  const v1r = t => add(t, '第一小提琴组近', [-1.5, 1.75, .5], [-4.6, 1.0, -1.5], 34, [-1.9, 1.7, .9], [-4.4, 1.0, -1.9], 34);\n"+s[b:]
s=re.sub(r"'oboe', 1, \{ a: \[[^\]]*\], d: (\[[^\]]*\]|[\d.]+)(, ly: \[[^\]]*\])? \}", lambda m:"'oboe', 1, OB%s"%('L' if m[2] else ''), s)
s=re.sub(r"'cello', 1, \{ a: \[[^\]]*\], d: (\[[^\]]*\]|[\d.]+) \}","'cello', 1, CO",s)
s=s.replace("  const M = (t","  const OB = { a: [.72, .62], d: [1.28, 1.2], h: 1.6, ly: 1.05, f: 44 }, OBL = { a: [.2, .6], d: [2.0, 1.3], h: [2.15, 1.7], ly: [1.0, 1.06], f: [40, 42] }, CO = { a: [.75, .55], d: [2.2, 1.95], h: 1.5, ly: .95, f: 38 };\n  const M = (t",1)
open(f,'w',encoding='utf8').write(s)
