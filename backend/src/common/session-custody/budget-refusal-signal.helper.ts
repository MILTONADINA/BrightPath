/**
 * CTO-LOGIN-BUDGET-001 / INV-SEC-123: "a lockout is never silent". Every
 * login or ceremony budget refusal is counted on the redacted production
 * signal `abuse_budget_denied_total` (operation class `auth`), which the
 * operator reads at `GET /ops/signals`. The label is only the dimension that
 * refused; an identifier, address or digest is never a label. The snapshot is
 * per instance and aggregate: it tells the operator THAT and HOW OFTEN
 * accounts are being refused, not WHICH account (that needs a tenant, which an
 * anonymous attempt does not have).
 */
import type { ProductionSignalService } from '../../audit/production-signal.service';
import type { BudgetRank } from './budget-ledger.helper';

const DIMENSION_OF_RANK: Record<BudgetRank, string> = {
  pair: 'origin_target',
  address: 'origin',
  ceiling: 'target',
  global: 'global',
};

export function recordBudgetRefusal(
  signals: Pick<ProductionSignalService, 'record'> | undefined,
  rank: BudgetRank,
): void {
  signals?.record('abuse_budget_denied_total', {
    operation_class: 'auth',
    dimension: DIMENSION_OF_RANK[rank],
  });
}
