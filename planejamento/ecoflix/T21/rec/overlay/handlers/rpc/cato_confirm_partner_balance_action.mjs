// cato_confirm_partner_balance_action(p_action_id, p_decision) — app 1.60.22 (T21): o clique do cartão; ver lib/cato_confirma.mjs.
import { confirmaSaldo } from '../../lib/cato_confirma.mjs';
export default (a, ctx) => confirmaSaldo(ctx, a);
