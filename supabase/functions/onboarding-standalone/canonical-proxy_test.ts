import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildCanonicalOnboardingPayload,
  canonicalOrganizationUrl,
  proxyStandaloneOnboarding,
} from "./canonical-proxy.ts";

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
