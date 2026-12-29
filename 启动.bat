@echo off
chcp 65001 >nul
title 虚拟管弦乐团
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 这台电脑上找不到 Node.js，程序需要它才能运行。
  pause
  exit /b
)
echo 程序正在打开。用完关掉乐团窗口，这个小窗口会自己关闭。
node app\launch.mjs
