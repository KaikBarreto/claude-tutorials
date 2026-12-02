// cato_memory_manage(p_action, p_payload) — migration 20261118123000 (hooks/useCatoMemory.ts). Memória do Cato por usuário, guardada em
// cato_memory_state (decisão e liga/desliga) e cato_memory_items (notas). Sem linha de estado: decisão "pending" (a janela "Quer que o Cato
// lembre de você?" abre uma vez por sessão). Ações: status, list, accept_personal_consent, set_enabled, set_shared_enabled, save, delete,
// clear_personal. O mundo tem o Rafael com acesso total (pode gerenciar a memória da empresa); o Marcos não.
import crypto from 'node:crypto';
import { agoraMs } from '../../../../mundo/lib/eco.mjs';

const RET = { preferenceRetentionDays: 90, topicRetentionDays: 30 };
export default (a, { store, db, RpcError, companyId, userId }) => {
  const acao = a?.p_action || 'status', p = a?.p_payload || {};
  if (!['status', 'list', 'set_enabled', 'accept_personal_consent', 'set_shared_enabled', 'save', 'delete', 'clear_personal'].includes(acao)) throw new RpcError('Ação de memória inválida.', 'P0001');
  const perfil = store.rows('profiles').find((x) => x.id === userId);
  const gerencia = perfil?.role === 'company_admin' || perfil?.permission_preset === 'full_access';
  const agora = new Date(agoraMs()).toISOString();
  const doEstado = () => store.rows('cato_memory_state').find((s) => s.company_id === companyId && s.user_id === userId);
  const compartilhado = () => store.rows('cato_memory_state').find((s) => s.company_id === companyId && s.user_id === null);
  const estado = () => {
    const e = doEstado(), c = compartilhado();
    return {
      enabled: !!e?.enabled, personalDecision: e?.decision || 'pending', epoch: 1, sharedEnabled: !!(c?.shared_enabled ?? true), sharedEpoch: 1, canManage: !!gerencia, ...RET,
    };
  };
  const garante = () => doEstado() || db.insert('cato_memory_state', { company_id: companyId, user_id: userId, decision: 'pending', enabled: false, shared_enabled: false }, { companyId });
  const expira = (kind) => new Date(agoraMs() + (kind === 'topic' ? 30 : 90) * 86400000).toISOString();
  if (acao === 'accept_personal_consent') {
    if (p.consentVersion !== '1.0') throw new RpcError('Versão do aviso de memória inválida.', 'P0001');
    db.update('cato_memory_state', { id: garante().id }, { decision: 'accepted', enabled: true });
  } else if (acao === 'set_enabled') {
    const e = garante();
    db.update('cato_memory_state', { id: e.id }, { enabled: !!p.enabled, decision: p.enabled ? 'accepted' : p.decision === 'paused' ? 'paused' : 'declined' });
  } else if (acao === 'set_shared_enabled') {
    if (!gerencia) throw new RpcError('Só quem tem acesso total pode alterar a memória da empresa.', '42501');
    const c = compartilhado() || db.insert('cato_memory_state', { company_id: companyId, user_id: null, decision: 'accepted', enabled: true, shared_enabled: true }, { companyId });
    db.update('cato_memory_state', { id: c.id }, { shared_enabled: !!p.enabled });
  } else if (acao === 'clear_personal') {
    db.remove('cato_memory_items', (r) => r.company_id === companyId && r.user_id === userId && r.scope === 'personal');
  } else if (acao === 'save' || acao === 'delete') {
    const escopo = p.scope === 'company' ? 'company' : 'personal';
    if (escopo === 'company' && !gerencia) throw new RpcError('Só quem tem acesso total pode alterar a memória da empresa.', '42501');
    if (acao === 'delete') db.remove('cato_memory_items', (r) => r.id === p.id && r.company_id === companyId && (r.scope === 'company' || r.user_id === userId));
    else {
      const texto = String(p.content || '').trim().slice(0, 500);
      if (!texto) throw new RpcError('Escreva o que o Cato deve lembrar.', 'P0001');
      const ex = p.id ? store.rows('cato_memory_items').find((r) => r.id === p.id && r.company_id === companyId) : null;
      if (ex) db.update('cato_memory_items', { id: ex.id }, { content: texto, updated_at: agora, expires_at: expira('note') });
      else db.insert('cato_memory_items', { id: crypto.randomUUID(), company_id: companyId, user_id: escopo === 'company' ? null : userId, scope: escopo, kind: 'note', content: texto,
        origin: escopo === 'company' ? 'company_note' : 'user_note', created_at: agora, updated_at: agora, expires_at: expira('note') }, { companyId });
    }
  }
  const out = estado();
  if (acao === 'list') {
    const escopo = p.scope === 'company' ? 'company' : 'personal', pag = Number(p.page) || 0;
    const todas = store.rows('cato_memory_items').filter((r) => r.company_id === companyId && r.scope === escopo && (escopo === 'company' || r.user_id === userId))
      .sort((x, y) => String(y.updated_at).localeCompare(String(x.updated_at)));
    out.memories = todas.slice(pag * 10, pag * 10 + 10).map(({ id, scope, kind, content, origin, created_at, updated_at, expires_at }) => ({ id, scope, kind, content, origin, created_at, updated_at, expires_at }));
    out.hasMore = todas.length > (pag + 1) * 10;
  }
  return out;
};
