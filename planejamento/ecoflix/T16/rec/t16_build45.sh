#!/usr/bin/env bash
# T16/T17 · build do EcoSistema 1.60.45 FORA do app/dist (02/12): a 8080 serve o app/dist 1.60.22 de outras aulas (T21) e não pode
# ser tocada. Cópia do `rec/run.sh build` (build_app) SEM o `stop_one app` (não derruba a 8080) e SEM a parte que leva o dist para app/.
#   bash rec/t16/t16_build45.sh            prepara /dev/shm/ecoflix-src45 (se faltar) e faz o build lá, sob a trava pesada
#   node rec/recorder/serve-dist.mjs /dev/shm/ecoflix-src45/dist 8081        serve o build (o t16_lote160.sh e o t17_fila.sh usam a 8081)
# Memória: o vite build passa de 4,5 GB; com o src22 da T21 em /dev/shm ele morreu por falta de memória (02/12). Por isso o node_modules
# fica em disco ($TUT_HOME/.src45/node_modules, ligado por atalho) e os vídeos do public/ saem antes do build (foraDoBuild do mundo).
# Commit: HEAD do repositório do app em 02/12 (327e37602, APP_VERSION 1.60.45). O repositório do app só é lido (git archive).
set -euo pipefail
REC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TUT="$(dirname "$REC")"
APPGIT=${APPGIT:-/home/claude/ecosistema2-f3f6b533}
COMMIT=${COMMIT:-327e37602}
W=/dev/shm/ecoflix-src45
MUNDO="$REC/mundo"
export FAKE_MUNDO="$MUNDO"
if [ ! -f "$W/package.json" ]; then
  mkdir -p "$W"
  git -C "$APPGIT" archive "$COMMIT" | tar -x -C "$W" 2>/dev/null || true
fi
if [ ! -e "$W/node_modules" ]; then
  if [ ! -d "$TUT/.src45/node_modules" ]; then
    (cd "$W" && npm_config_cache="$TUT/.npm-cache45" nice -n 10 npm ci --no-audit --no-fund --ignore-scripts >/dev/shm/npm-ci-45.log 2>&1)
    rm -rf /home/claude/ecoflix/.npm-cache45
    mkdir -p "$TUT/.src45" && mv "$W/node_modules" "$TUT/.src45/node_modules"
  fi
  ln -s "$TUT/.src45/node_modules" "$W/node_modules"
fi
APP_SRC="$W" APP_WORK="$W" bash "$REC/setup-app.sh"
[ -d "$W/public/videos" ] && rm -rf /dev/shm/ecoflix-src45/public/videos
cfg() {
  node -e 'const fs=require("fs");const a=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));let m={};
    try{m=JSON.parse(fs.readFileSync(process.argv[3],"utf8")).env||{}}catch(e){}
    console.log(process.argv[2] in m ? m[process.argv[2]] : a[process.argv[2]])' "$REC/env.json" "$1" "$MUNDO/mundo.json"
}
ajustes() {
  node -e 'for (const x of (require(process.argv[1])[process.argv[2]] || [])) console.log(x)' "$MUNDO/app/ajustes.json" "$1"
}
BAKED_URL="$(cfg fakeUrl)"; BAKED_URL="${BAKED_URL%/}"
LOG="$REC/.runtime/build45.log"
flock "$TUT/.heavy.lock" bash -c '
  set -e
  rm -rf /dev/shm/ecoflix-src45/dist
  cd /dev/shm/ecoflix-src45
  export VITE_SUPABASE_URL="$1" VITE_SUPABASE_PUBLISHABLE_KEY="$2" VITE_SUPABASE_PROJECT_ID="$3" VITE_MAP_TILES_URL="$1$4"
  node scripts/prepare-face-models.mjs
  NODE_OPTIONS="--max-old-space-size=${BUILD_MEM_MB:-4096}" nice -n 10 node node_modules/.bin/vite build >"$5" 2>&1
' _ "$BAKED_URL" "$(cfg anonKey)" "$(cfg projectId)" "$(cfg tilesPath)" "$LOG" || { echo "build falhou (memória?); ultimas linhas:" >&2; tail -n 15 "$LOG" >&2; exit 1; }
[ -f "$W/dist/index.html" ] || { echo "build sem dist/index.html" >&2; exit 1; }
sed -n 's/.*APP_VERSION *= *["'"'"']\([^"'"'"']*\)["'"'"'].*/\1/p' "$W/src/config/version.ts" | head -n 1 >"$W/dist/.versao-app"
[ -d "$W/dist/videos" ] && rm -rf /dev/shm/ecoflix-src45/dist/videos
[ "$(ajustes antesDoBuild)" = "node scripts/prepare-face-models.mjs" ] || echo "AVISO: os ajustes antesDoBuild do mundo mudaram; confira este script" >&2
echo "build pronto: $W/dist (versao $(cat "$W/dist/.versao-app"), $(du -sh "$W/dist" | cut -f1)); sirva com: node rec/recorder/serve-dist.mjs $W/dist 8081"
