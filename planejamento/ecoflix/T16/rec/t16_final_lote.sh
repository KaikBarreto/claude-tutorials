#!/bin/bash
# T16 · pega a senha da fila de TODOS os capítulos de uma vez (cada um por t16_final.sh, na ordem dada) e derruba a instância 54316 no fim.
# Uso: bash rec/t16/t16_final_lote.sh 12 14 13:1.3 ...   (NN ou NN:LIM; LIM = atraso de gesto aceito, padrão 0,8 s)
cd /home/claude/ecoflix
[ -n "${TUT_SENHA:-}" ] || export TUT_SENHA="$(head -c 12 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 14)"
echo "lote $(date +%H:%M:%S): $*" >> rec/t16/final.log
for C in "$@"; do bash rec/t16/t16_final.sh "${C%%:*}" "$( [ "${C#*:}" != "$C" ] && echo "${C#*:}" || echo 0.8 )" & sleep 2; done
wait
FAKE_PORT=54316 bash rec/run.sh down >/dev/null 2>&1
echo "fim lote $(date +%H:%M:%S) $*" >> rec/t16/final.log
