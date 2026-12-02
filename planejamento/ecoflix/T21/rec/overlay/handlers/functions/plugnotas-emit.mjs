// Edge plugnotas-emit (T21): `action: "preview_danfe"` (a prévia do DANFE do Cato, lib/danfePreview.ts do app) devolve um PDF fictício
// "para revisão", sem transmitir nada, por previewInvoiceId (rascunho já criado) ou previewActionId (cartão ainda pendente). O resto
// (emitir de verdade: reserva o número, "aguardando_sefaz", autoriza na consulta plugnotas-status) vai ao handler do mundo base.
import base from '../../../../mundo/handlers/functions/plugnotas-emit.mjs';
import { pdfSimples } from '../../../../mundo/handlers/functions/plugnotas-mdfe-download.mjs';
import { brl, dataBR } from '../../lib/cato_t21.mjs';

function linhas(store, cid, notaId, acao) {
  let cliente, itens, total, forma;
  if (notaId) {
    const n = store.rows('invoices').find((i) => i.id === notaId && i.company_id === cid);
    if (!n) return null;
    cliente = store.rows('customers').find((c) => c.id === n.customer_id);
    itens = store.rows('invoice_items').filter((i) => i.invoice_id === n.id).map((i) => ({ nome: i.material_name, q: i.quantity, u: i.unit_price, t: i.total_price }));
    total = n.total_amount;
    forma = String(n.informacoes_complementares || '').replace(/^Forma de pagamento: /, '').replace(/\.$/, '');
  } else {
    const a = acao;
    const v = store.rows('sales').find((s) => s.id === a.payload.sale_id);
    cliente = store.rows('customers').find((c) => c.id === v?.customer_id);
    itens = store.rows('sale_items').filter((i) => i.sale_id === v?.id).map((i) => ({ nome: i.material_name, q: i.quantity, u: i.unit_price, t: i.total_price }));
    total = v?.total_amount;
    forma = a.payload.forma_pagamento;
  }
  const cfg = store.rows('company_fiscal_config').find((c) => c.company_id === cid && c.is_default) || {};
  return ['PREVIA DO DANFE - SEM VALOR FISCAL', `Emitente: ${cfg.razao_social || ''} - CNPJ ${cfg.cnpj || ''}`, `Destinatario: ${cliente?.name || ''}`,
    ...itens.map((i) => `${i.nome}: ${i.q} KG x ${brl(i.u)} = ${brl(i.t)}`), `Valor total da nota: ${brl(total)}`, `Forma de pagamento: ${forma}`,
    'Natureza da operacao: Venda de mercadorias', 'Documento para revisao. Nao transmite a nota e nao tem numero nem chave de acesso.', 'Documento ficticio (ambiente de demonstracao)'];
}

export default (body, ctx) => {
  if (body?.action !== 'preview_danfe') return base(body, ctx);
  const { store, req, FunctionError, companyId, userId } = ctx;
  const acao = body.previewActionId ? store.rows('cato_pending_actions').find((a) => a.id === body.previewActionId && a.user_id === userId && a.company_id === companyId) : null;
  const l = linhas(store, companyId, body.previewInvoiceId, acao);
  if (!l) throw new FunctionError('Não encontrei a nota ou a ação para a prévia.', 404);
  const pdf = Buffer.from(pdfSimples(l), 'base64');
  // a edge real responde application/pdf (o app lê um Blob): o dispatcher dos handlers só sabe JSON, então escrevo na resposta e anulo o envio dele
  const res = req.socket._httpMessage;
  res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': pdf.length });
  res.end(pdf);
  res.setHeader = () => res; res.end = () => res;
  return undefined;
};
