# Andamento · T17 no app 1.60.10 (para retomar)

Atualizado em 18/11. Instância 54317, prioridade 17. Leia `_BRIEF_APLICAR_160.md` e só depois isto.

## Feito
- `roteiro.md`, `narracao/tts_textos.py` e `config_narracao.json`: 20 capítulos (0 a 19), 3.197 palavras (eram 1.846). Novos: 6, 13,
  15. O antigo 8 virou 9 e 10; o antigo 10 virou 12, 14 e 16. `plano.md`, `inventario.md` (seção 11), `propostas_fala.md` e
  `cenas/ilustracoes.json` (3 novas, 3 alteradas, todas `"v3": "pendente"`) atualizados.
- Mundo: `rec/t17/t17_sementes.py` (inicio + laterais `mdfe2-rejeitado` e `nfse-recebidas`), `rec/t17/t17_semente_api.py` (cadeia
  `apos-cap02`, `04`, `05`, `08`, `09`, `10`, `13` sem navegador). Handlers novos: `functions/mdfe-contingency.mjs`,
  `rpc/get_invoice_dashboard_secure.mjs`, `rpc/get_nfse_dashboard.mjs`, `rpc/get_next_nfse_number.mjs`,
  `rpc/record_fiscal_inventory_entries.mjs`; `lib/estoque_fiscal.mjs` (devoluções e NF-e recebidas com lançamento fiscal).
- `rec/t17/gerar.py` reescrito do cap04 ao cap19 (o original do 1.59 está em `/dev/shm/t17_gerar_159.py`, some no reinício).
- `rec/t17/t17_lote.sh`: lote de ensaios em sequência pela fila; uma linha por capítulo em `rec/t17/_ens/<lote>.txt`, resumo e
  previsão em `rec/t17/_ens/capNN.resumo.txt` e `capNN.prever.txt`.

## Comandos
```bash
cd /home/claude/ecoflix
python3 -I rec/t17/t17_sementes.py                                  # inicio + laterais
TUT_SENHA=<8+ caracteres> python3 -I rec/t17/t17_semente_api.py      # cadeia de sementes sem navegador (não usa a fila)
python3 -I rec/t17/gerar.py                                         # capNN.json + fake_now.json
bash rec/t17/t17_lote.sh loteN 04 08 13                             # rápido dos capítulos dados (segundo plano, prazo 7200000)
bash rec/t17/t17_lote.sh loteN 04:c                                 # completo (sem --rapido)
FAKE_PORT=54317 bash rec/run.sh down                                # no fim
```

## Falta
(ver o fim deste arquivo: resultado dos lotes)

## 28/11 · 1.60.39

Etapa 1 (preparação, sem build, sem ensaio, sem voz). A T17 estava no 1.60.10 (roteiro) e no 1.60.18 (robô, com 5 capítulos falhando
na varredura de 20/11); foi levada direto ao 1.60.39 (`origin/main` de 26/11, `bab2eb1e8`). Repositório do app só lido por `git show`.
Backups do antes: `/tmp/claude-0/-home-claude/5ab7153e-b0bb-5f91-8e7e-f0df5c647505/scratchpad/T17_*` (somem no reinício).

**O que mudou no app para a T17:**
- Menu e telas (desde o 1.60.15): um item só, **"Relatório/Estoque Fiscal"** (`config/routes.ts`), com sete abas (`NotasFiscais.tsx`,
  `ESTOQUE_FISCAL_SUBTABS`): "Saldo atual", "Posição em uma data", "Movimentações", "Relatório de estoque", "Fiscal × operacional", "NF-e"
  (`/estoque-fiscal/relatorio-nfe`) e "NFS-e". O "Fiscal × operacional" (`EstoqueFiscalTab.tsx`) separa entradas e saídas (notas −
  pedidos): cartões "Entradas com diferença", "Saídas com diferença", "Materiais conferindo", "Alertas"; colunas "Compras (pedidos)",
  "Notas de entrada", "Diferença", "Vendas (pedidos)", "Notas de saída", "Diferença"; "sem nota" / "nota a mais"; quadro "Como ler a
  diferença (notas − pedidos)". Saíram "Materiais com divergência", "Mov. Fiscal", "Delta" e "Como ler o Delta".
- Novo MDF-e (`mdfe/NovoMdfeModal.tsx`, +801 linhas; `shared/fiscal/mdfeTransportOperation.ts`): na etapa "Veículo e motorista",
  "NATUREZA DA VIAGEM" ("Carga própria" padrão, "Transporte para terceiros", "CT-e globalizado"), "CATEGORIA DO TRANSPORTADOR" ("Próprio"
  padrão, ETC, TAC, CTC, com o proprietário do veículo), "COMPOSIÇÃO" e a seção sempre aberta "CIOT e contratação do frete": selo "Sem
  CIOT"/"CIOT obrigatório", "Esta viagem possui frete contratado?" (Não/Sim), "RNTRC do emitente / transportador"; com Sim: "CIOT *",
  "CPF/CNPJ do gerador do CIOT *", "Contratante — CPF/CNPJ *" e "Contratante — Nome *" (o contratante era opcional); com Não: "CIOT não se
  aplica a esta viagem". Seguro e pagamento do frete só em "Transporte para terceiros"/"CT-e globalizado". Revisão e contingência iguais.
- `MdfeTab.tsx`: "Histórico" no menu "Ações" (diálogo único `FiscalDocumentHistoryDialog`, RPC `list_fiscal_document_history`).
- NFS-e: bloco "IBS e CBS da NFS-e" ("Ativar IBS/CBS", desligado) no passo Serviço e na Configuração Fiscal › Impostos › NFS-e;
  "Baixar PDF" gera link novo no clique. Notas Recebidas: "Importar XML" e a escolha NF-e/NFS-e em cima da aba NF-e; a NFS-e importada
  entra em `inbound_nfse` com a configuração padrão (gatilho `stamp_inbound_nfse_fiscal_config`) e aparece na aba NFS-e (com o recurso
  ativo), com "Lançar despesa / conta".
- NF-e recebida → compra (1.60.39): a conferência mostra "Produtos", "Encargos/descontos", "Total da nota" e "Registrar também no estoque
  fiscal (não altera o saldo físico)"; "Conferir na tela de compra" abre a Compra com os itens; a compra carimba a nota ("Lançada como
  compra") e o menu passa a "Lançar compra de novo…" com o aviso "Lançar esta compra de novo?".
- `SettingsSidebarLayout.tsx`: a barra de abas virou `div role=navigation` com `aria-label="Navegação da seção"` (não `<nav>`).

**Avaliação pedida (Importar XML e NF-e que vira compra):** entra **um capítulo novo, o 11 "Da nota recebida à compra"** (vinheta
COMPRA), logo depois de "Da nota recebida à despesa": a nota 3871 da Cooperativa, importada pelo "Importar XML" na T16 cap23, vira
compra (totais, estoque fiscal, tela de Compra, Pix, selo). É o par natural de "serviço vira despesa" e o único horário da trilha com
o caixa #85 aberto (14:40, como na T06). O "Importar XML" de NFS-e só é citado (cap09 L5 e cap11 L2), sem importar outra nota: a lista
de NFS-e é a mesma do cap10. Fica de fora: o "Importar nota" pela chave (já citado na T16) e encargos na nota (ver achado 2 da T16).

**Aula: 21 capítulos (0 a 20), 3.197 → 3.526 palavras.** Novo: 11. Renumerados: 11→12 ... 19→20 (`roteiro.md`, `tts_textos.py`,
`cenas/ilustracoes.json`, `gerar.py`, sementes). Alterados: 00 (menu), 04 (L7 a L13 e o menu Ações), 06 (Tela), 08 (Tela), 09 (Tela da
faixa e L5), 12 (navegação, L1 e L8), 13 (L1), 17 (refeito para a tela nova), 20 (L2 e Tela). Nenhum capítulo tirado.
`roteiro.md` × `tts_textos.py`: 0 diferença linha a linha.

**Frases trocadas** (★ = muda informação de funcionamento; nenhuma fala de plano ou cobrança mudou):
| Cap/linha | Antes | Depois |
|---|---|---|
| ★ 00 L3 | ...em Transporte, em Notas de Serviço, no Estoque Fiscal e nos Relatórios Fiscais. | ...em Transporte, em Notas de Serviço e no Relatório e Estoque Fiscal. |
| ★ 04 L7 (nova) | (era "Continuar. No veículo, o caminhão truck...") | Continuar. Primeiro, a natureza da viagem: carga própria, porque a mercadoria é da Recicla Vale. E na categoria do transportador fica Próprio, porque o caminhão também é dela. |
| 04 L8 | (a antiga L7 sem "Continuar.") | No veículo, o caminhão truck, e no motorista, o Edson. Como a Frota está completa, não falta nenhum dado. |
| 04 L10 | Aqui embaixo fica o frete de terceiros. O CIOT é um código... | Embaixo fica o CIOT e a contratação do frete. O CIOT é um código... |
| ★ 04 L11 | Nesse caso, vão aqui o registro do transportador na ANTT, o código do CIOT, com doze dígitos, e o CPF ou CNPJ de quem gerou o código. Os dois últimos andam juntos: um não entra sem o outro. + E, se quiser, quem contratou o frete. | Nesse caso, a resposta aqui é Sim. Aí a tela pede o código do CIOT, com doze dígitos, o CPF ou CNPJ de quem gerou o código, quem contratou o frete e o registro do transportador na ANTT. |
| 04 L13 | ...sem cobrar frete. Então fica em branco. | ...sem cobrar frete. Então fica no Não, e a tela confirma: o CIOT não se aplica a esta viagem. |
| ★ 09 L5 | ...Se uma nota não aparecer, peça o PDF ao prestador e lance a despesa na mão. | ...Se uma nota não aparecer, peça o XML ao prestador: ela entra pelo Importar XML, que a gente vê daqui a pouco. |
| ★ 11 (novo, 9 linhas) | (não havia) | ver `roteiro.md`; as que afirmam funcionamento: L2 "Por ele entra também a nota de serviço de uma cidade que ainda não está no sistema nacional. Com o recurso ativo, ela vai pra aba de serviço e vira despesa como as outras."; L4 os totais; L6 "registrar também no estoque fiscal... o estoque do pátio fica por conta da compra"; L9 "o sistema avisa antes, pra mesma nota não entrar duas vezes no estoque". |
| ★ 12 L1 | ...Em Relatórios Fiscais, a primeira aba é a das notas de mercadoria. ... | ...No menu, em Relatório e Estoque Fiscal, fica a aba NF-e, das notas de mercadoria. ... |
| 12 L8 | A segunda aba é o mesmo relatório pras notas de serviço... | A aba do lado, NFS-e, é o mesmo relatório pras notas de serviço... |
| ★ 13 L1 | ...Ele abre no Saldo atual, com o saldo fiscal de cada material. | ...Ele fica na mesma tela, na primeira aba, Saldo atual, com o saldo fiscal de cada material. |
| ★ 17 (era 16) | Delta único: "Na última aba, o fiscal e o operacional ficam lado a lado..."; "quantos materiais deram diferença e quantos têm alerta"; "Repara no metal amarelo: mil e cem quilos de diferença."; "Seiscentos são de uma venda..."; "Os outros quinhentos vêm do caso mais comum..."; "Este quadro, Como ler o Delta..." | Por direção: "Agora, a aba que compara o fiscal com o operacional: as notas e os pedidos ficam lado a lado..."; "o sistema separa as entradas e as saídas: quantos materiais deram diferença nas compras, quantos nas vendas, quantos conferem e os alertas."; "Nas entradas, quinhentos quilos comprados e nenhuma nota: a tela marca sem nota."; "Nas saídas, seiscentos quilos de nota a mais. Foi uma venda pra Fundição..."; "Este quadro, Como ler a diferença..." (500, 1.100 e +600 do mundo base: **conferir na tela no ensaio antes da voz**) |
| 20 L2 | ...ativou as notas de serviço recebidas e lançou uma delas como despesa. | ...ativou as notas de serviço recebidas, lançou uma delas como despesa e levou a nota da cooperativa até a compra. |

**Robô (`$TUT_HOME/rec/t17/gerar.py`, cópia em `T17/rec/`):** funções e `Cap()` renumerados; `FAKE_NOW` até 20; `NAV =
"[aria-label='Navegação da seção']"`; cap00 um item no menu; cap04 natureza/categoria, "frete contratado?" Sim e volta a Não; cap09 espera a
faixa real; cap11 novo; cap12 entra pelo menu "Relatório/Estoque Fiscal" e clica na aba "NF-e"; cap13 clica na aba "Saldo atual";
cap17 refeito. `SEMENTE`/`LATERAL` novos (11 = `apos-cap10` + `compra-coop`). `t17_lote.sh` (00 a 20, semente do 14) e
`t17_semente_api.py` (`apos-cap14`). `capNN.json` e `fake_now.json` regerados com a voz estimada.
**Sementes:** `t17_sementes.py` rodado (a `inicio` ganhou a NF-e 3871 da Cooperativa, `origem` "manual", sem número; lateral nova
`compra-coop` com o caixa #85 aberto às 08:31, R$ 1.500,00); `apos-cap13.json` renomeado para `apos-cap14.json` (nas duas cópias).
**Mundo:** além dos handlers da T16 (`inbound-xml-import`, `list_fiscal_document_history`, `set_inbound_fiscal_entries`, `get_invoices_paged`,
`lib/eco.mjs`), `functions/plugnotas-nfse-dfe-sync.mjs` ganhou o ramo "sefin" da função real (responde "A consulta direta ao Ambiente
Nacional é automática. As novas NFS-e aparecerão após a próxima rodada do motor fiscal." sem trazer notas; antes trazia as duas na hora,
o que derrubava o cap09). Só a T17 usa essa edge. `config_narracao.json`: 4 números novos da legenda.

**Etapa 2 (depois que a T21 fechar: o build troca o `app/dist` e derruba a 8080).** Disco `/` ~2,1 GB (o dist tem 94 MB; o `dist.novo`
temporário mais 94 MB); `/dev/shm` ~6,3 GB livres.
```bash
cd /home/claude/ecoflix
cp -a app/dist /dev/shm/app-dist-1.60.22                       # o 1.60.22 para remendos das aulas já entregues
rm -rf /dev/shm/ecoflix-src39 && mkdir -p /dev/shm/ecoflix-src39
git -C /home/claude/ecosistema2-f3f6b533 archive bab2eb1e8 | tar -x -C /dev/shm/ecoflix-src39
(cd /dev/shm/ecoflix-src39 && npm_config_cache=/dev/shm/npm-cache-ecoflix nice -n 10 npm ci --no-audit --no-fund --ignore-scripts > /dev/shm/npm-ci-39.log 2>&1)
rm -rf /dev/shm/npm-cache-ecoflix
APP_SRC=/dev/shm/ecoflix-src39 APP_WORK=/dev/shm/ecoflix-src39 bash rec/setup-app.sh > rec/setup-app-39.log 2>&1
flock /home/claude/ecoflix/.heavy.lock env APP_WORK=/dev/shm/ecoflix-src39 BUILD_MEM_MB=4096 nice -n 10 bash rec/run.sh build
rm -rf /dev/shm/ecoflix-src39/dist && bash rec/run.sh app && cat app/dist/.versao-app   # 1.60.39
```
(se o `vite build` morrer por memória, como no 1.60.22, repetir só a linha do `flock`). Opcional, só se o ensaio pedir: schema do
1.60.39 (`node rec/fakebase/tools/gen-schema.mjs /dev/shm/ecoflix-src39/src/integrations/supabase/types.ts --out rec/mundo/schema.json`,
e copiar para `perfis/ecoflix/mundo/`): vale para todas as aulas.
- **Ensaio** (lote em segundo plano, pela fila): T16 instância 54316 (`FAKE_NOW=2026-11-10T08:30:00-03:00`): `bash rec/t16/t16_lote160.sh
  --junto 0 1 2 ... 24 --completo 04 15 20 23` (recaptura `apos-cap03` a `apos-cap23`). T17 instância 54317 (FAKE_NOW por capítulo, do
  `fake_now.json`): `bash rec/t17/t17_lote.sh lote39` (rápido 00 a 20, regrava a cadeia) e depois `bash rec/t17/t17_lote.sh lote39c 04:c
  11:c 17:c`. Conferir na tela: cap17 (500, 1.100 e +600), cap11 (total R$ 7.550,00, Pix, selo, sem "Atualizar os preços?"), cap09 (a
  faixa), cap04 (a pergunta do frete).
- **Voz** (ElevenLabs, ~1,01 crédito por caractere, conferido na T05 e na T25): T16 29.675 caracteres → **~30,0 mil créditos**; T17
  19.931 → **~20,1 mil**; total ~50 mil (o saldo renovou hoje: 676,5 mil). Só depois do ok do Kaik nas frases ★ das duas aulas.
- **Ilustrações v3:** T16 com a DANFE do Kaik (ilu20c e ilu24b) e as que já estavam pendentes; T17 sem cena nova (o cap11 é tela);
  ilu10_fiscal_operacional com o "nota a mais" e a nova janela (cap17 L5 "Foi" a L6 "diferente").
- **Fechamento:** gravação final com a voz real (`gerar.py` de novo com os `capNN.json` da voz), montagem, legendas, varreduras (tela
  parada e balão), entrega.

**Riscos:** (1) T17 sem ensaio desde o 1.60.18 e com 9 capítulos mexidos: contar com um 2º lote. (2) Números do cap17 vêm do mundo base
(conferir antes da voz). (3) DANFE de homologação ("SEM VALOR FISCAL", destinatário trocado pela homologação, modelo de 01/12). (4) O
seletor `nav[aria-label='Navegação da seção']` também está na T18, T19 e T25: quebra se forem regravadas no 1.60.39. (5) Remendos das
aulas já entregues precisam do dist 1.60.22 guardado. (6) A compra do cap11 não segue para os capítulos seguintes (eles partem da
`apos-cap10`/`apos-cap14`): o cap13 não mostra a latinha e o PET no estoque fiscal; nada na fala depende disso.

## 02/12 · 1.60.45

App: HEAD do repositório (`327e37602`, `APP_VERSION` 1.60.45) × 1.60.39 (`bab2eb1e8`), só `git show`/`git diff`. Backups do antes em
`/tmp/claude-0/-home-claude/5ab7153e-b0bb-5f91-8e7e-f0df5c647505/scratchpad/` (`T17_*_139.*`, `t17_gerar_139.py`; somem no reinício).
Detalhe do que mudou no app (NCM, Notas Recebidas, menu) em `T16/andamento_160.md`, mesma seção.

**O que mudou no app para a T17:**
- **Menu lateral recolhido** (1.60.45, `c22aea330`): toda ida ao menu (caps 00, 01, 07, 09, 11, 12 e 18) começa com o cursor entrando no
  ícone de "Fiscal & Ambiental"; o menu abre por cima da tela e o grupo, aberto pelo setup, continua aberto.
- **Notas Recebidas** (`e29d42b30` e vizinhos): sem os títulos "Notas emitidas contra o seu CNPJ" e "Notas de serviço emitidas contra o seu
  CNPJ"; "Recurso ativo", "Importar nota" (NF-e) ou "Importar XML" (NFS-e), "Sincronizar agora" e "Última sincronização ..." na faixa das
  abas NF-e/NFS-e; escolha Lista/Kanban. O **"Importar XML" saiu da aba NF-e**: fica na aba NFS-e (importa NFS-e ou NF-e: "NF-e importada
  com sucesso. Ela está disponível na aba NF-e."). Afeta cap09 L5 e cap11 L2.
- **Exportação Contábil:** a barra pronta diz "Exportação contábil pronta", seguido do nome do arquivo (era "Exportação pronta"); o toast segue
  "Exportação pronta" (cap18, só Tela).
- Sem mudança de tela: MDF-e (nada em `mdfe/`; o Histórico só mudou cores), NFS-e emitida (só os selos da fila do motor, que o falso não
  usa), Relatório/Estoque Fiscal, Fiscal × operacional, Kardex fiscal e Exportação Contábil (diálogo). O Relatório de Estoque e o Kardex
  do 1.60.40 a 1.60.43 são do estoque operacional (fora da aula). O Tomador da NFS-e busca também por CPF/CNPJ (filtro no navegador).

**Frases trocadas** (★ = muda informação; nenhuma fala de plano ou cobrança; 3.526 → 3.525 palavras; `roteiro.md` × `tts_textos.py` com
0 diferença). A cap12 L5 não é mudança do 1.60.45: o cartão "Entrada" já não abria no 1.60.39 sem nota recebida no período
(`VisaoGeralTab.tsx`, `entradaExpandivel`); o roteiro de 28/11 nunca tinha sido ensaiado e o ensaio de hoje mostrou:
| Cap/linha | Antes (1.60.39) | Depois (1.60.45) |
|---|---|---|
| ★ 09 L5 | Uma dica: só chega aqui a nota de cidade que já entrou no sistema nacional. Se uma nota não aparecer, peça o XML ao prestador: ela entra pelo Importar XML, que a gente vê daqui a pouco. | Uma dica: só chega aqui a nota de cidade que já entrou no sistema nacional. Se uma nota não aparecer, peça o XML ao prestador: ela entra por este Importar XML, aqui em cima. |
| ★ 12 L5 | Clicando na Entrada, ela se abre. Em outubro, as nove notas foram emitidas pela própria Recicla Vale, nas compras de pessoa física. As notas que os fornecedores emitem contra ela aparecem aqui, numa linha separada. | Embaixo da Entrada aparece quantas notas foram: em outubro, nove, todas emitidas pela própria Recicla Vale, nas compras de pessoa física. Quando entram notas de fornecedor, o cartão separa as emitidas e as recebidas, e abre com um clique. |
| ★ 11 L2 | Ela entrou por este Importar XML. Por ele entra também a nota de serviço de uma cidade que ainda não está no sistema nacional. Com o recurso ativo, ela vai pra aba de serviço e vira despesa como as outras. | Ela entrou por este Importar nota, com o arquivo XML. Já a nota de serviço de uma cidade que ainda não está no sistema nacional entra pelo Importar XML da aba NFS-e, e vira despesa como as outras. |
Tela atualizada também em 00 L3, 01 L1, 07 L1, 09 L1 e L4 (a faixa termina em "Busca solicitada no Ambiente Nacional. A lista
atualiza automaticamente em até 10 minutos."), 10 L3, 11 L1, 12 L1 e L6, 17 L3 e L5 (números conferidos), 18 L1 e L8.

**Robô:** `gerar.py` (+ cópia em `T17/rec/`): `VERSAO` lida do dist do 1.60.45 (`T17_DIST`, padrão `/dev/shm/ecoflix-src45/dist`) e
`STORAGE` com `__mostrarAvisoVersao` (o gravador forçaria a versão do `app/dist`, 1.60.22, e o "Sistema atualizado" entraria no vídeo);
`TRILHO_FISCAL` + `entra_menu()`; `setup_em(menu=...)` entra no trilho, abre o grupo, sai e espera recolher; cap01 com o setup do grupo;
`PAGINAS` das recebidas espera a "Auto Peças Vale Forte"; cap09 L5 passa no "Importar XML"; cap11 L2 no "Importar nota" e na aba NFS-e;
cap17 lê a linha do metal amarelo (os números da fala). `t17_fila.sh`: `APP_URL=http://127.0.0.1:8081`,
`APP_ORIGIN=https://ecosistematecnologia.com.br` e trava de versão do dist (`T17_VERSAO`, padrão 1.60.45). Mundo: nada novo para a T17.

**Ensaio rápido (02/12, 1.60.45 na 8081 com `APP_ORIGIN=https://ecosistematecnologia.com.br`, instância 54317 com o FAKE_NOW de cada
capítulo):** `t17_lote.sh lote45 00 01 07 09 10 11 12 17 18` (uma senha por capítulo: com a T21 pondo seis senhas de cada vez na fila,
cada capítulo esperava ~10 a 40 min; parado depois do cap11) e, depois, `t17_junto.sh` (novo: os capítulos numa senha só, como o
`--junto` da T16): `lote45b 12 17 18 11 01 09` e `lote45c 12`. Resultado final: **0 passo falho nos 9 capítulos (00, 01, 07, 09, 10, 11, 12, 17 e
18)**; cap12 com 0 falho depois da fala nova ("97.315,00" e "9 notas" conferidos). Conferências sem DIFERENTE (cap11: Cooperativa R$ 7.550,00, totais e a compra; cap18: "21 notas no período",
12 saída, 9 entrada, "Destinadas: 0 XML(s)"). Sementes regravadas: `apos-cap09` e `apos-cap10`.
Acertos no caminho: (1) cap01 e cap18: o menu aberto cobre a esquerda (até ~256 px) enquanto o mouse está nele; a aba Manifestos e a
sub-aba Saída ficam embaixo ("ponteiro não está sobre o alvo"): o cursor sai pela direita e espera 0,8 s; (2) cap09: a faixa muda de
"A consulta direta ao Ambiente Nacional é automática..." (edge, 1ª busca) para "Busca solicitada no Ambiente Nacional..." (o auto-sync da
aba, fonte "sefin"): o robô espera a segunda; (3) cap11: o toast "Itens da nota carregados em um pedido novo" (9 s) fica em cima do
Finalizar: o robô espera ele sumir (já era assim no 1.60.39); (4) cap12: o cartão Entrada não abre em outubro (fala trocada, acima).
**Números do cap17 na tela (metal amarelo, outubro):** Entradas "500 | 0 R$ 0,00 | -500 sem nota"; Saídas "500 | 1.100 R$ 35.090,00 |
+600 nota a mais". Batem com a fala ("quinhentos quilos comprados e nenhuma nota", "seiscentos quilos de nota a mais"): nada mudou. A
linha também tem o selo "Saldo negativo" (a fala não cita).
Atraso previsto (`prever.py`, voz ESTIMADA): cap11 6,5 s na L8 (a espera do toast; a previsão soma a espera inteira e é pessimista: com
a voz real o Finalizar vem ~9 s depois do Conferir), cap18 1,9 s ("Exportação Contábil", a saída do menu), os outros abaixo de 0,6 s.

**Falta:** ensaio completo da aula toda no 1.60.45 (02 a 06, 08, 13 a 16, 19 e 20 não foram ensaiados no 1.60.45; não mudaram de tela, mas
a T17 nunca tinha sido ensaiada no 1.60.39), completos dos capítulos mexidos, voz depois do ok do Kaik nas frases ★.

## 02/12 · ensaio completo 1.60.45
Cadeia 00 a 20 numa senha (`t17_junto.sh ens1202 00 ... 20`, instância 54317 com o FAKE_NOW de cada capítulo) e `ens1202b 16`: **21 capítulos, 0 passo
falho, 0 DIFERENTE, 0 SEM ALVO, nenhuma tela branca** (folhas `rec/t17/_ens/t17-capNN.contact.jpg`, resumos `capNN.resumo.txt`, previsões `capNN.prever.txt`,
relatório `_ens/ens1202.txt` e `ens1202b.txt`).
- **cap11 (toast sobre o Finalizar):** `gerar.py` (e a cópia em `T17/rec/`) agora fecha o aviso pelo X do próprio app (sonner `[data-close-button]`)
  no fim da L7, antes do Finalizar; sem CSS. O atraso da L8 sumiu (maior atraso do cap11 agora 2,7 s na L9, a volta pelo menu depois do pagamento).
- **cap16 (nunca ensaiado):** o clique em "Filtros" usava `button[aria-expanded]` e caía no campo de busca do material (o painel não abria, `#history-search`
  não existia). Hoje `button[aria-label^='Filtros']`: 0 falho; conferências "1249 estorno 320 kg com o motivo" e "1253 CFOP 1202" OK.
- Números conferidos nas falas (cap11 R$ 7.550,00; cap12 "9 notas"; cap17 -500/+600; cap18 "21 notas") sem DIFERENTE.
- Atraso previsto (voz ESTIMADA): **cap08 6,5 s na L14** (espera da consulta automática da NFS-e ficar "Autorizada", ~7 s; o roteiro já prevê 8 s; hoje a L14 é
  curta), cap04 3,1 s (L24), cap11 2,7 s (L9), cap18 1,6 s, cap05 1,3 s, cap08 L11 1,2 s; os outros abaixo de 1 s. O cap08 pede decisão: cobrir a espera na
  edição (acelerar) ou a fala da L13 ganhar uma frase. Não mexi na fala.
- Os caps 19 e 20 são só ilustração/montagem (1 a 2 passos, tela parada): ok.
- Nenhuma fala mudou; nenhuma proposta nova.

## 03/12 · fechamento
**Gravação final com a voz real (1.60.45 na 8081, instância 54317):** 21 capítulos, **0 passo falho, 0 DIFERENTE, 0 SEM ALVO**, todos com maxLate < 0,8 (cap00 0,76; 01 0,45;
02 0,71; 03 0,10; 04 0,75; 05 0,25; 06 0,54; 07 0,14; 08 0,32; 09 0,07; 10 0,38; 11 0,69; 12 0,65; 13 0,39; 14 0,09; 15 0,66; 16 0,48; 17 0,76; 18 0,66; 19 0,12; 20 0,10).
O "DIFERENTE 1" de cada linha do `final.log` era só a contagem da linha de cabeçalho do resumo ("conferências tela x fala: N feitas, 0 DIFERENTE(S)"): nenhuma conferência divergiu.
O TimeoutError do cap01 (00:20) era o `/login` do aquecimento com o app ainda subindo; com a 8081 de pé, a mesma gravação passou.
**Respiros** (`pausas.py`, pontos em s da narração original; nenhuma fala mudou): cap01 `1.44:0.9`; cap03 `0.0:1.3`, com a aba Manifestos saindo em `at=0.2` (a aba custa 2,3 s e a fala já
chegava em "Configurações"; o respiro no começo só vale porque o clique sai antes da primeira palavra; mark L1 em 0); cap05 `16.04:1.8 17.48:1.6 27.85:1.8 29.33:1.2 34.81:4.0` (mais o
`menu` 2,4 e `noScroll` nos hovers das Ações, do dia anterior); cap06 `9.52:1.3` (+ `A(2,'menu',2.0)`); cap14 `8.76:1.0`; cap16 `33.90:1.3` com o clique em "Cobre mel" ancorado em
"devolução?" (o filtro leva ~3 s e a fala "Fundição ... quarenta" tem 2 s). O `pausas.py` recusa ponto dentro de voz (energia > -60 dB): onde só havia vão assim, o respiro foi para o começo
do capítulo e o passo lento passou a sair antes da fala. Lição: respiro antes de dois passos ancorados em palavras próximas os desloca juntos; para ganhar tempo, o respiro tem de cair ENTRE eles
ou o primeiro passo tem de sair mais cedo.
**cap08 L14:** a NFS-e fica Autorizada em ~107,4 s (a fala volta em 108,2); `acelera [[103.6, 107.2, 4]]` no `out/ajustes.json` cobre a espera (voz em silêncio) sem mudar a fala.
**Câmera:** cap04 (clique em "Veículo", 90% visível) e cap08 (tecla Escape, 45%) reprovavam a checagem; `camera.depth 1.6` nos dois (1,8 no resto). Zooms extras nos 3 trechos mais longos parados
(cap08 ISS/retenções, cap12 três cartões, cap17 linha do metal amarelo; `zooms_extra`).
**Ilustrações:** as que faltavam (ilu15_estorno, ilu15_devolucao, ilu10_fiscal_operacional, ilu12_pacote) renderizadas pela fila, 0 piscada, folha de quadros vista (sem texto cortado, nada
inventado). As antigas só mudaram de `at` (os respiros caíram antes das janelas; durações iguais), então ficaram como estavam.
**Mix:** `t17_mix.py` e `t17_music_bed.py` trocados pelas versões em blocos/float32 da T16 (antigas em `*.antigo.py`): aula de 23:45, **-16,3 LUFS, pico -3,7 dBTP**.
**Varredura final** (`varrer_final.py` 6 s): 32 paradas >= 6 s, todas com a voz explicando o que está na tela (formulário do MDF-e, janelas, tabelas); as 3 piores (25, 19,5 e 18 s nos
caps 08, 12 e 17) caíram para 6 a 11 s com os zooms; ficam >= 15 s: cap01 16,5 s (a dica "quem precisa emitir depende da operação e do estado", tela do Transporte vazia; sem ilustração
prevista), cap04 15 s (revisão do MDF-e, voz na contingência) e cap20 40 s (resumo falado sobre a lista com Rejeitado e Encerrado, que é o que a fala resume). Verde no canto: 25 quadros, todos
selos "Autorizada"/"Pronta pra emitir"/botão do app, nenhum balão do WhatsApp. "Branco" >= 3 s: 6, todos formulários/tabelas brancas com zoom, nenhuma tela vazia.
Números conferidos na tela (evals do robô): cap11 R$ 7.550,00; cap12 97.315,00 e "9 notas" (saldo 71.625,00 na tela); cap17 "-500 sem nota" e "+600 nota a mais"; cap18 "21 notas, 12 saída, 9 entrada".

**03/12 · fechamento 2 (cobertura das 2 telas paradas):** `ilu01_dica` (cap01, "Uma" a "contador", estação B da mesma página do cap 1, janela 32,36 a 47,58 s) e `ilu20_recap` (cap20, de "a gente" a "Até lá!", 1,58 a 42,41 s, três grupos Transporte / Serviço / Contador com 14 itens acesos nas frases e, no fim, o cartão "No próximo tutorial: a parte que mantém a licença da sua empresa de pé"). Auditoria `--larg 1422` aprovada, 0 piscada. Refeitos só cap01 e cap20, finish, legendas (`--linha 32`) e entrega. `entregar.py` da T17 não lia `A_KB` (fixo em 80): agora lê a variável; prévia com áudio 64 kb/s. Varredura 6 s: paradas 1:23,5 (16,5 s) e 23:01 (40,5 s) sumiram (32 para 30 paradas, o resto idêntico).
