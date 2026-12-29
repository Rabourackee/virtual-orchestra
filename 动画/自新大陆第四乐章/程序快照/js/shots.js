// 《自新大陆》第四乐章分镜：按小节号切镜头，哪个声部突出就拍谁；小数是小节里的位置（.25 是第二拍）
import * as T from 'three'; import { plan } from './finale.js';
export function shots(S, P) {
  const bt = {}; for (const b of P.beats) (bt[+b.num] ??= []).push(b.t); const bar = n => { const i = Math.floor(n), B = bt[i], f = (n - i) * 4, k = Math.min(3, Math.floor(f)), nx = B[k + 1] ?? bt[i + 1]?.[0] ?? B[k] + .6; return B[k] + (nx - B[k]) * (f - k); }, L = [], at = (s, i) => S.players.find(p => p.section === s && p.no === i);
  // 切镜头的提前量：给主角声部的镜头比入口早一点切到，看得见起弓和吸气；全景和指挥压着拍子切
  let pre = .06, lead = null; const add = (t, n, p0, l0, f0, p1 = p0, l1 = l0, f1 = f0) => L.push({ t: t - pre, n, p0, l0, f0, p1, l1, f1, lead });
  const G = (sec, fn) => (...a) => { pre = .28; lead = sec; fn(...a); pre = .06; lead = null; };
  /** 近景：a 相对演奏者正面的角度（正的是他左手边），d 距离，h 高度；数组表示从头到尾的变化 */
  const N = (t, s, i, { a = -.7, d = 1.8, h = 1.6, ly = 1.02, f = 40, lx = 0 } = {}) => { const p = at(s, i), q = p.pos, g = k => { const v = x => Array.isArray(x) ? x[k] : x, r = q.rot + v(a), y = q.y; return [[q.x + Math.sin(r) * v(d), y + v(h), q.z + Math.cos(r) * v(d)], [q.x + Math.sin(q.rot) * .15 + Math.cos(q.rot) * v(lx), y + v(ly), q.z + Math.cos(q.rot) * .15 - Math.sin(q.rot) * v(lx)], v(f)]; }; add(t, s + i, ...g(0), ...g(1)); L.at(-1).who = p; };
  const C = (t, o) => { const y = .2, v = (x, k) => Array.isArray(x) ? x[k] : x, g = k => { const r = Math.PI + v(o.a ?? .3, k), d = v(o.d ?? 3, k); return [[Math.sin(r) * d, y + v(o.h ?? 1.6, k), Math.cos(r) * d], [0, y + v(o.ly ?? 1.25, k), -.1], v(o.f ?? 38, k)]; }; add(t, '指挥', ...g(0), ...g(1)); };
  let nw = 0; const wide = t => [   // 三种全景轮着用：正面偏高、偏左推近、偏右推近
    () => add(t, '正面全景', [0, 5.6, 9.6], [0, 1.2, -6.6], 44, [0, 5.0, 7.6], [0, 1.2, -6.6], 44),
    () => add(t, '正面全景偏左', [-4.6, 4.6, 8.6], [.3, 1.2, -6.0], 44, [-3.4, 4.2, 7.0], [.3, 1.2, -6.0], 44),
    () => add(t, '正面全景偏右', [5.0, 4.4, 8.4], [-.4, 1.2, -6.0], 44, [3.8, 4.0, 6.8], [-.4, 1.2, -6.0], 44)][nw++ % 3]();
  const left = t => add(t, '左侧高处', [-11, 6.6, 9.5], [0, .8, -6.8], 40, [-8.2, 6.0, 9.8], [.3, .8, -6.8], 40);
  const right = t => add(t, '右侧高处', [11, 6.2, 8.5], [0, .8, -6.8], 40, [8.6, 5.6, 9], [-.3, .8, -6.8], 40);
  const top = t => add(t, '俯瞰', [0, 13.5, 3.2], [0, 0, -6.8], 50, [0, 11.2, 2.0], [0, 0, -7.0], 52);
  const back = (t, x = 1) => add(t, '从乐队后面看指挥', [x * 4.2, 4.6, -16.8], [0, .9, -3.5], 44, [x * 2.4, 4.2, -16.8], [0, 1.0, -3.5], 42);
  const shoulder = (t, x = 1) => add(t, '指挥身后', [x * 1.5, 2.6, 2.3], [-x * .8, 1.25, -6.5], 50, [x * 1.05, 2.45, 1.9], [-x * .8, 1.25, -6.5], 48);
  const v1 = t => add(t, '第一小提琴组', [-1.7, 2.2, 1.5], [-4.4, .95, -1.9], 46, [-1.0, 2.05, .8], [-4.3, .95, -2.2], 46);
  const v1r = t => add(t, '第一小提琴组近', [-1.5, 1.75, .5], [-4.6, 1.0, -1.5], 34, [-1.9, 1.7, .9], [-4.4, 1.0, -1.9], 34);
  const v2 = t => add(t, '第二小提琴组', [-.7, 2.5, -1.0], [-2.6, 1.0, -5.0], 50, [-.2, 2.35, -1.3], [-2.2, 1.0, -5.0], 48);
  const va = t => add(t, '中提琴组', [-.3, 2.5, -1.0], [2.0, 1.0, -4.8], 50, [.3, 2.35, -1.1], [2.2, 1.0, -4.9], 48);
  const ce = t => add(t, '大提琴组', [1.0, 2.1, .9], [4.6, .85, -2.2], 46, [1.7, 1.95, 1.2], [4.8, .85, -2.3], 46);
  const db = t => add(t, '低音提琴组', [5.0, 2.7, -.6], [8.8, 1.3, -4.2], 46, [5.6, 2.4, -.2], [9.0, 1.3, -4.0], 46);
  const ww = t => add(t, '木管组', [-2.2, 3.3, -5.0], [0, 1.25, -9.4], 46, [-.6, 3.0, -5.1], [.3, 1.25, -9.4], 46);
  const wr = t => add(t, '木管组右侧', [4.6, 3.1, -6.0], [.5, 1.3, -9.6], 42, [3.6, 2.9, -5.8], [.4, 1.3, -9.6], 42);
  const br = t => add(t, '小号和定音鼓', [2.6, 3.4, -8.6], [-.3, 1.7, -12.6], 46, [1.6, 3.2, -8.5], [-.3, 1.7, -12.6], 46);
  const ho = t => add(t, '圆号组', [-3.0, 2.6, -7.6], [-6.4, 1.6, -10.0], 40, [-3.7, 2.4, -7.7], [-6.4, 1.5, -10.0], 40);
  const ti = (t, a = .55) => N(t, 'timpani', 1, { a: [a, a * .7], d: [2.9, 2.5], h: [2.1, 1.95], ly: 1.05, f: 42 });
  // 手部特写：坐标是演奏者自己的（x 他的左边，y 高，z 前方）：看向哪里、机位、视角
  const VL = [[.22, 1.10, .38], [.40, 1.62, .92], 35], VR = [[-.06, 1.12, .40], [-.72, 1.38, 1.05], 34], CL = [[.12, 1.18, .30], [.72, 1.42, .95], 32], CR = [[-.12, .84, .40], [-.70, 1.18, 1.2], 38], BL = [[.22, 1.62, .27], [.95, 1.75, 1.05], 34], BR = [[-.05, 1.05, .45], [-1.2, 1.4, .95], 42], WW = [[0, .98, .30], [.78, 1.42, .78], 40], HO = [[.0, 1.05, .28], [.62, 1.35, .95], 36], FL = [[-.25, 1.12, .25], [-.45, 1.5, 1.05], 38], TP = [[0, 1.12, .33], [-.6, 1.5, .95], 38], FG = [[0, 1.0, .25], [.75, 1.35, 1.05], 42];
  const H = (t, sec, no, [l, c, f]) => { const p = at(sec, no), q = p.pos, W = v => [q.x + v[0] * Math.cos(q.rot) + v[2] * Math.sin(q.rot), q.y + v[1], q.z - v[0] * Math.sin(q.rot) + v[2] * Math.cos(q.rot)], n = c.map((x, j) => l[j] + (x - l[j]) * .88); pre = .28; lead = sec; add(t, sec + no + '手', W(c), W(l), f, W(n), W(l), f); pre = .06; lead = null; Object.assign(L.at(-1), { who: p, close: true }); };
  const OB = { a: [.72, .62], d: [1.28, 1.2], h: 1.6, ly: 1.05, f: 44 }, OBL = { a: [.2, .6], d: [2.0, 1.3], h: [2.15, 1.7], ly: [1.0, 1.06], f: [40, 42] }, CO = { a: [.75, .55], d: [2.2, 1.95], h: 1.5, ly: .95, f: 38 };
  const M = (t, s, i, o) => { pre = .28; lead = s; N(t, s, i, o); pre = .06; lead = null; };
  const V1 = G('violin1', v1), V1R = G('violin1', v1r), V2 = G('violin2', v2), VA = G('viola', va), CE = G('cello', ce), DB = G('double_bass', db), WD = G('flute', ww), WR = G('oboe', wr), BR_ = G('trumpet', br), HN = G('horn', ho), TI = G('timpani', ti);
  const tbo = t => add(t, '长号组', [5.7, 3.3, -7.9], [2.9, 1.55, -11.7], 40, [4.9, 3.0, -7.9], [3.0, 1.55, -11.7], 38), brs = t => add(t, '铜管全体', [3.4, 3.9, -6.6], [-.4, 1.6, -12], 50, [2.2, 3.7, -6.7], [-.6, 1.6, -12], 50), low = t => add(t, '大提琴和低音提琴', [2.2, 2.7, 1.9], [7.0, 1.0, -3.2], 48, [3.0, 2.5, 1.6], [7.1, 1.0, -3.3], 46);
  const hal = (t, x = 0) => add(t, '大厅远景', [x * 7, 5.6, 16], [0, 1.4, -6.8], 40, [x * 6, 4.9, 13.2], [0, 1.4, -6.8], 40), v1f = t => add(t, '第一小提琴组掠过', [-2.0, 1.9, -.2], [-5.6, 1.0, -1.6], 40, [-2.3, 1.9, -1.6], [-5.4, 1.0, -3.2], 40);
  const TB = G('trombone', tbo), BRS = G('trumpet', brs), LOW = G('cello', low), V1F = G('violin1', v1f), b = bar, S0 = b(1), K = plan(P.duration);
  const vn = (n, i = 1, a = -.7, d = 1.8) => M(b(n), 'violin1', i, { a: [a, a - .2 * Math.sign(a)], d: [d, d - .15] }), vs = (n, i = 1, a = -.7) => M(b(n), 'violin2', i, { a: [a, a + .15], d: [1.9, 1.7] }), vc = (n, i = 1, o = CO) => M(b(n), 'cello', i, o), fl = (n, a = -.6) => M(b(n), 'flute', 1, { a: [a, a * .75], d: [1.85, 1.65] }), cl = (n, a = .75) => M(b(n), 'clarinet', 1, { a: [a, a - .15], d: [1.9, 1.65] }), ob = n => M(b(n), 'oboe', 1, OB), fg = (n, a = -.6) => M(b(n), 'bassoon', 1, { a: [a, a * .75], d: [2.1, 1.9] }), hn = (n, i = 1, a = -.5) => M(b(n), 'horn', i, { a: [a, a - .15], d: [2.2, 1.95] }), tr = (n, i = 1, a = -.6) => M(b(n), 'trumpet', i, { a: [a, a * .75], d: [2.0, 1.8] }), tb = (n, i = 1, a = .75) => M(b(n), 'trombone', i, { a: [a, a * .8], d: [2.3, 2.05], h: 1.7, f: 44 }), cd = (n, a0 = .3, a1 = .1, d = 2.8) => C(b(n), { a: [a0, a1], d: [d, d - .35] }), h = (n, s, i, o) => H(b(n), s, i, o);
  // —— 开场：全团大全景，指挥起拍，低音弦乐两个音两个音地逼近 ——
  const pin = () => L.at(-1).keep = 1;
  add(-S.PRE, '开场大全景', [0, 7.2, 18.5], [0, 1.2, -6.5], 42, [0, 3.6, 12.6], [0, 1.3, -6.8], 40); L.at(-1).ease = 1;
  C(S0 - 1.75, { a: [-.42, -.3], d: [2.9, 2.45], h: 1.65 }); LOW(b(2)); vc(3); vn(4); VA(b(5)); V1F(b(6)); cd(7, .35, .15); BRS(b(8)); left(b(9));
  // —— 小号和圆号吹出主题 ——
  BRS(b(10)); tr(12); pin(); wide(b(14)); HN(b(16)); pin(); h(17, 'violin1', 1, VR); tr(18, 2, .6); TI(b(20)); right(b(21.5)); TB(b(23)); pin(); tr(24.4, 1, -.45); V1(b(25.3));
  V1F(b(26)); vc(27.5); cd(29, .5, .3); V1R(b(30)); LOW(b(32)); wide(b(33)); WD(b(34)); V2(b(36)); h(37, 'viola', 1, VR); fl(38); back(b(39), 1); vn(40, 3); ob(41); left(b(42));
    // —— 三连音奔跑 ——
  V1(b(44)); h(45.5, 'violin1', 1, VL); V2(b(47)); vn(48.5, 5, -.8); WD(b(50)); fl(51.5); WR(b(52.5)); V1F(b(54)); h(55.5, 'violin2', 1, VR); cd(57, -.3, -.5); wide(b(58)); vn(60, 1, -.9); V1R(b(61.5));
  M(b(62.5), 'violin2', 1, { a: [-.5, -.7], d: [1.7, 1.55] }); pin(); add(b(63.6), '钹', [-.9, 3.0, -10.6], [-2.0, 2.05, -13.5], 34, [-1.15, 2.9, -11.0], [-2.0, 2.1, -13.5], 32); L.at(-1).close = true; vc(65.35); shoulder(b(66.3), -1);
  // —— 单簧管的第二主题，大提琴应答 ——
  cl(67); pin(); h(69, 'clarinet', 1, WW); CE(b(70.62)); cl(72, .5); vc(74.62, 1, { a: [-.75, -.6], d: [2.1, 1.9], h: 1.5, ly: .95, f: 38 }); cl(76, .85); vc(78, 2); fl(79); cl(80, .6); WD(b(81)); h(82.1, 'cello', 1, CL);
  LOW(b(84)); vn(85, 1, -.6); hn(86.05); V1(b(87)); cd(88.5, .2, .45); V1F(b(89.5)); fl(91); wide(b(92)); vn(93.5, 1, -.8); h(95, 'violin1', 1, VR); BRS(b(96)); V1R(b(97)); LOW(b(98.5)); left(b(99.5)); V1(b(100)); WR(b(101)); h(102, 'violin2', 1, VL); fl(103, -.45); cd(104, .4, .15); TI(b(105), -.6);
  // —— 欢腾的下行音型在声部间传来传去 ——
  vn(106); V1R(b(107)); V2(b(108)); right(b(109)); WD(b(110)); fg(111); h(112, 'cello', 1, CR); pin(); WR(b(113)); V1(b(114)); vc(115.5); vn(117, 3, -.8); fg(118); V1F(b(119.5)); fg(121, -.4);
  M(b(122.6), 'viola', 1, { a: [.7, .5], d: [1.9, 1.7] }); pin(); M(b(124.6), 'cello', 1, CO); h(126, 'double_bass', 1, BR); DB(b(127)); wide(b(127.8));
  WR(b(129)); ob(130.2); HN(b(132)); hn(133.5, 2, .5); pin(); V1(b(135)); shoulder(b(136)); fl(137.5); HN(b(140)); hn(141.5); cd(143, .5, .3);
  // —— 展开部：圆号一声长音，小提琴三连音 ——
  hn(144); vn(145.05); h(146, 'viola', 1, VR); V1R(b(147.05)); hn(148, 3, .5); fg(149); LOW(b(150)); vn(151.05, 5, -.8); left(b(152)); CE(b(153)); VA(b(154)); h(155, 'viola', 1, VL);
  fl(156); cl(157.1); WD(b(158)); M(b(159.5), 'viola', 1, { a: [.6, .45], d: [1.9, 1.7] }); cl(161, .6); fl(162.1); VA(b(163.5)); cl(164.5); shoulder(b(165.8), -1); WR(b(166.8)); TI(b(167.4)); ob(168.4); fl(169.5); cl(171);
  V1(b(172)); V2(b(174)); cd(175, .2, -.1); BRS(b(176)); TB(b(177)); h(178, 'violin1', 1, VL); V1F(b(179)); WD(b(180)); wide(b(181)); tb(182); pin(); TI(b(183), .6);
  cl(184); hn(185.05); fl(186); V1(b(187)); hn(188); vn(189, 1, -.6);
  LOW(b(190)); vn(191.2, 1, -.8); fg(192); V1R(b(193.2)); cd(194, .35, .1); h(195.2, 'violin2', 1, VR); TB(b(196)); back(b(197), -1);
  BRS(b(198)); tr(199, 1, -.5); left(b(200)); h(201, 'violin1', 1, VR); HN(b(202)); V1(b(203)); V2(b(204)); V1F(b(205)); vn(206, 1, -.7); cd(207, .1, .3, 2.6);
  // —— 长号吹出主题 ——
  TB(b(208)); wide(b(209)); tb(210, 1, .8); pin(); TI(b(211.05), -.6); pin(); tb(212, 2, .65); hal(b(213)); pin();
  // —— 慢下来 ——
  ob(214); hn(215); M(b(216.3), 'viola', 1, { a: [.7, .5], d: [2.0, 1.75] }); cd(217.3, .45, .3); cl(218.05); CE(b(219)); V1(b(220)); vn(221.5, 1, -.6); LOW(b(222.8)); V1R(b(224)); DB(b(225.2)); hal(b(226.2), -1);
  vn(227); fg(228.05, -.5); pin(); vn(228.8, 1, -.85); fl(229.4); WR(b(230.2)); vc(231.05); h(232, 'cello', 1, CL); vc(233.05, 1, { a: [.45, .65], d: [2.0, 1.8], h: 1.5, ly: .95, f: 38 }); fl(233.8); WD(b(234.4)); CE(b(235.2)); cl(236); M(b(237.1), 'oboe', 1, OB); vc(238.4); cl(239.2, .55); h(240, 'clarinet', 1, WW); fl(241.1, -.5); shoulder(b(242));
  V1(b(243.05)); cd(244.2, .3, .5); vn(245.2); LOW(b(246)); V1F(b(247)); wide(b(248)); fl(249); V1R(b(249.8));
  vc(251); WD(b(252)); TI(b(253)); VA(b(253.8)); h(254.6, 'cello', 1, CR); cl(255.4); fl(256.4); M(b(257.3), 'viola', 1, { a: [.65, .5], d: [1.9, 1.7] }); CE(b(258.3));
  vn(259); fg(260.05); pin(); h(261, 'violin1', 1, VL); fg(262.05, -.4); WD(b(263)); V1(b(264)); fg(265, -.7); hal(b(266), 1);
  hn(267.05); hn(268.4, 1, .5); pin(); h(269, 'horn', 1, HO); cl(270.05); HN(b(271.05)); shoulder(b(272.2), -1); hn(273.1, 2, .5); TI(b(274.1));
  // —— 全曲主题会合 ——
  LOW(b(275)); right(b(276)); cd(277, .25, 0, 2.6); vc(278); TB(b(279)); BRS(b(280)); V1(b(281)); WD(b(282)); h(283, 'violin1', 1, VR); V1F(b(284)); fl(285, -.5); V2(b(286)); wide(b(287)); vn(288);
  tb(289, 1, .75); pin(); TB(b(290)); pin(); V1R(b(291)); h(292, 'violin1', 1, VL); BRS(b(293)); cd(294, -.35, -.15, 2.6); V1(b(295)); tr(296); V2(b(297)); LOW(b(298)); left(b(299)); h(300, 'violin2', 1, VR); V1F(b(301)); cd(302, .35, .1); BRS(b(303)); wide(b(304));
  V1(b(305)); vc(306.5); vn(308, 1, -.8); V2(b(309.5)); CE(b(311)); shoulder(b(312));
  cl(313.05); pin(); cl(314.6, .55); vn(316, 1, -.6); vs(317.1); cl(318.2, .55); vc(319.3); hn(321.05); HN(b(323)); V1(b(325)); cd(326, .2, .4, 2.6);
  V1F(b(327)); LOW(b(328)); wide(b(329)); h(330, 'violin1', 1, VR); BRS(b(331)); TB(b(333)); V1(b(334.5)); tr(336); left(b(337.5)); LOW(b(339)); V1R(b(340)); WR(b(341)); cd(342, .3, 0, 2.6); TI(b(343), -.6);
  wide(b(344)); BRS(b(345)); V1(b(346)); cd(347, .4, .2, 2.7); add(b(348), '结尾全景', [0, 3.0, 9.6], [0, 1.3, -7], 42, [0, 4.0, 13.4], [0, 1.6, -7], 40);
  // —— 最后的和弦渐渐消失，指挥慢慢放下手，掌声响起，谢幕 ——
  add(b(348) + 5.6, '收音', [-2.1, 2.05, -3.5], [0, 1.45, .3], 34, [-1.7, 2.0, -3.0], [0, 1.45, .3], 32); add(K.clap - .1, '观众开始鼓掌', [1.4, 3.1, -3.4], [0, .3, 12], 48, [.9, 3.3, -2.4], [0, .3, 12], 48);
  add(K.turn - .25, '指挥转身鞠躬', [-1.7, 1.9, 5.4], [0, 1.25, -.3], 34, [-1.2, 1.8, 4.6], [0, 1.2, -.3], 34); add(K.bow + 2.9, '观众近景', [-5.0, .95, 3.9], [-3.0, -.1, 7.4], 36, [-4.3, 1.0, 3.9], [-2.4, -.1, 7.4], 36); add(K.cue - 1.3, '乐团起立', [0, 4.6, 9.4], [0, 1.3, -6.2], 44, [0, 4.1, 7.8], [0, 1.4, -6.2], 44);
  add(K.back - .2, '指挥再次鞠躬', [2.0, 1.9, 5.2], [0, 1.25, -1.2], 40, [1.4, 1.8, 4.6], [0, 1.25, -1.2], 40); add(K.bow2 + 3.1, '台上看全场', [3.6, 4.3, -13.0], [-.6, 1.6, 8], 50, [2.4, 4.6, -12.6], [-.4, 1.7, 8], 50); add(K.bow2 + 6.6, '全场鼓掌', [0, 4.2, 15.5], [0, 1.6, -7], 46, [0, 8.0, 27], [0, 1.6, -7], 46); L.at(-1).ease = 1;
  L.sort((a, b) => a.t - b.t);
  // 初稿写得偏密。把太短的镜头并进相邻的镜头：并完以后主角仍然在出声的优先，相邻两个镜头不重样，留住钹、开场和谢幕
  const NM0 = { flute: ['flute', 'oboe', 'clarinet', 'bassoon'], oboe: ['oboe', 'flute', 'clarinet', 'bassoon'], trumpet: ['trumpet', 'trombone', 'horn'], cello: ['cello', 'double_bass'] }, EV = new Map, evs = s => { const k = s.who ? s.who.section + s.who.no : s.lead; if (!EV.has(k)) EV.set(k, S.players.filter(p => p.ev && (s.who ? p === s.who : (NM0[s.lead] || [s.lead]).includes(p.section))).flatMap(p => p.ev.map(e => [e.t, e.e])).sort((x, y) => x[0] - y[0])); return EV.get(k); };
  const quiet = (s, e) => { if (!s.lead) return (e - s.t) * .22; let z = s.t, q = 0, m = 0; for (const [x, y] of evs(s)) { if (y <= z) continue; if (x >= e) break; const g = Math.max(0, x - z); q += g; m = Math.max(m, g); z = Math.max(z, y); } const g = Math.max(0, e - z); q += g; m = Math.max(m, g); return q + (m > 1.4 ? (m - 1.4) * 2 : 0); }, fam = s => s.n.replace(/\d*手?$/, ''), end = i => L[i + 1]?.t ?? DUR, DUR = K.end;
  const cost = (s, e, p, n) => { const d = e - s.t; return quiet(s, e) + (d > 5.5 ? (d - 5.5) * 1.2 : 0) + (p && fam(p) === fam(s) ? 1.1 : 0) + (n && fam(n) === fam(s) ? 1.1 : 0) - (s.lead ? 0 : .25); }, keep = s => s.t < S0 + 1 || s.t > b(348) - .5 || s.n === '钹' || s.keep;
  for (;;) { let best = null; for (let i = 1; i < L.length - 1; i++) { const d = end(i) - L[i].t, bad = L[i].lead && quiet(L[i], end(i)) > d * .6; if (keep(L[i]) || L[i - 1].n === '钹') continue; const sh = Math.min(d, L[i].t - L[i - 1].t); if (sh >= 2.35 && !bad) continue; const c = cost(L[i - 1], end(i), L[i - 2], L[i + 1]) - cost(L[i], end(i), L[i - 1], L[i + 1]) - cost(L[i - 1], L[i].t, L[i - 2], L[i]) - (2.6 - sh) * .9 - (bad ? 2 : 0) + (end(i) - L[i - 1].t > 7.2 ? 50 : 0); if (!best || c < best.c) best = { c, i }; } if (!best || best.c > 20) break; L.splice(best.i, 1); }
  // 自查：机位离人太近，或者主角被别人挡住
  L.warn = []; const NM = { flute: ['flute', 'oboe', 'clarinet', 'bassoon'], oboe: ['oboe', 'flute', 'clarinet', 'bassoon'], trumpet: ['trumpet', 'timpani'] };
  L.forEach((s, i) => { const e = L[i + 1]?.t ?? P.duration + 34; if (e - s.t < 1) L.warn.push(`${i} ${s.n} 太短 ${(e - s.t).toFixed(2)}`); if (!s.lead) return; const q = S.players.filter(p => (s.who ? p === s.who : (NM[s.lead] || [s.lead]).includes(p.section)) && p.ev), ev = q.flatMap(p => p.ev).filter(x => x.e > s.t && x.t < e).sort((a, b) => a.t - b.t); let on = 0, z = s.t; for (const x of ev) { on += Math.max(0, Math.min(x.e, e) - Math.max(x.t, z)); z = Math.max(z, Math.min(x.e, e)); } const first = ev.length ? Math.max(0, ev[0].t - s.t) : 99; s.busy = ev.length; s.on = on / (e - s.t); if (first > .7 || s.on < .4) L.warn.push(`${i} ${s.t.toFixed(1)} ${s.n} 主角出声 ${(s.on * 100).toFixed(0)}% 切到后 ${first.toFixed(2)} 秒才开始`); }); const v = a => new T.Vector3(...a); L.forEach((s, i) => { for (const [p, l] of [[s.p0, s.l0], [s.p1, s.l1]]) for (const m of S.players) { const y = m.pos.y, top = y + (m.stand ? 1.8 : 1.4), c = v(p), z = new T.Line3(new T.Vector3(m.pos.x, y, m.pos.z), new T.Vector3(m.pos.x, top, m.pos.z)).closestPointToPoint(c, true, new T.Vector3()).distanceTo(c); if (z < .75) L.warn.push(`${i} ${s.n} 离 ${m.section}${m.no} ${z.toFixed(2)}`); if (s.who && m !== s.who) { const e = v([s.who.pos.x, s.who.pos.y + 1.2, s.who.pos.z]).sub(c), h = v([m.pos.x, Math.min(top - .1, y + 1.2), m.pos.z]), u = Math.max(0, Math.min(.92, h.clone().sub(c).dot(e) / e.lengthSq())), q = c.clone().addScaledVector(e, u).distanceTo(h); if (q < .24) L.warn.push(`${i} ${s.n} 被 ${m.section}${m.no} 挡 ${q.toFixed(2)}`); } } });
  return L;
}
