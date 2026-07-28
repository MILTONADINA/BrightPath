/**
 * Platform default currency.
 *
 * Sourced from the SCHEMA, not from habit: `invoices.currency` is
 * `String? @default("KES")` and `tenants.currency` is `String @default("KES")`
 * (backend/prisma/schema.prisma). A null currency column therefore means "the
 * default", and the default is KES — this is an African-market platform.
 *
 * Eight finance/billing sites previously coalesced a null currency to 'USD'.
 * That was wrong in two distinct ways:
 *
 *  - DISPLAY: an invoice PDF/email for a Kenyan school rendered
 *    "USD 15,000" for a KES 15,000 debt — a ~130x misstatement of what is owed.
 *  - RECONCILIATION: sameCurrencyWhere() built `{ currency: 'KES' }` for a KES
 *    payment, which does NOT match a legacy invoice whose currency column is
 *    NULL (and is KES by default), so those invoices could never be settled —
 *    while a USD payment DID match them, i.e. it would settle a KES invoice.
 *
 * Prefer the TENANT's currency where one is in scope; use this only as the
 * column-level fallback.
 */
export const DEFAULT_CURRENCY = 'KES';

/**
 * Default for the PLATFORM-BILLING surface, which is a different model with a
 * different default: `subscription_invoices.currency` is
 * `String? @default("USD")` (schema.prisma; baseline migration line 6103:
 * `"currency" TEXT DEFAULT 'USD'`), and `credit_notes.currency` is
 * `String @default("USD")`.
 *
 * These are BrightPath's own invoices to its tenants, priced in USD — not a
 * school's invoices to its parents, which are KES. Same column name, different
 * model, different default: coalescing a platform invoice to KES would misstate
 * what the tenant owes BrightPath just as badly as the USD bug misstated what a
 * parent owes a school.
 */
export const PLATFORM_DEFAULT_CURRENCY = 'USD';
