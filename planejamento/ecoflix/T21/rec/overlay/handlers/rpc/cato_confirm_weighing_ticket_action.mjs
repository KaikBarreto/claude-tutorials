// cato_confirm_weighing_ticket_action(p_action_id, p_decision) — app 1.60.22 (T21): o clique do cartão; ver lib/cato_confirma.mjs.
import { confirmaTicket } from '../../lib/cato_confirma.mjs';
export default (a, ctx) => confirmaTicket(ctx, a);
