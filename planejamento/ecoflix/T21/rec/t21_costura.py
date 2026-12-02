#!/usr/bin/env python3
"""T21 · costura de gravações: monta uma gravação "sintética" (mp4 + actions.json + telemetry.json) a partir de trechos de outras
gravações finais do robô, com o mesmo formato do record.mjs, para o montar_cap.py / render_chapter.py tratarem como um capítulo comum.
Usos (T21): cap02 e cap15 recebem o corte do Marcos no lugar da janela parada (mesma duração: a voz não muda); o cap17 é uma montagem
rápida de trechos dos outros capítulos.

uso: python3 -I rec/t21/t21_costura.py <config.json>
config: {"saida": "cap02", "base": "cap02",            # base = gravação que dá `marks`, `late`, `stats` e `script` (copiados)
         "trechos": [{"de": "cap02", "t0": 0.0, "t1": 30.32}, {"de": "cap02b", "t0": 0.0, "t1": 10.48}, {"de": "cap02", "t0": 40.8, "t1": 50.78}],
         "marcas_novas": {"L1": 0.1, ...}}   # opcional: sem ele ficam as marcas do base
Fontes: se existe rec/t21/_fontes/t21-<de>.mp4 ela vale (nunca é sobrescrita); senão a gravação de rec/t21/ é copiada para lá antes
(assim a costura pode rodar de novo sem perder a original). A saída vai para rec/t21/t21-<saida>.{mp4,actions.json,telemetry.json}.
Quadros exatos: cada trecho é cortado por número de quadro (30 fps) e recodificado (crf 14) no mesmo filtergraph."""
import json
import os
import shutil
import subprocess
import sys

HOME = "/home/claude/ecoflix"
REC = os.path.join(HOME, "rec", "t21")
FONTES = os.path.join(REC, "_fontes")
FPS = 30


PROT = {"cap02", "cap15", "cap17"}   # gravações que a costura SUBSTITUI: a original fica em _fontes (as outras são lidas direto de rec/t21)


def fonte(nome, ext):
    if nome not in PROT:
        return os.path.join(REC, f"t21-{nome}.{ext}")
    os.makedirs(FONTES, exist_ok=True)
    f = os.path.join(FONTES, f"t21-{nome}.{ext}")
    if not os.path.exists(f):
        shutil.copy2(os.path.join(REC, f"t21-{nome}.{ext}"), f)
    return f


def main(cfg_path):
    cfg = json.load(open(cfg_path))
    saida = cfg["saida"]
    base = json.load(open(fonte(cfg["base"], "actions.json")))
    tele_base = json.load(open(fonte(cfg["base"], "telemetry.json")))
    ts = cfg["trechos"]
    ff_in, filt, off = [], [], 0.0
    acts, samples = [], []
    n_tot = 0
    for k, t in enumerate(ts):
        mp4 = fonte(t["de"], "mp4")
        A = json.load(open(fonte(t["de"], "actions.json")))
        T = json.load(open(fonte(t["de"], "telemetry.json")))
        f0 = int(round(t["t0"] * FPS)); f1 = int(round(t["t1"] * FPS))
        n = f1 - f0
        ff_in += ["-i", mp4]
        filt.append(f"[{k}:v]trim=start_frame={f0}:end_frame={f1},setpts=PTS-STARTPTS,fps={FPS},format=yuv420p[v{k}]")
        d = off - f0 / FPS      # deslocamento do tempo da fonte para o da costura
        for a in A["actions"]:
            if a.get("do") == "mark":
                continue
            ts_ = a.get("tStart", a.get("at", 0))
            if not (t["t0"] <= ts_ < t["t1"]):
                continue
            b = json.loads(json.dumps(a))
            for c in ("at", "tStart", "tEnd", "tAct"):
                if c in b and isinstance(b[c], (int, float)):
                    b[c] = round(b[c] + d, 3)
            acts.append(b)
        for s in T["samples"]:
            if t["t0"] <= s["t"] < t["t1"]:
                u = dict(s); u["t"] = round(s["t"] + d, 3)
                samples.append(u)
        n_tot += n
        off += n / FPS
    dur = n_tot / FPS
    if cfg.get("marcas_novas"):
        marks = [{"name": k, "t": v} for k, v in cfg["marcas_novas"].items()]
    else:
        marks = base["marks"]
    mk = [{"i": -1, "do": "mark", "at": m["t"], "tStart": m["t"], "name": m["name"], "ok": True, "tEnd": m["t"]} for m in marks]
    allact = sorted(mk + acts, key=lambda a: (a.get("tStart", 0)))
    for i, a in enumerate(allact):
        a["i"] = i
    out = dict(base)
    out["name"] = f"t21-{saida}"
    out["video"] = {**base["video"], "durationS": round(dur, 3), "file": f"t21-{saida}.mp4"}
    out["actions"] = allact
    out["marks"] = marks
    out["costura"] = ts
    out["late"] = {"count": 0, "maxS": 0.0}
    samples.sort(key=lambda s: s["t"])
    tele = dict(tele_base)
    tele["video"] = {**tele_base["video"], "durationS": round(dur, 3)}
    tele["samples"] = samples
    cnt = {}
    for s in samples:
        cnt[s["type"]] = cnt.get(s["type"], 0) + 1
    tele["counts"] = cnt
    mp4_out = os.path.join(REC, f"t21-{saida}.mp4")
    cmd = ["ffmpeg", "-y", "-v", "error"] + ff_in + ["-filter_complex", ";".join(filt) + ";" + "".join(f"[v{k}]" for k in range(len(ts))) + f"concat=n={len(ts)}:v=1:a=0[v]",
           "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p", "-colorspace", "bt709",
           "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-r", str(FPS), mp4_out + ".tmp.mp4"]
    subprocess.run(["nice", "-n", "10"] + cmd, check=True)
    os.replace(mp4_out + ".tmp.mp4", mp4_out)
    json.dump(out, open(os.path.join(REC, f"t21-{saida}.actions.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(tele, open(os.path.join(REC, f"t21-{saida}.telemetry.json"), "w"), ensure_ascii=False)
    print(f"{saida}: {len(ts)} trechos, {dur:.2f} s, {len(acts)} passos, {len(samples)} amostras de ponteiro")


if __name__ == "__main__":
    main(sys.argv[1])
