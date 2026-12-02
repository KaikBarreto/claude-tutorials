#!/bin/bash
# T21 · pega a senha da fila de TODOS os capítulos de uma vez (cada um por t21_final_um.sh, na ordem dada) e derruba a instância só no fim.
# Uso: bash rec/t21/t21_final_lote.sh 06 07 ...   (a fila da trava pesada anda por ordem de chegada: assim a aula não espera a volta inteira entre capítulos)
cd /home/claude/ecoflix
for C in "$@"; do bash rec/t21/t21_final_um.sh "$C" & sleep 2; done
wait
FAKE_MUNDO=/dev/shm/t21_mundo FAKE_PORT=54321 bash rec/run.sh down >/dev/null 2>&1
echo "fim lote $*" >> rec/t21/final.log
