// Airtel Money (KE) only settles in KES and this function wires no
// FX-conversion service. subscription_invoices.currency schema-defaults to
// 'USD', so charging a non-KES invoice's numeric amount as KES would collect a
// wildly wrong value (e.g. 500 USD charged as 500 KES) while airtel-webhook
// (which reconciles by numeric amount only) still marks it paid. Guard
// fail-closed: only KES-denominated invoices may be charged here.
export const AIRTEL_SETTLEMENT_CURRENCY = "KES";

/**
 * True only when the invoice is denominated in the currency Airtel can settle.
 * Tolerates undefined/empty by defaulting to KES (matches the historical
 * hardcoded assumption for invoices predating the currency column).
 */
export function isAirtelSupportedCurrency(currency?: string | null): boolean {
  const normalized = (currency ?? AIRTEL_SETTLEMENT_CURRENCY).toUpperCase();
  return normalized === AIRTEL_SETTLEMENT_CURRENCY;
}
