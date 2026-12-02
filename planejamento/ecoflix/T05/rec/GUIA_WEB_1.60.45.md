# T05 · prints web do guia do EcoTray (EcoSistema 1.60.45, EcoTray falso 1.7.27)

Arquivos novos em rec/t05/: `guia_web.mjs` (script Playwright, reusa recorder/browser.mjs, EcoTray falso e fakebase), `guia_web.sh` (ambiente), este arquivo.
O robô da T05 (gerar.py, capNN.json, t05_*.sh) foi só restaurado e NÃO foi adaptado: o guia usa o script próprio. Ao reaproveitar o robô em vídeo, mudou de 1.60.22 para 1.60.45:
- "Imprimir Automaticamente" (chave, SW_AUTO) virou "Comprovante ao finalizar pedido" (3 opções: Perguntar ao finalizar / Imprimir automaticamente / Não gerar comprovante); cap05 L8 precisa de novo alvo.
- Versão do EcoTray falso 1.7.26 -> 1.7.27 (VERSAO_ECOTRAY em gerar.py e app_config.ecotray_version das sementes t05).
- Indicador de balança (BalancaDisplays): LED vermelho = conectada, cinza = sem sinal; estrela separada define a principal (tela de pedido, não de Integrações).
- useBalanca/InputPesoBalanca/useBalanceRealtime: mudanças internas, nenhuma tela de Integrações mudou.

Ambiente usado (nada do mundo base foi alterado):
- fakebase 54305 com FAKE_MUNDO=/dev/shm/t05_guia_mundo (CÓPIA de rec/mundo + seeds-extra/guia/g_*.json com ecotray_version 1.7.27) e o dist 1.60.45 na 8081 (serve-dist).
- Na cópia: handlers/rpc/set_company_scale_weight_lock.mjs (o mundo base não tem; o app 1.60.45 chama essa RPC ao ligar "Peso somente pela balança"; devolve o novo valor boolean como a real). Vale levar para rec/mundo se um robô precisar ligar a chave.
- Lacunas do mundo base vistas no log: coluna profiles.receipt_after_order_mode fora do schema (a tela cai no padrão "Perguntar ao finalizar") e tabela user_scale_weight_policies sem seed.
- /dev/shm/fakebase -> rec/fakebase (symlink, para os handlers do mundo copiado resolverem ../../fakebase).
- A lista de impressoras nasce vazia quando a tela abre já com a impressão direta ligada (duas telas pedem list_printers juntas e uma estoura o tempo; o app anota esse ruído): o script clica em "Atualizar" antes do print.
Rodar: `bash rec/fila.sh --prio 05 -- bash rec/t05/guia_web.sh <pasta>` e depois `... guia_web.sh <pasta> --recortes` (recortes do rodapé em escala 4). `SO="g07 chave,g05"` roda só alguns blocos.
