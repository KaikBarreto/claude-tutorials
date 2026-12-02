#!/usr/bin/env bash
# T05 · prints web do guia do EcoTray (1.60.45). Uso: bash rec/t05/guia_web.sh <pasta-saida> [--recortes]
# Pré-requisitos: fakebase 54305 com FAKE_MUNDO=/dev/shm/t05_guia_mundo (cópia de rec/mundo + seeds-extra/guia) e o dist do 1.60.45 na 8081.
set -u
cd /home/claude/ecoflix/rec || exit 1
OUT="$1"; shift
export FAKE_MUNDO=/dev/shm/t05_guia_mundo FAKE_NOW=2026-11-10T08:30:00-03:00 FAKE_URL=http://127.0.0.1:54305 APP_URL=http://127.0.0.1:8081 TUT_VIEWPORT=1600x900
if [[ " $* " == *" --recortes "* ]]; then export TUT_SCALE=4; else export TUT_SCALE=2; fi
exec node t05/guia_web.mjs "$OUT" "$@"
