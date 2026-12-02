// T05 · prints WEB do guia técnico do EcoTray (EcoSistema 1.60.45 + EcoTray falso 1.7.27). NÃO é vídeo: só PNG.
// Reaproveita o gravador (rec/recorder: openSession, EcoTray falso, Supabase falso) sem o roteiro por voz.
//
// Ambiente (ver rec/t05/guia_web.sh): FAKE_MUNDO=cópia do mundo com seeds-extra/guia, FAKE_URL=http://127.0.0.1:54305,
// APP_URL=http://127.0.0.1:8081 (dist do 1.60.45), TUT_VIEWPORT=1600x900, TUT_SCALE=2 (PNG 3200x1800), FAKE_NOW.
// Uso: node rec/t05/guia_web.mjs <pasta-saida> [--recortes]   (--recortes: só os recortes ampliados do rodapé, use TUT_SCALE=4)
import fs from 'node:fs';
import path from 'node:path';
import { openSession, launchBrowser, closeSession, settle } from '../recorder/browser.mjs';
import { FAKE_URL, APP_URL } from '../recorder/env.mjs';

const OUT = path.resolve(process.argv[2] || 'web');
const SO_RECORTES = process.argv.includes('--recortes');
fs.mkdirSync(OUT, { recursive: true });

const VERSAO = '1.7.27';        // EcoTray falso (publicada no app_config: seeds guia/*.json)
const ANTIGA = '1.7.20';        // só no estado "desatualizado"
const HOJE = '2026-11-10';
const BAL = { id: 'bal-patio', name: 'Balança do pátio', connected: true, porta: 'COM3' };
const GENERIC = {
  name: 'Generic / Text Only', driver: 'Generic / Text Only', is_compatible: false,
  incompatible_reason: 'Driver "Generic / Text Only" só imprime texto puro — não suporta o cupom térmico (que é gerado como imagem). Troque pelo driver térmico real da sua impressora (ex: POS-58, GP-58, Elgin i9, Bematech, ou o driver oficial do fabricante).',
};
const ECO_SEM_BAL = { balancas: [], casas: 3, versao: VERSAO };
const ECO_PATIO = { balancas: [BAL], padrao: 'bal-patio', casas: 3, versao: VERSAO };
const ANIM_FIX = 'document.getAnimations().filter(a=>a.currentTime<0).forEach(a=>a.startTime=document.timeline.currentTime)';

const indice = [];
const log = (...a) => console.log(...a);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(p, body) {
  const r = await fetch(`${FAKE_URL}${p}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  if (!r.ok) throw new Error(`${p} ${r.status} ${await r.text()}`);
}

/** Uma sessão limpa: zera o Supabase falso, aplica a semente, abre o navegador logado como o Rafael, com o EcoTray falso `eco` (false = fechado). */
async function sessao(browser, semente, eco, rota = '/configuracoes?tab=integrations') {
  await api('/__dev/reset');
  await api('/__dev/seed', { files: [`guia/${semente}`] });
  const s = await openSession({ browser, ecotray: eco === false ? { ...ECO_SEM_BAL, ligado: false } : eco, dirImpressoes: path.join(OUT, '_impressoes') });
  const { page } = s;
  s.semente = semente;
  // passa pelo Dashboard (o ?tab= só troca a aba numa página que remonta), como o robô da T05
  await page.goto(`${APP_URL}/dashboard`);
  await page.waitForSelector('footer', { timeout: 40000 });
  await settle(s, { timeoutMs: 20000 });
  await ir(s, rota);
  return s;
}

async function ir(s, rota, textoOk = 'Configure integrações com impressora e balança digital') {
  const { page } = s;
  if (rota.startsWith('/configuracoes?tab=integrations')) {
    await page.goto(`${APP_URL}/dashboard`); await settle(s, { timeoutMs: 15000 });
  }
  await page.goto(`${APP_URL}${rota}`);
  if (rota.includes('integrations')) await page.getByText(textoOk).first().waitFor({ timeout: 30000 });
  await settle(s, { timeoutMs: 20000 });
  await fecha_balao(page);
  await espera(1200);
}

/** o balão do WhatsApp já vem dispensado pelo storage do mundo (support_widget_last_dismissed = hoje T12:00:00); isto confere. */
async function fecha_balao(page) {
  await page.evaluate((h) => { try { localStorage.setItem('support_widget_last_dismissed', `${h}T12:00:00`); } catch {} }, HOJE);
}

/** rola o contêiner que rola o `main` até a <label>/<h3> `texto` ficar em `y` px CSS do topo (instantâneo) */
async function rolar(page, texto, y = 140, tag = 'label,h3') {
  const r = await page.evaluate(({ texto, y, tag }) => {
    const el = [...document.querySelectorAll('main ' + tag.split(',').join(', main '))].find((e) => e.textContent.trim() === texto);
    if (!el) return 'SEM ALVO';
    let c = el.parentElement;
    while (c && c !== document.body) { const st = getComputedStyle(c); if (/(auto|scroll)/.test(st.overflowY) && c.scrollHeight > c.clientHeight + 4) break; c = c.parentElement; }
    if (!c || c === document.body) c = document.scrollingElement;
    c.scrollTo({ top: c.scrollTop + el.getBoundingClientRect().top - y, behavior: 'instant' });
    return 'ok';
  }, { texto, y, tag });
  if (r !== 'ok') log('  aviso: rolar', texto, r);
  await espera(500);
}
async function topo(page) {
  await page.evaluate(() => {
    const el = document.querySelector('main'); let c = el;
    while (c && c !== document.body) { const st = getComputedStyle(c); if (/(auto|scroll)/.test(st.overflowY) && c.scrollHeight > c.clientHeight + 4) break; c = c.parentElement; }
    (c && c !== document.body ? c : document.scrollingElement).scrollTo({ top: 0, behavior: 'instant' });
  });
  await espera(500);
}

/** tira o print: ANIM_FIX, uma folga e o quadro inteiro da janela (1600x900 CSS) */
/** o app mostra, uns 10 s depois de abrir, um balão do Cato ("Qual número da operação...") ao lado do botão flutuante: fecha no X, se estiver na tela */
async function dispensaCato(page) {
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('div,section')].reverse().find((e) => /Abrir Cato/.test(e.textContent) && e.textContent.length < 160);
    const x = el && [...el.querySelectorAll('button')].find((b) => !/Abrir Cato/.test(b.textContent));
    if (x) x.click();
  }).catch(() => {});
}

async function print(s, arquivo, cap, mostra, eco, { clip, espera: ms = 500 } = {}) {
  const { page } = s;
  await dispensaCato(page);
  await page.evaluate(ANIM_FIX).catch(() => {});
  await espera(ms);
  await page.evaluate(ANIM_FIX).catch(() => {});
  const f = path.join(OUT, arquivo);
  await page.screenshot({ path: f, ...(clip ? { clip } : {}) });
  indice.push({ arquivo, capitulo: cap, mostra, ecotray_falso: eco, ...(clip ? { recorte: true } : {}) });
  log('  ok', arquivo);
}
const pronto = async (nome, fn) => { if (process.env.SO && !process.env.SO.split(',').some((x) => nome.includes(x))) return; try { await fn(); } catch (e) { log('  FALHOU', nome, String(e?.message || e).split('\n')[0]); indice.push({ erro: nome, motivo: String(e?.message || e).split('\n')[0] }); } };
const mouseFora = (page) => page.mouse.move(1000, 560);
const caixa = async (loc, margem = 12) => {
  const b = await loc.boundingBox();
  return { x: Math.max(0, b.x - margem), y: Math.max(0, b.y - margem), width: b.width + 2 * margem, height: b.height + 2 * margem };
};

const eco = (c) => c;
/** a lista de impressoras nasce vazia quando a tela abre já com a impressão direta ligada (duas telas pedem a lista juntas e o app anota o timeout): Atualizar pede de novo */
async function atualizaImpressoras(page) {
  await page.getByText('Conectado ao EcoTray').waitFor({ timeout: 20000 });
  await espera(1500);
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  await espera(2000);
}

async function main() {
  const browser = await launchBrowser({});
  try {
    if (SO_RECORTES) { await recortesRodape(browser); return; }

    // ============================================ 1. cartão do EcoTray nos estados
    await pronto('g01 conectado', async () => {
      const s = await sessao(browser, 'g_inicio', ECO_SEM_BAL);
      const { page } = s;
      await page.getByText(`v${VERSAO}`, { exact: true }).waitFor({ timeout: 20000 });
      await mouseFora(page);
      await print(s, 'g01_cartao_conectado.png', 1, 'Configurações > Integrações: cartão do EcoTray com o selo da versão instalada v1.7.27 (EcoTray ligado e igual à publicada)', `ligado, v${VERSAO}, sem balança cadastrada`);
      // g03: o selo (recorte) e a guia de instalação
      const logo = page.locator('main img[alt="EcoTray"]').first();
      const selo = page.getByText(`v${VERSAO}`, { exact: true });
      const b1 = await logo.boundingBox(), b2 = await selo.boundingBox();
      const clip = { x: b1.x - 16, y: b1.y - 12, width: 760, height: b2.y + b2.height - b1.y + 28 };
      await print(s, 'g03_selo_versao_recorte.png', 3, 'Recorte do cartão: o selo "v1.7.27" é a versão REAL do EcoTray instalado na estação (lida por get_status), não a publicada', `ligado, v${VERSAO}`, { clip });
      await page.getByRole('button', { name: 'Guia de Instalação' }).click();
      await page.getByRole('dialog').waitFor();
      await espera(700);
      await print(s, 'g02_guia_instalacao.png', 2, 'Modal "Guia de Instalação": os 6 passos (Baixar, Executar, Conectar os dispositivos, Configurar no EcoTray, Ativar no EcoSistema, Testar)', `ligado, v${VERSAO}`);
      await page.keyboard.press('Escape');
      await espera(500);
      // g02: Baixar Instalador
      await page.getByRole('button', { name: 'Baixar Instalador' }).click();
      await page.getByText('Selecione o sistema operacional do seu computador').waitFor();
      await mouseFora(page);
      await print(s, 'g02_baixar_instalador.png', 2, 'Modal "Baixar Instalador": Windows (.exe instalador) e macOS (.dmg instalador), com "Instalador v1.7.27" (versão publicada no servidor)', `ligado, v${VERSAO}`);
      await page.getByRole('button', { name: /Windows/ }).hover();
      await print(s, 'g02_baixar_instalador_hover_windows.png', 2, 'Modal "Baixar Instalador" com o mouse sobre Windows (cartão azul)', `ligado, v${VERSAO}`, { espera: 700 });
      await page.getByRole('button', { name: /macOS/ }).hover();
      await print(s, 'g02_baixar_instalador_hover_macos.png', 2, 'Modal "Baixar Instalador" com o mouse sobre macOS (cartão escuro)', `ligado, v${VERSAO}`, { espera: 700 });
      await closeSession(s);
    });

    await pronto('g01 nao detectado', async () => {
      const s = await sessao(browser, 'g_inicio', false);
      await s.page.getByText('EcoTray não detectado nesta estação').waitFor({ timeout: 25000 });
      await mouseFora(s.page);
      await print(s, 'g01_cartao_nao_detectado.png', 1, 'Cartão do EcoTray com o EcoTray fechado/desligado: "EcoTray não detectado nesta estação" no lugar do selo de versão', 'desligado (portas 8053/8054 sem ninguém)');
      await closeSession(s);
    });

    await pronto('g01 desatualizado', async () => {
      const s = await sessao(browser, 'g_inicio', { ...ECO_SEM_BAL, versao: ANTIGA });
      await s.page.getByText(/EcoTray desatualizado/).waitFor({ timeout: 25000 });
      await mouseFora(s.page);
      await print(s, 'g01_cartao_desatualizado.png', 1, `Cartão do EcoTray desatualizado: faixa âmbar "EcoTray desatualizado (v${ANTIGA}, atual é v${VERSAO}). Feche e abra o EcoTray pra atualizar."`, `ligado, versão antiga v${ANTIGA} (a publicada no app_config é v${VERSAO})`);
      const f = s.page.getByText(/EcoTray desatualizado/);
      const b = await s.page.locator('main img[alt="EcoTray"]').first().boundingBox(); const bf = await f.boundingBox();
      await print(s, 'g01_cartao_desatualizado_recorte.png', 1, 'Recorte ampliado da faixa de aviso "EcoTray desatualizado"', `ligado, v${ANTIGA}`, { clip: { x: b.x - 16, y: b.y - 12, width: 760, height: bf.y + bf.height - b.y + 28 } });
      await closeSession(s);
    });

    // ============================================ 3/4. impressora
    await pronto('g04 impressora', async () => {
      const s = await sessao(browser, 'g_inicio', ECO_SEM_BAL);
      const { page } = s;
      await page.getByText(`v${VERSAO}`, { exact: true }).waitFor({ timeout: 20000 });
      await rolar(page, 'Impressora', 110, 'h3');
      await mouseFora(page);
      await print(s, 'g04_impressora_desligada.png', 4, 'Seção Impressora com a chave "Integração com Impressora" desligada (padrão)', `ligado, v${VERSAO}`);
      await page.locator('main div:has(> div > div > label:text-is("Integração com Impressora")) > button[role=switch]').click();
      await page.getByText('Conectado ao EcoTray').waitFor({ timeout: 15000 });
      await mouseFora(page);
      await print(s, 'g03_conectado_ao_ecotray.png', 3, 'Ao ligar a chave: "Conectado ao EcoTray" (wifi verde) é o pareamento automático visto pelo sistema; aparecem a lista e o Atualizar', `ligado, v${VERSAO}`);
      await page.getByRole('combobox').first().click();
      await page.getByRole('option', { name: 'POS-58' }).waitFor();
      await print(s, 'g04_impressora_lista.png', 4, 'Lista "Selecione a impressora" aberta com a POS-58 (sem triângulo, driver compatível)', `ligado, v${VERSAO}, impressora POS-58`);
      await page.getByRole('option', { name: 'POS-58' }).click();
      await page.getByRole('button', { name: 'Testar', exact: true }).waitFor();
      await mouseFora(page);
      await print(s, 'g04_impressora_selecionada.png', 4, 'POS-58 selecionada: aparecem Atualizar e Testar', `ligado, v${VERSAO}, impressora POS-58`);
      await page.getByRole('button', { name: 'Testar', exact: true }).click();
      await page.getByText('Comprovante enviado para a impressora!').waitFor({ timeout: 10000 });
      await print(s, 'g04_impressora_testar.png', 4, 'Clique em Testar: confirmação "Comprovante enviado para a impressora!" (o cupom só existe no EcoTray falso)', `ligado, v${VERSAO}; impressão simulada (PDF guardado, nada impresso)`, { espera: 200 });
      await closeSession(s);
    });

    await pronto('g04 como funciona', async () => {
      const s = await sessao(browser, 'g_impressora', ECO_SEM_BAL);
      await rolar(s.page, 'Impressora', 110, 'h3');
      await s.page.getByRole('button', { name: 'Como funciona?' }).first().click();
      await s.page.getByText('Como configurar sua impressora').waitFor();
      await espera(600);
      await print(s, 'g04_como_funciona_impressora.png', 4, 'Modal "Como configurar sua impressora" (botão "Como funciona?" da seção Impressora)', `ligado, v${VERSAO}`);
      await closeSession(s);
    });

    // ============================================ 5. papel e turbo
    await pronto('g05 papel', async () => {
      const s = await sessao(browser, 'g_impressora', ECO_SEM_BAL);
      const { page } = s;
      await atualizaImpressoras(page);
      await rolar(page, 'Escala e Largura do Comprovante', 190);
      await mouseFora(page);
      await print(s, 'g05_largura_80mm.png', 5, 'Linha "Escala e Largura do Comprovante": "Papel 80mm · Escala 100%" e o botão Ajustar Escala; abaixo o turbo (beta) e as opções de comprovante', `ligado, v${VERSAO}, impressão direta com POS-58`);
      await page.getByRole('button', { name: 'Ajustar Escala' }).click();
      await page.getByText('Ajuste do Comprovante Térmico').waitFor();
      await espera(800);
      await print(s, 'g05_ajuste_80mm.png', 5, 'Janela "Ajuste do Comprovante Térmico" com 80 mm (padrão) marcado e a prévia do cupom', 'ligado');
      await page.getByRole('dialog').getByText('58 mm', { exact: true }).click();
      await espera(800);
      await print(s, 'g05_ajuste_58mm.png', 5, 'Janela de ajuste com 58 mm (bobina pequena) marcado e a prévia na largura do papel', 'ligado');
      const dlg = page.getByRole('dialog');
      await dlg.getByText('Escala fina', { exact: true }).scrollIntoViewIfNeeded();
      await espera(500);
      await print(s, 'g05_ajuste_escala_fina.png', 5, 'Janela de ajuste rolada até "Escala fina", "Restaurar padrão" e "Testar impressão"', 'ligado');
      await dlg.getByRole('button', { name: 'Testar impressão' }).click();
      await page.getByText('Comprovante de teste enviado para a impressora!').waitFor({ timeout: 10000 });
      await print(s, 'g05_ajuste_testar_impressao.png', 5, 'Clique em "Testar impressão" na janela: aviso "Comprovante de teste enviado para a impressora!"', 'ligado; impressão simulada', { espera: 200 });
      await dlg.getByRole('button', { name: 'Salvar' }).click();
      await page.getByText('Papel 58mm · Escala 100%').waitFor({ timeout: 10000 });
      await rolar(page, 'Escala e Largura do Comprovante', 190);
      await mouseFora(page);
      await print(s, 'g05_largura_58mm_salva.png', 5, 'Depois de Salvar: "Papel 58mm · Escala 100%"', 'ligado');
      await rolar(page, 'Impressão térmica turbo (beta)', 330);
      await page.locator('main label:text-is("Impressão térmica turbo (beta)") ~ svg').hover();
      await print(s, 'g05_turbo_desligado_dica.png', 5, 'Impressão térmica turbo (beta) desligada, com a dica "Gera o comprovante mais rápido. Se algo sair diferente do normal, desligue."', 'ligado', { espera: 700 });
      await mouseFora(page);
      await page.locator('main div:has(> div > div > label:text-is("Impressão térmica turbo (beta)")) > button[role=switch]').click();
      await espera(800);
      await mouseFora(page);
      await print(s, 'g05_turbo_ligado.png', 5, 'Impressão térmica turbo (beta) LIGADA (chave azul)', 'ligado');
      await rolar(page, 'Comprovante ao finalizar pedido', 250);
      await print(s, 'g05_comprovante_ao_finalizar.png', 5, 'Novo no 1.60.45: "Comprovante ao finalizar pedido" (Perguntar / Imprimir automaticamente / Não gerar) e "Imprimir comprovante do Ticket de Pesagem"', 'ligado, impressão direta (o 1.60.22 tinha a chave "Imprimir Automaticamente")');
      await closeSession(s);
    });

    // ============================================ 6. balança
    await pronto('g06 sem modulo', async () => {
      const s = await sessao(browser, 'g_sem_modulo', ECO_PATIO);
      await s.page.getByText('Conectado ao EcoTray').waitFor({ timeout: 20000 }).catch(() => {});
      await espera(1500);
      await s.page.getByRole('button', { name: 'Atualizar', exact: true }).click().catch(() => {}); // a lista nasce vazia na montagem (duas telas pedem juntas)
      await espera(2000);
      await s.page.evaluate(() => { const c = document.querySelector('main'); });
      // rola até o fim da página
      await s.page.evaluate(() => { let c = document.querySelector('main'); while (c && c !== document.body) { const st = getComputedStyle(c); if (/(auto|scroll)/.test(st.overflowY) && c.scrollHeight > c.clientHeight + 4) break; c = c.parentElement; } (c && c !== document.body ? c : document.scrollingElement).scrollTo({ top: 99999, behavior: 'instant' }); });
      await espera(600);
      await mouseFora(s.page);
      await print(s, 'g06_balanca_sem_modulo.png', 6, 'Empresa SEM o módulo "Integração com Balança": no lugar da seção da balança aparece o cartão de oferta (upsell); a Impressora continua livre', `ligado, v${VERSAO}; módulo balanca_integration removido da empresa fictícia`);
      await closeSession(s);
    });

    await pronto('g06 balanca ligar', async () => {
      const s = await sessao(browser, 'g_inicio', ECO_SEM_BAL);
      const { page } = s;
      await page.getByText(`v${VERSAO}`, { exact: true }).waitFor({ timeout: 20000 });
      await rolar(page, 'Integração com Balança Digital', 110, 'h3');
      await mouseFora(page);
      await print(s, 'g06_balanca_desligada.png', 6, 'Seção "Integração com Balança Digital" com o módulo contratado e a chave desligada', `ligado, v${VERSAO}, sem balança`);
      await page.locator('main div:has(> div > div > label:text-is("Integração com Balança Digital")) > button[role=switch]').click();
      await page.getByText('Nenhuma balança configurada no EcoTray').waitFor({ timeout: 20000 });
      await rolar(page, 'Integração com Balança Digital', 110, 'h3');
      await mouseFora(page);
      await print(s, 'g06_balanca_ligada_sem_cadastro.png', 6, 'Chave ligada com o EcoTray sem nenhuma balança cadastrada: a lista "Balanças" mostra "Nenhuma balança configurada no EcoTray" (o cartão de teste fica âmbar)', `ligado, v${VERSAO}, balancas=[]`);
      await closeSession(s);
    });

    await pronto('g06 balanca ativa', async () => {
      const s = await sessao(browser, 'g_balanca', ECO_PATIO);
      const { page } = s;
      await page.getByText('Conectada', { exact: true }).first().waitFor({ timeout: 25000 });
      await rolar(page, 'Integração com Balança Digital', 110, 'h3');
      await mouseFora(page);
      await espera(1500);
      await print(s, 'g06_balanca_configuracao_vazia.png', 6, 'Balança ligada com o EcoTray com a "Balança do pátio": unidade (kg), casas decimais (3), leitura contínua desligada, cartão de teste verde "Conectada" com Peso atual 0,000 kg (balança vazia) e a lista Balanças', `ligado, v${VERSAO}, Balança do pátio (COM3) conectada, balança vazia (0 kg)`);
      // peso chega
      s.ecotray.peso(18.6, { subir: 0.8, oscilar: 0.8 });
      await page.getByText('Peso atual:').waitFor({ timeout: 15000 });
      await espera(2500);
      await print(s, 'g06_teste_recebendo.png', 6, 'Cartão de teste verde "Conectada" com "Peso atual: 18,600 kg — última leitura às ..." (saco de latinha simulado na balança)', 'ligado, Balança do pátio com 18,6 kg simulados');
      const cartao = page.locator('main div.rounded-lg:has(> div > div > span:text-matches("^Conectada"))').first();
      const bc = await cartao.boundingBox().catch(() => null);
      await rolar(page, 'Unidade de medida padrão', 190);
      await mouseFora(page);
      await print(s, 'g06_unidade_casas_continua.png', 6, 'Unidade de medida padrão (Quilograma), Casas decimais no peso (3), Leitura contínua (desligada) e o cartão de teste com o peso', 'ligado, 18,6 kg simulados');
      await page.getByRole('combobox').filter({ hasText: /Quilograma/ }).click();
      await espera(500);
      await print(s, 'g06_unidade_lista.png', 6, 'Lista "Unidade de medida padrão": Quilograma (kg), Grama (g), Tonelada (t)', 'ligado');
      await page.keyboard.press('Escape');
      await espera(400);
      await page.locator('main label:text-is("Leitura contínua") ~ svg').hover();
      await print(s, 'g06_leitura_continua_dica.png', 6, 'Dica de "Leitura contínua": Ativo (o peso continua atualizando) x Desativado (peso fixo ao capturar)', 'ligado', { espera: 800 });
      await mouseFora(page);
      await rolar(page, 'Balanças', 300);
      await page.locator('main button[aria-label="Renomear balança"]').hover();
      await print(s, 'g06_lista_balancas.png', 6, 'Lista "Balanças": bolinha de escolha da padrão, bolinha de status, nome, "Conectada" e o lápis de renomear', 'ligado, Balança do pátio conectada e padrão', { espera: 600 });
      // erro quando o EcoTray cai com a tela de teste aberta
      await mouseFora(page);
      await rolar(page, 'Leitura contínua', 330);
      s.ecotray.ligar(false);
      await espera(3500);
      await print(s, 'g06_teste_apos_queda.png', 6, 'Cartão de teste depois que o EcoTray fecha: o que a tela passa a mostrar (veja o texto do cartão)', 'EcoTray fechado depois de estar conectado');
      await closeSession(s);
    });

    await pronto('g06 estados do teste', async () => {
      // aguardando (sem peso) -> âmbar; modelo não reconhecido -> âmbar; desconectar -> cinza
      const s = await sessao(browser, 'g_balanca', { ...ECO_PATIO, mudo: true });
      const { page } = s;
      await page.getByText(/Conectada, aguardando peso/).first().waitFor({ timeout: 25000 });
      await rolar(page, 'Leitura contínua', 330);
      await mouseFora(page);
      await print(s, 'g06_teste_aguardando_peso.png', 6, 'Cartão de teste âmbar: "Conectada, aguardando peso da balança" + "Conectada, mas sem peso chegando ainda. Verifique se a balança está ligada e configurada para envio contínuo de peso."', 'ligado, balança cadastrada mas sem mandar peso (mudo)');
      // o EcoTray sinaliza modelo não reconhecido (mensagem scale_status do protocolo)
      for (const ws of s.ecotray.estado.clientes[8053]) ws.send(JSON.stringify({ type: 'scale_status', scale_id: 'bal-patio', status: 'unrecognized_data' }));
      await page.getByText(/modelo não reconhecido/i).first().waitFor({ timeout: 10000 });
      await espera(500);
      await print(s, 'g06_teste_modelo_nao_reconhecido.png', 6, 'Cartão de teste âmbar "Conectada, modelo não reconhecido" + "Modelo de balança não reconhecido. Avise o suporte com o modelo do indicador e um print da aba Logs do EcoTray."', 'ligado; EcoTray falso envia {"type":"scale_status","status":"unrecognized_data"} (mensagem real do protocolo)');
      await closeSession(s);
    });

    await pronto('g06 erro', async () => {
      const s = await sessao(browser, 'g_balanca', false);
      const { page } = s;
      await rolar(page, 'Leitura contínua', 330);
      await mouseFora(page);
      let visto = {};
      for (let i = 0; i < 80; i++) {
        const t = await page.locator('main').innerText();
        const m = t.match(/(Erro na conexão|Desconectada|Conectando\.\.\.)/);
        const k = m && m[0];
        if (k && !visto[k]) {
          visto[k] = true; log('  estado do teste (EcoTray fechado):', k, 'em', i * 0.5, 's');
          const nome = { 'Conectando...': 'g06_teste_conectando.png', 'Erro na conexão': 'g06_teste_erro.png', 'Desconectada': 'g06_teste_desconectada_ecotray_fechado.png' }[k];
          await print(s, nome, 6, `Cartão de teste da balança com o EcoTray fechado: estado "${k}"`, 'desligado', { espera: 100 });
          if (k === 'Erro na conexão') break;
        }
        await espera(500);
      }
      await closeSession(s);
    });

    // ============================================ 7. peso somente pela balança
    await pronto('g07 chave', async () => {
      const s = await sessao(browser, 'g_balanca', ECO_PATIO);
      const { page } = s;
      await page.getByText('Conectada', { exact: true }).first().waitFor({ timeout: 25000 });
      await rolar(page, 'Peso somente pela balança', 220);
      await mouseFora(page);
      await print(s, 'g07_peso_somente_balanca_desligado.png', 7, 'Configurações > Integrações: chave "Peso somente pela balança" (padrão da empresa) DESLIGADA, subtítulo "Padrão da empresa; exceções ficam em Usuários e Permissões"', `ligado, v${VERSAO}`);
      await page.locator('main label:text-is("Peso somente pela balança") ~ svg').hover();
      await print(s, 'g07_peso_somente_balanca_dica.png', 7, 'Dica da chave: "Ativo: por padrão, os usuários ficam impedidos de digitar ou alterar o peso bruto. Exceções: em Usuários e Permissões..."', 'ligado', { espera: 800 });
      await mouseFora(page);
      const swp = page.locator('main div:has(> div > div > label:text-is("Peso somente pela balança")) > button[role=switch]');
      await swp.click();
      for (let i = 0; i < 20 && (await swp.getAttribute('aria-checked')) !== 'true'; i++) await espera(400);
      log('  chave peso aria-checked =', await swp.getAttribute('aria-checked'));
      await espera(1200);
      await mouseFora(page);
      await print(s, 'g07_peso_somente_balanca_ligado.png', 7, 'Chave "Peso somente pela balança" LIGADA (trava de peso da empresa)', 'ligado');
      await closeSession(s);
    });

    await pronto('g07 usuarios', async () => {
      const s = await sessao(browser, 'g_balanca_trava', ECO_PATIO, '/configuracoes?tab=users');
      const { page } = s;
      await page.getByText('Marcos Antunes').first().waitFor({ timeout: 25000 });
      await page.getByText('Marcos Antunes').first().click();
      await page.getByText('Perfil de acesso').first().waitFor({ timeout: 10000 });
      await espera(900);
      await mouseFora(page);
      await print(s, 'g07_usuario_detalhe_peso_dos_pedidos.png', 7, 'Configurações > Usuários e Permissões > Marcos Antunes: o detalhe mostra "Peso dos pedidos" (herda a regra da empresa)', 'ligado; trava de peso da empresa LIGADA');
      await page.getByRole('button', { name: 'Editar', exact: true }).click();
      await page.getByText('Peso dos pedidos').last().waitFor({ timeout: 12000 });
      await espera(700);
      await print(s, 'g07_usuario_editar_peso_dos_pedidos.png', 7, 'Janela "Editar Usuário" com o campo "Peso dos pedidos" (Herdar padrão da empresa)', 'ligado; trava de peso da empresa LIGADA');
      await page.locator('[role=dialog] #scale-weight-policy').click();
      await page.getByRole('option', { name: 'Permitir digitação manual' }).waitFor();
      await espera(500);
      await print(s, 'g07_usuario_peso_opcoes.png', 7, 'As três opções de "Peso dos pedidos": Herdar padrão da empresa, Exigir peso da balança, Permitir digitação manual', 'ligado; trava da empresa LIGADA');
      await page.keyboard.press('Escape');
      await closeSession(s);
    });

    // ============================================ 8. rodapé
    await pronto('g08 rodape aguardando/peso', async () => {
      const s = await sessao(browser, 'g_balanca', { ...ECO_PATIO, mudo: true }, '/dashboard');
      const { page } = s;
      await page.getByText('Aguardando peso').first().waitFor({ timeout: 25000 });
      await espera(500);
      await mouseFora(page);
      await print(s, 'g08_rodape_aguardando.png', 8, 'Dashboard com o indicador do rodapé "Balança do pátio · Aguardando peso" (bolinha cinza)', 'ligado, Balança do pátio sem mandar peso (mudo)');
      s.ecotray.silenciar(false); s.ecotray.peso(312, { subir: 1.0, oscilar: 1.0 });
      await page.getByText(/Balança do pátio · 312/).waitFor({ timeout: 15000 });
      await espera(2500);
      await print(s, 'g08_rodape_peso_ao_vivo.png', 8, 'Dashboard com o rodapé "Balança do pátio · 312,000 kg" (bolinha verde): peso ao vivo da carroça simulada', 'ligado, Balança do pátio com 312 kg simulados');
      s.ecotray.ligar(false);
      await page.getByText('Balança desconectada').first().waitFor({ timeout: 20000 });
      await espera(400);
      await print(s, 'g08_rodape_desconectada.png', 8, 'Dashboard com o rodapé "Balança desconectada" (EcoTray fechado) e o aviso vermelho (toast) "Balança desconectada. Verifique se o EcoTray está rodando."', 'EcoTray fechado depois de conectado', { espera: 150 });
      await espera(5500);
      await print(s, 'g08_rodape_desconectada_sem_aviso.png', 8, 'Rodapé "Balança desconectada" depois que o aviso some', 'EcoTray fechado');
      await closeSession(s);
    });

    // ============================================ 9. EcoTray caiu e voltou
    await pronto('g09 cai e volta', async () => {
      const s = await sessao(browser, 'g_balanca', { ...ECO_PATIO, pesoInicial: 312 }, '/dashboard');
      const { page } = s;
      await page.getByText(/Balança do pátio · 312/).waitFor({ timeout: 25000 });
      await mouseFora(page);
      await print(s, 'g09_antes_conectado.png', 9, 'Antes da queda: rodapé com "Balança do pátio · 312,000 kg"', 'ligado, 312 kg');
      s.ecotray.ligar(false);
      await page.getByText('Balança desconectada').first().waitFor({ timeout: 20000 });
      await espera(500);
      await print(s, 'g09_ecotray_caiu_aviso.png', 9, 'EcoTray fechado: o aviso "Balança desconectada. Verifique se o EcoTray está rodando." e o rodapé "Balança desconectada"', 'fechado', { espera: 150 });
      await ir(s, '/configuracoes?tab=integrations');
      await page.getByText('EcoTray não detectado nesta estação').waitFor({ timeout: 25000 });
      await rolar(page, 'Impressora', 110, 'h3');
      await page.getByText('EcoTray não encontrado').waitFor({ timeout: 15000 }).catch(() => log('  (sem "EcoTray não encontrado": chave de impressora está ligada?)'));
      await mouseFora(page);
      await print(s, 'g09_integracoes_ecotray_nao_encontrado.png', 9, 'Integrações com o EcoTray fechado: "EcoTray não encontrado", "Tentar conectar" e a dica "Verifique se o EcoTray está aberto e rodando na bandeja do sistema"', 'fechado');
      await topo(page);
      await print(s, 'g09_integracoes_topo_nao_detectado.png', 9, 'Topo de Integrações com o EcoTray fechado: "EcoTray não detectado nesta estação"', 'fechado');
      // volta
      s.ecotray.ligar(true, { comandos: true });
      await page.getByText(/Conectado ao EcoTray|Balança do pátio · /).first().waitFor({ timeout: 40000 }).catch(() => log('  (não reconectou em 40 s)'));
      await espera(6000);
      await page.getByRole('button', { name: 'Atualizar', exact: true }).click().catch(() => {});
      await espera(2000);
      await rolar(page, 'Impressora', 110, 'h3');
      await print(s, 'g09_voltou_impressora_reconectada.png', 9, 'Depois de abrir o EcoTray de novo: a impressora reconecta sozinha ("Conectado ao EcoTray")', 'ligado de novo');
      await ir(s, '/dashboard', '');
      await page.getByText(/Balança do pátio ·/).first().waitFor({ timeout: 40000 }).catch(() => log('  (rodapé não voltou)'));
      await espera(2500);
      await print(s, 'g09_voltou_rodape.png', 9, 'Rodapé depois da volta do EcoTray: a balança volta sozinha', 'ligado de novo');
      await closeSession(s);
    });

    // ============================================ 10. driver incompatível
    await pronto('g10 driver', async () => {
      const s = await sessao(browser, 'g_impressora', { ...ECO_SEM_BAL, impressoras: ['POS-58', GENERIC] });
      const { page } = s;
      await page.getByText('Conectado ao EcoTray').waitFor({ timeout: 20000 });
      await rolar(page, 'Impressora', 110, 'h3');
      // duas telas pedem a lista ao mesmo tempo na montagem (o app anota o timeout): Atualizar pede de novo
      await espera(2000);
      await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
      await espera(2500);
      await page.getByRole('combobox').first().click();
      await espera(800);
      log('  opcoes:', JSON.stringify(await page.getByRole('option').allInnerTexts()));
      await page.getByRole('option', { name: 'Generic / Text Only' }).waitFor({ timeout: 8000 });
      await espera(600);
      await print(s, 'g10_lista_triangulo.png', 10, 'Lista de impressoras com a POS-58 e a "Generic / Text Only" marcada com o triângulo amarelo', `ligado, v${VERSAO}, 2 impressoras (a Generic é incompatível)`);
      await page.getByRole('option', { name: 'Generic / Text Only' }).click();
      await page.getByText('Driver incompatível').first().waitFor({ timeout: 10000 });
      await mouseFora(page);
      await print(s, 'g10_driver_incompativel_com_aviso.png', 10, 'Escolhida a Generic / Text Only: aviso (toast) com o motivo e a caixa âmbar "Driver incompatível (Generic / Text Only)"', 'ligado; driver incompatível simulado', { espera: 300 });
      await espera(11500);
      await print(s, 'g10_driver_incompativel_caixa.png', 10, 'Caixa âmbar persistente "Driver incompatível (Generic / Text Only)": "Troque pelo driver térmico real da sua impressora (ex: POS-58, GP-58, Elgin i9, Bematech...)"', 'ligado; driver incompatível simulado');
      await closeSession(s);
    });
  } finally {
    await browser.close().catch(() => {});
    fs.writeFileSync(path.join(OUT, SO_RECORTES ? 'indice_recortes.json' : 'indice_bruto' + (process.env.SO ? '_' + process.env.SO.replace(/\W/g, '').slice(0, 20) : '') + '.json'), JSON.stringify(indice, null, 1));
  }
}

/** recortes ampliados do indicador do rodapé (rodar com TUT_SCALE=4): só o retângulo do indicador */
async function recortesRodape(browser) {
  const s = await sessao(browser, 'g_balanca', { ...ECO_PATIO, mudo: true }, '/dashboard');
  const { page } = s;
  const alvo = () => page.locator('footer span.tabular-nums').first();
  const rect = async () => {
    const b = await alvo().evaluate((el) => { const r = el.closest('div.flex.items-center').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    return { x: Math.max(0, b.x - 24), y: Math.max(0, b.y - 3), width: b.width + 48, height: b.height + 6 };
  };
  await page.getByText('Aguardando peso').first().waitFor({ timeout: 25000 });
  await mouseFora(page);
  await print(s, 'g08_rodape_aguardando_recorte.png', 8, 'Recorte ampliado do indicador: "Balança do pátio · Aguardando peso" (bolinha cinza)', 'ligado, mudo', { clip: await rect() });
  s.ecotray.silenciar(false); s.ecotray.peso(312, { subir: 1.0, oscilar: 1.0 });
  await page.getByText(/Balança do pátio · 312/).waitFor({ timeout: 15000 });
  await espera(2500);
  await print(s, 'g08_rodape_peso_ao_vivo_recorte.png', 8, 'Recorte ampliado do indicador: "Balança do pátio · 312,000 kg" (bolinha verde)', 'ligado, 312 kg', { clip: await rect() });
  s.ecotray.ligar(false);
  await page.getByText('Balança desconectada').first().waitFor({ timeout: 20000 });
  await espera(9000);
  await print(s, 'g08_rodape_desconectada_recorte.png', 8, 'Recorte ampliado do indicador: "Balança desconectada" (bolinha cinza)', 'EcoTray fechado', { clip: await rect() });
  await closeSession(s);
}

main().catch((e) => { console.error(e); process.exit(1); });
