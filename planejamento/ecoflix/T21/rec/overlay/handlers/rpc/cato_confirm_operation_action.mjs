// cato_confirm_operation_action(p_action_id, p_decision) — app 1.60.22 (T21): o clique do cartão; ver lib/cato_confirma.mjs.
import { confirmaOperacao } from '../../lib/cato_confirma.mjs';
export default (a, ctx) => confirmaOperacao(ctx, a);
