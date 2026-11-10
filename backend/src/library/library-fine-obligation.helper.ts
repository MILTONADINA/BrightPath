import { Prisma } from '@prisma/client';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from '../finance/exact-decimal.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** Fine statuses that no longer count against a source's headroom. */
export const RELEASED_FINE_STATUSES = ['waived', 'reversed'];

/** Exact integer minor units of a positive 2dp amount, or a typed refusal. */
export function fineAmountMinor(amount: Prisma.Decimal): bigint {
  const minor = minorUnitsFromMoney(amount.toFixed(2));
  if (minor === null || minor <= 0n) {
    throw new DomainException(
      ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED,
      'Amount is not an exact positive money value',
      { remaining: '0.00' },
    );
  }
  return minor;
}

interface HeadroomArgs {
  tenantId: string;
  sourceKind: 'loan' | 'loss';
  sourceId: string;
  maxPerSource: Prisma.Decimal;
  amountMinor: bigint;
}

/**
 * FR-009 / FR-015: headroom is exact integer arithmetic in minor units (policy
 * cap minus every unreleased obligation on the same source), never a floating
 * sum. Refuses with 422 and the remaining amount when the new amount exceeds it.
 */
export async function assertFineHeadroom(
  tx: Prisma.TransactionClient,
  args: HeadroomArgs,
): Promise<void> {
  const used = await tx.library_fines.aggregate({
    where: {
      tenant_id: args.tenantId,
      source_kind: args.sourceKind,
      source_id: args.sourceId,
      policy_version_id: { not: null },
      status: { notIn: RELEASED_FINE_STATUSES },
    },
    _sum: { amount: true },
  });
  const usedAmount = used._sum.amount ?? new Prisma.Decimal(0);
  const usedMinor = usedAmount.isZero() ? 0n : fineAmountMinor(usedAmount);
  const capMinor = fineAmountMinor(args.maxPerSource);
  const remaining = capMinor - usedMinor;
  if (args.amountMinor > remaining) {
    throw new DomainException(
      ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED,
      'Amount exceeds the remaining headroom for this source',
      { remaining: fixedMoneyFromMinorUnits(remaining) },
    );
  }
}

/** The obligation view returned with a fine: minor units as a decimal string. */
export interface LibraryFineObligationView {
  amount_minor: string;
  currency: string;
  policy_version_id: string;
}

export async function loadFineObligation(
  tx: Prisma.TransactionClient,
  tenantId: string,
  fineId: string,
): Promise<LibraryFineObligationView | null> {
  const row = await tx.library_fine_obligations.findFirst({
    where: { fine_id: fineId, tenant_id: tenantId },
  });
  if (!row) return null;
  return {
    amount_minor: row.amount_minor.toString(),
    currency: row.currency,
    policy_version_id: row.policy_version_id,
  };
}
