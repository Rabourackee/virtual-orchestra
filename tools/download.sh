#!/bin/bash
# 下载用户同意的素材：总谱、人物素材、Three.js
cd "$(dirname "$0")/../下载" || exit 1
get(){ mkdir -p "$1"; [ -s "$1/$2" ] || curl -sfL --retry 4 -m 900 -o "$1/$2.part" "$3" && { [ -f "$1/$2.part" ] && mv "$1/$2.part" "$1/$2"; echo "OK $1/$2"; } || echo "FAILED $1/$2"; }
B=https://files.makehumancommunity.org
( get mpfb mpfb-2.0.18.zip "https://extensions.blender.org/download/sha256:c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad/add-on-mpfb-v2.0.18.zip"
  echo "c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad  mpfb/mpfb-2.0.18.zip" | sha256sum -c - ) &
get makehuman_system_assets p.zip $B/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip &
( for p in suits01 suits02 dress01 shoes01; do get $p p.zip $B/asset_packs/$p/${p}_cc0.zip; done ) &
( for p in skins01 skins02 hair01 bodyparts05 eyebrows01 eyelashes01 glasses01 poses01; do get $p p.zip $B/asset_packs/$p/${p}_cc0.zip; done
  for p in faceunits01 visemes02 haireditor; do get $p p.zip $B/functional/$p.zip; done ) &
( get three three.tgz "https://registry.npmjs.org/three/-/three-0.188.0.tgz" ) &
( curl -sf "https://api.github.com/repos/MarkGotham/Hauptstimme/git/trees/main?recursive=1" | grep -oE '"path": "data/[^"]*\.mxl"' | grep -v melody | sed 's/"path": "//;s/"$//' > scores.txt
  while read -r p; do o="../scores/${p#data/}"; mkdir -p "$(dirname "$o")"; [ -s "$o" ] || curl -sfL --retry 3 -m 120 -o "$o" "https://raw.githubusercontent.com/MarkGotham/Hauptstimme/main/$(echo "$p" | sed "s/ /%20/g;s/'/%27/g")" || echo "FAILED $o"; done < scores.txt
  echo "scores: $(find ../scores -name '*.mxl' | wc -l) / $(wc -l < scores.txt)" ) &
wait; echo ALLDONE; du -sh . ../scores
