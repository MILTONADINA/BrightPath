export type StandaloneSchoolType =
  | "primary"
  | "secondary"
  | "mixed"
  | "nursery"
  | "tvet"
  | "university";

export interface StandaloneOnboardingRequest {
  school_name: string;
  school_type: StandaloneSchoolType;
  country: string;
  curriculum?: string;
  admin_email: string;
  admin_name: string;
  plan_id?: string;
  phone?: string;
  address?: string;
}

export type CountryPreset = { currency: string; timezone: string };

// Mirrors 20260405000001_seed_all_african_country_presets.sql. The canonical
// backend verifies the preset again; this mapping supplies its required DTO
// fields without silently defaulting every non-Kenyan school to KES/Nairobi.
//
// F1207 — CURRENT ISO 4217 codes only. `currency` here becomes the canonical
// `tenants.currency` (organization-init passes dto.currency straight into the
// signup RPC), so a withdrawn code mislabels every amount the tenant ever
// records — and payment providers reject the obsolete code outright:
//   * SL: SLL was moved to the ISO historical list (amendments 171/172) and
//     replaced by SLE at 1 SLE = 1,000 SLL. Emitting SLL understates every
//     Sierra Leonean amount by a 1,000:1 redenomination.
//   * ZW: ZWL expired 2024-08-31 (amendment 177), replaced by ZWG at
//     1 ZWG = 2,498.7242 ZWL.
// Both SLE and ZWG are ordinary two-decimal currencies for Stripe (see
// _shared/stripe-amount.ts — neither appears in the zero-decimal, three-decimal
// or whole-only sets), so this changes the currency IDENTITY only, never an
// amount exponent. The seeded backend `country_presets` rows and the portal
// pickers still carry the stale codes; they are owned elsewhere and must be
// migrated with an explicit denomination conversion, never a relabel.
export const COUNTRY_PRESETS: Record<string, CountryPreset> = {
  DZ: { currency: "DZD", timezone: "Africa/Algiers" },
  EG: { currency: "EGP", timezone: "Africa/Cairo" },
  LY: { currency: "LYD", timezone: "Africa/Tripoli" },
  MA: { currency: "MAD", timezone: "Africa/Casablanca" },
  SD: { currency: "SDG", timezone: "Africa/Khartoum" },
  TN: { currency: "TND", timezone: "Africa/Tunis" },
  BJ: { currency: "XOF", timezone: "Africa/Porto-Novo" },
  BF: { currency: "XOF", timezone: "Africa/Ouagadougou" },
  CV: { currency: "CVE", timezone: "Atlantic/Cape_Verde" },
  CI: { currency: "XOF", timezone: "Africa/Abidjan" },
  GM: { currency: "GMD", timezone: "Africa/Banjul" },
  GH: { currency: "GHS", timezone: "Africa/Accra" },
  GN: { currency: "GNF", timezone: "Africa/Conakry" },
  GW: { currency: "XOF", timezone: "Africa/Bissau" },
  LR: { currency: "LRD", timezone: "Africa/Monrovia" },
  ML: { currency: "XOF", timezone: "Africa/Bamako" },
  MR: { currency: "MRU", timezone: "Africa/Nouakchott" },
  NE: { currency: "XOF", timezone: "Africa/Niamey" },
  NG: { currency: "NGN", timezone: "Africa/Lagos" },
  SN: { currency: "XOF", timezone: "Africa/Dakar" },
  SL: { currency: "SLE", timezone: "Africa/Freetown" },
  TG: { currency: "XOF", timezone: "Africa/Lome" },
  BI: { currency: "BIF", timezone: "Africa/Bujumbura" },
  KM: { currency: "KMF", timezone: "Indian/Comoro" },
  DJ: { currency: "DJF", timezone: "Africa/Djibouti" },
  ER: { currency: "ERN", timezone: "Africa/Asmara" },
  ET: { currency: "ETB", timezone: "Africa/Addis_Ababa" },
  KE: { currency: "KES", timezone: "Africa/Nairobi" },
  MG: { currency: "MGA", timezone: "Indian/Antananarivo" },
  MW: { currency: "MWK", timezone: "Africa/Blantyre" },
  MU: { currency: "MUR", timezone: "Indian/Mauritius" },
  MZ: { currency: "MZN", timezone: "Africa/Maputo" },
  RW: { currency: "RWF", timezone: "Africa/Kigali" },
  SC: { currency: "SCR", timezone: "Indian/Mahe" },
  SO: { currency: "SOS", timezone: "Africa/Mogadishu" },
  SS: { currency: "SSP", timezone: "Africa/Juba" },
  TZ: { currency: "TZS", timezone: "Africa/Dar_es_Salaam" },
  UG: { currency: "UGX", timezone: "Africa/Kampala" },
  CM: { currency: "XAF", timezone: "Africa/Douala" },
  CF: { currency: "XAF", timezone: "Africa/Bangui" },
  TD: { currency: "XAF", timezone: "Africa/Ndjamena" },
  CG: { currency: "XAF", timezone: "Africa/Brazzaville" },
  CD: { currency: "CDF", timezone: "Africa/Kinshasa" },
  GQ: { currency: "XAF", timezone: "Africa/Malabo" },
  GA: { currency: "XAF", timezone: "Africa/Libreville" },
  ST: { currency: "STN", timezone: "Africa/Sao_Tome" },
  AO: { currency: "AOA", timezone: "Africa/Luanda" },
  BW: { currency: "BWP", timezone: "Africa/Gaborone" },
  SZ: { currency: "SZL", timezone: "Africa/Mbabane" },
  LS: { currency: "LSL", timezone: "Africa/Maseru" },
  NA: { currency: "NAD", timezone: "Africa/Windhoek" },
  ZA: { currency: "ZAR", timezone: "Africa/Johannesburg" },
  ZM: { currency: "ZMW", timezone: "Africa/Lusaka" },
  ZW: { currency: "ZWG", timezone: "Africa/Harare" },
};

const DEFAULT_CURRICULA: Record<string, string> = {
  KE: "CBC",
  UG: "UNEB",
  TZ: "NECTA",
  RW: "REB",
  NG: "WAEC",
  GH: "WAEC",
  ZA: "CAPS",
};

export class OnboardingProxyValidationError extends Error {}

function slugPart(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

export function buildCanonicalOnboardingPayload(
  request: StandaloneOnboardingRequest,
  identity: { userId: string; authenticatedEmail: string },
): Record<string, unknown> {
  const countryCode = request.country.trim().toUpperCase();
  const preset = COUNTRY_PRESETS[countryCode];
  if (!preset) {
    throw new OnboardingProxyValidationError(
      `Unsupported African country preset: ${countryCode || "missing"}`,
    );
  }
  if (request.plan_id) {
    throw new OnboardingProxyValidationError(
      "Plan selection must use the canonical subscription flow after onboarding",
    );
  }

  const schoolName = request.school_name.trim();
  const slug = `${slugPart(schoolName)}-${identity.userId.slice(0, 8)}`;
  return {
    setupType: "standalone",
    orgName: schoolName,
    slug,
    countryPresetId: countryCode,
    currency: preset.currency,
    timezone: preset.timezone,
    locale: "en",
    ...(request.address?.trim() ? { address: request.address.trim() } : {}),
    ...(request.phone?.trim() ? { phone: request.phone.trim() } : {}),
    // Identity attributes come from the verified JWT user, never the body.
    email: identity.authenticatedEmail,
    curriculum: request.curriculum?.trim() ||
      DEFAULT_CURRICULA[countryCode] || "International",
    schoolType: request.school_type,
    principalName: request.admin_name.trim(),
  };
}

export function canonicalOrganizationUrl(backendUrl: string): string {
  const base = backendUrl.trim().replace(/\/+$/, "");
  if (!base) {
    throw new OnboardingProxyValidationError("BACKEND_URL is not configured");
  }
  if (base.endsWith("/api/v1/organization/initialize")) return base;
  if (base.endsWith("/api/v1")) return `${base}/organization/initialize`;
  return `${base}/api/v1/organization/initialize`;
}

export async function proxyStandaloneOnboarding(input: {
  backendUrl: string;
  authorization: string;
  userId: string;
  authenticatedEmail: string;
  request: StandaloneOnboardingRequest;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}): Promise<{ status: number; body: unknown; contentType: string }> {
  const payload = buildCanonicalOnboardingPayload(input.request, {
    userId: input.userId,
    authenticatedEmail: input.authenticatedEmail,
  });
  const response = await (input.fetcher ?? fetch)(
    canonicalOrganizationUrl(input.backendUrl),
    {
      method: "POST",
      headers: {
        Authorization: input.authorization,
        "Content-Type": "application/json",
        "Idempotency-Key": `onboarding-standalone:${input.userId}`,
        "X-BrightPath-Surface": "edge-onboarding",
      },
      body: JSON.stringify(payload),
      signal: input.signal,
    },
  );

  const contentType = response.headers.get("content-type") ??
    "application/json";
  const responseText = await response.text();
  let body: unknown = null;
  if (responseText) {
    try {
      body = JSON.parse(responseText);
    } catch {
      body = { error: "Canonical onboarding returned an invalid response" };
    }
  }
  return { status: response.status, body, contentType };
}
