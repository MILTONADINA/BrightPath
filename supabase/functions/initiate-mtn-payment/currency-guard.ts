// MTN MoMo Uganda only settles in UGX and this function wires no FX-conversion
// service. subscription_invoices.currency schema-defaults to 'USD', so charging
// a non-UGX invoice's numeric amount as UGX would collect ~1/100th of its value
// while mtn-webhook (which reconciles by numeric amount only) still marks it
// paid. Guard fail-closed: only UGX-denominated invoices may be charged here.
export const MTN_SETTLEMENT_CURRENCY = "UGX";

/**
 * True only when the invoice is denominated in the currency MTN can settle.
 *
 * NULL/undefined FAILS CLOSED. `subscription_invoices.currency` is nullable
 * (`String? @default("USD")`, backend/prisma/schema.prisma; baseline SQL
 * `"currency" TEXT DEFAULT 'USD'` with no NOT NULL), so SQL NULL is a legal
 * stored state — and its canonical meaning on the platform-billing surface is
 * USD, not UGX: `PLATFORM_DEFAULT_CURRENCY = 'USD'`
 * (backend/src/finance/currency-default.ts) and the settlement RPC compares
 * `COALESCE(currency, 'USD')`
 * (supabase/migrations/20260814220000_atomic_stripe_subscription_lifecycle.sql).
 * Substituting UGX for NULL therefore sent a USD subscription debt as whole UGX
 * (~1/100th of what is owed) and recorded a wrong-currency payment.
 */
export function isMtnSupportedCurrency(currency?: string | null): boolean {
  if (typeof currency !== "string") return false;
  return currency.trim().toUpperCase() === MTN_SETTLEMENT_CURRENCY;
}
