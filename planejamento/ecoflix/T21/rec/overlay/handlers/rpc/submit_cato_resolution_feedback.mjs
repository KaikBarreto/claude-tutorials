// submit_cato_resolution_feedback(p_event_id, p_status, p_score, p_comment) — a pesquisa de fim de conversa do Cato ("Consegui concluir"...).
// Grava o resultado na interação (cato_events) e devolve true; false se a interação não é do usuário.
import { agoraMs } from '../../../../mundo/lib/eco.mjs';

export default (a, { store, db, userId }) => {
  const ev = store.rows('cato_events').find((e) => e.id === a?.p_event_id && e.user_id === userId);
  if (!ev) return false;
  if (!['resolved', 'partial', 'unresolved'].includes(a?.p_status)) return false;
  Object.assign(ev, {
    resolution_status: a.p_status, satisfaction_score: Number(a.p_score) || null, resolution_comment: a.p_comment ?? null, resolution_feedback_at: new Date(agoraMs()).toISOString(),
  });
  store.table('cato_events').touch();
  return true;
};
