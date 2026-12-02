// Edge cato-assist (T21). O app 1.60.22 só chama esta edge, na tela, para as sugestões de próxima pergunta: mode "followups" com a pergunta e a
// resposta (useCato.tsx) -> { suggestions: [...] } (as 3 da resposta simulada R1 a R8). As perguntas vão pela cato-background. Qualquer outro
// modo, ou uma pergunta de ação (A1 a A19): { suggestions: [] } (a tela não mostra nada, como numa falha silenciosa).
import { acharResposta } from '../../../../mundo/lib/cato.mjs';

export default (body) => {
  if (body?.mode !== 'followups') return { suggestions: [] };
  const r = acharResposta(body?.message);
  return { suggestions: r ? r.sugestoes.slice(0, 3) : [] };
};
