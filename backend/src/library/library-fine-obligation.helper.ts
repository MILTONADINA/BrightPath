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

/** Policy cap minus the used amount, in exact integer minor units. */
export function remainingMinorUnits(
  maxPerSource: Prisma.Decimal,
  used: Prisma.Decimal | null | undefined,
): bigint {
  const usedAmount = used ?? new Prisma.Decimal(0);
  const usedMinor = usedAmount.isZero() ? 0n : fineAmountMinor(usedAmount);
  return fineAmountMinor(maxPerSource) - usedMinor;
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
  const remaining = remainingMinorUnits(args.maxPerSource, used._sum.amount);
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

/** One fine source whose remaining headroom a read needs. */
export interface FineHeadroomSource {
  sourceKind: string;
  sourceId: string;
  maxPerSource: Prisma.Decimal;
}

export const fineSourceKey = (kind: string, id: string) => `${kind}:${id}`;

/**
 * FR-006 / FR-009: the remaining headroom of each source on an obligations page,
 * by the same exact minor-unit rule the assessment enforces. One grouped read
 * covers the page (at most 100 sources); it predicates the tenant and, through
 * the fine's obligation, the leaf school.
 */
export async function readFineHeadroomBySource(
  client: Pick<Prisma.TransactionClient, 'library_fines'>,
  tenantId: string,
  organizationId: string,
  sources: FineHeadroomSource[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (sources.length === 0) return out;
  const used = await client.library_fines.groupBy({
    by: ['source_kind', 'source_id'],
    where: {
      tenant_id: tenantId,
      source_id: { in: [...new Set(sources.map((s) => s.sourceId))] },
      policy_version_id: { not: null },
      status: { notIn: RELEASED_FINE_STATUSES },
      library_fine_obligations: { is: { organization_id: organizationId } },
    },
    _sum: { amount: true },
  });
  const usedBy = new Map(
    used.map((u) => [
      fineSourceKey(String(u.source_kind), String(u.source_id)),
      u._sum.amount,
    ]),
  );
  for (const source of sources) {
    const key = fineSourceKey(source.sourceKind, source.sourceId);
    out.set(
      key,
      fixedMoneyFromMinorUnits(
        remainingMinorUnits(source.maxPerSource, usedBy.get(key)),
      ),
    );
  }
  return out;
}
