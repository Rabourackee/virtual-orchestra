# 给 Claude 的说明

用法、结构和依据在 `说明.md`，数值的来由在 `处理方法.md`，先看这两份。这里只写容易出错的地方。

## 网站也在用这个仓库

- 作者的网站把 `app` 和 `scores` 原样放到 yuhanwang.net/play/virtual-orchestra/，没有构建步骤。网站取的是 `main`，重新部署时才更新，部署由网站的仓库（`Rabourackee/Personal_Website`）负责。
- 放在子目录里，所以路径都用相对路径：`scores/…`、`api/scores`，不要写成 `/scores/…`。
- 网站上没有 `server.mjs`，曲库列表是部署时生成的。新功能不要依赖本机服务器。
- 网站不带 `app/lib/addons` 里的 `libs`、`postprocessing`、`shaders`，也不带 `inst.html`、`pose.html`、`render.html`、`view.html` 和 `js/render.js`。要用到其中的文件，先改网站的 `apps.json`，或者像 `app/lib/meshopt_simplifier.module.js` 那样放到 `app/lib`。

## 界面文字

- 网站上是英文，自己电脑上是中文；网址加 `?lang=en` 或 `?lang=zh` 可以指定。
- 代码里照常写中文，再到 `app/js/lang.js` 补英文，然后跑 `node --test tests/lang.test.mjs`。
- 不要拿页面上显示的文字做判断，它可能已经换成英文；用 `dataset` 或变量。

## 改动时

- 每一帧都会跑的代码（`app/js/stage`）里少建新对象，手指反解一帧要做几千次。改 `body.js` 的算式时，拿同一段乐谱新旧各算一遍，逐个数比对。
- 这些代码里取骨头用写好的名字（`body.js` 开头的 `HAND[c]`、`FOOT[c]` 等），不要现拼 `'hand_' + c`：拼出来的每次都是新字符串，浏览器优化好的代码会一再作废重编。拿不准时用 `--js-flags=--trace-deopt` 看。
- 动画的时间用 `E.clock()`，不要直接用 `ctx.currentTime`：它约 21 毫秒才跳一次，四帧里有一帧会停住。
- 入场的姿势每人每秒精算 30 次，中间的帧按比例取（`troupe.js` 的 `walk`、`pose.worker.js` 的 `between`）。改走路后要逐帧看关节位置，一帧里突然跳几厘米，看起来就是卡。
- 排入场路线的地图只有地面高低，看不出墙；墙和门洞由 `entrance.js` 的 `walls` 加上。改门或加墙后跑 `tests/entrance_*.test.mjs`，它会查每个人是不是从自己那扇开着的门进来。
- 走动时的声源和耳朵参数必须是 `k-rate`（`walk.js` 的 `block`）。默认的逐采样计算会占满音频线程，电脑一热就没声。电脑发热后速度可能只剩三分之一，查声音问题时要在有负担的情况下试。
- 开演后才第一次画的东西会卡一下（编译着色器、上传贴图）。新加的东西要让 `S.ready()` 在加载页面后面先画一遍。
- 显卡的时间大半花在大厅背景的像素上。先画一遍深度、按远近排绘制次序都试过，没有变快。
- `players.js`、`play.js`、`perc.js`、`body.js`、`geo.js` 和乐器文件也在 `pose.worker.js` 里跑：不能碰 `document`、`window`，`three` 要从 `../../lib/three.core.js` 引入（线程里没有 importmap）。钢琴、钢片琴、管风琴、羽管键琴的乐手留在主线程，因为琴键是单独的网格。
- 压在画面上的面板不要用 `backdrop-filter`：画面每帧都在变，毛玻璃每帧要多花约 10 毫秒。
- 笔记本连续满载会发热降频，所以看总耗电，不只看主线程：活挪到后台线程也一样发热。平时听不见、看不见的东西要停掉，不要只调成零。
- 走路的落脚点由 `terrain.js` 的 `land` 挑，只落在能一路走到乐团的过道上；改座位或地面后跑 `tests/walk.test.mjs`。
- 加载的步骤有变，`app/js/loading.js` 里的步骤也要跟着改，进度按真做完的份数报。
- 改完跑全部测试：`node --test tests/*.test.mjs`。画面和帧率要在有显卡的电脑上看。
- 动手前先 `git fetch`，不要 force push，同一个分支可能有别人也在改。
- 仓库是公开的，不要写进个人信息和密钥。
