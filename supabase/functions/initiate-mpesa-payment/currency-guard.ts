// M-Pesa (Safaricom Daraja) only settles in KES and this function wires no
// FX-conversion service. subscription_invoices.currency schema-defaults to
// 'USD', so charging a non-KES invoice's numeric amount as KES would collect
// a wildly wrong value while mpesa-webhook (which reconciles the completed
// callback) still marks the invoice paid. Guard fail-closed: only KES-
// denominated invoices may be charged here — mirrors initiate-mtn-payment.
export const MPESA_SETTLEMENT_CURRENCY = "KES";

/**
 * True only when the invoice is denominated in the currency M-Pesa can settle.
 * Tolerates undefined/empty by defaulting to KES (matches the historical
 * hardcoded assumption for invoices predating the currency column).
 */
export function isMpesaSupportedCurrency(currency?: string | null): boolean {
  const normalized = (currency ?? MPESA_SETTLEMENT_CURRENCY).toUpperCase();
  return normalized === MPESA_SETTLEMENT_CURRENCY;
}
