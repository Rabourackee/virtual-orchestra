#!/bin/bash
# 用本项目独立的 Blender 设置在后台跑脚本：blender/run.sh people.py m1,m2
export BLENDER_USER_RESOURCES="D:/Documents/Claude project files/管弦乐团/blender/userdata"
s=$1; shift
/d/Blender/5.2/blender.exe -t 4 -b -P "blender/$s" -- "$@" 2>&1 | grep -E "^PEOPLE|^SIZE|^  lod|^OUT|Error|Trace|, line " | cut -c1-900
