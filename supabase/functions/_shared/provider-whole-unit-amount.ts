import { type ProviderInteger, providerInteger } from "./exact-money.ts";

// INV-MONEY-004 — "Provider unit rules apply to the provider amount only".
//
// A mobile-money provider's minor-unit rule constrains the amount handed to
// THAT PROVIDER. It never licenses altering the invoice debt: `Math.round(x)`
// on a value bound for Daraja / Airtel Collections / MTN Collections silently
// re-denominates the ledger. Every mobile-money initiator here derives `amount`
// from `subscription_invoices.total_amount` (`Decimal(15,2)`, verified in
// backend/prisma/schema.prisma and 0_baseline/migration.sql; applied-ddl.sql
// does not change it) minus completed `subscription_payments.amount`
// (`Decimal(15,2)`), so a two-decimal outstanding balance is a legal state.
// Rounding it produced a charge the invoice never stated — 100.49 prompted as
// 100 (undercollection that leaves the invoice unpayable), 100.50 prompted as
// 101 (overcollection) — and the SAME rounded value was written into the
// reservation row, so the ledger inherited the lie before any webhook could
// reconcile it.
//
// The rule is therefore: REJECT a fractional outstanding balance, never round
// it. initiate-mpesa-payment/whole-kes.ts states the identical predicate for
// Daraja; this module is the shared statement of the class so a new provider
// initiator cannot be added without it (INV-VERIFY-013).

/**
 * True only when `amount` can be handed to a whole-unit provider API exactly.
 *
 * `Number.isSafeInteger` rejects fractions, NaN, Infinity and values past
 * 2^53-1 (where a "whole" number is no longer exactly representable); `> 0`
 * rejects zero and negatives, which are never a payable outstanding balance.
 */
export function isWholeUnitProviderAmount(
  value: unknown,
): value is ProviderInteger {
  const integer = providerInteger(value);
  return integer !== null && integer > 0;
}

export interface WholeUnitAmountRejection {
  error: string;
  code: string;
}

/**
 * The fail-closed 400 body for an outstanding balance a whole-unit provider
 * cannot settle exactly, or `null` when the amount is settleable as-is.
 *
 * The code is derived from the provider's settlement currency so every
 * initiator reports the same machine-readable shape (`WHOLE_KES_REQUIRED`,
 * `WHOLE_UGX_REQUIRED`, …) instead of inventing a per-function string.
 */
export function wholeUnitAmountRejection(
  value: unknown,
  settlementCurrency: string,
  providerLabel: string,
): WholeUnitAmountRejection | null {
  if (isWholeUnitProviderAmount(value)) return null;
  const currency = settlementCurrency.trim().toUpperCase();
  return {
    error:
      `${providerLabel} requires a whole-${currency} outstanding balance; use card/Stripe for this invoice.`,
    code: `WHOLE_${currency}_REQUIRED`,
  };
}
