import type { Prisma } from '@prisma/client';
import { ISO_4217_MINOR_EXPONENT } from '../finance-adjustments/finance-adjustments-money.helper';
import type { SettlementFacts } from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import { ledgerMinorOrNull } from './restricted-fund-money.helper';

/**
 * Feature 48 FR-005 / FR-006: what a stored settlement can still give. The
 * write and the list of settlements to pick from both decide with this.
 */
export const NON_RESERVING_REFUND_STATES = ['rejected', 'failed', 'cancelled'];
export const AUTHENTIC_PAYMENT_STATES = ['completed', 'paid'];

/** The decimals payments, refunds and reversals are stored with. */
const STORED_DECIMALS = 2;

/** SL-4: false for a currency whose amounts the schema cannot store exactly. */
export function storableCurrency(currency: string): boolean {
  return (ISO_4217_MINOR_EXPONENT[currency] ?? 0) <= STORED_DECIMALS;
}

export function settlementFacts(
  payment: {
    amount: Prisma.Decimal;
    currency: string | null;
    status: string;
  },
  referenced: boolean,
  outflows: ReadonlyArray<{ amount: Prisma.Decimal; currency: string }>,
): SettlementFacts {
  const currency = payment.currency ?? '';
  const settledMinor = ledgerMinorOrNull(payment.amount, currency);
  const outflowMinor = outflows.map((row) =>
    ledgerMinorOrNull(row.amount, currency),
  );
  const authentic =
    referenced &&
    settledMinor !== null &&
    AUTHENTIC_PAYMENT_STATES.includes(payment.status) &&
    outflows.every((row) => row.currency === currency) &&
    outflowMinor.every((value) => value !== null);
  return {
    authentic,
    currency,
    settledMinor: settledMinor ?? 0n,
    refundedMinor: outflowMinor.reduce<bigint>(
      (sum, value) => sum + (value ?? 0n),
      0n,
    ),
  };
}
