"""Varredura de uma aula final (streaming, 2 qps, 480x270):
 - tela parada: trechos >= LIM s sem mudança visível (diferença média < 0,4 e < 0,3% dos pixels mudando);
 - balão do WhatsApp: pixels verde #25D366 no canto inferior direito (>= 60 px no quadro reduzido);
 - quadro quase branco ou quase preto por >= 3 s.
uso: python3 -I planejamento/ecoflix/varrer_final.py <video.mp4> [LIM=6]"""
import subprocess, sys
import numpy as np
F = sys.argv[1]; LIM = float(sys.argv[2]) if len(sys.argv) > 2 else 6.0
W, H, FPS = 480, 270, 2
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', F, '-vf', f'fps={FPS},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
prev = None; i = 0; parado_ini = None; paradas = []; whats = []; claro = []; claro_ini = None; tipo_ini = None
while True:
    b = p.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    f = np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.int16)
    t = i / FPS
    if prev is not None:
        d = np.abs(f - prev).max(axis=2)
        mud = (d > 12).mean()
        if d.mean() < 0.4 and mud < 0.003:
            if parado_ini is None: parado_ini = t - 1 / FPS
        else:
            if parado_ini is not None and t - parado_ini >= LIM: paradas.append((parado_ini, t))
            parado_ini = None
    cr = f[int(H * 0.72):, int(W * 0.80):]
    g = (np.abs(cr[..., 0] - 37) < 30) & (np.abs(cr[..., 1] - 211) < 30) & (np.abs(cr[..., 2] - 102) < 35)
    if g.sum() >= 60: whats.append(t)
    m = f.mean()
    tipo = 'branco' if m > 245 else ('preto' if m < 8 else None)
    if tipo != tipo_ini:
        if tipo_ini and t - claro_ini >= 3: claro.append((tipo_ini, claro_ini, t))
        tipo_ini, claro_ini = tipo, t
    prev = f; i += 1
dur = i / FPS
if parado_ini is not None and dur - parado_ini >= LIM: paradas.append((parado_ini, dur))
if tipo_ini and dur - claro_ini >= 3: claro.append((tipo_ini, claro_ini, dur))
fm = lambda s: f'{int(s // 60)}:{s % 60:04.1f}'
print(f'{F}\nduração varrida {fm(dur)}; paradas >= {LIM}s: {len(paradas)}')
for a, b in paradas: print(f'  parada {fm(a)} a {fm(b)} ({b - a:.1f} s)')
print(f'balão verde no canto: {len(whats)} quadros', [fm(x) for x in whats[:20]])
print(f'branco/preto >= 3 s: {len(claro)}', [(k, fm(a), fm(b)) for k, a, b in claro])
