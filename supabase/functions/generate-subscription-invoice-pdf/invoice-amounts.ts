// Money rendering for the subscription invoice HTML.
//
// TWO defects live here, both of which only reproduce against real row shapes:
//
// 1. COERCION. `amount` / `tax_amount` / `total_amount` are DECIMAL columns, and
//    PostgREST returns DECIMAL as a JSON *string* ("1200.00"), never a number.
//    Calling `.toFixed(2)` on that string throws "toFixed is not a function",
//    which the handler's top-level catch turns into a 500 on EVERY invocation.
//    Every value is coerced with Number() before formatting, and a value that
//    will not parse renders as 0.00 rather than the literal "NaN".
//
// 2. CURRENCY. The template hardcoded a "$" prefix. BrightPath bills tenants
//    across 54 countries in their own ISO-4217 currency (subscription_invoices
//    carries a `currency` column), so a KES or NGN invoice was rendered — and
//    emailed — as US dollars, misstating what the tenant owes. The invoice's own
//    stored code is rendered instead, matching the sibling generate-receipt-pdf
//    and _shared/fee-reminder-content.ts convention of "<CODE> <amount>".
//
// Normalising to a strict 3-letter ISO-4217 code also means the currency can
// never carry markup into the emailed HTML, so it needs no separate escaping.

/** A DECIMAL column as it may actually arrive from PostgREST. */
export type MoneyValue = number | string | null | undefined;

/** subscription_invoices.currency is nullable with a 'USD' column default. */
export const DEFAULT_INVOICE_CURRENCY = "USD";

/**
 * Coerce a DECIMAL-as-string (or number, or absent value) to a finite number.
 * Never throws and never yields NaN — an unparseable amount renders as 0.00.
 */
export function toInvoiceAmount(value: MoneyValue): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** `total_amount` falls back to `amount`, then to zero. */
export function resolveInvoiceTotal(
  total: MoneyValue,
  amount: MoneyValue,
): number {
  return toInvoiceAmount(total ?? amount ?? 0);
}

/** An ISO-4217 code, upper-cased; anything else falls back to the column default. */
export function normalizeCurrencyCode(currency: unknown): string {
  const code = typeof currency === "string" ? currency.trim().toUpperCase() : "";
  return /^[A-Z]{3}$/.test(code) ? code : DEFAULT_INVOICE_CURRENCY;
}

/** Render one money value in the invoice's OWN currency, e.g. "KES 1200.00". */
export function formatInvoiceMoney(
  value: MoneyValue,
  currency: unknown,
): string {
  return `${normalizeCurrencyCode(currency)} ${toInvoiceAmount(value).toFixed(2)}`;
}

/** Render the invoice total, falling back to `amount` when absent. */
export function formatInvoiceTotal(
  total: MoneyValue,
  amount: MoneyValue,
  currency: unknown,
): string {
  return `${normalizeCurrencyCode(currency)} ${
    resolveInvoiceTotal(total, amount).toFixed(2)
  }`;
}
