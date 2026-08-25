import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  CanonicalStripeSettlementError,
  canonicalStripeSettlementUrl,
  createCanonicalStripeSettlementClient,
} from "./canonical-stripe-settlement.ts";

Deno.test("canonical Stripe relay normalizes URLs and authenticates every transaction", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const client = createCanonicalStripeSettlementClient({
    backendUrl: "https://api.example.test/api/v1/",
    serviceRoleKey: "service-role-secret",
    fetcher: (url, init) => {
      calls.push({ url: String(url), init });
      return Promise.resolve(
        new Response(JSON.stringify({ data: { applied: true } })),
      );
    },
  });

  const request = {
    tenant_id: "22222222-2222-4222-8222-222222222222",
    payment_reference: "pi_exact_1",
    from_status: "pending" as const,
    status: "completed" as const,
  };
  assertEquals(await client.reconcileSubscription(request), { applied: true });
  assertEquals(
    calls[0].url,
    "https://api.example.test/api/v1/internal/stripe/reconcile-subscription",
  );
  const headers = new Headers(calls[0].init?.headers);
  assertEquals(headers.get("authorization"), "Bearer service-role-secret");
  assertEquals(headers.get("x-brightpath-surface"), "edge-payment-webhook");
  assertEquals(headers.has("idempotency-key"), false);
  assertEquals(JSON.parse(String(calls[0].init?.body)), request);
});

Deno.test("all three Stripe operations use distinct internal routes", async () => {
  const paths: string[] = [];
  const client = createCanonicalStripeSettlementClient({
    backendUrl: "https://api.example.test",
    serviceRoleKey: "secret",
    fetcher: (url) => {
      paths.push(new URL(String(url)).pathname);
      return Promise.resolve(new Response(JSON.stringify({ outcome: "ok" })));
    },
  });
  await client.reserveSubscription({
    invoice_id: "invoice",
    tenant_id: "tenant",
  });
  await client.reconcileSubscription({
    tenant_id: "tenant",
    payment_reference: "pi_one",
    from_status: "pending",
    status: "cancelled",
  });
  await client.applyFinancialEffect({
    payment_domain: "fee",
    payment_id: "payment",
    tenant_id: "tenant",
    event_id: "evt_one",
    effect_type: "refund",
    effect_id: "charge_refunds",
    original_amount: "10.00",
    refunded_amount: "1.00",
    dispute_amount: null,
    provider_status: "succeeded",
  });
  assertEquals(paths, [
    "/api/v1/internal/stripe/reserve-subscription",
    "/api/v1/internal/stripe/reconcile-subscription",
    "/api/v1/internal/stripe/apply-financial-effect",
  ]);
});

Deno.test("configuration, network, HTTP, and malformed replies fail closed", async () => {
  const clients = [
    createCanonicalStripeSettlementClient({
      backendUrl: "",
      serviceRoleKey: "secret",
    }),
    createCanonicalStripeSettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "",
    }),
    createCanonicalStripeSettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "secret",
      fetcher: () => Promise.reject(new Error("private transport detail")),
    }),
    createCanonicalStripeSettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "secret",
      fetcher: () =>
        Promise.resolve(new Response("db detail", { status: 409 })),
    }),
    createCanonicalStripeSettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "secret",
      fetcher: () => Promise.resolve(new Response("not json")),
    }),
  ];
  for (const client of clients) {
    const error = await assertRejects(
      () =>
        client.reserveSubscription({
          invoice_id: "invoice",
          tenant_id: "tenant",
        }),
      CanonicalStripeSettlementError,
    );
    assert(!error.message.includes("secret"));
    assert(!error.message.includes("private transport detail"));
    assert(!error.message.includes("db detail"));
  }
});

Deno.test("URL normalization does not duplicate the API prefix", () => {
  assertEquals(
    canonicalStripeSettlementUrl(
      "https://api.example.test/api/v1",
      "/internal/stripe/reserve-subscription",
    ),
    "https://api.example.test/api/v1/internal/stripe/reserve-subscription",
  );
});
