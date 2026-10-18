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
        new Response(JSON.stringify({
          success: true,
          data: {
            applied: true,
            payment_status: "completed",
            invoice_status: "paid",
            completed_coverage: "10.00",
            plan_activated: true,
          },
        })),
      );
    },
  });

  const request = {
    tenant_id: "22222222-2222-4222-8222-222222222222",
    payment_reference: "pi_exact_1",
    from_status: "pending" as const,
    status: "completed" as const,
    provider_amount: "10.00",
    provider_currency: "USD",
    provider_livemode: false,
    provider_source: "platform" as const,
  };
  assertEquals(await client.reconcileSubscription(request), {
    applied: true,
    payment_status: "completed",
    invoice_status: "paid",
    completed_coverage: "10.00",
    plan_activated: true,
  });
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
      const path = new URL(String(url)).pathname;
      const data = path.endsWith("reconcile-subscription")
        ? { applied: false }
        : { outcome: "ok" };
      return Promise.resolve(
        new Response(JSON.stringify({ success: true, data })),
      );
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
    provider_amount: "10.00",
    provider_currency: "USD",
    provider_livemode: false,
    provider_source: "platform",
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
    provider_currency: "USD",
    provider_livemode: false,
    provider_source: "tenant",
    provider_status: "succeeded",
    failure_reason: null,
  });
  assertEquals(paths, [
    "/api/v1/internal/stripe/reserve-subscription",
    "/api/v1/internal/stripe/reconcile-subscription",
    "/api/v1/internal/stripe/apply-financial-effect",
  ]);
});

Deno.test("Stripe relay rejects non-exact envelopes and reconciliation states", async () => {
  const bodies = [
    { data: { applied: false } },
    { success: true, data: { applied: false }, extra: true },
    { success: true, data: { applied: false, extra: true } },
    {
      success: true,
      data: {
        applied: true,
        payment_status: "completed",
        invoice_status: "paid",
        completed_coverage: 10,
        plan_activated: true,
      },
    },
    {
      success: true,
      data: {
        applied: true,
        payment_status: "unknown",
        invoice_status: null,
      },
    },
  ];
  for (const body of bodies) {
    const client = createCanonicalStripeSettlementClient({
      backendUrl: "https://api.example.test",
      serviceRoleKey: "secret",
      fetcher: () => Promise.resolve(new Response(JSON.stringify(body))),
    });
    await assertRejects(
      () =>
        client.reconcileSubscription({
          tenant_id: "tenant",
          payment_reference: "pi_bad",
          from_status: "pending",
          status: "completed",
          provider_amount: "10.00",
          provider_currency: "USD",
          provider_livemode: false,
          provider_source: "platform",
        }),
      CanonicalStripeSettlementError,
    );
  }
});

Deno.test("Stripe subscription relay rejects unproven provider provenance before transport", async () => {
  let calls = 0;
  const client = createCanonicalStripeSettlementClient({
    backendUrl: "https://api.example.test",
    serviceRoleKey: "secret",
    fetcher: () => {
      calls += 1;
      return Promise.resolve(new Response("{}"));
    },
  });
  const valid = {
    tenant_id: "tenant",
    payment_reference: "pi_one",
    from_status: "pending",
    status: "completed",
    provider_amount: "10.00",
    provider_currency: "USD",
    provider_livemode: false,
    provider_source: "platform",
  };
  for (
    const mutation of [
      { provider_livemode: undefined },
      { provider_livemode: "false" },
      { provider_source: "tenant" },
    ]
  ) {
    await assertRejects(
      () => client.reconcileSubscription({ ...valid, ...mutation } as never),
      CanonicalStripeSettlementError,
      "request is invalid",
    );
  }
  assertEquals(calls, 0);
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
