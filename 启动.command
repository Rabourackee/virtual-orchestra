#!/bin/bash
# Mac 上双击打开。若提示"无法验证开发者"，在"终端"里进到这个文件夹，运行：node app/launch.mjs
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then echo "这台电脑上找不到 Node.js，程序需要它才能运行。请到 https://nodejs.org 下载安装，再打开一次。"; read -r -p "按回车关闭"; exit 1; fi
echo "程序正在打开。"
node app/launch.mjs
