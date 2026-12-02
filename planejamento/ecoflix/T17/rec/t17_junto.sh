#!/bin/bash
# T17 · ensaios RÁPIDOS de vários capítulos com UMA senha da fila (rec/fila.sh --prio 17), como o `--junto` do t16_lote160.sh: com a
# T21 pondo seis senhas de cada vez na fila (02/12), uma senha por capítulo esperava ~40 min. Dentro da vez, cada capítulo religa a
# instância 54317 com o FAKE_NOW dele, grava com o robô (8081, APP_ORIGIN) e, se o capítulo grava semente (09, 10...), regrava a semente
# cumulativa quando a gravação sai sem erro. Uma linha por capítulo em rec/t17/_ens/<nome>.txt, como o t17_lote.sh.
# Uso (segundo plano, prazo 7200000): bash rec/t17/t17_junto.sh <nome> NN [NN ...]
set -u
cd /home/claude/ecoflix
if [ "${1:-}" != --dentro ]; then
  NOME=$1; shift
  mkdir -p rec/t17/_ens
  python3 -I rec/t17/gerar.py > rec/t17/_ens/$NOME.gerar.txt 2>&1 || { echo "gerar.py falhou" | tee -a rec/t17/_ens/$NOME.txt; exit 2; }
  echo "== $NOME (junto) $(date '+%d/%m %H:%M') ==" >> rec/t17/_ens/$NOME.txt
  exec bash rec/fila.sh --prio 17 -- bash rec/t17/t17_junto.sh --dentro "$NOME" "$@"
fi
shift; NOME=$1; shift
SAIDA=rec/t17/_ens/$NOME.txt
declare -A SEED=( [02]=apos-cap02 [04]=apos-cap04 [05]=apos-cap05 [08]=apos-cap08 [09]=apos-cap09 [10]=apos-cap10 [14]=apos-cap14 )
PORT=54317
PIDF=rec/.runtime/fake$PORT.pid
export T17_DIST=${T17_DIST:-/dev/shm/ecoflix-src45/dist} APP_URL=${APP_URL:-http://127.0.0.1:8081} APP_ORIGIN=${APP_ORIGIN-https://ecosistematecnologia.com.br}
[ "$(cat "$T17_DIST/.versao-app" 2>/dev/null)" = "${T17_VERSAO:-1.60.45}" ] || { echo "build em $T17_DIST não é ${T17_VERSAO:-1.60.45}" >> $SAIDA; exit 3; }
curl -s -o /dev/null --max-time 3 "$APP_URL/" || { echo "app fora do ar em $APP_URL" >> $SAIDA; exit 3; }
export FAKE_URL=http://127.0.0.1:$PORT TUT_USER=rafael@reciclavalemetais.example
[ -n "${TUT_SENHA:-}" ] || export TUT_SENHA="$(head -c 12 /dev/urandom | base64)"
for NN in "$@"; do
  NN=$(printf '%02d' "$((10#$NN))")
  FN=$(python3 -I -c "import json,sys;print(json.load(open('rec/t17/fake_now.json'))[sys.argv[1]])" "$NN") || exit 2
  PID=$(cat "$PIDF" 2>/dev/null || true)
  ATUAL=$(tr '\0' '\n' < /proc/$PID/environ 2>/dev/null | grep '^FAKE_NOW=' | cut -d= -f2-)
  PORTA=$(tr '\0' '\n' < /proc/$PID/environ 2>/dev/null | grep '^FAKE_PORT=' | cut -d= -f2-)
  if [ "$ATUAL" != "$FN" ] || [ "$PORTA" != "$PORT" ]; then FAKE_NOW=$FN FAKE_PORT=$PORT bash rec/run.sh fake > /dev/null; fi
  PID=$(cat "$PIDF"); tr '\0' '\n' < /proc/$PID/environ | grep -q "^FAKE_PORT=$PORT$" || { echo "instância $PORT não é a minha" >> $SAIDA; exit 3; }
  export FAKE_NOW=$FN
  python3 -I rec/t17/ensaio.py "$NN" > /dev/null || { echo "cap$NN: ensaio.py falhou" >> $SAIDA; continue; }
  OUT=rec/t17/_ens/.cap$NN.out
  timeout 900 node rec/record.mjs rec/t17/_ens/cap$NN.json --rapido --preset ultrafast --crf 30 > $OUT 2>&1; RC=$?
  if [ $RC -eq 0 ] && [ -n "${SEED[$NN]:-}" ]; then python3 -I rec/t17/t17_semente.py ${SEED[$NN]} >> $OUT 2>&1; fi
  python3 -I rec/t17/resumo.py $NN --ens > rec/t17/_ens/cap$NN.resumo.txt 2>&1
  python3 -I rec/t17/prever.py $NN --ens > rec/t17/_ens/cap$NN.prever.txt 2>&1
  rm -f /home/claude/ecoflix/rec/t17/_ens/t17-cap$NN.mp4
  SEMALVO=$(grep -c 'SEM ALVO' "$OUT" 2>/dev/null); DIF=$(grep -c '=> "\?DIFERENTE' rec/t17/_ens/cap$NN.resumo.txt 2>/dev/null)
  echo "cap$NN:r rc=$RC semalvo=$SEMALVO diferente=$DIF $(grep -m1 -iE 'falh|passos' rec/t17/_ens/cap$NN.resumo.txt | cut -c1-200) $(date +%T)" >> $SAIDA
done
echo "== fim $NOME $(date '+%H:%M') ==" >> $SAIDA
