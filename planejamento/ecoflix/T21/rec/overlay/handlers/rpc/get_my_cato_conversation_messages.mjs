// get_my_cato_conversation_messages(p_conversa_id) — as interações de uma conversa do usuário, em ordem (o app remonta a conversa com elas).
export default (a, { store, companyId, userId }) => ({
  mensagens: store.rows('cato_events')
    .filter((e) => e.company_id === companyId && e.user_id === userId && e.session_id === a?.p_conversa_id)
    .sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)))
    .map((e) => ({
      id: e.id, created_at: e.created_at, message: e.message, answer: e.answer, tools_used: e.tools_used ?? [], feedback: e.feedback ?? null, feedback_reason: e.feedback_reason ?? null,
      resolution_status: e.resolution_status ?? null, satisfaction_score: e.satisfaction_score ?? null, resolution_comment: e.resolution_comment ?? null,
      resolution_feedback_at: e.resolution_feedback_at ?? null, response_payload: e.response_payload ?? null,
    })),
});
