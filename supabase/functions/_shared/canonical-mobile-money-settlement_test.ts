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

Deno.test("canonical settlement accepts an unwrapped exact terminal state", async () => {
  const client = createCanonicalMobileMoneySettlementClient({
    backendUrl: "https://api.example.test",
    serviceRoleKey: "service-role-secret",
    fetcher: () =>
      Promise.resolve(new Response(JSON.stringify({ state: "unchanged" }))),
  });
  assertEquals(await client.settleMobileMoney(REQUEST), {
    data: "unchanged",
    error: null,
  });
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
        Promise.resolve(new Response(JSON.stringify({ state: "maybe" }))),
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
