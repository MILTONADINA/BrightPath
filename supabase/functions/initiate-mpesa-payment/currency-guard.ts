// M-Pesa (Safaricom Daraja) only settles in KES and this function wires no
// FX-conversion service. subscription_invoices.currency schema-defaults to
// 'USD', so charging a non-KES invoice's numeric amount as KES would collect
// a wildly wrong value while mpesa-webhook (which reconciles the completed
// callback) still marks the invoice paid. Guard fail-closed: only KES-
// denominated invoices may be charged here — mirrors initiate-mtn-payment.
export const MPESA_SETTLEMENT_CURRENCY = "KES";

/**
 * True only when the invoice is denominated in the currency M-Pesa can settle.
 *
 * NULL/undefined FAILS CLOSED. `subscription_invoices.currency` is nullable
 * (`String? @default("USD")`, backend/prisma/schema.prisma; baseline SQL
 * `"currency" TEXT DEFAULT 'USD'` with no NOT NULL), so SQL NULL is a legal
 * stored state — and its canonical meaning on the platform-billing surface is
 * USD, not KES: `PLATFORM_DEFAULT_CURRENCY = 'USD'`
 * (backend/src/finance/currency-default.ts) and the settlement RPC compares
 * `COALESCE(currency, 'USD')`
 * (supabase/migrations/20260814220000_atomic_stripe_subscription_lifecycle.sql).
 * Substituting KES for NULL therefore charged a USD subscription debt as KES
 * (a ~130x undercollection) and left the callback unable to settle it.
 */
export function isMpesaSupportedCurrency(currency?: string | null): boolean {
  if (typeof currency !== "string") return false;
  return currency.trim().toUpperCase() === MPESA_SETTLEMENT_CURRENCY;
}
