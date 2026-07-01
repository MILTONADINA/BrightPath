// MTN MoMo Uganda only settles in UGX and this function wires no FX-conversion
// service. subscription_invoices.currency schema-defaults to 'USD', so charging
// a non-UGX invoice's numeric amount as UGX would collect ~1/100th of its value
// while mtn-webhook (which reconciles by numeric amount only) still marks it
// paid. Guard fail-closed: only UGX-denominated invoices may be charged here.
export const MTN_SETTLEMENT_CURRENCY = "UGX";

/**
 * True only when the invoice is denominated in the currency MTN can settle.
 * Tolerates undefined/empty by defaulting to UGX (matches the historical
 * hardcoded assumption for invoices predating the currency column).
 */
export function isMtnSupportedCurrency(currency?: string | null): boolean {
  const normalized = (currency ?? MTN_SETTLEMENT_CURRENCY).toUpperCase();
  return normalized === MTN_SETTLEMENT_CURRENCY;
}
