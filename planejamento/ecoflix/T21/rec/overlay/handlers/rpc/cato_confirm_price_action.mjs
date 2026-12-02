// cato_confirm_price_action(p_action_id, p_decision) — app 1.60.22 (T21): o clique do cartão; ver lib/cato_confirma.mjs.
import { confirmaPreco } from '../../lib/cato_confirma.mjs';
export default (a, ctx) => confirmaPreco(ctx, a);
