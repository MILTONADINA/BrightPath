/**
 * ISO-4217 metadata for the currencies the platform can be configured to
 * accept. A code, a name and a symbol are FACTS about a currency, so listing
 * them is reference data, not fabricated state.
 *
 * What used to live beside them was not: `rate_to_usd: 153.50` and eight more
 * hand-typed numbers were seeded into component state and written to
 * `platform_settings` by "Save Changes", so a fresh platform displayed — and
 * then persisted — nine exchange rates nobody had ever entered, diverging from
 * the `currency_rates` table PlatformRevenueFxService actually converts with.
 * Rates now come from that table alone; this file carries no number at all.
 */

export interface CurrencyCatalogEntry {
  code: string;
  name: string;
  symbol: string;
}

/*
 * There is deliberately NO `RATE_QUOTE_CURRENCY` here any more.
 *
 * It was `"USD"`, while the only consumer of the rates this screen writes —
 * PlatformRevenueFxService — looks up `X -> KES` (PLATFORM_REPORTING_CURRENCY).
 * So every rate an operator typed was stored in a pair nothing queries, and
 * every non-KES tenant stayed EXCLUDED from the platform revenue total with
 * only a server WARN to say so. The quote currency now comes from the backend
 * (`GET /currency-rates/reporting-currency`) so the two cannot drift again.
 */

export const CURRENCY_CATALOG: readonly CurrencyCatalogEntry[] = [
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh" },
  { code: "UGX", name: "Ugandan Shilling", symbol: "USh" },
  { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh" },
  { code: "RWF", name: "Rwandan Franc", symbol: "RWF" },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦" },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GH₵" },
  { code: "ZAR", name: "South African Rand", symbol: "R" },
  { code: "XOF", name: "West African CFA Franc", symbol: "CFA" },
  { code: "XAF", name: "Central African CFA Franc", symbol: "FCFA" },
  { code: "EGP", name: "Egyptian Pound", symbol: "E£" },
  { code: "MAD", name: "Moroccan Dirham", symbol: "DH" },
  { code: "ETB", name: "Ethiopian Birr", symbol: "Br" },
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "GBP", name: "British Pound", symbol: "£" },
];

export function catalogEntry(code: string): CurrencyCatalogEntry | undefined {
  return CURRENCY_CATALOG.find((c) => c.code === code);
}

/**
 * Languages the app can be switched to. `native_name` is a fact; the
 * `completion_percent: 85 / 70 / 45 / 30 / 25` that used to sit here was not —
 * it was rendered as a coloured translation-progress bar with no measurement
 * behind it.
 */
export interface LanguageCatalogEntry {
  code: string;
  name: string;
  native_name: string;
}

export const LANGUAGE_CATALOG: readonly LanguageCatalogEntry[] = [
  { code: "en", name: "English", native_name: "English" },
  { code: "sw", name: "Swahili", native_name: "Kiswahili" },
  { code: "fr", name: "French", native_name: "Français" },
  { code: "ar", name: "Arabic", native_name: "العربية" },
  { code: "ha", name: "Hausa", native_name: "Hausa" },
  { code: "yo", name: "Yoruba", native_name: "Yorùbá" },
  { code: "am", name: "Amharic", native_name: "አማርኛ" },
];
