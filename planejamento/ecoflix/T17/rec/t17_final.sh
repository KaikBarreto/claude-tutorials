#!/bin/bash
# T17 (1.60.45) · gravação com a voz REAL de uma lista de capítulos, um por vez, pela fila (prio 17). Qualidade padrão do record.mjs.
# Molde: rec/t21/t21_final.sh. Uso: bash rec/t17/t17_final.sh 04 08 11 ...   (segundo plano, prazo 7200000)
# Saída: rec/t17/t17-capNN.{mp4,actions.json,telemetry.json,contact.jpg}, rec/t17/capNN.resumo, rec/t17/final.log.
# Instância 54317 religada a cada tentativa com o FAKE_NOW do capítulo (fake_now.json); TENTATIVAS=1 por padrão (o atraso real orienta os respiros); aceita maxLate < 0,8 e 0 falho.
# DISCO: grava em /dev/shm/t17_rec; só mp4, actions, telemetria e folha voltam para rec/t17/. Para (saída 4) se / < 4000 MB ou /dev/shm < 1,5 GB.
# A senha só existe no ambiente (sem TUT_SENHA, usa uma aleatória do mundo falso).
set -u
export TENTATIVAS
cd /home/claude/ecoflix
PORT=54317
export TUT_USER=rafael@reciclavalemetais.example
export T17_DIST=${T17_DIST:-/dev/shm/ecoflix-src45/dist} APP_URL=${APP_URL:-http://127.0.0.1:8081} APP_ORIGIN=${APP_ORIGIN-https://ecosistematecnologia.com.br}
[ "$(cat "$T17_DIST/.versao-app" 2>/dev/null)" = "${T17_VERSAO:-1.60.45}" ] || { echo "build em $T17_DIST não é ${T17_VERSAO:-1.60.45}" >> rec/t17/final.log; exit 3; }
curl -s -o /dev/null --max-time 3 "$APP_URL/" || { echo "app fora do ar em $APP_URL" >> rec/t17/final.log; exit 3; }
[ -n "${TUT_SENHA:-}" ] || export TUT_SENHA="$(head -c 12 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 14)"
export FAKE_URL=http://127.0.0.1:$PORT
mkdir -p /dev/shm/t17_rec
for C in "$@"; do
  NN=$(printf '%02d' "$((10#$C))"); NOME="cap$NN"; export NN NOME
  FN=$(python3 -I -c "import json,sys;print(json.load(open('rec/t17/fake_now.json'))[sys.argv[1]])" "$NN") || exit 2; export FAKE_NOW=$FN
  DISCO=$(df -m / | awk 'NR==2{print $4}'); SHM=$(df -m /dev/shm | awk 'NR==2{print $4}')
  if [ "$DISCO" -lt 4000 ] || [ "$SHM" -lt 1500 ]; then echo "$NOME PARADO: / ${DISCO} MB, /dev/shm ${SHM} MB" >> rec/t17/final.log; exit 4; fi
  TMO=$(python3 -I -c "import json,sys;print(int(json.load(open('t17/narracao/cap'+sys.argv[1]+'.json'))['dur']*3+300))" "$NN"); export TMO
  bash rec/fila.sh --prio 17 -- bash -c '
    for vez in $(seq 1 ${TENTATIVAS:-1}); do
      ( for i in 3 4 5 6 7 8 9 10; do eval "exec $i>&-"; done; FAKE_NOW=$FAKE_NOW FAKE_PORT=54317 bash rec/run.sh fake | tail -1 )
      for e in actions.json telemetry.json mp4 contact.jpg; do rm -f "/dev/shm/t17_rec/t17-$NOME.$e"; done
      timeout $TMO node rec/record.mjs rec/t17/$NOME.json --out /dev/shm/t17_rec > rec/t17/.$NOME.out 2>&1
      for e in actions.json telemetry.json mp4 contact.jpg; do mv -f /dev/shm/t17_rec/t17-$NOME.$e rec/t17/ 2>/dev/null; done
      rm -rf /dev/shm/t17_rec/t17-$NOME* 2>/dev/null
      python3 -I rec/t17/resumo.py $NN > rec/t17/$NOME.resumo 2>&1
      python3 -I -c "import re,sys;l=open(\"rec/t17/$NOME.resumo\").readline();m=re.search(r\"maxLate ([0-9.]+)\",l);f=re.search(r\"falhos (\d+)\",l);sys.exit(0 if m and f and float(m.group(1))<0.8 and f.group(1)==\"0\" else 1)" && break
    done'
  python3 -I rec/t17/prever.py $NN > rec/t17/$NOME.prever 2>&1
  echo "$NOME $(date +%H:%M:%S) $(head -1 rec/t17/$NOME.resumo) | SEM ALVO $(grep -c "SEM ALVO" rec/t17/.$NOME.out) DIFERENTE $(grep -c 'DIFERENTE' rec/t17/$NOME.resumo) | livre $(df -m / | awk "NR==2{print \$4}") MB" >> rec/t17/final.log
done
FAKE_PORT=54317 bash rec/run.sh down >/dev/null 2>&1
echo fim >> rec/t17/final.log
