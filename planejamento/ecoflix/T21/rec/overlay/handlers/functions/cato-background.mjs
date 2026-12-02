// Edge cato-background (T21): recebe a pergunta (message, history, context, sessionId, attachmentIds, companyScope) e devolve { jobId }. O job entra em
// cato_jobs como "processing", já com o response_payload da resposta simulada (lib/cato_t21.mjs: R1 a R8 e as ações A1 a A19); a tela só o lê
// quando o status vira "completed" (handlers/views/cato_jobs.mjs, do mundo base, depois da `espera`). Grava a interação em cato_events
// (id = interactionId), que o joinha/dedo marca, e as conversas do botão "Conversas" leem.
import crypto from 'node:crypto';
import { agoraMs } from '../../../../mundo/lib/eco.mjs';
import { semResposta, registraEspera } from '../../../../mundo/lib/cato.mjs';
import { responde } from '../../lib/cato_t21.mjs';

export default (body, ctx) => {
  const { db, user, companyId, FunctionError } = ctx;
  if (!user) throw new FunctionError('unauthorized', 401);
  const cid = ctx.store.rows('profiles').find((p) => p.id === user.id)?.company_id || companyId;
  const agora = agoraMs();
  const iso = new Date(agora).toISOString();
  const r = responde({ ...ctx, companyId: cid, userId: user.id }, { message: body?.message, history: body?.history, sessionId: body?.sessionId, attachmentIds: body?.attachmentIds || [] });
  if (!r) console.warn(`[cato-background] pergunta fora das respostas R1 a R8 e A1 a A19 do T21: ${String(body?.message || '').slice(0, 80)}`);
  const payload = r ? { ...r.payload, cacheHit: false } : semResposta(body?.message);
  payload.interactionId = crypto.randomUUID();
  const jobId = crypto.randomUUID();
  registraEspera(jobId, Math.round((r?.espera ?? 1.6) * 1000));
  db.insert('cato_jobs', {
    id: jobId, company_id: cid, user_id: user.id, session_id: body?.sessionId ?? null, status: 'processing', response_payload: payload, error_code: null,
    created_at: iso, finished_at: null, expires_at: new Date(agora + 3600000).toISOString(),
  }, { companyId: cid });
  db.insert('cato_events', {
    id: payload.interactionId, company_id: cid, user_id: user.id, session_id: body?.sessionId ?? null, created_at: iso, message: String(body?.message || ''), answer: payload.answer,
    answer_empty: false, response_payload: payload, tools_used: payload.toolsUsed || [], had_chart: !!payload.chart, chart_type: payload.chart?.type ?? null, had_image: false,
    cache_hit: false, feedback: null, feedback_reason: null, feedback_at: null,
  }, { companyId: cid });
  return { jobId };
};
