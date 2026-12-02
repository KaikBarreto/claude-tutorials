#!/usr/bin/env python3
"""T21 · cap17 (Recapitulando): monta a gravação sintética de "montagem rápida" (roteiro, cap. 17) com trechos das gravações finais dos outros
capítulos, achados pelo RÓTULO do passo do robô (sobrevive a regravação). Cada bloco cobre uma linha da fala (tempos da narração do cap17);
a linha 6 (cartão "Próximo") usa o fim da própria gravação do cap17 por baixo da ilustração do cartão.
Uso: python3 -I rec/t21/t21_costura17.py     (roda t21_costura.py; pesado: use a fila)"""
import json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import t21_costura as C  # noqa: E402
NAR = json.load(open("/home/claude/ecoflix/t21/narracao/cap17.json"))
L = [l["s"] for l in NAR["linhas"]]          # início de cada linha da fala
BASE = json.load(open(C.fonte("cap17", "actions.json")))
DUR = int(BASE["video"]["durationS"] * 30) / 30
# (capítulo, rótulo do passo, antes, duração); a soma de cada bloco = duração da linha
BLOCOS = [
    [("02", "janela de autorização (subtítulo)", 0.7, None), ("03", "janela Quer que o Cato lembre de você?", 0.7, None)],
    [("05", "ZOOM total R$ 17.540,00", 0.6, None), ("06", "tabela: Material", 0.6, None), ("06", "ZOOM Total geral com Valor R$ 96.076,00", 0.6, None)],
    [("07", "ZOOM Estoque entra e o financeiro registra R$ 744,00.", 0.8, None), ("08", "cartão da venda: Total da venda R$ 5.200,00", 0.8, None),
     ("08", "cartão do ticket: Peso líquido 1.420 kg", 0.8, None), ("08", "cartão de preços: Cobre mel R$ 42,50 → R$ 43,00", 0.8, None)],
    [("09", "cartão: Registrar recebimento", 0.8, None), ("09", "cartão: Saldo esperado e Saldo contado", 0.8, None), ("10", "cartão: Saldo do parceiro R$ 1.000,00", 0.8, None),
     ("12", "cartão do ticket com Arquivo usado", 0.8, None), ("13", "cartão: Rascunho de NF-e", 0.8, None)],
    [("15", "Pagamentos registram a operação", 0.8, None), ("15b", "ZOOM Seu usuário não tem permissão para alterar preços.", 0.8, None)],
]


def achar(cap, rot):
    A = json.load(open(C.fonte("cap" + cap, "actions.json")))
    for a in A["actions"]:
        if a.get("label", "").startswith(rot) and a.get("rect"):
            return a["tStart"], A["video"]["durationS"]
    raise SystemExit(f"cap{cap}: sem passo com rótulo {rot!r}")


trechos, marcas = [], {}
t = 0.0
for k, bloco in enumerate(BLOCOS):
    ini, fim = (0.0 if k == 0 else L[k]), L[k + 1]
    marcas[f"L{k + 1}"] = round(max(0.0, ini - 0.9), 2)
    n = len(bloco); d = (fim - ini) / n
    for cap, rot, antes, _ in bloco:
        ts, dv = achar(cap, rot)
        t0 = max(0.0, ts - antes); t1 = t0 + d
        if t1 > dv - 0.05:
            t0 = max(0.0, dv - 0.05 - d); t1 = dv - 0.05
        trechos.append({"de": f"cap{cap}", "t0": round(t0, 3), "t1": round(t1, 3), "bloco": k + 1, "rotulo": rot})
# linha 6: o fim da gravação do próprio cap17, até completar a duração do vídeo
usado = sum(round((x["t1"] - x["t0"]) * 30) for x in trechos) / 30
resta = DUR - usado
trechos.append({"de": "cap17", "t0": round(DUR - resta, 3), "t1": round(DUR, 3), "bloco": 6, "rotulo": "fim do cap17 (cartão por cima)"})
marcas["L6"] = round(L[5] - 0.9, 2); marcas["FIM"] = round(NAR["dur"], 2)
cfg = {"saida": "cap17", "base": "cap17", "trechos": trechos, "marcas_novas": marcas}
os.makedirs(os.path.join(H, "_costura"), exist_ok=True)
json.dump(cfg, open(os.path.join(H, "_costura", "cap17.json"), "w"), ensure_ascii=False, indent=1)
for x in trechos:
    print(x["bloco"], x["de"], x["t0"], x["t1"], round(x["t1"] - x["t0"], 2), x["rotulo"][:50])
C.main(os.path.join(H, "_costura", "cap17.json"))
