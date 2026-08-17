import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildCanonicalOnboardingPayload,
  canonicalOrganizationUrl,
  COUNTRY_PRESETS,
  proxyStandaloneOnboarding,
} from "./canonical-proxy.ts";
import {
  stripeCurrencyExponent,
  toStripeAmount,
} from "../_shared/stripe-amount.ts";

const REQUEST = {
  school_name: "Kampala Bright School",
  school_type: "secondary" as const,
  country: "UG",
  curriculum: "UNEB",
  admin_email: "ignored@example.test",
  admin_name: "Amina N.",
  phone: "+256700000001",
  address: "Central Division",
};

Deno.test("the compatibility request maps to the canonical backend contract", () => {
  assertEquals(
    buildCanonicalOnboardingPayload(REQUEST, {
      userId: "11111111-1111-1111-1111-111111111111",
      authenticatedEmail: "owner@example.test",
    }),
    {
      setupType: "standalone",
      orgName: "Kampala Bright School",
      slug: "kampala-bright-school-11111111",
      countryPresetId: "UG",
      currency: "UGX",
      timezone: "Africa/Kampala",
      locale: "en",
      address: "Central Division",
      phone: "+256700000001",
      email: "owner@example.test",
      curriculum: "UNEB",
      schoolType: "secondary",
      principalName: "Amina N.",
    },
  );
});

Deno.test("untrusted request email cannot replace the authenticated identity", () => {
  const payload = buildCanonicalOnboardingPayload(REQUEST, {
    userId: "11111111-1111-1111-1111-111111111111",
    authenticatedEmail: "real-owner@example.test",
  });
  assertEquals(payload.email, "real-owner@example.test");
});

Deno.test("the legacy country curriculum default survives the canonical handoff", () => {
  const payload = buildCanonicalOnboardingPayload(
    { ...REQUEST, country: "KE", curriculum: undefined },
    {
      userId: "11111111-1111-1111-1111-111111111111",
      authenticatedEmail: "owner@example.test",
    },
  );
  assertEquals(payload.curriculum, "CBC");
  assertEquals(payload.currency, "KES");
  assertEquals(payload.timezone, "Africa/Nairobi");
});

// ---------------------------------------------------------------------------
// F1207 — the preset currency becomes canonical `tenants.currency`, so it must
// be the CURRENT ISO 4217 code, never a withdrawn denomination.
// ---------------------------------------------------------------------------

/** Withdrawn ISO 4217 codes this table has carried or could plausibly regress to. */
const HISTORICAL_ISO_CODES = new Set([
  "SLL", // -> SLE (amendments 171/172, 1 SLE = 1,000 SLL)
  "ZWL", // -> ZWG (amendment 177, 1 ZWG = 2,498.7242 ZWL)
  "ZWD",
  "ZWN",
  "ZWR",
  "MRO", // -> MRU
  "STD", // -> STN
  "GHC", // -> GHS
  "ZMK", // -> ZMW
  "MZM", // -> MZN
  "SDD", // -> SDG
  "MGF", // -> MGA
  "AOR", // -> AOA
  "CDL", // -> CDF
  "GQE", // -> XAF
]);

Deno.test("F1207: Sierra Leone and Zimbabwe onboard with their CURRENT ISO currency", () => {
  const sl = buildCanonicalOnboardingPayload(
    { ...REQUEST, country: "SL", curriculum: undefined },
    {
      userId: "11111111-1111-1111-1111-111111111111",
      authenticatedEmail: "owner@example.test",
    },
  );
  assertEquals(sl.currency, "SLE");
  assertEquals(sl.countryPresetId, "SL");
  assertEquals(sl.timezone, "Africa/Freetown");

  const zw = buildCanonicalOnboardingPayload(
    { ...REQUEST, country: "ZW", curriculum: undefined },
    {
      userId: "11111111-1111-1111-1111-111111111111",
      authenticatedEmail: "owner@example.test",
    },
  );
  assertEquals(zw.currency, "ZWG");
  assertEquals(zw.countryPresetId, "ZW");
  assertEquals(zw.timezone, "Africa/Harare");
});

Deno.test("F1207: no country preset provisions a withdrawn ISO currency code", () => {
  const entries = Object.entries(COUNTRY_PRESETS);
  // Non-vacuous: the whole continent must actually be in the table.
  assert(entries.length >= 54, `expected >=54 presets, got ${entries.length}`);

  const stale = entries.filter(([, preset]) =>
    HISTORICAL_ISO_CODES.has(preset.currency.toUpperCase())
  );
  assertEquals(
    stale.map(([code, preset]) => `${code}:${preset.currency}`),
    [],
  );
});

Deno.test("preservation: every preset still yields a usable currency and IANA timezone", () => {
  const entries = Object.entries(COUNTRY_PRESETS);
  assert(entries.length >= 54, "expected the full African preset table");
  for (const [code, preset] of entries) {
    assert(
      /^[A-Z]{3}$/.test(preset.currency),
      `${code} has a malformed currency ${preset.currency}`,
    );
    assert(
      /^[A-Za-z]+\/[A-Za-z_\-]+$/.test(preset.timezone),
      `${code} has a malformed timezone ${preset.timezone}`,
    );
  }
  // The two repaired countries must still be onboardable, not deleted.
  assertEquals(COUNTRY_PRESETS.SL, {
    currency: "SLE",
    timezone: "Africa/Freetown",
  });
  assertEquals(COUNTRY_PRESETS.ZW, {
    currency: "ZWG",
    timezone: "Africa/Harare",
  });
});

Deno.test("preservation: SLE/ZWG keep ordinary two-decimal provider amounts", () => {
  // Currency units are per PROVIDER. Both replacements are plain two-decimal
  // Stripe currencies, so the identity fix must not shift an amount exponent.
  for (const currency of ["SLE", "ZWG", "KES", "TZS"]) {
    assertEquals(stripeCurrencyExponent(currency), 2, currency);
    assertEquals(toStripeAmount("1500.50", currency), 150050, currency);
  }
  // …and the zero-decimal neighbours in the same table are untouched.
  assertEquals(stripeCurrencyExponent(COUNTRY_PRESETS.RW.currency), 0);
  assertEquals(toStripeAmount("1500", COUNTRY_PRESETS.RW.currency), 1500);
});

Deno.test("unknown country presets fail before any canonical mutation", async () => {
  await assertRejects(
    async () =>
      buildCanonicalOnboardingPayload(
        { ...REQUEST, country: "XX" },
        {
          userId: "11111111-1111-1111-1111-111111111111",
          authenticatedEmail: "owner@example.test",
        },
      ),
    Error,
    "Unsupported African country preset",
  );
});

Deno.test("legacy inline plan setup is rejected instead of reporting partial success", async () => {
  await assertRejects(
    async () =>
      buildCanonicalOnboardingPayload(
        { ...REQUEST, plan_id: "plan-1" },
        {
          userId: "11111111-1111-1111-1111-111111111111",
          authenticatedEmail: "owner@example.test",
        },
      ),
    Error,
    "canonical subscription flow",
  );
});

Deno.test("the proxy forwards auth and a stable per-user idempotency key", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const response = await proxyStandaloneOnboarding({
    backendUrl: "https://api.example.test/",
    authorization: "Bearer jwt-1",
    userId: "11111111-1111-1111-1111-111111111111",
    authenticatedEmail: "owner@example.test",
    request: REQUEST,
    fetcher: (url, init) => {
      calls.push({ url: String(url), init });
      return Promise.resolve(
        new Response(
          JSON.stringify({ success: true, tenant_id: "tenant-1" }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      );
    },
  });

  assertEquals(response.status, 201);
  assertEquals(response.body, {
    success: true,
    tenant_id: "tenant-1",
  });
  assertEquals(calls.length, 1);
  assertEquals(
    calls[0].url,
    "https://api.example.test/api/v1/organization/initialize",
  );
  assertEquals(calls[0].init?.method, "POST");
  const headers = new Headers(calls[0].init?.headers);
  assertEquals(headers.get("authorization"), "Bearer jwt-1");
  assertEquals(
    headers.get("idempotency-key"),
    "onboarding-standalone:11111111-1111-1111-1111-111111111111",
  );
});

Deno.test("canonical authorization and validation failures are preserved", async () => {
  const response = await proxyStandaloneOnboarding({
    backendUrl: "https://api.example.test/api/v1",
    authorization: "Bearer jwt-1",
    userId: "11111111-1111-1111-1111-111111111111",
    authenticatedEmail: "owner@example.test",
    request: REQUEST,
    fetcher: () =>
      Promise.resolve(
        new Response(JSON.stringify({ message: "already belongs" }), {
          status: 403,
          headers: { "content-type": "application/json" },
        }),
      ),
  });

  assertEquals(response.status, 403);
  assertEquals(response.body, { message: "already belongs" });
  assertEquals(
    canonicalOrganizationUrl("https://api.example.test/api/v1/"),
    "https://api.example.test/api/v1/organization/initialize",
  );
});

Deno.test("the edge entrypoint owns no tenant/profile/role writes or rollback", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  for (
    const forbidden of [
      '.from("tenants")',
      '.from("profiles")',
      '.from("user_roles")',
      "rollbackStandaloneOnboarding",
      "initializeStandaloneEntitlements",
    ]
  ) {
    assert(
      !source.includes(forbidden),
      `entrypoint still contains ${forbidden}`,
    );
  }
  assert(source.includes("dependencies.proxy ?? proxyStandaloneOnboarding"));
  assert(source.includes("authenticatedEmail: user.email"));
});
