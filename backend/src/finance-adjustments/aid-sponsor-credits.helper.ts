import type { aid_credits } from '@prisma/client';
import { FinanceAdjustmentsSponsorCreditDto } from './dto/finance-adjustments-sponsor-credit.dto';
import { fromMinorUnits } from './finance-adjustments-money.helper';

/**
 * FR-016: the ONLY fields a sponsor may read about a credit it funds. The
 * projection picks exactly these keys, so no learner, payer, obligation,
 * family or academic value can reach a sponsor through a wider row.
 */
export const SPONSOR_CREDIT_FIELDS = [
  'credit_id',
  'award_id',
  'amount',
  'currency',
  'status',
  'awarded_at',
  'applied_at',
] as const;

type SponsorCreditRow = Pick<
  aid_credits,
  'id' | 'decision_id' | 'amount_minor' | 'currency' | 'created_at'
> & { decision: { created_at: Date } };

export function projectSponsorCredit(
  row: SponsorCreditRow,
): FinanceAdjustmentsSponsorCreditDto {
  return {
    credit_id: row.id,
    award_id: row.decision_id,
    amount: fromMinorUnits(row.amount_minor, row.currency),
    currency: row.currency,
    status: 'applied',
    awarded_at: row.decision.created_at.toISOString(),
    applied_at: row.created_at.toISOString(),
  };
}
