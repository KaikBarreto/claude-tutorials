// cato_order_journeys(p_action_id) — migration 20261115143000: "Próximos passos" de um pedido lançado pelo Cato e a lista "Acompanhar pedidos"
// (até 20 pedidos dos últimos 30 dias do usuário), derivada dos registros reais do mundo (lib/cato_confirma.mjs).
import { jornadas } from '../../lib/cato_confirma.mjs';
export default (a, ctx) => jornadas(ctx, a?.p_action_id ?? null);
