#!/bin/bash
# Build và đẩy bản online lên nhánh gh-pages
set -e; cd "$(dirname "$0")"; npx tsc --noEmit; npm test >/dev/null; npx vite build --mode pages; touch dist-pages/.nojekyll
URL=$(git remote get-url origin); T=$(mktemp -d); cp -R dist-pages/. "$T"; cd "$T"
git init -q -b gh-pages; git add -A; git commit -qm "Bản online $(date +%F)"; git push -qf "$URL" gh-pages; echo "Đã đẩy lên gh-pages"
