#!/bin/bash
# T21 · costuras do cap15 (corte do Marcos) e do cap17 (montagem rápida), depois as ilustrações dos caps. 10 e 15 (a voz ganhou respiros). Cada passo pela fila.
cd /home/claude/ecoflix
bash rec/fila.sh --prio 21 -- python3 -I rec/t21/t21_costura.py rec/t21/_costura/cap15.json || exit 1
bash rec/fila.sh --prio 21 -- python3 -I rec/t21/t21_costura17.py || exit 1
(cd t21/edit && bash /home/claude/ecoflix/rec/fila.sh --prio 21 -- bash render_ilus_v3.sh)
echo "costuras fim"
