# 虚拟管弦乐团

上传 MusicXML 或 MIDI 总谱，由程序现场演奏：声音全部用物理模拟实时计算，不用录音采样；乐师的动作和声音来自同一份演奏数据。用 Three.js 显示，在本机浏览器里运行。可以选维也纳金色大厅或柏林爱乐音乐厅，也可以自己在厅里走动着听。

运行：Windows 上装好 Node.js 和 Edge 或 Chrome，双击 `启动.bat`。Mac 上装好 Node.js 和 Chrome，双击 `启动.command`；如果系统不让打开，在“终端”里进到这个文件夹，运行 `node app/launch.mjs`。

- 用法、结构和依据：[说明.md](说明.md)
- 微调数值和处理方法：[处理方法.md](处理方法.md)

## 没有放进仓库的内容

成片视频和渲染片段、`motion/` 动作数据（由各动画文件夹的 `导出动作.mjs` 生成）、旧版试听、下载的原始素材包（可用 `tools/download.sh` 重新下载）、Blender 设置和浏览器数据。

## 第三方内容

| 内容 | 来源 | 许可 |
| --- | --- | --- |
| `scores` 里的 96 份 `.mxl` | [Hauptstimme](https://github.com/MarkGotham/Hauptstimme) | 乐谱 CC0 1.0，标注 CC BY-SA |
| 德沃夏克《自新大陆》第四乐章乐谱（`scores` 里的 `.musicxml` 和 `动画/自新大陆第四乐章/乐谱.mxl`） | Keith OHara 为 [Mutopia](https://www.mutopiaproject.org/) 录入，据 N. Simrock 1894 年版；本项目转换成 MusicXML，改正了小号八度，并加了速度安排 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `试听/自新大陆`、`动画/自新大陆第四乐章/声音.mp3` | 按上面这份乐谱合成 | 署名同上，CC BY-SA 3.0 |
| 人物模型 | MakeHuman 社区素材，用 MPFB 生成 | CC0 |
| `lib` 里的 Three.js | [three.js](https://github.com/mrdoob/three.js) | MIT，附带的库见各文件 |
