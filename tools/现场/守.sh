#!/bin/bash
# 经看门狗启动 渲染.mjs：SCORE=总谱路径 bash 守.sh <参数…>
cd "$(dirname "$0")"; bash 等.sh || exit 2; GUARDED=1 NEED=${NEED:-8.5} python "../../../基督山伯爵/脚本/guard.py" --log guard.log -- node 渲染.mjs "$@"
