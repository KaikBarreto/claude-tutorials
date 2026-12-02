#!/bin/bash
# T16 · gravação FINAL (voz real 1.60.45, com os respiros do pausas.py) de UM capítulo, pela fila (prio 16). Qualidade padrão do record.mjs.
# Uso: bash rec/t16/t16_final.sh NN [LIM]       (o lote chama um por capítulo: t16_final_lote.sh)
# Molde: rec/t21/t21_final.sh. App 1.60.45 na 8081 (APP_ORIGIN do produto), instância 54316 (FAKE_NOW fixo; o gravador zera o banco e põe
# a semente do capítulo). Até 2 tentativas: aceita 0 passo falho e atraso de GESTO < LIM (padrão 0,8 s; as marcas Ln não contam, são só
# registro). DISCO: grava em /dev/shm/t16_rec; mp4, actions, telemetria e folha vão para rec/t16/. Para (saída 4) se / < 1000 MB ou
# /dev/shm < 1,5 GB. A senha do login é aleatória, só no ambiente.
set -u
cd /home/claude/ecoflix
PORTA=54316
export FAKE_NOW=2026-11-10T08:30:00-03:00 FAKE_URL=http://127.0.0.1:$PORTA TUT_USER=rafael@reciclavalemetais.example
[ -n "${TUT_SENHA:-}" ] || export TUT_SENHA="$(head -c 12 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 14)"
export T16_VERSAO=1.60.45 T16_DIST=${T16_DIST:-/dev/shm/ecoflix-src45/dist} APP_URL=${APP_URL:-http://127.0.0.1:8081} APP_ORIGIN=${APP_ORIGIN-https://ecosistematecnologia.com.br}
NN=$(printf '%02d' "$((10#$1))"); LIM=${2:-0.8}; export NN LIM
LOG=rec/t16/final.log
mkdir -p /dev/shm/t16_rec
DISCO=$(df -m / | awk 'NR==2{print $4}'); SHM=$(df -m /dev/shm | awk 'NR==2{print $4}')
if [ "$DISCO" -lt 1000 ] || [ "$SHM" -lt 1500 ]; then echo "cap$NN PARADO: / ${DISCO} MB, /dev/shm ${SHM} MB" >> $LOG; exit 4; fi
TMO=$(python3 -I -c "import json,sys;print(int(json.load(open('t16/narracao/cap'+sys.argv[1]+'.json'))['dur']*3+300))" "$NN"); export TMO
bash rec/fila.sh --prio 16 -- bash -c '
  for vez in 1 2; do
    [ "$(cat "$T16_DIST/.versao-app" 2>/dev/null)" = "$T16_VERSAO" ] || { echo "cap$NN app nao e $T16_VERSAO" >> rec/t16/final.log; exit 9; }
    curl -s -o /dev/null --max-time 3 "$APP_URL/" || { echo "cap$NN app fora do ar em $APP_URL" >> rec/t16/final.log; exit 3; }
    PID=$(cat rec/.runtime/fake54316.pid 2>/dev/null)
    if ! tr "\0" "\n" < /proc/$PID/environ 2>/dev/null | grep -qx "FAKE_PORT=54316"; then
      ( for i in 3 4 5 6 7 8 9 10; do eval "exec $i>&-"; done; FAKE_NOW=$FAKE_NOW FAKE_PORT=54316 bash rec/run.sh fake | tail -1 )
    fi
    for e in actions.json telemetry.json mp4 contact.jpg; do rm -f "/dev/shm/t16_rec/t16-cap$NN.$e"; done
    timeout $TMO node rec/record.mjs rec/t16/cap$NN.json --out /dev/shm/t16_rec > rec/t16/.cap$NN.final.out 2>&1
    for e in actions.json telemetry.json mp4 contact.jpg; do mv -f /dev/shm/t16_rec/t16-cap$NN.$e rec/t16/ 2>/dev/null; done
    rm -rf /dev/shm/t16_rec/t16-cap$NN* 2>/dev/null
    python3 -I rec/t16/resumo.py $NN > rec/t16/t16-cap$NN.resumo.txt 2>&1
    python3 -I -c "
import json,sys
a=json.load(open(\"rec/t16/t16-cap$NN.actions.json\"))[\"actions\"]
f=sum(1 for x in a if x.get(\"error\") or x.get(\"ok\") is False)
g=max([x.get(\"lateBy\") or 0 for x in a if x.get(\"do\")!=\"mark\"] or [0])
open(\"rec/t16/.cap$NN.veredito\",\"w\").write(f\"falhos {f} gesto {g:.2f}\")
sys.exit(0 if f==0 and g<float(\"$LIM\") else 1)" && break
  done'
echo "cap$NN $(date +%H:%M:%S) $(head -1 rec/t16/t16-cap$NN.resumo.txt | cut -c1-150) | $(cat rec/t16/.cap$NN.veredito 2>/dev/null) lim $LIM | SEM ALVO $(grep -c "SEM ALVO" rec/t16/.cap$NN.final.out) DIFERENTE $(grep -c DIFERENTE rec/t16/t16-cap$NN.resumo.txt) | livre $(df -m / | awk "NR==2{print \$4}") MB" >> $LOG
[ "$NN" = 20 ] && python3 -I rec/t16/t16_pdf.py > rec/t16/t16-cap20.pdfs.txt 2>&1
exit 0
