# T16 · andamento (app 1.60.22, tela 1600x900; passadas de 18/11, 19/11 e 20/11)

## Feito
- 18/11 (1.60.10): 25 capítulos (eram 19), sementes `seeds-extra/t16/`, `t16_lote160.sh`, handlers `rpc/nfe_emissao_sem_rede.mjs` e
  `functions/plugnotas-upload-certificate.mjs` (ver `cobertura_160.md` e `inventario.md` seção 15).
- 20/11 (1.60.18 e 1.60.22; handoff fiscal de 19/11; `inventario.md` seção 16): 14 linhas de fala trocadas e 1 tirada no `roteiro.md`
  e no `narracao/tts_textos.py` (5.261 → 5.264 palavras; os dois conferidos linha a linha):
  cap01 L2 "Relatório/Estoque Fiscal" (uma tela só); cap04 L2 a lupa do CNPJ (sem clicar) e L4 o endereço próprio do CNPJ padrão;
  cap06 L6 dica do número já usado (rejeição 539 → Rejeitada, 1.60.21); cap09 L3 sem anunciar Homologação ("Toda nota nova abre em
  Produção"); cap11 sem a linha da Pré-visualização (no 1.60.22 a aba só tem a DANFE real, que o backend falso não gera: proposta em
  `propostas_fala.md`); cap15 L9 "Reemitir NF-e"; cap16 L3 "Cancelamento enviado"; cap16 L9 sem o PDF da CC-e (não existe no motor
  próprio) e sem "vale sempre a última" (não está no código); cap17 L6 sem citar o DANFE (lê o aviso da tela); cap20 L3 Comprovante
  (Notinha) com o PDF, L4 DANFE só "pronto pra imprimir" (saíram "visual mais limpo" e "1º de dezembro"), L9 sem a aba Homologação;
  cap22 L3 sem o DANFE recebido (o falso não gera); cap24 L3 sem "a pré-visualização".
- Robô (`$TUT_HOME/rec/t16/gerar.py`, `VERSAO = '1.60.22'`): cap01 um item só no submenu; cap04 a lupa e as duas opções do Endereço
  Fiscal; cap06 a última nota na dica; cap11 sem a Pré-visualização (L11 = Emitir Nota); cap15 `emite_e_espera(..., botao='Reemitir
  NF-e')`; cap16 sem o "PDF"; cap17 zoom no aviso da coluna Item; cap20 `POPS` no setup, clique em "Comprovante (Notinha)" e `PDF_JS`
  depois dele e do "Download DANFE", sem a aba Homologação. `t16_pdf.py` (novo) grava os PDFs em `rec/t16/arquivos/` (o lote roda
  ele depois do cap20). `t16_lote160.sh`: `--completo` no meio da lista e trava de versão do build (`T16_VERSAO`).
- Handler novo (só da T16): `rec/mundo/handlers/rpc/get_invoice_for_print.mjs` (migration 20260925042000).
- `cenas/ilustracoes.json`: 3 entradas `"tipo": "comprovante"`, `"cena": "pdf"` (ilu20b Notinha, ilu20c DANFE, ilu24b DANFE no resumo).

## Ensaio (instância 54316, FAKE_NOW 2026-11-10T08:30:00-03:00)
```bash
cd /home/claude/ecoflix
FAKE_NOW=2026-11-10T08:30:00-03:00 FAKE_PORT=54316 bash rec/run.sh fake
bash rec/t16/t16_lote160.sh --junto 0 1 2 ... 24 --completo 15 16 20   # rápido em ordem (a cadeia de sementes depende da ordem), depois completos
cat rec/t16/_ens/_lote.txt rec/t16/_lote.txt                    # uma linha por capítulo; resumo em t16-capNN.resumo.txt
FAKE_PORT=54316 bash rec/run.sh down
```

## Estado dos ensaios
- Lote 1 (20/11, 1.60.22, uma senha da fila por capítulo): morreu nas 2 h com só cap00 e cap01 feitos (rápido, 0 falho); cada
  capítulo esperava ~50 min na fila.
- Lote 2 (`--junto`, uma senha só): **25 de 25 no rápido com 0 passo falho**, conferências tela × fala sem DIFERENTE, sementes
  `apos-cap03` a `apos-cap23` recapturadas no 1.60.22 (a cadeia 1252 → 1253 → 1254 fechou). Completos 15, 16 e 20: 0 falho; maxLate
  1,76 s (cap15, "#1252 Autorizada": espera da consulta de status de 5 s), 1,03 s (cap16, reabrir a Carta de Correção), 1,67 s
  (cap20, L9). Avisos na tela só os pedidos pelo roteiro (cap12 "Nenhum caixa...", cap14 NCM), mais o cap15 (NCM inválido no meio da
  digitação: agora o NCM é colado de uma vez). O PDF do Comprovante (Notinha) não veio ("SEM JANELA": a aba abre depois da RPC; o
  `PDF_JS` agora espera até 20 s). O DANFE veio: `rec/t16/arquivos/cap20-danfe-1250.pdf` (o fictício do backend falso).
- Lote 3 (`--junto`): rápido 15 e 20 com 0 falho (cap15 sem aviso; os dois PDFs do cap20 em `rec/t16/arquivos/`: o Comprovante
  (Notinha) real da 1250 e o DANFE fictício). Completos 05 09 11 12 13 14 15 17 18 20 22 24 (e 16 do lote 2): **0 passo falho em
  todos**, conferências sem DIFERENTE. Atraso acima de ~1 s, com a voz ESTIMADA e a máquina dividida: cap11 4,2 s ("Soma das
  parcelas", depois do calendário dos vencimentos), cap12 5,7 s (o caixa do Marcos, depois da troca de data), cap13 5,4 s (Incluir o
  papelão, trecho acelerado), cap14 3,3 s (os itens), cap20 1,9 s (L9), caps 15, 17 e 18 ~1,6 s (a autorização chega na consulta de
  status de 5 s), cap22 1,3 s, caps 05 e 24 1,2 s; 09 e 16 ~1,0 s.
- Só no rápido: 00 01 02 03 04 06 07 08 10 19 21 23.

## Falta
- Voz de verdade: depois do ElevenLabs, `python3 -I rec/t16/gerar.py` e completos dos capítulos acima de 1 s (11, 12, 13, 14 primeiro).
- Mundo base (pedido): `plugnotas-emit` falso atender `action: "preview_danfe_fiscal"` (a Pré-visualização do 1.60.21+ só tem a DANFE
  real; proposta de fala em `propostas_fala.md`) e um DANFE realista no `plugnotas-download` (o de hoje é um PDF de 5 linhas, no
  modelo de antes de 01/12). A IE da Fundição no mundo (6846208254) tem 10 dígitos e aparece no comprovante; SP usa 12.
- Ilustrações: as 3 entradas `comprovante` estão com `"v3": "pendente"` (a cena é do coordenador).
- Instância 54316 derrubada no fim de 20/11.

## 28/11 · 1.60.39

Etapa 1 (preparação, sem build, sem ensaio, sem voz). App `origin/main` de 26/11 (`bab2eb1e8`, 1.60.39), comparado com o 1.60.22
(`bea545ecf`) só por `git show`/`git diff` (repositório do app intocado). Backups do antes em
`/tmp/claude-0/-home-claude/5ab7153e-b0bb-5f91-8e7e-f0df5c647505/scratchpad/T16_*` (somem no reinício).

**O que mudou no app para a T16** (arquivo do 1.60.39):
- `pages/ConfiguracaoFiscal.tsx`: a seção "Impostos (padrão)" virou **"Impostos"** (sublabel "NF-e, NFC-e e NFS-e") com as abas internas
  "NF-e e NFC-e" (o `ImpostosTab` de sempre) e "NFS-e" (`nfse/NfseIbsCbsFields.tsx`, "IBS e CBS da NFS-e", desligado). Seletores por id
  (`#tab-btn-impostos`): o robô não quebra. `ImpostosTab.tsx` só mudou o Crédito do Simples (fora do Lucro Real).
- `NotaFiscalHistorico.tsx` → `FiscalDocumentHistoryDialog.tsx` (RPC nova `list_fiscal_document_history`, migration 20261126183000):
  "Histórico da NF-e", "Tentativas, consultas e respostas do processamento fiscal.", eventos "Transmissão do documento fiscal" (Registro)
  e "Documento rejeitado" (Erro) para os `nfe_events` da 1252, "2 evento(s)", botão "Fechar". Sem handler, o falso devolvia lista vazia.
- `NotaFiscalPreview.tsx`: no Visualizar da rejeitada, o botão "Editar e reemitir com novo número" (o menu continua com os dois).
- `NotaFiscalListFilters.tsx`: o "Filtros" é um painel ("Filtros", "Limpar", seção "Status"); emitente só com mais de um CNPJ
  (`get_invoices_paged` ganhou `p_fiscal_config_ids`, migration 20261126180000).
- `notas-recebidas/NotasRecebidasTab.tsx`: em cima do painel, a escolha "NF-e" / "NFS-e" (`InboundNfseList.tsx`, lista simples sem ações)
  e o botão **"Importar XML"** (`hooks/useInboundXmlImport.ts` → edge `inbound-xml-import`: até 2 MB, sem DOCTYPE, recusa evento fiscal,
  NF-e só com `cStat` 100, chave = protocolo, destinatário = CNPJ da empresa; toast "NF-e importada com sucesso."). O "Importar nota"
  (chave ou XML, fila `dfe_inbound_import_jobs`) continua no painel. Toast "XML solicitado à SEFAZ" virou "Aguardando a Receita".
- `ImportNfeXmlDialog.tsx` (Lançar compra…): quadros "Produtos", "Encargos/descontos" e "Total da nota" e a caixa "Registrar também no
  estoque fiscal (não altera o saldo físico)" (era "Contar também no estoque fiscal"). A compra em si (tela de Compra) não mudou.
- Backend sem tela: motor fiscal próprio para quem tem o módulo (1.60.24), ciência automática (1.60.33), cota sem o histórico do DF-e
  (20261124190000), overrides da nota sobre cenários (fd20b0b7e). Nenhuma frase da aula muda por eles.
- `components/ui/tabs.tsx` e `SettingsSidebarLayout.tsx`: abas com setas de rolagem (`HorizontalScrollArrows`); a barra de seções virou
  `div role=navigation` (não `<nav>`): a T16 usa os ids, a T17 foi corrigida. `SidebarAutoCollapse` (recolhe o menu uma vez entre 1280
  e 1535 px): a gravação é 1600 px, fora da faixa.

**Aula (25 capítulos, nenhum novo nem tirado; 5.264 → 5.318 palavras):**
- cap02 L2/L3 e ilustração: rótulo "Impostos". cap04 L6: Tela com as abas "NF-e e NFC-e" / "NFS-e"; fala nova (abaixo).
- cap15 L4: Tela do Histórico novo (fala igual). cap20 L4: a cena do papel é a DANFE de exemplo do Kaik (pendente); L9: o painel
  "Filtros" (fala igual). cap21 L1: Tela com "Importar XML" e "NF-e"/"NFS-e" (fala igual).
- **cap23 refeito** (8 linhas, era 7): "Importar XML" no lugar do "Importar nota" + aba "Arquivo XML"; nova L4 (o "Importar nota" pela
  chave, sem clicar); a última linha leva para a T17 (a compra é o cap11 de lá). cap24 L5/L6: Tela.
- `narracao/tts_textos.py` e `roteiro.md` conferidos linha a linha (0 diferença, com a tabela de pronúncia).

**Frases trocadas** (para o Kaik aprovar antes da voz; as marcadas ★ mudam informação de funcionamento):
| Cap/linha | Antes | Depois |
|---|---|---|
| 04 L6 | Passo três, os impostos. Primeiro, o regime tributário. ... | Passo três, os impostos. Eles ficam separados por documento, e a gente fica na aba da NF-e. Primeiro, o regime tributário. ... |
| ★ 23 L2 | Clico em Importar nota, vou na aba Arquivo XML e escolho o arquivo da cooperativa. | Clico em Importar XML e escolho o arquivo da cooperativa. |
| ★ 23 L3 | Importar nota. Pronto: nota importada, e ela entra na lista com as outras. | Antes de salvar, o sistema confere se a nota foi emitida pro CNPJ da Recicla Vale e se ela está autorizada na SEFAZ. Pronto: NF-e importada, e ela entra na lista com as outras. |
| ★ 23 L4 (nova) | (não havia) | Se você só tem a chave de acesso, é o Importar nota, aqui embaixo: ele traz a nota pelos quarenta e quatro números. |
| 23 L8 (era L7) | ... E Conferir na tela de compra leva os itens pra tela de Compra. Nada é lançado agora: lá você confere os valores e escolhe como pagou. No mesmo menu, ... | ... E Conferir na tela de compra leva os itens pra tela de Compra, onde você confere os valores e escolhe como pagou. No mesmo menu, ... No próximo tutorial, esta nota vira compra. |
Nenhuma frase sobre plano ou cobrança mudou.

**Robô e mundo:**
- `$TUT_HOME/rec/t16/gerar.py` (+ cópia em `T16/rec/`): `VERSAO = '1.60.39'`; `SECAO_ID['Impostos']`; cap04 hover nas abas NF-e/NFS-e;
  cap15 os títulos novos do Histórico e "Fechar"; cap23 novo (`c.upload` no botão "Importar XML", o seletor do navegador). `t16_lote160.sh`:
  `T16_VERSAO=1.60.39`. `capNN.json` regerados com a voz estimada (`preparar_aula.sh T16`).
- Handlers novos (mundo, nas duas cópias `perfis/ecoflix/mundo` e `$TUT_HOME/rec/mundo`): `functions/inbound-xml-import.mjs`,
  `rpc/list_fiscal_document_history.mjs`, `rpc/set_inbound_fiscal_entries.mjs`; mudados `rpc/get_invoices_paged.mjs`
  (`p_fiscal_config_ids`) e `lib/eco.mjs` (`criarPedido` carimba `inbound_nfe.purchase_id`, para a T17). Testados à parte no núcleo do
  falso (importação, destinatário errado, sem protocolo, reimportação sem duplicar, histórico da 1252 e de um MDF-e rejeitado).
- Sementes da T16 intocadas: a `apos-cap23` (entrada do cap24) sai do ensaio no 1.60.39 (a Cooperativa passa a entrar com `origem`
  "manual" e sem número, como a edge real).
- `cenas/ilustracoes.json`: ilu20c e ilu24b apontam para a DANFE do Kaik (pendente, `rec/t16/arquivos/danfe-exemplo-1250-kaik.pdf`), com
  o que conferir ao receber; ilu02_ordem e ilu04_padrao sem "(padrão)"; ilu17_casamento uma linha abaixo.

**Achados do app (MELHORIAS):** (1) `inbound-xml-import/index.ts` não grava `numero`, `serie`, `cfop_principal`, `fin_nfe` nem
`ref_nfe_key` (estão em `values`, fora do `payload`): a nota importada fica sem número (Kardex fiscal e a travessia da compra).
(2) O diálogo diz "O financeiro usa o total oficial da NF-e, incluindo tributos, frete..." (só com encargo ≠ 0), mas o "Conferir na tela
de compra" leva só os itens; a RPC `create_inbound_nfe_purchase_atomic` (que usa o vNF) não é chamada pela tela. A aula usa nota sem
encargo. (3) Notas Recebidas com dois botões de importar e duas escolhas NF-e/NFS-e (a de dentro lista NFS-e sem ação). (4) Na
homologação o motor troca a razão social do destinatário (`nfe-homologation.ts`, `homologation.py`).

**Falta (etapa 2):** build do 1.60.39, ensaio em lote (`t16_lote160.sh --junto 0 ... 24 --completo 04 15 20 23`), DANFE do Kaik, voz
(~30,0 mil créditos: 29.675 caracteres de fala e títulos), cenas e fechamento. Comandos no `T17/andamento_160.md`, mesma seção.

## 02/12 · 1.60.45

App: HEAD do repositório (`327e37602`, `APP_VERSION` 1.60.45), comparado com o 1.60.39 (`bab2eb1e8`) só por `git show`/`git diff`
(repositório intocado). Backups do antes em `/tmp/claude-0/-home-claude/5ab7153e-b0bb-5f91-8e7e-f0df5c647505/scratchpad/` (`T16_*_139.*`,
`t16_gerar_139.py`; somem no reinício).

**O que mudou no app para a T16** (1.60.40 a 1.60.45 e os commits depois do release, até `327e37602`):
- **1.60.44 (`ac16f84ca`), cap15.** A recusa 778 nomeia o produto pelo `invoice_items.nfe_item_number` (o nItem que a emissão carimba):
  selo da lista (dica), faixa do Visualizar e toast dizem "A SEFAZ recusou a nota: "Informado NCM inexistente (item 1: Alumínio perfil,
  NCM 7602.00.99)"" e "O que fazer: Esse NCM não existe na tabela oficial. Troque o NCM desse produto por um código válido, no cadastro do
  material ou dentro da nota, e envie de novo." (era "NCM inexistente em um dos itens. Corrija o NCM do material no cadastro..."). Na nota
  reaberta (mesmo número ou número novo), SÓ a linha acusada troca o NCM gravado pelo do cadastro quando ele é válido e diferente; a faixa
  do topo ganha "O NCM de Alumínio perfil foi atualizado pelo cadastro do material (a SEFAZ recusou 7602.00.99). Confira na aba Itens antes
  de reemitir." e a linha "NCM atualizado pelo cadastro do material (a SEFAZ recusou 7602.00.99). Confira antes de enviar."; selo "Pronta
  pra emitir". Com o cadastro igual ao recusado: selo âmbar "NCM recusado pela SEFAZ", "!" na aba Itens e "A SEFAZ recusou o NCM deste
  item (... não existe na tabela oficial)." (a fala só cita). Não trava o envio. Conferido na tela (exploração `_ex/v45c` e `v45d`).
- **Notas Recebidas (`9d8fd9c78`, `53c7015c9`, `e29d42b30`, `5678ddc4a`), caps 21 a 24.** Saíram o título "Notas emitidas contra o seu
  CNPJ", a segunda escolha NF-e/NFS-e e o **"Importar XML" da aba NF-e** (ficou só na aba NFS-e, com o recurso ativo; importa NFS-e ou
  NF-e). "Recurso ativo", "Importar nota" (chave ou XML, a fila `dfe_inbound_import_jobs`) e "Sincronizar agora" sobem para a faixa das
  abas NF-e/NFS-e. Novos: escolha Lista/Kanban (fica em Lista, guardada no `localStorage`) e "Emitir nota de devolução" no menu da nota
  recebida. Colunas, ativação, manifestação e "Lançar compra…" iguais.
- **Menu lateral recolhido (`c22aea330`, `29f7372ea`, `f2005e0cb`), caps 00, 01 e 24.** O menu fica só com os ícones (48 px) e abre por
  cima da tela quando o mouse entra nele; fechado, o grupo "Fiscal & Ambiental" é só o ícone (title) e o submenu não existe. "Fixar
  aberto" é preferência por usuário (`profiles.sidebar_pinned_open`); a aula mostra o padrão (recolhido).
- **Nota nova/reemissão:** na nota reaberta há um campo NCM oculto entre o do cartão "Adicionar item" e o da linha (exploração
  `_ex/v45d`; o robô passou a usar o último nos caps 14 e 15);
  prévia da DANFE liberada na reemissão; pendência bloqueante "CST 51 interestadual sem cenário" (não acontece na aula: a Fundição é de
  SP); "Corrigir para emitir" e "Na fila" só com a fila de emissão do motor (`emission_queue`, que o falso não tem). Histórico: só cores e
  rótulos técnicos amigáveis. Inutilização: toast "Inutilização em processamento" só com `pending` (o falso responde homologado).
- **"Sistema atualizado":** o gravador força a versão do `app/dist` (1.60.22) no `localStorage`; no 1.60.45 isso abriria o aviso de
  novidades no vídeo. O robô passa `__mostrarAvisoVersao` para manter a versão do roteiro (1.60.45).
- Fora da aula (conferido sem efeito na tela da T16): Relatório de Estoque e Kardex (1.60.40 a 1.60.43, estoque operacional), EcoFlix novo
  (1.60.45; a aula inicial e o aviso de trilha não aparecem com o mundo), busca por valor e por CPF/CNPJ, backup e exportação completa.

**Aula (25 capítulos, nenhum novo nem tirado; 5.318 → 5.345 palavras):** cap15 refeito (L3, L7, L8 e a Tela); cap23 refeito (L1 Tela,
L2, L3 e L4: o "Importar nota" com a aba "Arquivo XML", como no 1.60.22); caps 00, 01, 21, 22 e 24 só na Tela. `roteiro.md` ×
`tts_textos.py`: 0 diferença linha a linha (com a tabela de pronúncia).

**Frases trocadas** (★ = muda informação de funcionamento; nenhuma fala de plano ou cobrança):
| Cap/linha | Antes (1.60.39) | Depois (1.60.45) |
|---|---|---|
| ★ 15 L3 | Em Visualizar, a faixa vermelha traz o código da rejeição, o que a SEFAZ disse e o que fazer. Aqui é o setecentos e setenta e oito: o NCM de um item não existe. | Em Visualizar, a faixa vermelha traz o código da rejeição, o produto que a SEFAZ recusou e o que fazer. Aqui é o setecentos e setenta e oito: o NCM do alumínio perfil não existe na tabela oficial. |
| ★ 15 L7 | Vou de mesmo número. A nota abre preenchida, e a tela confirma: vai ser reemitida como série um, número mil duzentos e cinquenta e dois, com o número travado. | Vou de mesmo número. A nota abre preenchida, com o número travado, e a faixa de cima já aponta o produto: o NCM do alumínio perfil foi atualizado pelo cadastro do material. |
| ★ 15 L8 | Nos itens, o NCM do alumínio estava com o final errado. Corrijo aqui. E, pra não repetir o erro, vale conferir também o NCM no cadastro do material. | Na aba Itens, a linha do alumínio vem marcada. O cadastro já tinha o NCM certo, então a nota passou a usar o código do cadastro e pede pra conferir antes de enviar. Se o cadastro também estiver errado, a tela avisa que o NCM foi recusado, e é só trocar aqui na nota. |
| ★ 23 L2 | Clico em Importar XML e escolho o arquivo da cooperativa. | Clico em Importar nota. Dá pra trazer a nota pelos quarenta e quatro números da chave de acesso ou pelo arquivo XML. |
| ★ 23 L3 | Antes de salvar, o sistema confere se a nota foi emitida pro CNPJ da Recicla Vale e se ela está autorizada na SEFAZ. Pronto: NF-e importada, e ela entra na lista com as outras. | Vou na aba Arquivo XML e escolho o arquivo da cooperativa. A tela lembra: o destinatário do XML tem que ser o CNPJ da Recicla Vale. |
| ★ 23 L4 | Se você só tem a chave de acesso, é o Importar nota, aqui embaixo: ele traz a nota pelos quarenta e quatro números. | Importar nota. Pronto: nota importada, e ela entra na lista com as outras. |

**Robô e mundo:**
- `$TUT_HOME/rec/t16/gerar.py` (+ cópia em `T16/rec/`): `VERSAO = '1.60.45'`, `STORAGE` com `__mostrarAvisoVersao`; `TRILHO_FISCAL`
  (24, 207): o cursor entra no menu recolhido por um passo `scroll` de 0 px antes do grupo (caps 00, 01 e 24); cap15 novo (faixa com o
  produto, faixa do topo da reaberta, rolagem até a linha, o aviso e o NCM do cadastro com `confere`, nada digitado); cap14 e cap15 com
  `NCM(-1)`; cap21 e cap22 esperam a lista (sem o título); cap23 com o "Importar nota" (abas, `upload` na área "Selecione o XML", "Nota
  importada", "Concluir"). `capNN.json` regerados com a voz estimada (`preparar_aula.sh T16`).
- `t16_lote160.sh`: `T16_VERSAO=1.60.45`, `T16_DIST` (padrão `/dev/shm/ecoflix-src45/dist`), `APP_URL=http://127.0.0.1:8081` e
  `APP_ORIGIN=https://ecosistematecnologia.com.br` (o navegador mostra o endereço do produto; servido do app local).
- `t16_build45.sh` (novo): o build do 1.60.45 fora do `app/dist` (cópia do `run.sh build` sem derrubar a 8080 e sem trazer o dist).
- Mundo (as duas cópias): `seeds-extra/t16/rejeitada-1252.json` com `nfe_item_number` 1 no item (gerador `t16_sementes_160.py`
  atualizado). Nenhum handler mudou para a T16.

**Build e serviço (02/12):** `git archive HEAD` em `/dev/shm/ecoflix-src45`; `npm ci --ignore-scripts` (cache em disco, apagado);
`setup-app.sh` com `APP_WORK` lá (os três ajustes do mundo); build com `antesDoBuild` sob `flock .heavy.lock`. A 1ª tentativa morreu por
memória (o src22 da T21 ocupa 1,4 GB de `/dev/shm`): o `node_modules` foi para o disco (`$TUT_HOME/.src45/node_modules`, atalho) e os
vídeos do `public/` saíram; a 2ª passou. dist 1.60.45 (sem `videos/`) servido por `serve-dist.mjs` na 8081. Supabase falso da T16 na
54316 (`FAKE_NOW=2026-11-10T08:30:00-03:00`).

**Ensaio rápido (02/12, 1.60.45 na 8081 com `APP_ORIGIN=https://ecosistematecnologia.com.br`, instância 54316, uma senha da fila
`--prio 16`):** `bash rec/t16/t16_lote160.sh --junto 0 1 14 15 21 22 23 24` e, depois dos acertos, `--junto 15 23 24`. Resultado final:
**0 passo falho nos 8 capítulos**, conferências tela × fala sem DIFERENTE (cap15: "item 1: Alumínio perfil, NCM 7602.00.99", a faixa do
NCM atualizado, 7602.00.00 na linha e o aviso; cap23: o arquivo, a dica do destinatário, R$ 7.550,00 "Autorizada"). Sementes
recapturadas no 1.60.45: `apos-cap14`, `apos-cap15`, `apos-cap21`, `apos-cap22` e `apos-cap23` (a Cooperativa agora com número e série,
pela fila de importação). Atraso previsto (`prever.py`, voz ESTIMADA): cap14 3,3 s ("apaga o NCM", igual ao 1.60.22), cap24 1,9 s (L5),
cap15 1,7 s (L5, fechar o Histórico e o Visualizar), cap22 1,6 s (o grupo Financeiro); os outros abaixo de 0,6 s.
Acertos no caminho: (1) o seletor da linha do produto no Visualizar (`\(` virava `(` no `:text-matches`: hoje `NCM inexistente .item 1`);
(2) `rec/t16/assets/` não existia depois da troca do contêiner (o cap23 falhou no `upload`; o cap03 falharia no `.pfx`): refeito com
`python3 -I rec/t16/t16_sementes.py assets` (arquivos fictícios).
Visto nas folhas de contato: o menu recolhido abre por cima da tela e não empurra o conteúdo; nos caps 00 a 03 aparece a faixa vermelha
global "Reenvie seu certificado A1 para continuar emitindo notas" (`DfeCertificateNoticeBanner`: a semente `inicio` não tem A1 e o
`fiscal_onboarding_status` falso responde `certificate_ready` false, de propósito). É o app; a fala não cita (o "Reenvie" soa estranho
para quem nunca enviou: candidato ao MELHORIAS).

**Falta:** ensaio completo da aula toda no 1.60.45 (os outros 17 capítulos não foram ensaiados no 1.60.45; mexem em telas sem mudança de
código, mas o campo NCM oculto novo, visto na nota reaberta, mostra que seletor por posição pode cair; o cap14 foi trocado por precaução e passou); voz (só depois do ok do Kaik nas frases ★ de 28/11 e
de hoje); DANFE do Kaik; cenas e fechamento.

**Comandos (1.60.45 na 8081; vale para a T16 e a T17).** Instâncias derrubadas no fim de 02/12 (8081, 54316, 54317); o build fica em
`/dev/shm/ecoflix-src45/dist` (some no reinício: refazer com a 1ª linha) e o `node_modules` em `$TUT_HOME/.src45/` (disco).
```bash
cd /home/claude/ecoflix
[ -f /dev/shm/ecoflix-src45/dist/index.html ] || bash rec/t16/t16_build45.sh      # git archive 327e37602 + setup-app.sh + build sob a trava
node rec/recorder/serve-dist.mjs /dev/shm/ecoflix-src45/dist 8081                  # em segundo plano (run_in_background); a 8080 não muda
FAKE_NOW=2026-11-10T08:30:00-03:00 FAKE_PORT=54316 bash rec/run.sh fake             # T16
bash rec/t16/t16_lote160.sh --junto 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 --completo 15 23   # 8081 + APP_ORIGIN
bash rec/t17/t17_junto.sh loteNN 00 01 02 ... 20                                    # T17: sobe a 54317 com o FAKE_NOW de cada capítulo
FAKE_PORT=54316 bash rec/run.sh down; FAKE_PORT=54317 bash rec/run.sh down          # e parar o serve-dist da 8081 pelo PID
```

## 02/12 · ensaio completo 1.60.45
Cadeia 00 a 24 numa senha só (`t16_lote160.sh --junto 0 ... 24`, 8081 + `APP_ORIGIN`, instância 54316): **25 capítulos, 0 passo falho, 0 DIFERENTE
nas conferências tela × fala, 0 SEM ALVO, nenhuma tela branca** (folhas `rec/t16/_ens/t16-capNN.contact.jpg`, resumos `t16-capNN.resumo.txt`,
previsões `t16-capNN.prever.txt`, linha por capítulo em `_ens/_lote.txt`, após 16:00). Sementes `apos-capNN` recapturadas em cadeia (03 04 05 06 07
09 11 12 14 a 19 21 a 23), todas coerentes (cada capítulo partiu da semente do anterior, regravada na mesma cadeia).
- **Faixa "Reenvie seu certificado A1" (mudança do coordenador):** sumiu nos caps 00 a 03 (folhas vistas; detecção de faixa vermelha no topo: 0 quadros);
  o cap03 segue mostrando o envio do .pfx fictício e o toast "Certificado validado com sucesso". Semente `inicio` regerada já estava boa.
- Atraso previsto (voz ESTIMADA, passos colados do rápido; mesmo perfil do 1.60.45 anterior): cap12 5,8 s (caixa do Marcos), cap13 5,3 s (Incluir),
  cap11 4,3 s (Soma das parcelas), cap14 3,0 s, cap22 2,0 s, cap24 1,7 s, cap15/17/18/20/16 ~1,0 a 1,6 s. Nada novo; medir de novo com a voz real.
- Nenhuma fala da T16 mudou; nenhuma proposta nova.

## 02/12 · fechamento
Voz real 1.60.45 (25 MP3, `proc_1.60.45.log` sem palavra trocada: as fracas são DANFE/NF-e/"reais" do reconhecedor). Gravação final no 1.60.45
(8081 + `APP_ORIGIN`, instância 54316, `FAKE_NOW` 2026-11-10T08:30-03:00, senha aleatória só no ambiente), edição em `$TUT_HOME/t16/edit/`.

**Robô com a voz real** (`gerar.py` + `prever.py`; antes/depois em `T16_*` do scratchpad):
- Respiros (`pausas.py`, originais em `narracao/emendas/capNN.orig.json`): cap05 33,29:1,4 54,18:1,2; cap09 77,95:0,6; cap11 76,06:1,4 88,404:4,6;
  cap12 68,78:3,0; cap13 29,95:5,4; cap14 2,40:3,5 62,25:4,4 64,58:2,6 74,6:0,6; cap15 25,2:1,0 47,076:1,9 99,4:2,4; cap17 42,865:1,3 92,596:2,3;
  cap18 65,716:2,1; cap20 51,85:3,4; cap22 25,40:2,7; cap23 30,5:1,0; cap24 17,95:3,4 35,40:2,0. Os da espera da SEFAZ (12, 15, 17, 18) ficam
  antes do "Pronto"; os do robô ocupado (11, 13, 14, 24) ganham `acelera` 2x na edição (`edit/out/ajustes.json`).
- `gerar.py`: a âncora do primeiro passo de cada cadeia lenta passou para o FIM da linha anterior (`c.W(..., fim=True)`), para a cadeia correr
  dentro do respiro em vez de andar com ele (caps 05, 11, 13, 14, 15, 20, 22, 24); cap12 `noScroll` no "fecha o calendário (clique fora)" (o título
  é mais largo que a janela e o `ensureVisible` rolava à toa ~6,5 s: telemetria do ensaio); cap09 o "Desconto geral" estava preso ao 1º
  "desconto" da linha (o do item): agora no "botão".
- Gravação (`rec/t16/t16_final.sh` + `t16_final_lote.sh`, `final.log`): 25 de 25 com 0 passo falho, 0 SEM ALVO, 45 conferências tela x fala
  com 0 DIFERENTE. Regravados: cap11 (A prazo/Boleto/Adicionar parcela 1,62 s), cap05 (1,77) e cap20 (1,54), com respiro e âncora novos;
  o cap04 passou na 2ª tentativa. Atraso de gesto (marcas fora) < 0,8 s em 20; resíduo em frase sem vão de silêncio: cap05 1,11 (o resto em
  Qualquer), cap14 0,87 (Descartar), cap16 1,05 (Carta de Correção de novo), cap20 1,17 (Emitido por), cap24 1,78 (recapitulação, hovers na lista).

**Ilustrações v3** (`T16/cenas_v3/cena.html` e `comprovante.html`; `cenas/ilustracoes.json` com 11 janelas; auditoria `--larg 1422` aprovada;
render `edit/ilus_t16.sh` pela fila, `out/ilus/`): ilu00_abertura (do certificado à nota autorizada; Recicla Vale e Fundição; a carga só sai com a
NF-e), ilu02_assina_ordem (quem assina a nota, e a ordem das etapas), ilu08_cota (o que conta e a barra âmbar/vermelho/+5/cadeado),
ilu11b_origem_imposto, ilu15b_rejeitada, ilu15c_recusas, ilu16b_prazo, ilu18b_diferenca, ilu13_inutilizar (todas no escuro);
ilu20_notinha_danfe (papéis reais lado a lado: a Notinha do app, PDF da gravação final, e a DANFE de demonstração v2 `t16/papel/`, dados
fictícios) e ilu24b_danfe_pdf. Saíram (a tela mostra, ideia repetida ou 3D pesado): ilu00_carga, ilu01, ilu02_assina, ilu03, ilu04, ilu05,
ilu06, ilu07, ilu09, ilu10, ilu11_consolida, ilu12, ilu14b, ilu14_danfe_xml, ilu15_recebida, ilu16_manifestar, ilu17b, ilu17c, ilu17_casamento;
ilu20b e ilu20c viraram uma janela só (as janelas se encostavam). Piscadas: 0 em 10; ilu15c com 10 pequenas (0,4 a 2,5% da tela, deriva da
câmera sobre o vidro), nada some no olho. Zooms tirados por cair na ilustração: cap02 "1 Certificado digital · primeira etapa" (a cena mostra) e
cap20 "o menu da 1250". cap04: zoom aberto (escala 1,3) no "Importar dados", que ficava na borda (`auditar_camera` 0 problema em todos).
