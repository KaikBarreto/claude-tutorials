// Cato simulado da T21 ("Cato, o assistente"), o que a edge cato-background responde. Nada de IA de verdade: a pergunta (texto normalizado, mais
// o histórico da conversa nas respostas de duas voltas) escolhe uma resposta fixa do planejamento (planejamento/ecoflix/T21/plano.md):
//   R1 a R8: consultas (lib/cato_respostas.json do mundo base, com as CORRECOES de número abaixo);
//   A1a a A19: ações (cartões de confirmação) e perguntas de esclarecimento. O cartão nasce "pendente" em cato_pending_actions e quem
//   escreve é o clique (handlers/rpc/cato_confirm_*, lib/cato_confirma.mjs). Formatos: app 1.60.22 (messages.ts, CatoActionCard.tsx,
//   CatoOperationActionCard.tsx, CatoBalanceActionCard.tsx; migrations 20261113224500, 20261114011500, 20261114160000 e vizinhas).
// O que o app faz sozinho (digitar a resposta, mostrar o cartão, "Próximos passos") fica no app: aqui só o que a edge devolve.
import crypto from 'node:crypto';
import { agoraMs, hojeBR, r2, num, saldoCaixa } from '../../../mundo/lib/eco.mjs';
import { normaliza, acharResposta, payloadDe } from '../../../mundo/lib/cato.mjs';

/** Números do mundo que o texto-base de R1 e R4 citava com outro valor (as mesmas CORRECOES do rec/t21/gerar.py). */
export const CORRECOES = {
  R1: [['R$ 30.249,20', 'R$ 37.384,20'], ['R$ 69.589,55', 'R$ 62.454,55']],
  R4: [['R$ 132.448,67', 'R$ 125.313,67'], ['R$ 82.515,00', 'R$ 75.380,00'], ['R$ 53.554,10', 'R$ 60.689,10']],
};

export const brl = (v) => `R$ ${num(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const numBR = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const uuid = () => crypto.randomUUID();
export const expiraEm = () => new Date(agoraMs() + 10 * 60000).toISOString();
export const dataBR = (iso) => String(iso).slice(0, 10).split('-').reverse().join('/');
const contem = (texto, trecho) => normaliza(texto).includes(normaliza(trecho));

// ------------------------------------------------------------------ consultas R1 a R8
export function respostaConsulta(texto) {
  const r = acharResposta(texto);
  if (!r) return null;
  const payload = payloadDe(r);
  for (const [de, para] of CORRECOES[r.chave] || []) payload.answer = payload.answer.replace(de, para);
  return { chave: r.chave, espera: r.espera ?? 1.0, payload, sugestoes: r.sugestoes };
}

// ------------------------------------------------------------------ buscas no mundo
const doUsuario = (ctx) => ctx.companyId;
function parceiro(ctx, tabela, chave) {
  const k = normaliza(chave);
  return ctx.store.rows(tabela).find((p) => p.company_id === doUsuario(ctx) && !p.is_archived && normaliza(p.name).includes(k)) || null;
}
function material(ctx, chave) {
  const k = normaliza(chave);
  return ctx.store.rows('materials').find((m) => m.company_id === doUsuario(ctx) && !m.is_archived && normaliza(m.name) === k)
    || ctx.store.rows('materials').find((m) => m.company_id === doUsuario(ctx) && !m.is_archived && normaliza(m.name).includes(k)) || null;
}
const contasBanco = (ctx) => ctx.store.rows('bank_accounts').filter((b) => b.company_id === doUsuario(ctx) && b.kind === 'bank' && !b.is_archived);
function contaBanco(ctx, texto) {
  const lista = contasBanco(ctx);
  const t = normaliza(texto || '');
  return lista.find((b) => t && t.includes(normaliza(b.name))) || lista.find((b) => b.is_default) || lista[0] || null;
}
const unidade = (m) => String(m?.unit || 'kg').toLowerCase();

/** grava o cartão pendente em cato_pending_actions (o que a RPC cato_propose_* / a edge fazem) e devolve o id */
function novaAcao(ctx, kind, interno, sessionId, resumo = null) {
  const id = uuid();
  ctx.db.insert('cato_pending_actions', {
    id, company_id: doUsuario(ctx), user_id: ctx.userId, session_id: sessionId ?? null, kind, payload: interno, status: 'pending',
    expires_at: expiraEm(), created_at: new Date(agoraMs()).toISOString(), decided_at: null, result: null, resumo,
  }, { companyId: doUsuario(ctx) });
  return id;
}
const itemCard = (m, qtd, preco) => ({ material: m.name, unidade: unidade(m), quantidade: qtd, impureza: 0, preco_unitario: preco, total: r2(qtd * preco) });

// ------------------------------------------------------------------ respostas
const RESP_CARTAO = 'Preparei a proposta aqui embaixo. Confira e confirme no cartão.';

function compra(ctx, historico, msg, sessionId) {
  const pedido = [...historico].reverse().find((h) => h.role === 'user' && /compra de/i.test(h.content))?.content ?? '';
  const g = pedido.match(/compra de (\d(?:[\d.,]*\d)?)\s*kg de (.+?) (?:da|do|de) (.+?),\s*a (\d(?:[\d.,]*\d)?)/i);
  if (!g) return null;
  const forn = parceiro(ctx, 'suppliers', g[3]);
  const mat = material(ctx, g[2]);
  if (!forn || !mat) return { answer: 'Não achei esse fornecedor ou material no seu cadastro. Confira o nome e peça de novo.', toolsUsed: [] };
  const qtd = numBR(g[1]), preco = numBR(g[4]);
  const total = r2(qtd * preco);
  const conta = contaBanco(ctx, msg);
  const id = novaAcao(ctx, 'lancar_compra', {
    supplier_id: forn.id, items: [{ material_id: mat.id, quantity: qtd, impurity: 0, unit_price: preco, total_price: total }], payment_method: 'transfer',
    bank_account_id: conta?.id ?? null, cash_register_id: null, total, currency: 'BRL', client_request_id: uuid(), notes: '', balance_due_date: null,
  }, sessionId);
  return {
    answer: 'Preparei a compra aqui embaixo. Confira os dados e clique em Lançar compra.', toolsUsed: [],
    action: { kind: 'lancar_compra', action_id: id, fornecedor: forn.name, expira_em: expiraEm(), itens: [itemCard(mat, qtd, preco)], total, moeda: 'BRL',
      pagamento: 'Pix/Transferência', conta_bancaria: conta?.name ?? null, vencimento_saldo: null, status: 'pendente' },
  };
}

function venda(ctx, msg, sessionId) {
  const g = msg.match(/venda de (\d(?:[\d.,]*\d)?)\s*kg de (.+?) (?:pra|para) (.+?),\s*a (\d(?:[\d.,]*\d)?)(?:,\s*(no saldo|no pix|em dinheiro))?(?:,\s*vencimento (\d{1,2})\/(\d{1,2}))?/i);
  if (!g) return null;
  const cli = parceiro(ctx, 'customers', g[3]);
  const mat = material(ctx, g[2]);
  if (!cli || !mat) return { answer: 'Não achei esse cliente ou material no seu cadastro. Confira o nome e peça de novo.', toolsUsed: [] };
  const qtd = numBR(g[1]), preco = numBR(g[4]);
  if (num(mat.current_stock) < qtd) {
    return { answer: `Não há estoque suficiente de ${mat.name}. Use a tela de Venda para escolher uma transferência ou ajuste a quantidade.`, toolsUsed: [] };
  }
  const total = r2(qtd * preco);
  const saldo = /saldo/i.test(g[5] || '');
  const ano = hojeBR().slice(0, 4);
  const venc = saldo && g[6] ? `${ano}-${String(g[7]).padStart(2, '0')}-${String(g[6]).padStart(2, '0')}` : null;
  const id = novaAcao(ctx, 'lancar_venda', {
    customer_id: cli.id, items: [{ material_id: mat.id, quantity: qtd, impurity: 0, unit_price: preco, total_price: total }], payment_method: saldo ? 'balance' : 'transfer',
    bank_account_id: saldo ? null : contaBanco(ctx, msg)?.id ?? null, cash_register_id: null, total, currency: 'BRL', client_request_id: uuid(), notes: '', balance_due_date: venc,
  }, sessionId);
  return {
    answer: 'Preparei a venda aqui embaixo. Confira os dados e clique em Lançar venda.', toolsUsed: [],
    action: { kind: 'lancar_venda', action_id: id, cliente: cli.name, expira_em: expiraEm(), itens: [itemCard(mat, qtd, preco)], total, moeda: 'BRL',
      pagamento: saldo ? 'Saldo com cliente' : 'Pix/Transferência', conta_bancaria: null, vencimento_saldo: venc, status: 'pendente' },
  };
}

function ticket(ctx, msg, sessionId, anexos = []) {
  const g = msg.match(/ticket de (compra|venda) d[aoe] (.+?):\s*(.+?),\s*bruto (\d(?:[\d.,]*\d)?),\s*tara (\d(?:[\d.,]*\d)?)(?:,\s*motorista (.+?))?(?:,\s*placa (\w+))?\s*$/i);
  if (!g) return null;
  const venda = /venda/i.test(g[1]);
  const par = parceiro(ctx, venda ? 'customers' : 'suppliers', g[2]);
  const mat = material(ctx, g[3]);
  if (!par || !mat) return { answer: 'Não achei esse parceiro ou material no seu cadastro. Confira o nome e peça de novo.', toolsUsed: [] };
  return montaTicket(ctx, { venda, par, mat, bruto: numBR(g[4]), tara: numBR(g[5]), motorista: g[6]?.trim() || null, placa: g[7]?.toUpperCase() || null }, sessionId, anexos);
}
function montaTicket(ctx, d, sessionId, anexos = []) {
  const liquido = r2(d.bruto - d.tara);
  const id = novaAcao(ctx, 'lancar_ticket_pesagem', {
    type: d.venda ? 'sale' : 'purchase', partner_id: d.par.id, partner_name: d.par.name, partner_type: d.venda ? 'customer' : 'supplier',
    items: [{ material_id: d.mat.id, material_name: d.mat.name, material_unit: d.mat.unit, quantity: d.bruto, impurity: d.tara, unit_price: 0, total_price: 0, item_discount: 0,
      tare_weight: d.tara, impurity_kg: 0, weighing_mode: 'manual' }],
    pricing_mode: 'weighing_only', driver_name: d.motorista, vehicle_plate: d.placa, attachments: anexos.map((a) => a.id), notes: '',
  }, sessionId);
  return {
    answer: 'Preparei o ticket aqui embaixo. Confira os pesos e clique em Finalizar ticket.', toolsUsed: [],
    action: { kind: 'lancar_ticket_pesagem', action_id: id, tipo: d.venda ? 'Venda' : 'Compra', parceiro: d.par.name, expira_em: expiraEm(),
      itens: [{ material: d.mat.name, unidade: unidade(d.mat), peso_bruto: d.bruto, tara: d.tara, impureza: 0, peso_liquido: liquido }],
      motorista: d.motorista, placa: d.placa, pricing_mode: 'weighing_only', moeda: 'BRL', status: 'pendente',
      ...(anexos.length ? { attachments: anexos } : {}) },
  };
}

function reajuste(ctx, msg, sessionId) {
  const alvos = [['cobre mel', 'Cobre mel'], ['cobre misto', 'Cobre misto']].filter(([k]) => contem(msg, k));
  const g = msg.match(/(\d+(?:,\d+)?)\s*centavos/i);
  if (!alvos.length || !g) return null;
  const delta = numBR(g[1]) / 100 * (/diminu|baix|reduz/i.test(msg) ? -1 : 1);
  const tabela = ctx.store.rows('price_tables').find((t) => t.company_id === doUsuario(ctx) && t.is_default);
  if (!tabela) return null;
  const itens = [], mudancas = [];
  for (const [, nome] of alvos) {
    const m = material(ctx, nome);
    const it = ctx.store.rows('price_table_items').find((p) => p.price_table_id === tabela.id && p.material_id === m?.id);
    if (!m || !it) continue;
    const de = num(it.purchase_price), para = r2(de + delta);
    const pct = ((para - de) / de) * 100;
    itens.push({ material: m.name, campo: 'Compra', de, para, variacao: `${pct >= 0 ? '+' : ''}${pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` });
    mudancas.push({ item_id: it.id, material_id: m.id, de, para });
  }
  if (!itens.length) return null;
  const resumo = `Reajuste na tabela padrão — ${itens.length} ${itens.length === 1 ? 'item' : 'itens'}: ${itens.map((i) => `${i.material} (compra) ${brl(i.de)} → ${brl(i.para)}`).join('; ')}`;
  const id = novaAcao(ctx, 'reajuste_precos', { price_table_id: tabela.id, changes: mudancas }, sessionId, resumo);
  return { answer: RESP_CARTAO, toolsUsed: [],
    action: { kind: 'reajuste_precos', action_id: id, tabela: tabela.name, expira_em: expiraEm(), itens, status: 'pendente', total_itens: itens.length, ignorados: { sem_preco: 0 } } };
}

// ---- operações (cartão "operacao")
function operacao(ctx, subtype, sessionId, card, interno) {
  const id = novaAcao(ctx, 'operacao', { subtype, ...interno }, sessionId, card.title);
  return { answer: RESP_CARTAO, toolsUsed: [], action: { kind: 'operacao', action_id: id, subtype, status: 'pendente', expira_em: expiraEm(), currency: 'BRL', ...card } };
}
const formaPix = (msg) => (/pix|transfer/i.test(msg) ? 'pix' : 'cash');

function baixa(ctx, msg, sessionId) {
  const cli = parceiro(ctx, 'customers', 'Fundição Bandeira do Vale');
  const conta = contaBanco(ctx, msg);
  const bill = ctx.store.rows('financial_bills').filter((b) => b.company_id === doUsuario(ctx) && b.partner_id === cli?.id && b.status !== 'paid' && b.status !== 'cancelled')
    .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))[0];
  if (!cli || !bill) return { answer: 'Não achei uma conta em aberto desse parceiro.', toolsUsed: [] };
  const valor = r2(num(bill.amount) - num(bill.paid_amount));
  return operacao(ctx, 'baixar_conta', sessionId, {
    title: 'Registrar recebimento', summary: bill.description, amount: valor, confirm_label: 'Confirmar registro',
    facts: [{ label: 'Parceiro', value: cli.name }, { label: 'Forma', value: 'pix' }, { label: 'Conta', value: conta?.name ?? '' }, { label: 'Data', value: dataBR(hojeBR()) }],
  }, { bill_id: bill.id, amount: valor, bank_account_id: conta?.id ?? null, paid_date: hojeBR() });
}
function abreCaixa(ctx, msg, sessionId) {
  const g = msg.match(/caixa com (\d(?:[\d.,]*\d)?)/i);
  const valor = g ? numBR(g[1]) : 0;
  return operacao(ctx, 'abrir_caixa', sessionId, {
    title: 'Abrir caixa', summary: `Abrir o caixa com saldo inicial de ${brl(valor)}.`, amount: valor, confirm_label: 'Confirmar abertura',
    facts: [{ label: 'Saldo inicial', value: valor.toFixed(2) }, { label: 'Data', value: dataBR(hojeBR()) }],
  }, { valor });
}
function saidaCaixa(ctx, msg, sessionId) {
  const g = msg.match(/sa[ií]da de (\d(?:[\d.,]*\d)?) reais no caixa,\s*(.+?),\s*categoria (.+?)\s*$/i);
  if (!g) return null;
  const valor = numBR(g[1]);
  const cat = ctx.store.rows('financial_categories').find((c) => c.company_id === doUsuario(ctx) && normaliza(c.name) === normaliza(g[3]));
  const desc = g[2].charAt(0).toUpperCase() + g[2].slice(1);
  return operacao(ctx, 'lancar_caixa', sessionId, {
    title: 'Saída do caixa', summary: desc, amount: valor, confirm_label: 'Confirmar lançamento',
    facts: [{ label: 'Tipo', value: 'Saída' }, { label: 'Categoria', value: cat?.name ?? g[3] }, { label: 'Descrição', value: desc }, { label: 'Data', value: dataBR(hojeBR()) }],
  }, { valor, descricao: desc, category_id: cat?.id ?? null });
}
function transfere(ctx, msg, sessionId) {
  const g = msg.match(/transfere (\d(?:[\d.,]*\d)?) da (.+?) pra (.+?)\s*$/i);
  if (!g) return null;
  const de = contasBanco(ctx).find((b) => normaliza(b.name) === normaliza(g[2])), para = contasBanco(ctx).find((b) => normaliza(b.name) === normaliza(g[3]));
  if (!de || !para) return { answer: 'Não achei uma das contas. Confira os nomes e peça de novo.', toolsUsed: [] };
  const valor = numBR(g[1]);
  return operacao(ctx, 'transferir_valores', sessionId, {
    title: 'Transferir valores', summary: `${de.name} para ${para.name}`, amount: valor, confirm_label: 'Confirmar transferência',
    facts: [{ label: 'Origem', value: de.name }, { label: 'Destino', value: para.name }, { label: 'Data', value: dataBR(hojeBR()) }],
    balances: [{ label: de.name, before: num(de.balance), after: r2(num(de.balance) - valor), currency: 'BRL' }, { label: para.name, before: num(para.balance), after: r2(num(para.balance) + valor), currency: 'BRL' }],
  }, { valor, from_id: de.id, to_id: para.id });
}
function fechaCaixa(ctx, msg, sessionId) {
  const g = msg.match(/contei (\d(?:[\d.,]*\d)?)/i);
  const caixa = ctx.store.rows('cash_register').find((c) => c.company_id === doUsuario(ctx) && c.status === 'open' && c.opened_by === ctx.userId);
  if (!caixa || !g) return { answer: 'Não há um caixa aberto no seu usuário para fechar.', toolsUsed: [] };
  const contado = numBR(g[1]), esperado = saldoCaixa(ctx.store, caixa), dif = r2(contado - esperado);
  return operacao(ctx, 'fechar_caixa', sessionId, {
    title: 'Fechar caixa', summary: `Diferença de ${brl(dif)} entre o esperado e o contado.`, confirm_label: 'Confirmar fechamento',
    facts: [{ label: 'Caixa', value: `#${caixa.register_number}` }, { label: 'Saldo esperado', value: esperado.toFixed(2) }, { label: 'Saldo contado', value: contado.toFixed(2) }, { label: 'Diferença', value: brl(dif) }],
  }, { cash_register_id: caixa.id, contado });
}
function saldoReceber(ctx, msg, sessionId) {
  const g = msg.match(/recebimento de (\d(?:[\d.,]*\d)?) reais do saldo da (.+?),\s*(?:por|em)/i);
  if (!g) return null;
  const cli = parceiro(ctx, 'customers', g[2]);
  const conta = contaBanco(ctx, msg);
  const bal = ctx.store.rows('balances').find((b) => b.company_id === doUsuario(ctx) && b.entity_type === 'customer' && b.entity_id === cli?.id);
  if (!cli || !bal) return { answer: 'Não achei saldo em aberto desse parceiro.', toolsUsed: [] };
  const valor = numBR(g[1]), antes = num(bal.balance);
  return operacao(ctx, 'pagar_saldo_parceiro', sessionId, {
    title: 'Receber saldo do parceiro', summary: `Receber ${brl(valor)} do saldo de ${cli.name}.`, amount: valor,
    facts: [{ label: 'Origem', value: cli.name }, { label: 'Destino', value: conta?.name ?? '' }, { label: 'Forma', value: 'pix' }, { label: 'Data', value: dataBR(hojeBR()) }, { label: 'Vínculo', value: 'Saldo do parceiro' }],
    balances: [{ label: 'Saldo do parceiro', before: antes, after: r2(antes - valor), currency: 'BRL' }],
  }, { entity_type: 'customer', entity_id: cli.id, amount: valor, bank_account_id: conta?.id ?? null, paid_date: hojeBR() });
}
function cadastraParceiro(ctx, msg, sessionId) {
  const g = msg.match(/cadastra o (fornecedor|cliente) (.+?),\s*telefone (.+?)\s*$/i);
  if (!g) return null;
  const tipo = /forn/i.test(g[1]) ? 'fornecedor' : 'cliente';
  return operacao(ctx, 'cadastrar_parceiro', sessionId, {
    title: `Cadastrar ${tipo} ${g[2].trim()}`, summary: 'Novo cadastro. Não altera um parceiro que já existe.', confirm_label: 'Salvar cadastro',
    facts: [{ label: 'Tipo', value: tipo === 'fornecedor' ? 'Fornecedor' : 'Cliente' }, { label: 'Nome', value: g[2].trim() }, { label: 'Telefone', value: g[3].trim() }],
  }, { tipo, nome: g[2].trim(), telefone: g[3].trim() });
}
function cadastraMaterial(ctx, msg, sessionId) {
  const g = msg.match(/cadastra o material (.+?), em (\w+), compra a (\d(?:[\d.,]*\d)?) e venda a (\d(?:[\d.,]*\d)?)/i);
  if (!g) return null;
  const compra = numBR(g[3]), venda = numBR(g[4]);
  return operacao(ctx, 'cadastrar_material', sessionId, {
    title: `Cadastrar material ${g[1].trim()}`, summary: 'Novo material, sem estoque. Não altera um material que já existe.', confirm_label: 'Salvar cadastro',
    facts: [{ label: 'Nome', value: g[1].trim() }, { label: 'Unidade', value: g[2].toLowerCase() }, { label: 'Preço de compra', value: compra.toFixed(2) }, { label: 'Preço de venda', value: venda.toFixed(2) }],
  }, { nome: g[1].trim(), unidade: g[2].toLowerCase(), compra, venda });
}
function ajusteSaldo(ctx, msg, sessionId) {
  const g = msg.match(/abate (\d(?:[\d.,]*\d)?) reais do saldo d[aoe] (.+?),\s*(.+?)\s*$/i);
  if (!g) return null;
  const forn = parceiro(ctx, 'suppliers', g[2]);
  const bal = ctx.store.rows('balances').find((b) => b.company_id === doUsuario(ctx) && b.entity_type === 'supplier' && b.entity_id === forn?.id);
  if (!forn || !bal) return { answer: 'Não achei saldo em aberto desse parceiro.', toolsUsed: [] };
  const valor = numBR(g[1]), antes = num(bal.balance);
  // fornecedor: saldo negativo = ele te deve; abater 100 sobe o saldo de -300 para -200
  const final = r2(antes + valor);
  const descricao = g[3].trim().charAt(0).toUpperCase() + g[3].trim().slice(1);
  const id = novaAcao(ctx, 'ajustar_saldo_parceiro', { entity_type: 'supplier', entity_id: forn.id, delta: valor, descricao }, sessionId, `Ajuste de saldo de ${forn.name}`);
  return { answer: 'Confira como o saldo ficará antes de confirmar.', toolsUsed: [],
    action: { kind: 'ajustar_saldo_parceiro', action_id: id, parceiro: forn.name, entity_type: 'supplier', modo: 'delta', saldo_anterior: antes, valor, saldo_final: final,
      descricao, moeda: 'BRL', expira_em: expiraEm(), status: 'pendente' } };
}

// ---- NF-e a partir de um pedido (A17)
const PERGUNTA_PAGAMENTO_NFE = 'Qual forma de pagamento deve constar na NF-e: dinheiro, PIX, transferência, boleto ou duplicata a prazo?';
const FORMAS_NFE = { dinheiro: 'Dinheiro', pix: 'PIX', transferencia: 'Transferência', boleto: 'Boleto', 'duplicata a prazo': 'Duplicata a prazo', duplicata: 'Duplicata a prazo' };
function nfe(ctx, historico, msg, sessionId) {
  const forma = FORMAS_NFE[normaliza(msg)];
  const pedido = [...historico].reverse().find((h) => h.role === 'user' && /Prepare a NF-e da venda #\d+/i.test(h.content))?.content ?? '';
  const num_ = pedido.match(/venda #(\d+)/i)?.[1];
  const venda = ctx.store.rows('sales').find((s) => s.company_id === doUsuario(ctx) && String(s.order_number) === String(num_));
  if (!venda || !forma) return null;
  const cli = ctx.store.rows('customers').find((c) => c.id === venda.customer_id);
  const itens = ctx.store.rows('sale_items').filter((i) => i.sale_id === venda.id);
  const bill = ctx.store.rows('financial_bills').find((b) => b.order_id === venda.id && b.status !== 'cancelled');
  const facts = [{ label: 'Ambiente', value: 'Produção' }, { label: 'Operação', value: 'Venda' }, { label: 'Forma de pagamento', value: forma },
    ...(forma === 'Duplicata a prazo' && bill?.due_date ? [{ label: 'Vencimento', value: dataBR(bill.due_date) }] : [])];
  return operacao(ctx, 'emitir_nfe', sessionId, {
    title: 'Rascunho de NF-e', summary: `${itens.length} item(ns) para ${cli?.name ?? 'destinatário'}`, amount: num(venda.total_amount), confirm_label: 'Criar rascunho', facts,
    items: itens.map((i) => ({ label: i.material_name, quantity: num(i.quantity), unit: unidade(ctx.store.rows('materials').find((m) => m.id === i.material_id)).toUpperCase(), total: num(i.total_price) })),
  }, { sale_id: venda.id, forma_pagamento: forma, vencimento: bill?.due_date ?? null });
}

// ---- A18: lista de capacidades do usuário (o texto de _shared/cato/capabilityAnswer.ts, com as 18 ações e todas as áreas de leitura)
const ACOES = ['Lançar compras', 'Lançar vendas', 'Preparar tickets de pesagem de compra', 'Preparar tickets de pesagem de venda', 'Reajustar preços',
  'Registrar ajustes de saldo de parceiros', 'Registrar pagamento/recebimento de contas', 'Registrar acertos de saldo de parceiros', 'Registrar movimentações de caixa',
  'Registrar movimentações bancárias', 'Registrar transferências internas', 'Cadastrar parceiros', 'Cadastrar materiais', 'Preparar produção', 'Preparar conversão de materiais',
  'Preparar NF-e a partir de um pedido e acompanhar a emissão', 'Abrir caixa', 'Fechar caixa'];
const LEITURAS = ['compras e vendas', 'estoque e materiais', 'tickets de pesagem', 'preços', 'parceiros', 'documentos fiscais', 'financeiro', 'contas', 'saldos', 'bancos', 'saldos de parceiros'];
const capacidades = () => [
  '**O que consigo fazer no seu acesso agora:**', '**1. Ações com sua confirmação**', ACOES.map((l) => `- ${l}.`).join('\n'),
  'Eu preparo a proposta e você confere e confirma no cartão. Uma pergunta ou um ‘sim’ no chat não executa. Pagamentos registram a operação no EcoSistema; não transferem dinheiro pela sua conta bancária. NF-e depende de configuração válida e autorização fiscal, que não posso garantir.',
  '**2. Consultas**', `Posso consultar ${LEITURAS.join(', ')}, respeitando os filtros e as permissões de cada consulta. Também consulto o manual para explicar o uso do sistema.`,
  '**3. Limites**', 'Não executo operações sem ferramenta e permissão, não altero cadastros nem excluo registros por conta própria, não opero seu banco externo e não envio documentos fiscais sem a confirmação prevista no sistema. Outras ações fiscais e módulos seguem o que estiver efetivamente integrado.',
  'Se eu disse antes que apenas reajustava preços, aquela resposta estava incompleta. A lista acima foi conferida no acesso atual. Nenhuma operação foi executada por esta resposta.',
].join('\n\n');

// ------------------------------------------------------------------ o roteador
/** Escolhe a resposta da pergunta. Devolve { chave, espera, payload } (payload sem interactionId) ou null (fora do roteiro). */
export function responde(ctx, { message, history = [], sessionId, attachmentIds = [] }) {
  const msg = String(message || '');
  const n = normaliza(msg);
  const hist = (history || []).map((h) => ({ role: h.role, content: String(h.content || ''), attachmentIds: h.attachmentIds || [] }));
  const ultimaIA = [...hist].reverse().find((h) => h.role === 'assistant')?.content ?? '';
  const resposta = (chave, p, espera = 1.6) => ({ chave, espera, payload: { toolsUsed: [], context: null, ...p } });
  const anexosDe = (ids) => ids.map((id) => ctx.store.rows('cato_attachments').find((a) => a.id === id)).filter(Boolean)
    .map((a) => ({ id: a.id, name: a.file_name, mimeType: a.mime_type, size: num(a.size_bytes) }));

  // arquivos: a foto da pesagem e o print da tabela de preços
  const meus = anexosDe(attachmentIds);
  if (meus.some((a) => /pesagem/i.test(a.name))) return resposta('A15a', { answer: 'Li os dados da pesagem. O que você quer fazer com eles? Você pode pedir um ticket de compra ou de venda.' });
  if (meus.some((a) => /tabela/i.test(a.name))) return resposta('A16a', { answer: 'Li a tabela do anexo. Você quer consultar os preços ou preparar uma atualização?' });

  // segunda volta (a pergunta que o Cato fez antes)
  if (contem(ultimaIA, 'Como esta compra será paga') && /pix|transfer|dinheiro|saldo/.test(n)) {
    const r = compra(ctx, hist, msg, sessionId); if (r) return resposta('A1b', r);
  }
  if (contem(ultimaIA, 'O saldo é de um cliente ou de um fornecedor') && /fornecedor|cliente/.test(n)) {
    const pedido = [...hist].reverse().find((h) => h.role === 'user' && /abate/i.test(h.content))?.content ?? '';
    const r = ajusteSaldo(ctx, pedido, sessionId); if (r) return resposta('A10b', r);
  }
  if (contem(ultimaIA, 'Li os dados da pesagem') && /ticket de compra|ticket de venda/.test(n)) {
    const doArquivo = [...hist].reverse().find((h) => h.role === 'user' && h.attachmentIds.length);
    const anexos = anexosDe(doArquivo?.attachmentIds || []);
    const par = parceiro(ctx, 'suppliers', 'Cooperativa Recomeço'), mat = material(ctx, 'Plástico PET');
    if (par && mat) return resposta('A15b', montaTicket(ctx, { venda: /venda/.test(n), par, mat, bruto: 1480, tara: 60, motorista: 'Jair Lopes', placa: 'GHT7B19' }, sessionId, anexos));
  }
  if (contem(ultimaIA, 'Li a tabela do anexo') && /atualizar/.test(n)) return resposta('A16b', { answer: 'Esses valores são preços de compra ou de venda?' });
  if (contem(ultimaIA, 'Qual forma de pagamento deve constar na NF-e')) {
    const r = nfe(ctx, hist, msg, sessionId); if (r) return resposta('A17b', r);
  }

  // uma volta só
  if (/^prepare a nf e da venda \d+/.test(n)) return resposta('A17a', { answer: PERGUNTA_PAGAMENTO_NFE });
  if (/lanca uma compra de/.test(n)) {
    if (!/pix|transfer|dinheiro|saldo/.test(n)) return resposta('A1a', { answer: 'Como esta compra será paga: dinheiro, Pix/transferência ou saldo com o fornecedor?\n\nNenhuma compra foi lançada.' });
    const r = compra(ctx, [{ role: 'user', content: msg }], msg, sessionId); if (r) return resposta('A1b', r);
  }
  if (/lanca uma venda de/.test(n)) { const r = venda(ctx, msg, sessionId); if (r) return resposta('A2', r); }
  if (/ticket de (compra|venda) d/.test(n)) { const r = ticket(ctx, msg, sessionId); if (r) return resposta('A3', r); }
  if (/centavos/.test(n) && /(sobe|aumenta|diminui|baixa|reduz)/.test(n)) { const r = reajuste(ctx, msg, sessionId); if (r) return resposta('A4', r); }
  if (/^da baixa na primeira parcela/.test(n)) { const r = baixa(ctx, msg, sessionId); if (r) return resposta('A5', r); }
  if (/^abre o caixa com/.test(n)) return resposta('A6', abreCaixa(ctx, msg, sessionId));
  if (/^lanca uma saida de .* no caixa/.test(n)) { const r = saidaCaixa(ctx, msg, sessionId); if (r) return resposta('A7', r); }
  if (/^transfere /.test(n)) { const r = transfere(ctx, msg, sessionId); if (r) return resposta('A8', r); }
  if (/^fecha o caixa/.test(n)) { const r = fechaCaixa(ctx, msg, sessionId); if (r) return resposta('A9', r); }
  if (/^abate .* do saldo d/.test(n)) return resposta('A10a', { answer: 'O saldo é de um cliente ou de um fornecedor?' });
  if (/^registra o recebimento de .* do saldo da/.test(n)) { const r = saldoReceber(ctx, msg, sessionId); if (r) return resposta('A11', r); }
  if (/^cadastra o (fornecedor|cliente)/.test(n)) { const r = cadastraParceiro(ctx, msg, sessionId); if (r) return resposta('A12', r); }
  if (/^cadastra o material/.test(n)) { const r = cadastraMaterial(ctx, msg, sessionId); if (r) return resposta('A13', r); }
  if (/^o que voce consegue fazer/.test(n)) return resposta('A18', { answer: capacidades() });
  if (/^atualiza o preco de compra d/.test(n)) {
    return resposta('A19', { answer: 'Seu usuário não tem permissão para alterar preços. Peça ao administrador da empresa para conferir seu acesso. Nenhum preço foi alterado.' });
  }
  const c = respostaConsulta(msg);
  return c ? { chave: c.chave, espera: c.espera, payload: c.payload, sugestoes: c.sugestoes } : null;
}
