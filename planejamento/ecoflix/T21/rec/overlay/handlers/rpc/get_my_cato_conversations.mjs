// get_my_cato_conversations(p_limit, p_offset) — migration 20261103193000 ("Conversas" do painel do Cato): as conversas do usuário, uma por
// session_id de cato_events, da mais recente para a mais antiga. { conversas: [...], total, tem_mais }.
export default (a, { store, companyId, userId }) => {
  const por = new Map();
  for (const e of store.rows('cato_events')) {
    if (e.company_id !== companyId || e.user_id !== userId || !e.session_id) continue;
    (por.get(e.session_id) || por.set(e.session_id, []).get(e.session_id)).push(e);
  }
  const todas = [...por.entries()].map(([id, es]) => {
    es.sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)));
    const u = es[es.length - 1];
    return { conversa_id: id, ultima_mensagem: u.message, ultima_resposta: u.answer, primeira_em: es[0].created_at, ultima_em: u.created_at, qtd_mensagens: es.length };
  }).sort((x, y) => String(y.ultima_em).localeCompare(String(x.ultima_em)));
  const lim = Number(a?.p_limit) || 20, off = Number(a?.p_offset) || 0;
  return { conversas: todas.slice(off, off + lim), total: todas.length, tem_mais: off + lim < todas.length };
};
