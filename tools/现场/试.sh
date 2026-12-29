#!/bin/bash
cd "$(dirname "$0")"; bash 等.sh || exit 2; NEED=${NEED:-8.5} python "../../../基督山伯爵/脚本/guard.py" --log guard.log -- node 试用.mjs "$@"
