import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 58 report cohorts (FR-010). Pure functions.
 *
 * Disposed and missing assets stay in the cohort with their state; money is
 * partitioned by currency and never summed across currencies; a missing
 * source value is an explicit completeness entry, never a zero.
 */
export interface RegisterSource {
  id: string;
  asset_code: string;
  asset_name: string;
  asset_category_id: string;
  status: string | null;
  condition: string | null;
  purchase_date: Date | null;
  purchase_price: Prisma.Decimal | null;
  purchase_currency: string | null;
  custody_version: number;
  created_at: Date;
}

export type RegisterState =
  'ACTIVE' | 'DISPOSED' | 'MISSING' | 'OUT_OF_SERVICE';

export function registerState(
  status: string | null,
  outOfService: boolean,
): RegisterState {
  if (status === 'disposed') return 'DISPOSED';
  if (status === 'lost') return 'MISSING';
  if (outOfService) return 'OUT_OF_SERVICE';
  return 'ACTIVE';
}

/** The as-of instant an asset entered the register (acquisition, else creation). */
export function acquiredOn(
  row: Pick<RegisterSource, 'purchase_date' | 'created_at'>,
): Date {
  return row.purchase_date ?? row.created_at;
}

/** Before acquisition the asset is absent, not zero-valued. */
export function inAsOfCohort(
  row: Pick<RegisterSource, 'purchase_date' | 'created_at'>,
  asOf: Date,
): boolean {
  return acquiredOn(row).getTime() <= asOf.getTime();
}

export function missingFields(row: RegisterSource): string[] {
  const missing: string[] = [];
  if (!row.purchase_date) missing.push('purchase_date');
  if (row.purchase_price === null) missing.push('purchase_price');
  if (!row.purchase_currency) missing.push('purchase_currency');
  return missing;
}

export function registerRow(row: RegisterSource, outOfService: boolean) {
  return {
    id: row.id,
    assetCode: row.asset_code,
    assetName: row.asset_name,
    categoryId: row.asset_category_id,
    state: registerState(row.status, outOfService),
    condition: row.condition,
    custodyVersion: row.custody_version,
    purchaseCost:
      row.purchase_price !== null && row.purchase_currency
        ? {
            amount: row.purchase_price.toFixed(4),
            currency: row.purchase_currency,
          }
        : null,
    missing: missingFields(row),
  };
}

export interface CurrencyPartition {
  currency: string;
  assetCount: number;
  recordedCost: string;
}

/**
 * Totals per currency from a grouped aggregate. Rows without a currency are
 * returned as an explicit count and never folded into any currency total.
 */
export function partitionByCurrency(
  groups: Array<{
    purchase_currency: string | null;
    _count: { _all: number };
    _sum: { purchase_price: Prisma.Decimal | null };
  }>,
): { partitions: CurrencyPartition[]; currencyMissingCount: number } {
  let currencyMissingCount = 0;
  const partitions: CurrencyPartition[] = [];
  for (const g of groups) {
    if (!g.purchase_currency) {
      currencyMissingCount += g._count._all;
      continue;
    }
    partitions.push({
      currency: g.purchase_currency,
      assetCount: g._count._all,
      recordedCost: (g._sum.purchase_price ?? new Prisma.Decimal(0)).toFixed(4),
    });
  }
  partitions.sort((a, b) => a.currency.localeCompare(b.currency));
  return { partitions, currencyMissingCount };
}

/**
 * Carrying value needs an accounting policy (Feature 59 valuation policy
 * versions). None is available to this feature, so each row is reported as
 * POLICY_MISSING explicitly and only recorded cost is totalled per currency.
 */
export const VALUATION_POLICY_STATUS = 'POLICY_MISSING' as const;

export function parseAsOf(asOf: string | undefined, now: Date): Date {
  if (!asOf) return now;
  const date = new Date(asOf);
  if (Number.isNaN(date.getTime())) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'asOf is not a date.',
    );
  }
  return date;
}
