# 给 Claude 的说明

用法、结构和依据在 `说明.md`，数值的来由在 `处理方法.md`，先看这两份。这里只写容易出错的地方。

## 网站也在用这个仓库

- 作者的网站把 `app` 和 `scores` 原样放到 yuhanwang.net/play/virtual-orchestra/，没有构建步骤。网站重新部署时才更新，部署由网站的仓库（`Rabourackee/Personal_Website`）负责。
- 放在子目录里，所以路径都用相对路径：`scores/…`、`api/scores`，不要写成 `/scores/…`。
- 网站上没有 `server.mjs`，曲库列表是部署时生成的。新功能不要依赖本机服务器。
- 网站不带 `app/lib/addons` 里的 `libs`、`postprocessing`、`shaders`，也不带 `inst.html`、`pose.html`、`render.html`、`view.html` 和 `js/render.js`。要用到其中的文件，先改网站的 `apps.json`，或者像 `app/lib/meshopt_simplifier.module.js` 那样放到 `app/lib`。

## 界面文字

- 网站上是英文，自己电脑上是中文；网址加 `?lang=en` 或 `?lang=zh` 可以指定。
- 代码里照常写中文，再到 `app/js/lang.js` 补英文，然后跑 `node --test tests/lang.test.mjs`。
- 不要拿页面上显示的文字做判断，它可能已经换成英文；用 `dataset` 或变量。

## 改动时

- 每一帧都会跑的代码（`app/js/stage`）里少建新对象，手指反解一帧要做几千次。
- 加载的步骤有变，`app/js/loading.js` 里的步骤也要跟着改，进度按真做完的份数报。
- 改完跑全部测试：`node --test tests/*.test.mjs`。画面和帧率要在有显卡的电脑上看。
- 动手前先 `git fetch`，不要 force push，同一个分支可能有别人也在改。
- 仓库是公开的，不要写进个人信息和密钥。

## 暂时：PR 1 合并之前

- 改动都放在 `claude/project-thread-hpah3r` 分支上，不直接推 `main`。没有作者同意不要合并 [PR 1](https://github.com/Rabourackee/virtual-orchestra/pull/1)。
- 网站现在取的就是这个分支，推上去的东西下次部署就会上线，没做完的不要推。
- 合并以后，先把网站 `apps.json` 里的 `ref` 改回 `main` 并部署，再删这个分支，否则整个网站都部署不了。做完把这一节删掉。
