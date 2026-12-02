#!/usr/bin/env python3
"""T17 · ajuda dos respiros: python3 -I rec/t17/gaps.py NN [de ate]  lista as linhas da narração ORIGINAL (emendas/capNN.orig.json, ou a atual) e os vãos de silêncio
real (entre palavras, com a energia medida) no intervalo, para escolher T do pausas.py. Também os passos atrasados (>= 0,4 s) da última gravação."""
import json, os, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); TUT = os.path.normpath(os.path.join(HERE, '..', '..'))
NN = f'{int(sys.argv[1]):02d}'; de = float(sys.argv[2]) if len(sys.argv) > 2 else 0; ate = float(sys.argv[3]) if len(sys.argv) > 3 else 1e9
EM = f'{TUT}/t17/narracao/emendas/cap{NN}.orig.json'; cur = f'{TUT}/t17/narracao/cap{NN}.json'
d = json.load(open(EM if os.path.exists(EM) else cur))
x, sr = sf.read(os.path.join(d['pasta'], 'audio48k.wav'), dtype='float32'); x = x.mean(1) if x.ndim == 2 else x
def db(a, b):
    s = x[int(a * sr):int(b * sr)]; return 20 * np.log10(float(np.sqrt((s ** 2).mean())) + 1e-9) if len(s) else -99
print(f"cap{NN} (narração {'ORIGINAL' if os.path.exists(EM) else 'atual'}, {d['dur']:.1f} s)")
for l in d['linhas']:
    if de <= l['e'] and l['s'] <= ate: print(f"  L{l['i']+1} {l['s']:.2f}-{l['e']:.2f}  {l['texto'][:110]}")
W = d['words']
print('vãos entre palavras >= 0,15 s (T sugerido = meio do vão, com energia):')
for a, b in zip(W, W[1:]):
    g = b['s'] - a['e']
    if g >= 0.15 and de <= a['e'] <= ate:
        m = (a['e'] + b['s']) / 2; print(f"  {a['e']:.2f}-{b['s']:.2f} ({g:.2f} s)  T={m:.2f}  {db(m-.03,m+.03):.0f} dB  '{a['w']}' | '{b['w']}'")
