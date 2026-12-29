# bash 拼近.sh 前缀 起 止 输出 [列]
cd "$(dirname "$0")/图"; a=(); f=""; l=""; i=0; c=${5:-3}; for n in $(seq $2 $3); do a+=(-i $1$n.jpg); f+="[$i]scale=660:528[v$i];"; l+="[v$i]"; i=$((i+1)); done; p=""; for ((k=0;k<i;k++)); do p+="$((k%c*660))_$((k/c*528))|"; done; ffmpeg -v error -y "${a[@]}" -filter_complex "$f${l}xstack=inputs=$i:layout=${p%|}:fill=black" -frames:v 1 "$4"
