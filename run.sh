#!/bin/bash
# Mở Đua Xe Gà: ./run.sh
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm install || exit 1
[ -f dist/index.html ] && [ -z "$(find game -newer dist/index.html -type f -print -quit)" ] || npm run build || exit 1
PORT="${PORT:-4910}"
if curl -s -o /dev/null "http://localhost:$PORT/"; then open "http://localhost:$PORT"; echo "Game đang chạy sẵn, đã mở trình duyệt."; exit 0; fi
(sleep 1; open "http://localhost:$PORT") &
exec node server/index.mjs
