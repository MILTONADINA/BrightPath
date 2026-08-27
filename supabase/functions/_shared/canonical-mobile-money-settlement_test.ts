import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  CanonicalMobileMoneySettlementError,
  canonicalMobileMoneySettlementUrl,
  createCanonicalMobileMoneySettlementClient,
} from "./canonical-mobile-money-settlement.ts";

const REQUEST = {
  kind: "fee" as const,
  payment_id: "11111111-1111-4111-8111-111111111111",
  tenant_id: "22222222-2222-4222-8222-222222222222",
  provider: "airtel" as const,
  provider_amount: "10.00",
  provider_currency: "KES",
  provider_reference: "airtel-reference-1",
  processed_at: "2026-08-24T20:00:00.000Z",
  metadata: { provider: "airtel" },
};

Deno.test("canonical settlement mirrors the Edge-to-Nest URL and machine transport", async () => {
  let seenUrl = "";
  let seenInit: RequestInit | undefined;
  const client = createCanonicalMobileMoneySettlementClient({
    backendUrl: "https://api.example.test/api/v1/",
    serviceRoleKey: "service-role-secret",
    fetcher: (url, init) => {
      seenUrl = String(url);
      seenInit = init;
      return Promise.resolve(
        new Response(
          JSON.stringify({ success: true, data: { state: "settled" } }),
        ),
      );
    },
  });

  assertEquals(await client.settleMobileMoney(REQUEST), {
    data: "settled",
    error: null,
  });
  assertEquals(
    seenUrl,
    "https://api.example.test/api/v1/internal/mobile-money/settle",
  );
  assertEquals(seenInit?.method, "POST");
  assertEquals(
    new Headers(seenInit?.headers).get("authorization"),
    "Bearer service-role-secret",
  );
  assertEquals(
    new Headers(seenInit?.headers).get("x-brightpath-surface"),
    "edge-payment-webhook",
  );
  assertEquals(JSON.parse(String(seenInit?.body)), REQUEST);
  assertEquals(new Headers(seenInit?.headers).has("idempotency-key"), false);
});

Deno.test("canonical settlement rejects malformed or contradictory request provenance", async () => {
  const requests = [
    { ...REQUEST, provider_reference: "" },
    { ...REQUEST, provider_reference: "bad reference" },
    { ...REQUEST, provider_reference: "x".repeat(256) },
    { ...REQUEST, provider_amount: "100000000.00" },
    { ...REQUEST, processed_at: "August 26, 2026" },
    { ...REQUEST, processed_at: "2026-08-26T25:00:00Z" },
    { ...REQUEST, provider: "manual" },
    { ...REQUEST, provider_livemode: true },
    { ...REQUEST, unexpected: true },
    {
      ...REQUEST,
      provider: "stripe",
      provider_livemode: "true",
      provider_source: "tenant",
    },
    {
      ...REQUEST,
      provider: "stripe",
      provider_livemode: true,
      provider_source: "platform",
    },
  ];
  for (const request of requests) {
    let called = false;
    const client = createCanonicalMobileMoneySettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "service-role-secret",
      fetcher: () => {
        called = true;
        return Promise.resolve(new Response("{}"));
      },
    });
    const result = await client.settleMobileMoney(
      request as typeof REQUEST,
    );
    assert(result.error instanceof CanonicalMobileMoneySettlementError);
    assertEquals(called, false);
  }
});

Deno.test("canonical request accepts exact provider reference and ISO boundary values", async () => {
  for (const provider_reference of ["a", "Airtel_REF-123", "x".repeat(255)]) {
    let sent: unknown;
    const client = createCanonicalMobileMoneySettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "service-role-secret",
      fetcher: (_url, init) => {
        sent = JSON.parse(String(init?.body));
        return Promise.resolve(
          new Response(JSON.stringify({
            success: true,
            data: { state: "settled" },
          })),
        );
      },
    });
    const request = {
      ...REQUEST,
      provider_reference,
      provider_amount: "99999999.99",
    };
    assertEquals(await client.settleMobileMoney(request), {
      data: "settled",
      error: null,
    });
    assertEquals(sent, request);
  }
});

Deno.test("canonical settlement accepts only exact terminal states", async () => {
  for (const state of ["settled", "quarantined", "unchanged"] as const) {
    const client = createCanonicalMobileMoneySettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "service-role-secret",
      fetcher: () =>
        Promise.resolve(
          new Response(JSON.stringify({ success: true, data: { state } })),
        ),
    });
    assertEquals(await client.settleMobileMoney(REQUEST), {
      data: state,
      error: null,
    });
  }
});

Deno.test("canonical settlement rejects extra or malformed envelope fields", async () => {
  const malformed = [
    { state: "settled" },
    { success: true, data: { state: "settled", unexpected: true } },
    { success: true, data: { state: "settled" }, unexpected: true },
    { success: true, data: { state: "settled" }, meta: { timestamp: 7 } },
    {
      success: true,
      data: { state: "settled" },
      meta: { timestamp: "2026-08-26T12:00:00.000Z", extra: true },
    },
    { success: false, data: { state: "settled" } },
  ];
  for (const body of malformed) {
    const client = createCanonicalMobileMoneySettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "service-role-secret",
      fetcher: () => Promise.resolve(new Response(JSON.stringify(body))),
    });
    const result = await client.settleMobileMoney(REQUEST);
    assertEquals(result.data, null);
    assert(result.error instanceof CanonicalMobileMoneySettlementError);
  }
});

Deno.test("configuration, network, HTTP, and malformed responses fail closed", async () => {
  const cases = [
    createCanonicalMobileMoneySettlementClient({
      backendUrl: "",
      serviceRoleKey: "service-role-secret",
    }),
    createCanonicalMobileMoneySettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "",
    }),
    createCanonicalMobileMoneySettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "service-role-secret",
      fetcher: () => Promise.reject(new Error("secret network detail")),
    }),
    createCanonicalMobileMoneySettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "service-role-secret",
      fetcher: () =>
        Promise.resolve(new Response("db detail", { status: 409 })),
    }),
    createCanonicalMobileMoneySettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "service-role-secret",
      fetcher: () =>
        Promise.resolve(
          new Response(
            JSON.stringify({ success: true, data: { state: "maybe" } }),
          ),
        ),
    }),
  ];
  for (const client of cases) {
    const result = await client.settleMobileMoney(REQUEST);
    assert(result.error instanceof CanonicalMobileMoneySettlementError);
    assertEquals(result.data, null);
    assert(!String(result.error).includes("service-role-secret"));
    assert(!String(result.error).includes("secret network detail"));
    assert(!String(result.error).includes("db detail"));
  }
});

Deno.test("URL normalization never duplicates the API prefix", () => {
  assertEquals(
    canonicalMobileMoneySettlementUrl("https://api.example.test"),
    "https://api.example.test/api/v1/internal/mobile-money/settle",
  );
});
