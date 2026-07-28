/**
 * Tenant-aware E.164 formatting for WhatsApp recipients.
 *
 * The previous implementation hardcoded Kenya: any recipient that did not
 * already "look Kenyan" was rewritten into a Kenyan MSISDN (`0803…` →
 * `254803…`, `+27821234567` → `25427821234567`). BrightPath serves 54
 * countries, so that silently misroutes — or mangles an ALREADY-E.164 number
 * for — every non-Kenyan tenant, while communication_logs still records a send.
 *
 * Rules (in order):
 *  1. A leading `+` (or the `00` international access prefix) means the caller
 *     already supplied a country code — strip formatting, never prepend.
 *  2. A leading national trunk `0` is replaced by the TENANT's calling code.
 *  3. A number already beginning with the tenant's calling code is left alone.
 *  4. Otherwise the tenant's calling code is prepended.
 * When the tenant's country cannot be resolved, steps 2-4 are impossible and
 * the function returns null: the caller SKIPS that recipient rather than
 * guessing a country (a wrong guess bills the school and leaks student PII to
 * an unrelated third party).
 */

/** ISO-3166 alpha-2 → E.164 country calling code (all 54 African states). */
const CALLING_CODES: Record<string, string> = {
  DZ: "213", AO: "244", BJ: "229", BW: "267", BF: "226", BI: "257",
  CV: "238", CM: "237", CF: "236", TD: "235", KM: "269", CG: "242",
  CD: "243", CI: "225", DJ: "253", EG: "20", GQ: "240", ER: "291",
  SZ: "268", ET: "251", GA: "241", GM: "220", GH: "233", GN: "224",
  GW: "245", KE: "254", LS: "266", LR: "231", LY: "218", MG: "261",
  MW: "265", ML: "223", MR: "222", MU: "230", MA: "212", MZ: "258",
  NA: "264", NE: "227", NG: "234", RW: "250", ST: "239", SN: "221",
  SC: "248", SL: "232", SO: "252", ZA: "27", SS: "211", SD: "249",
  TZ: "255", TG: "228", TN: "216", UG: "256", ZM: "260", ZW: "263",
  // Non-African markets that appear in tenant records (support/demo tenants).
  GB: "44", US: "1", CA: "1", IN: "91", AE: "971", FR: "33", PT: "351",
};

/** Resolve a tenant's default calling code from its ISO-2 `country_code`. */
export function callingCodeFor(
  countryCode: string | null | undefined,
): string | null {
  if (!countryCode) return null;
  return CALLING_CODES[countryCode.trim().toUpperCase()] ?? null;
}

/**
 * Format a recipient for the WhatsApp Cloud API (digits only, no `+`).
 * Returns null when the number cannot be resolved to E.164 — the caller must
 * skip that recipient instead of sending to a guessed destination.
 */
export function formatPhoneNumber(
  phone: string,
  defaultCallingCode: string | null,
): string | null {
  const raw = (phone ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  // Already international: `+254…` or the `00254…` access-code form.
  if (raw.startsWith("+")) return plausible(digits);
  if (digits.startsWith("00")) return plausible(digits.substring(2));

  if (!defaultCallingCode) return null;

  // National trunk prefix → swap for the tenant's calling code.
  if (digits.startsWith("0")) {
    return plausible(defaultCallingCode + digits.substring(1));
  }
  // Already carries the tenant's country code (stored without a `+`).
  if (
    digits.startsWith(defaultCallingCode) &&
    digits.length >= defaultCallingCode.length + 7
  ) {
    return plausible(digits);
  }
  return plausible(defaultCallingCode + digits);
}

/** E.164 allows 8-15 digits including the country code; reject the rest. */
function plausible(digits: string): string | null {
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}
