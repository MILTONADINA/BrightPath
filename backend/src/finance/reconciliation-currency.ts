import {
  exactCurrencyWhere,
  requireExplicitCurrency,
} from './currency-default';

/**
 * Canonical currency of a reconciliation participant (payment or invoice).
 *
 * FR-009: a NULL or unsupported currency is UNRESOLVED and refused with
 * FINANCE.CURRENCY.UNRESOLVED (422). It used to fold into KES, which let a KES
 * payment settle any legacy row whose unit was never recorded.
 */
export function canonicalReconciliationCurrency(
  currency: string | null | undefined,
  context = 'reconciliation record',
): string {
  return requireExplicitCurrency(currency, context);
}

/**
 * Prisma `where` fragment matching invoices in EXACTLY the payment's currency,
 * so a KES payment is never settled against a USD invoice (and vice versa).
 *
 * A NULL invoice currency matches nothing: an unresolved debt cannot be settled
 * until its unit is recorded. A payment with no currency is refused outright.
 */
export function sameCurrencyWhere(currency: string | null | undefined) {
  return exactCurrencyWhere(
    canonicalReconciliationCurrency(currency, 'payment'),
  );
}
