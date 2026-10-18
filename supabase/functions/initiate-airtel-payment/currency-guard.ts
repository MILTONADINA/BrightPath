// Airtel Money (KE) only settles in KES and this function wires no
// FX-conversion service. subscription_invoices.currency schema-defaults to
// 'USD', so charging a non-KES invoice's numeric amount as KES would collect a
// wildly wrong value (e.g. 500 USD charged as 500 KES) while airtel-webhook
// (which reconciles by numeric amount only) still marks it paid. Guard
// fail-closed: only KES-denominated invoices may be charged here.
export const AIRTEL_SETTLEMENT_CURRENCY = "KES";

/**
 * True only when the invoice is denominated in the currency Airtel can settle.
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
 * (a ~130x undercollection) while the numeric-amount reconciliation still
 * marked the invoice paid.
 */
export function isAirtelSupportedCurrency(currency?: string | null): boolean {
  if (typeof currency !== "string") return false;
  return currency.trim().toUpperCase() === AIRTEL_SETTLEMENT_CURRENCY;
}
