# bash 拼.sh 输出名 列数 图名… ：把 图/ 里的几张拼成一张
cd "$(dirname "$0")/${D:-图}"; o=$1; c=$2; shift 2; A=(); n=0; for f in "$@"; do A+=(-i "$f.jpg"); n=$((n+1)); last=$f; done; while [ $((n%c)) != 0 ]; do A+=(-i "$last.jpg"); n=$((n+1)); done; ffmpeg -v error -y "${A[@]}" -filter_complex "xstack=inputs=$n:grid=${c}x$((n/c))" "../$o.jpg"
