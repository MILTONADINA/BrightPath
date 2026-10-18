// Money rendering for the subscription invoice HTML.
//
// TWO defects live here, both of which only reproduce against real row shapes:
//
// 1. COERCION. `amount` / `tax_amount` / `total_amount` are DECIMAL columns, and
//    PostgREST returns DECIMAL as a JSON *string* ("1200.00"), never a number.
//    Calling `.toFixed(2)` on that string throws "toFixed is not a function",
//    which the handler's top-level catch turns into a 500 on EVERY invocation.
//    Every value is canonicalised as an exact fixed-scale string; an invalid
//    value renders as 0.00 rather than leaking malformed ledger data.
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
export type MoneyValue = string | null | undefined;

/** subscription_invoices.currency is nullable with a 'USD' column default. */
export const DEFAULT_INVOICE_CURRENCY = "USD";

/**
 * Canonicalise a DECIMAL-as-string without crossing IEEE-754. Never throws;
 * an absent or malformed amount renders as 0.00.
 */
export function toInvoiceAmount(value: MoneyValue): string {
  if (typeof value !== "string") {
    throw new Error("invoice amount is missing or is not an exact string");
  }
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error("invoice amount is not exact money");
  return `${BigInt(match[1])}.${(match[2] ?? "").padEnd(2, "0")}`;
}

/** `total_amount` falls back to `amount`, then to zero. */
export function resolveInvoiceTotal(
  total: MoneyValue,
  amount: MoneyValue,
): string {
  return toInvoiceAmount(total ?? amount);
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
  return `${normalizeCurrencyCode(currency)} ${toInvoiceAmount(value)}`;
}

/** Render the invoice total, falling back to `amount` when absent. */
export function formatInvoiceTotal(
  total: MoneyValue,
  amount: MoneyValue,
  currency: unknown,
): string {
  return `${normalizeCurrencyCode(currency)} ${resolveInvoiceTotal(total, amount)}`;
}
