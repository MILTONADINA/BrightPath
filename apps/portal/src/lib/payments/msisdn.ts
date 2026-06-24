/**
 * MSISDN normalization for mobile-money payments (MTN MoMo, Airtel Money).
 *
 * BrightPath operates across 54 African countries, so the dialing prefix must be
 * derived from the tenant/invoice context (currency or ISO country code) instead
 * of being hardcoded to a single country. This maps the currencies/countries where
 * MTN MoMo and Airtel Money collection are live to their E.164 dialing codes and
 * normalizes a user-entered national number into a valid MSISDN.
 */

import { AFRICAN_COUNTRY_MAPPINGS } from "@/lib/constants/countryMappings";

// ISO country code -> dialing code (E.164 country calling code, no leading +).
// Restricted to the countries relevant to mobile-money collection on the platform.
const COUNTRY_DIALING_CODES: Record<string, string> = {
  UG: "256", // Uganda
  GH: "233", // Ghana
  CM: "237", // Cameroon
  BJ: "229", // Benin
  CI: "225", // Côte d'Ivoire
  ZM: "260", // Zambia
  RW: "250", // Rwanda
  CG: "242", // Congo (Brazzaville)
  GN: "224", // Guinea
  ZA: "27", // South Africa
  NG: "234", // Nigeria
  KE: "254", // Kenya
  TZ: "255", // Tanzania
  ML: "223", // Mali
  BF: "226", // Burkina Faso
  NE: "227", // Niger
  TD: "235", // Chad
  GA: "241", // Gabon
  GQ: "240", // Equatorial Guinea
  LR: "231", // Liberia
  SS: "211", // South Sudan
  MW: "265", // Malawi
  MG: "261", // Madagascar
  SC: "248", // Seychelles
};

// Currency -> a representative dialing code. Several currencies (XOF/XAF) are shared
// across many countries, so currency alone is ambiguous; we pick the most common
// mobile-money market for that currency and prefer the explicit country code when
// available. Single-country currencies map unambiguously.
const CURRENCY_DIALING_CODES: Record<string, string> = {
  UGX: "256", // Uganda
  GHS: "233", // Ghana
  ZMW: "260", // Zambia
  RWF: "250", // Rwanda
  GNF: "224", // Guinea
  ZAR: "27", // South Africa
  NGN: "234", // Nigeria
  KES: "254", // Kenya
  TZS: "255", // Tanzania
  CDF: "243", // Congo (DRC)
  MWK: "265", // Malawi
  MGA: "261", // Madagascar
  LRD: "231", // Liberia
  SSP: "211", // South Sudan
  SCR: "248", // Seychelles
  // Shared-currency zones: default to the largest MTN/Airtel market in the zone.
  XAF: "237", // Central African CFA -> Cameroon
  XOF: "225", // West African CFA -> Côte d'Ivoire
};

export const DEFAULT_DIALING_CODE = "256"; // Uganda — historical default.

/**
 * Resolve the E.164 dialing prefix (no leading +) for a payment, preferring an
 * explicit ISO country code, then the currency, then the historical default.
 */
export function resolveDialingCode(
  currency?: string | null,
  countryCode?: string | null,
): string {
  if (countryCode) {
    const direct = COUNTRY_DIALING_CODES[countryCode.toUpperCase()];
    if (direct) return direct;
  }
  if (currency) {
    const byCurrency = CURRENCY_DIALING_CODES[currency.toUpperCase()];
    if (byCurrency) return byCurrency;
  }
  return DEFAULT_DIALING_CODE;
}

/** Resolve a human-readable country name for the resolved prefix, for messaging. */
export function countryNameForCurrency(currency?: string | null): string | null {
  if (!currency) return null;
  const upper = currency.toUpperCase();
  const match = Object.values(AFRICAN_COUNTRY_MAPPINGS).find(
    (m) => m.currency === upper,
  );
  return match?.name ?? null;
}

export interface NormalizeResult {
  ok: boolean;
  /** Normalized MSISDN (prefix + national number) when ok. */
  msisdn?: string;
  /** Validation error message when not ok. */
  error?: string;
}

/**
 * Normalize a user-entered phone number into an MSISDN for the resolved country.
 * - strips whitespace, spaces and a single leading +
 * - replaces a leading 0 (national trunk) with the dialing prefix
 * - prepends the prefix when the number is a bare national number
 * - accepts a number already in MSISDN form (starts with the prefix)
 * - validates 8–10 national digits after the prefix
 */
export function normalizeMsisdn(
  raw: string,
  dialingCode: string,
): NormalizeResult {
  let phone = (raw || "").replace(/[\s-]/g, "");
  if (phone.startsWith("+")) {
    phone = phone.substring(1);
  }
  if (!phone) {
    return { ok: false, error: "Phone number is required" };
  }
  if (!/^\d+$/.test(phone)) {
    return {
      ok: false,
      error: "Please enter a valid phone number (digits only)",
    };
  }

  if (phone.startsWith("0")) {
    phone = dialingCode + phone.substring(1);
  } else if (!phone.startsWith(dialingCode)) {
    phone = dialingCode + phone;
  }

  const nationalLen = phone.length - dialingCode.length;
  if (nationalLen < 8 || nationalLen > 10) {
    return {
      ok: false,
      error: `Please enter a valid phone number (e.g., 0XXXXXXXXX or ${dialingCode}XXXXXXXXX)`,
    };
  }

  return { ok: true, msisdn: phone };
}
