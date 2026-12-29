# 等到没有别的渲染任务再开始（一次只跑一样重活）；最多等 $1 秒
for i in $(seq 1 $((${1:-90}/3))); do L="../../../基督山伯爵/RENDERING.lock"; if tasklist 2>/dev/null | grep -qi "^blender.exe" || { [ -e "$L" ] && [ $(( $(date +%s) - $(stat -c %Y "$L") )) -lt 120 ]; }; then sleep 3; else exit 0; fi; done; echo "还有别的渲染在跑"; exit 1
