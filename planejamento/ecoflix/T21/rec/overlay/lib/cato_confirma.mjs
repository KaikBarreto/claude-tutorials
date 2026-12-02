// O clique do cartão do Cato (T21): as RPCs cato_confirm_* do app 1.60.22 (migrations 20261113224500, 20261114011500, 20261114160000 e
// vizinhas). O cartão nasce em cato_pending_actions (lib/cato_t21.mjs); aqui a decisão: confirmar grava de verdade no mundo falso, pelos
// mesmos caminhos das telas (criarPedido, finalize_weighing_ticket_v4, pay_financial_bill, pay_partner_balance...); cancelar só marca;
// passou dos 10 minutos, expira. Respostas no formato que os cartões leem (CatoActionCard.tsx, CatoOperationActionCard.tsx).
import crypto from 'node:crypto';
import { agoraMs, hojeBR, inserir, atualizar, atualizaSaldo, criarPedido, r2, num, saldoCaixa } from '../../../mundo/lib/eco.mjs';
import { brl } from './cato_t21.mjs';
import finalizaTicket from '../../../mundo/handlers/rpc/finalize_weighing_ticket_v4.mjs';
import pagaConta from '../../../mundo/handlers/rpc/pay_financial_bill.mjs';
import pagaSaldo from '../../../mundo/handlers/rpc/pay_partner_balance.mjs';

const agoraIso = () => new Date(agoraMs()).toISOString();
export class Expirou extends Error { constructor(motivo = 'dados_mudaram') { super(motivo); this.motivo = motivo; } }

/** o miolo comum: acha o cartão do usuário, trata cancelar / já decidido / vencido e chama `executa` ao confirmar */
export function decide(ctx, args, tipos, executa) {
  const decisao = String(args?.p_decision || '').toLowerCase();
  if (!['confirmar', 'cancelar'].includes(decisao)) throw new ctx.RpcError('decisão inválida', '22023');
  if (!ctx.userId) return { status: 'sem_permissao' };
  const row = ctx.store.rows('cato_pending_actions').find((a) => a.id === args?.p_action_id && a.user_id === ctx.userId && a.company_id === ctx.companyId && tipos.includes(a.kind));
  if (!row) return { status: 'nao_encontrada' };
  const marca = (status, result) => ctx.db.update('cato_pending_actions', { id: row.id }, { status, decided_at: agoraIso(), result });
  if (row.status !== 'pending') return { status: 'ja_decidida', status_atual: row.status, ...(row.result || {}), result: row.result || {} };
  if (decisao === 'cancelar') { marca('cancelled', { decisao: 'cancelar' }); return { status: 'cancelada' }; }
  if (Date.parse(row.expires_at) <= agoraMs()) { marca('expired', { motivo: 'tempo' }); return { status: 'expirada', motivo: 'tempo' }; }
  try {
    const out = executa(ctx, row);
    marca('executed', out);
    return { status: 'executada', ...out };
  } catch (e) {
    if (e instanceof Expirou) { marca('expired', { motivo: e.motivo }); return { status: 'expirada', motivo: 'dados_mudaram' }; }
    marca('failed', { motivo: String(e?.message || e).slice(0, 180) });
    console.warn('[cato_confirm] falhou:', e?.message || e);
    return { status: 'falhou', erro: String(e?.message || e).slice(0, 180) };
  }
}

const parc = (ctx, tabela, id) => ctx.store.rows(tabela).find((p) => p.id === id && p.company_id === ctx.companyId);

// ---------------------------------------------------------------- compra e venda
function pedido(ctx, row, tipo) {
  const p = row.payload;
  const compra = tipo === 'purchase';
  const par = parc(ctx, compra ? 'suppliers' : 'customers', compra ? p.supplier_id : p.customer_id);
  if (!par) throw new Expirou();
  const itens = p.items.map((it) => {
    const m = parc(ctx, 'materials', it.material_id);
    if (!m || m.is_archived) throw new Expirou();
    if (!compra && num(m.current_stock) < num(it.quantity) - num(it.impurity)) throw new Expirou('estoque_insuficiente');
    return { ...it, material_name: m.name };
  });
  const pm = p.payment_method;
  if (pm === 'transfer' && !ctx.store.rows('bank_accounts').some((b) => b.id === p.bank_account_id && b.company_id === ctx.companyId && !b.is_archived)) throw new Expirou();
  const total = r2(p.total);
  const r = criarPedido(ctx, tipo, {
    p_company_id: ctx.companyId, p_user_id: ctx.userId, [compra ? 'p_supplier_id' : 'p_customer_id']: par.id, p_items: itens, p_notes: p.notes || '', p_total_amount: total,
    p_paid_amount: null, p_payment_method: pm, p_cash_amount: pm === 'cash' ? total : 0, p_transfer_amount: pm === 'transfer' ? total : 0, p_balance_amount: pm === 'balance' ? total : 0,
    p_bank_account_id: pm === 'transfer' ? p.bank_account_id : null, p_cash_register_id: pm === 'cash' ? p.cash_register_id : null,
    p_client_request_id: p.client_request_id, p_transaction_at: agoraIso(), p_balance_due_date: pm === 'balance' ? p.balance_due_date : null, p_currency: p.currency || 'BRL',
  });
  const ref = r.order_ref || `#${r.order_number}`;
  const resumo = compra ? `Compra ${ref} de ${par.name} lançada` : `Venda ${ref} para ${par.name} lançada`;
  return { [compra ? 'purchase_id' : 'sale_id']: r[compra ? 'purchase_id' : 'sale_id'], order_number: r.order_number, order_ref: r.order_ref, resumo };
}
export const confirmaCompra = (ctx, a) => decide(ctx, a, ['lancar_compra'], (c, row) => pedido(c, row, 'purchase'));
export const confirmaVenda = (ctx, a) => decide(ctx, a, ['lancar_venda'], (c, row) => pedido(c, row, 'sale'));

// ---------------------------------------------------------------- ticket de pesagem
export const confirmaTicket = (ctx, a) => decide(ctx, a, ['lancar_ticket_pesagem'], (c, row) => {
  const p = row.payload;
  if (!parc(c, p.partner_type === 'customer' ? 'customers' : 'suppliers', p.partner_id)) throw new Expirou();
  for (const it of p.items) if (!parc(c, 'materials', it.material_id)) throw new Expirou();
  const ticketId = crypto.randomUUID();
  const r = finalizaTicket({
    p_ticket_id: ticketId, p_company_id: c.companyId, p_type: p.type, p_items: p.items, p_customer_supplier_id: p.partner_id, p_customer_supplier_name: p.partner_name,
    p_customer_supplier_type: p.partner_type, p_price_table_id: null, p_pricing_mode: p.pricing_mode, p_payment_intent: null, p_driver_name: p.driver_name || '',
    p_vehicle_plate: p.placa || p.vehicle_plate || '', p_notes: p.notes || '', p_attachments: [], p_ticket_kind: 'standard',
  }, c);
  const ref = r.ticket_ref || `#${r.ticket_number}`;
  return { ticket_id: ticketId, ticket_number: r.ticket_number, ticket_ref: ref, resumo: `Ticket ${ref} finalizado` };
});

// ---------------------------------------------------------------- reajuste de preços (tabela padrão)
export const confirmaPreco = (ctx, a) => decide(ctx, a, ['reajuste_precos'], (c, row) => {
  const p = row.payload;
  for (const m of p.changes) {
    const it = c.store.rows('price_table_items').find((x) => x.id === m.item_id);
    if (!it || num(it.purchase_price) !== num(m.de)) throw new Expirou('preco_mudou');
  }
  for (const m of p.changes) c.db.update('price_table_items', { id: m.item_id }, { purchase_price: m.para });
  return { resumo: row.resumo };
});

// ---------------------------------------------------------------- ajuste de saldo de parceiro
export const confirmaSaldo = (ctx, a) => decide(ctx, a, ['ajustar_saldo_parceiro'], (c, row) => {
  const p = row.payload;
  const tab = p.entity_type === 'customer' ? 'customers' : 'suppliers';
  if (!parc(c, tab, p.entity_id)) throw new Expirou();
  const b = atualizaSaldo(c, c.companyId, p.entity_type, p.entity_id, num(p.delta));
  inserir(c, 'balance_movements', {
    balance_id: b.id, company_id: c.companyId, entity_type: p.entity_type, entity_id: p.entity_id, movement_type: 'adjustment', amount: num(p.delta),
    description: p.descricao || 'Ajuste de saldo pelo Cato', payment_method: null, created_by: c.userId,
  });
  const nome = parc(c, tab, p.entity_id).name;
  return { saldo_final: num(b.balance), resumo: `Saldo de ${nome} ajustado.` };
});

// ---------------------------------------------------------------- operações (cartão "operacao")
const caixaAberto = (c) => c.store.rows('cash_register').find((x) => x.company_id === c.companyId && x.status === 'open' && x.opened_by === c.userId);
const FEITO = {
  baixar_conta: (c, p) => {
    const bill = c.store.rows('financial_bills').find((b) => b.id === p.bill_id && b.company_id === c.companyId);
    if (!bill || bill.status === 'paid') throw new Expirou();
    pagaConta({ p_bill_id: bill.id, p_amount: p.amount, p_paid_date: p.paid_date, p_payment_method: 'transfer', p_bank_account_id: p.bank_account_id, p_cash_register_id: null }, c);
    return { summary: 'Conta baixada.', record_id: bill.id, receipt: { facts: [{ label: 'Valor', value: Number(p.amount).toFixed(2) }, { label: 'Conta', value: bill.description }] } };
  },
  abrir_caixa: (c, p) => {
    if (caixaAberto(c)) throw new Expirou('caixa_mudou');
    const cx = inserir(c, 'cash_register', { company_id: c.companyId, opened_by: c.userId, opening_balance: num(p.valor), initial_opening_balance: num(p.valor), status: 'open', currency: 'BRL', opened_at: agoraIso() });
    // o saldo inicial é o valor dito (não sai do cofre): uma linha "opening" no caixa, fora da DRE (a migration só a cria se o valor não for zero)
    if (num(p.valor) !== 0) inserir(c, 'cash_transactions', { company_id: c.companyId, cash_register_id: cx.id, type: 'opening', amount: num(p.valor), description: `Abertura do Caixa #${cx.register_number}`, created_by: c.userId, transaction_at: agoraIso(), excluded_from_dre: true });
    return { summary: 'Caixa aberto.', record_id: cx.id, receipt: { facts: [{ label: 'Caixa', value: `#${cx.register_number}` }] } };
  },
  lancar_caixa: (c, p) => {
    const cx = caixaAberto(c);
    if (!cx) throw new Expirou('caixa_mudou');
    const t = inserir(c, 'cash_transactions', { company_id: c.companyId, type: 'expense', amount: num(p.valor), description: p.descricao, category_id: p.category_id, cash_register_id: cx.id, created_by: c.userId, transaction_at: agoraIso() });
    return { summary: 'Lançamento no caixa registrado.', record_id: t.id, receipt: { facts: [{ label: 'Valor', value: Number(p.valor).toFixed(2) }] } };
  },
  transferir_valores: (c, p) => {
    const de = c.store.rows('bank_accounts').find((b) => b.id === p.from_id), para = c.store.rows('bank_accounts').find((b) => b.id === p.to_id);
    if (!de || !para) throw new Expirou('conta_mudou');
    const grupo = crypto.randomUUID(), at = agoraIso();
    inserir(c, 'bank_transactions', { company_id: c.companyId, bank_account_id: de.id, type: 'transfer', amount: -num(p.valor), description: `Transferência para ${para.name}`, transaction_at: at, group_id: grupo, created_by: c.userId, source: 'manual' });
    const t = inserir(c, 'bank_transactions', { company_id: c.companyId, bank_account_id: para.id, type: 'transfer', amount: num(p.valor), description: `Transferência de ${de.name}`, transaction_at: at, group_id: grupo, created_by: c.userId, source: 'manual' });
    return { summary: 'Transferência registrada.', record_id: t.id, receipt: { facts: [{ label: 'Valor', value: Number(p.valor).toFixed(2) }] } };
  },
  fechar_caixa: (c, p) => {
    const cx = c.store.rows('cash_register').find((x) => x.id === p.cash_register_id && x.status === 'open');
    if (!cx) throw new Expirou('caixa_mudou');
    atualizar(c, 'cash_register', { id: cx.id }, { status: 'closed', closing_balance: num(p.contado), closed_at: agoraIso() });
    if (num(p.contado) !== 0) inserir(c, 'cash_transactions', { company_id: c.companyId, cash_register_id: cx.id, type: 'closing', amount: num(p.contado), description: 'Fechamento de caixa', created_by: c.userId, transaction_at: agoraIso(), excluded_from_dre: true });
    return { summary: 'Caixa fechado.', record_id: cx.id, receipt: { facts: [{ label: 'Saldo contado', value: Number(p.contado).toFixed(2) }] } };
  },
  pagar_saldo_parceiro: (c, p) => {
    const bal = c.store.rows('balances').find((b) => b.company_id === c.companyId && b.entity_type === p.entity_type && b.entity_id === p.entity_id);
    if (!bal || Math.abs(num(bal.balance)) < num(p.amount)) throw new Expirou();
    pagaSaldo({ p_entity_type: p.entity_type, p_entity_id: p.entity_id, p_amount: p.amount, p_payment_method: 'transfer', p_bank_account_id: p.bank_account_id, p_paid_date: p.paid_date }, c);
    return { summary: 'Saldo do parceiro registrado.', record_id: bal.id, receipt: { facts: [{ label: 'Valor', value: Number(p.amount).toFixed(2) }] } };
  },
  cadastrar_parceiro: (c, p) => {
    const tab = p.tipo === 'fornecedor' ? 'suppliers' : 'customers';
    if (c.store.rows(tab).some((x) => x.company_id === c.companyId && x.name.toLowerCase() === p.nome.toLowerCase())) throw new Expirou();
    const r = c.db.insert(tab, { company_id: c.companyId, name: p.nome, phone: p.telefone, created_by: c.userId }, { companyId: c.companyId });
    return { summary: `Cadastro de ${p.tipo} salvo: ${p.nome}.`, record_id: r.id, receipt: { facts: [{ label: 'Nome', value: p.nome }] } };
  },
  cadastrar_material: (c, p) => {
    if (c.store.rows('materials').some((x) => x.company_id === c.companyId && x.name.toLowerCase() === p.nome.toLowerCase())) throw new Expirou();
    const cod = Math.max(0, ...c.store.rows('materials').filter((x) => x.company_id === c.companyId).map((x) => Number(x.code) || 0)) + 1;
    const r = c.db.insert('materials', {
      company_id: c.companyId, code: String(cod), name: p.nome, unit: p.unidade === 'kg' ? 'Kg' : p.unidade, purchase_price: p.compra, sale_price: p.venda, purchase_price_currency: 'BRL', sale_price_currency: 'BRL',
      current_stock: 0, is_archived: false, created_by: c.userId,
    }, { companyId: c.companyId });
    return { summary: `Cadastro de material salvo: ${p.nome}.`, record_id: r.id, receipt: { facts: [{ label: 'Nome', value: p.nome }] } };
  },
  // rascunho fiscal: invoices + invoice_items + invoice_orders, como a RPC de "Criar rascunho" (a emissão é outro clique, plugnotas-emit)
  emitir_nfe: (c, p) => {
    const venda = c.store.rows('sales').find((s) => s.id === p.sale_id && s.company_id === c.companyId);
    if (!venda) throw new Expirou();
    const ja = c.store.rows('invoice_orders').find((io) => io.order_id === venda.id && io.company_id === c.companyId);
    if (ja) return { summary: 'Rascunho já criado.', invoice_id: ja.invoice_id, record_id: ja.invoice_id };
    const cfg = c.store.rows('company_fiscal_config').find((x) => x.company_id === c.companyId && x.is_default && x.ativo !== false) || c.store.rows('company_fiscal_config').find((x) => x.company_id === c.companyId);
    const cli = c.store.rows('customers').find((x) => x.id === venda.customer_id);
    const itens = c.store.rows('sale_items').filter((i) => i.sale_id === venda.id);
    const inter = cli?.uf && cfg?.uf && cli.uf !== cfg.uf;
    const cfop = inter ? (cfg?.cfop_saida_interestadual || '6102') : (cfg?.cfop_saida_interna || '5102');
    const total = r2(itens.reduce((s, i) => s + num(i.total_price), 0));
    const inv = inserir(c, 'invoices', {
      company_id: c.companyId, fiscal_config_id: cfg?.id ?? null, invoice_type: 'saida', status: 'rascunho', environment: 'producao', finalidade: 1, nature_operation: 'Venda de mercadorias',
      cfop_default: cfop, modalidade_frete: 9, is_consumer_final: false, customer_id: venda.customer_id, order_id: venda.id, order_type: 'sale', serie: 1, modelo: 55,
      total_products: total, total_amount: total, total_freight: 0, other_expenses: 0, valor_desconto_total: 0, computa_estoque_fiscal: true, baixa_estoque_ao_emitir: false,
      created_by: c.userId, informacoes_complementares: `Forma de pagamento: ${p.forma_pagamento}${p.vencimento ? `, vencimento ${p.vencimento.split('-').reverse().join('/')}` : ''}.`,
    });
    itens.forEach((i, k) => {
      const m = c.store.rows('materials').find((x) => x.id === i.material_id);
      c.db.insert('invoice_items', {
        invoice_id: inv.id, material_id: i.material_id, material_name: i.material_name, ncm: m?.ncm ?? null, cfop, unit: String(m?.unit || 'Kg').toUpperCase(), quantity: num(i.quantity),
        unit_price: num(i.unit_price), total_price: num(i.total_price), impurity: 0, nfe_item_number: k + 1, cst_icms: cfg?.cst_saida_normal ?? '00', cst_pis: cfg?.cst_pis_saida ?? null,
        cst_cofins: cfg?.cst_cofins_saida ?? null,
      }, { companyId: c.companyId });
    });
    c.db.insert('invoice_orders', { invoice_id: inv.id, company_id: c.companyId, order_id: venda.id, order_type: 'sale', source: 'cato' }, { companyId: c.companyId });
    return { summary: 'Rascunho fiscal criado; a emissão precisa de confirmação separada.', invoice_id: inv.id, record_id: inv.id, emission_status: 'rascunho' };
  },
};
export const confirmaOperacao = (ctx, a) => decide(ctx, a, ['operacao'], (c, row) => {
  const f = FEITO[row.payload.subtype];
  if (!f) throw new Error(`operação não simulada: ${row.payload.subtype}`);
  return f(c, row.payload);
});

// ---------------------------------------------------------------- "Próximos passos" e "Acompanhar pedidos" (cato_order_journeys)
export function jornadas(ctx, actionId) {
  const { store } = ctx;
  const corte = agoraMs() - 30 * 86400000;
  const acoes = store.rows('cato_pending_actions')
    .filter((a) => a.company_id === ctx.companyId && a.user_id === ctx.userId && a.status === 'executed' && ['lancar_compra', 'lancar_venda'].includes(a.kind)
      && (actionId ? a.id === actionId : Date.parse(a.decided_at) >= corte))
    .sort((x, y) => String(y.decided_at).localeCompare(String(x.decided_at))).slice(0, 20);
  const out = [];
  for (const a of acoes) {
    const compra = a.kind === 'lancar_compra';
    const o = store.rows(compra ? 'purchases' : 'sales').find((x) => x.id === (compra ? a.result?.purchase_id : a.result?.sale_id) && x.company_id === ctx.companyId);
    if (!o) continue;
    const bills = store.rows('financial_bills').filter((b) => b.order_id === o.id && b.order_type === (compra ? 'purchase' : 'sale') && b.status !== 'cancelled')
      .sort((x, y) => String(x.due_date).localeCompare(String(y.due_date)))
      .map((b) => ({ id: b.id, description: b.description, remaining: Math.max(r2(num(b.amount) - num(b.paid_amount)), 0), status: b.status, currency: b.currency || 'BRL', dueDate: b.due_date }));
    const invoices = store.rows('invoice_orders').filter((io) => io.order_id === o.id && io.company_id === ctx.companyId)
      .map((io) => store.rows('invoices').find((i) => i.id === io.invoice_id)).filter(Boolean)
      .sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)))
      .map((i) => ({ id: i.id, status: i.status, confirmation: i.fiscal_status_confirmation ?? null, environment: i.environment ?? null, key: i.nfe_key ?? null, protocol: i.nfe_protocol ?? null }));
    const cancelado = !!o.cancelled_at || !!o.reverted_at || ['cancelled', 'reverted'].includes(o.status);
    const par = store.rows(compra ? 'suppliers' : 'customers').find((p) => p.id === (compra ? o.supplier_id : o.customer_id));
    out.push({
      actionId: a.id, orderId: o.id, type: compra ? 'purchase' : 'sale', orderNumber: o.order_number, orderRef: o.order_ref, createdAt: a.decided_at, partnerName: par?.name ?? null,
      cancelled: cancelado, total: o.hide_financial_details ? null : num(o.total_amount), currency: o.currency || 'BRL', bills: o.hide_financial_details ? [] : bills,
      paymentKnown: !o.hide_financial_details, initialPaid: o.hide_financial_details ? null : num(o.paid_amount), canPay: !cancelado && !o.hide_financial_details,
      canInvoice: !cancelado, invoices, partnerBalance: null,
    });
  }
  return out;
}
export { brl, hojeBR, saldoCaixa };
