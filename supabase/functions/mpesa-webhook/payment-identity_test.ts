// Payment identity and production wiring of the M-Pesa webhook (INV-SEC-036,
// round 23). These drive the COMPLETE handler: the callback is dispatched to
// the exact stored row the server-authored initiation identity names, a repair
// never writes before a refusal, and the real verifier fallback (credentials
// forwarded, only the outbound transport intercepted) is exercised.
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  handleMpesaWebhook,
  processCallback,
  RetryableMpesaSettlementError,
} from "./index.ts";
import {
  appendMpesaReservationHint,
  MPESA_HANDOFF_ALIAS_PROVIDER,
} from "../_shared/mpesa-reference-handoff.ts";
import {
  createFakeDb,
  createFakeSettlement,
  encryptGatewaySettingsForTest,
  type Row,
  scriptedDaraja,
} from "./test-support.ts";

const SECRET = "s3cret-value-0123456789-abcdefghij";
const CHECKOUT = "ws_CO_260720261200001234567890";
const MERCHANT = "merchant-1";
const ALLOWED_IP = "196.201.214.200";
const GATEWAY_KEY = "payment-identity-gateway-key-32-chars";
const TENANT_CREDS = {
  consumer_key: "tenant-key",
  consumer_secret: "tenant-secret",
  passkey: "tenant-passkey",
  business_shortcode: "600777",
};
const DEFAULT_VARS: Record<string, string> = {
  MPESA_WEBHOOK_SECRET: SECRET,
  MPESA_CALLBACK_ALLOWED_CIDRS: ALLOWED_IP,
  ENCRYPTION_KEY: GATEWAY_KEY,
  MPESA_CONSUMER_KEY: "k",
  MPESA_CONSUMER_SECRET: "s",
  MPESA_PASSKEY: "p",
  MPESA_SHORTCODE: "174379",
  MPESA_ENVIRONMENT: "sandbox",
};

const body = (resultCode = 0, amount = 150.5) => ({
  Body: {
    stkCallback: {
      MerchantRequestID: MERCHANT,
      CheckoutRequestID: CHECKOUT,
      ResultCode: resultCode,
      ResultDesc: "x",
      ...(resultCode === 0
        ? {
          CallbackMetadata: {
            Item: [
              { Name: "Amount", Value: amount },
              { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
              { Name: "TransactionDate", Value: 20260726120000 },
              { Name: "PhoneNumber", Value: 254700000001 },
            ],
          },
        }
        : {}),
    },
  },
});

const feeRow = (overrides: Row = {}): Row => ({
  id: "pay-real",
  tenant_id: "tenant-a",
  invoice_id: "inv-1",
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
  status: "pending",
  amount: "150.50",
  currency: "KES",
  receipt_number: null,
  // Written by the initiator when Daraja accepted the push.
  metadata: { provider_outcome: "accepted", merchant_request_id: MERCHANT },
  ...overrides,
});
const subRow = (overrides: Row = {}): Row => ({
  id: "sub-real",
  tenant_id: "tenant-a",
  invoice_id: "inv-1",
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
  status: "pending",
  amount: "150.50",
  currency: "KES",
  ...overrides,
});
const aliasLog = (reservationId: string, localReference: string): Row => ({
  provider: MPESA_HANDOFF_ALIAS_PROVIDER,
  event_id: CHECKOUT,
  payload: {
    reservation_id: reservationId,
    tenant_id: "tenant-a",
    invoice_id: "inv-1",
    local_reference: localReference,
    checkout_request_id: CHECKOUT,
  },
});

const answer = (code: string | number = "0") => ({
  ResponseCode: "0",
  MerchantRequestID: MERCHANT,
  CheckoutRequestID: CHECKOUT,
  ResultCode: code,
  ResultDesc: "x",
});

/** Active mpesa gateway rows, one per tenant, encrypted as the backend writes them. */
async function gatewayRows(
  tenants: readonly string[],
  creds: Record<string, unknown> = TENANT_CREDS,
): Promise<Row[]> {
  const encrypted = await encryptGatewaySettingsForTest(creds, GATEWAY_KEY);
  return tenants.map((tenant_id) => ({
    tenant_id,
    gateway: "mpesa",
    settings: { _enc: encrypted },
    is_active: true,
    test_mode: true,
  }));
}

interface Seed {
  payments?: Row[];
  subscription_payments?: Row[];
  payment_gateway_settings?: Row[];
  webhook_logs?: Row[];
}

async function drive(
  seed: Seed,
  options: {
    url?: string;
    vars?: Record<string, string>;
    payload?: unknown;
    /** Replaces globalThis.fetch for the call: the only transport seam. */
    fetcher?: typeof fetch;
    /** Database answer for every canonical settlement call (default settled). */
    settlementOutcome?: "settled" | "quarantined";
  } = {},
) {
  const db = createFakeDb(seed);
  const settlement = createFakeSettlement(
    db.timeline,
    options.settlementOutcome,
  );
  const vars = options.vars ?? DEFAULT_VARS;
  const original = globalThis.fetch;
  if (options.fetcher) globalThis.fetch = options.fetcher;
  try {
    const res = await handleMpesaWebhook(
      new Request(options.url ?? `https://x.test/mpesa-webhook?s=${SECRET}`, {
        method: "POST",
        headers: { "x-forwarded-for": ALLOWED_IP },
        body: JSON.stringify(options.payload ?? body()),
      }),
      (name) => vars[name],
      // NO `verify`: the production verifier fallback runs.
      { supabase: db.client, settlementClient: settlement.client },
    );
    return { res, db, settlement };
  } finally {
    globalThis.fetch = original;
  }
}

const confirmingTransport = () =>
  scriptedDaraja(() => Response.json(answer("0")));

Deno.test("round 23: a completed genuine payment is replayed on ITSELF, never on a planted pending row in another tenant", async () => {
  const planted = feeRow({
    id: "planted-pending",
    tenant_id: "tenant-b",
    metadata: {},
  });
  const run = await drive(
    {
      payments: [planted, feeRow({ status: "completed" })],
      payment_gateway_settings: await gatewayRows(["tenant-a", "tenant-b"]),
    },
    { fetcher: confirmingTransport().fetcher },
  );
  assertEquals(run.res.status, 200);
  assertEquals(
    run.settlement.requests.map((r) => [r.payment_id, r.tenant_id]),
    [["pay-real", "tenant-a"]],
  );
  assertEquals(run.db.writesTo("payments").length, 0);
  assertEquals(run.db.tables.payments[0], planted, "planted row untouched");
});

Deno.test("F1 round 4: a fee replay whose settlement is quarantined answers the documented 200 Review required body", async () => {
  const run = await drive(
    {
      payments: [feeRow({ status: "completed" })],
      payment_gateway_settings: await gatewayRows(["tenant-a"]),
    },
    {
      fetcher: confirmingTransport().fetcher,
      settlementOutcome: "quarantined",
    },
  );
  assertEquals(
    run.settlement.requests.length,
    1,
    "the replay reached settlement",
  );
  assertEquals(run.res.status, 200);
  assertEquals(await run.res.json(), {
    ResultCode: 0,
    ResultDesc: "Review required",
    needs_review: true,
  });
});

Deno.test("round 23: a genuine PENDING fee payment settles even when a completed manual row shares the reference", async () => {
  const manual = feeRow({
    id: "manual-completed",
    status: "completed",
    metadata: {},
  });
  const run = await drive(
    {
      payments: [manual, feeRow()],
      payment_gateway_settings: await gatewayRows(["tenant-a"]),
    },
    { fetcher: confirmingTransport().fetcher },
  );
  assertEquals(run.res.status, 200);
  assertEquals(run.settlement.requests.map((r) => r.payment_id), ["pay-real"]);
  assertEquals(run.db.tables.payments[0], manual, "manual row untouched");
});

Deno.test("round 23: the same-tenant subscription duplicate is never replay-settled in place of the aliased pending reservation", async () => {
  const manual = subRow({ id: "manual-completed", status: "completed" });
  const seed = {
    subscription_payments: [subRow(), manual],
    webhook_logs: [aliasLog("sub-real", "mpesa-reservation:r1")],
  };
  const run = await drive(seed, { fetcher: confirmingTransport().fetcher });
  assertEquals(run.res.status, 200);
  assertEquals(run.settlement.requests.map((r) => r.payment_id), ["sub-real"]);
  assertEquals(run.db.tables.subscription_payments[1], manual);

  // Two PENDING same-tenant rows share the reference: only the aliased one
  // may be looked up and settled (a reference-only lookup would see both).
  const otherPending = subRow({ id: "other-pending", invoice_id: "inv-2" });
  const twoPending = await drive(
    {
      subscription_payments: [otherPending, subRow()],
      webhook_logs: [aliasLog("sub-real", "mpesa-reservation:r1")],
    },
    { fetcher: confirmingTransport().fetcher },
  );
  assertEquals(twoPending.res.status, 200);
  assertEquals(
    twoPending.settlement.requests.map((r) => r.payment_id),
    ["sub-real"],
  );
  assertEquals(twoPending.db.tables.subscription_payments[0], otherPending);

  // Without a server-authored identity nothing may be settled at all.
  const noAlias = await drive(
    { subscription_payments: [subRow(), manual] },
    { fetcher: confirmingTransport().fetcher },
  );
  assertEquals(noAlias.res.status, 403);
  assertEquals(noAlias.settlement.requests.length, 0);
  assertEquals(noAlias.db.writesTo("subscription_payments").length, 0);
});

Deno.test("round 23: a foreign pending match blocks the reference repair BEFORE any write", async () => {
  const identity = {
    reservationId: "reservation",
    tenantId: "tenant-a",
    invoiceId: "inv-1",
    localReference: "mpesa-reservation:r1",
  };
  const url = appendMpesaReservationHint(
    `https://x.test/mpesa-webhook?s=${SECRET}`,
    identity,
  );
  const reservation = subRow({
    id: "reservation",
    payment_reference: identity.localReference,
  });
  for (
    const foreign of [
      { payments: [feeRow({ id: "foreign", tenant_id: "tenant-b" })] },
      {
        subscription_payments: [
          subRow({ id: "foreign", tenant_id: "tenant-b" }),
        ],
      },
    ]
  ) {
    const run = await drive(
      {
        subscription_payments: [
          reservation,
          ...(foreign.subscription_payments ?? []),
        ],
        payments: foreign.payments ?? [],
        payment_gateway_settings: await gatewayRows(["tenant-a", "tenant-b"]),
        webhook_logs: [aliasLog("reservation", identity.localReference)],
      },
      { url, fetcher: confirmingTransport().fetcher },
    );
    assertEquals(run.res.status, 403);
    assertEquals(
      run.db.tables.subscription_payments[0].payment_reference,
      identity.localReference,
      "reservation reference not rewritten",
    );
    assertEquals(run.db.writesTo("subscription_payments").length, 0);
    assertEquals(run.db.writesTo("payments").length, 0);
    assertEquals(run.settlement.requests.length, 0);
  }
});

const WIRING_TENANT = {
  consumer_key: "wiring-tenant-key",
  consumer_secret: "wiring-tenant-secret",
  passkey: "wiring-tenant-passkey",
  business_shortcode: "600888",
};
const wiringVars = (platformKey: string) => ({
  ...DEFAULT_VARS,
  // Unique values: the module token cache must not hide the token call.
  MPESA_CONSUMER_KEY: platformKey,
  MPESA_CONSUMER_SECRET: "wiring-platform-secret",
  MPESA_PASSKEY: "wiring-platform-passkey",
  MPESA_SHORTCODE: "600999",
  MPESA_ENVIRONMENT: "production",
});
const PRODUCTION_QUERY = "https://api.safaricom.co.ke/mpesa/stkpushquery/v1/query";

Deno.test("round 23: a fee row forwards THAT TENANT's credentials, shortcode and host, never the platform env", async () => {
  const daraja = confirmingTransport();
  const run = await drive(
    {
      payments: [feeRow()],
      // test_mode false: the query must go to the production host.
      payment_gateway_settings: (await gatewayRows(["tenant-a"], WIRING_TENANT))
        .map((row) => ({ ...row, test_mode: false })),
    },
    { vars: wiringVars("wiring-platform-key-fee"), fetcher: daraja.fetcher },
  );
  assertEquals(run.res.status, 200);
  assertEquals(run.settlement.requests.map((r) => r.kind), ["fee"]);
  const [token, query] = daraja.calls;
  assertEquals(
    token.url,
    "https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
  );
  assertEquals(
    new Headers(token.init?.headers).get("Authorization"),
    `Basic ${btoa("wiring-tenant-key:wiring-tenant-secret")}`,
  );
  assertEquals(query.url, PRODUCTION_QUERY);
  const sent = JSON.parse(String(query.init?.body));
  assertEquals(sent.BusinessShortCode, "600888");
  assertEquals(sent.CheckoutRequestID, CHECKOUT);
  assertEquals(
    atob(sent.Password),
    `600888wiring-tenant-passkey${sent.Timestamp}`,
    "password is built from the tenant's shortcode and passkey",
  );
  // The platform env appears nowhere in the Daraja exchange.
  const exchange = JSON.stringify(
    daraja.calls.map((c) => [c.url, c.init?.body, c.init?.headers]),
  );
  assert(!exchange.includes(btoa("wiring-platform-key-fee:wiring-platform-secret")));
  assert(!exchange.includes("wiring-platform-passkey"));
  assert(!exchange.includes("600999"));
});

Deno.test("round 23: a subscription row or an unknown reference forwards the platform env, never a tenant row", async () => {
  const sub = confirmingTransport();
  const subRun = await drive(
    {
      subscription_payments: [subRow()],
      payment_gateway_settings: await gatewayRows(["tenant-a"], WIRING_TENANT),
    },
    { vars: wiringVars("wiring-platform-key-sub"), fetcher: sub.fetcher },
  );
  assertEquals(subRun.res.status, 200);
  assertEquals(subRun.settlement.requests.map((r) => r.kind), ["subscription"]);
  const [subToken, subQuery] = sub.calls;
  assertEquals(
    new Headers(subToken.init?.headers).get("Authorization"),
    `Basic ${btoa("wiring-platform-key-sub:wiring-platform-secret")}`,
  );
  assertEquals(subQuery.url, PRODUCTION_QUERY);
  const subSent = JSON.parse(String(subQuery.init?.body));
  assertEquals(subSent.BusinessShortCode, "600999");
  assertEquals(
    atob(subSent.Password),
    `600999wiring-platform-passkey${subSent.Timestamp}`,
  );

  // No stored row at all: the platform env is used and the confirmed success
  // with no target keeps its existing retryable 500.
  const none = confirmingTransport();
  const noneRun = await drive(
    { payment_gateway_settings: await gatewayRows(["tenant-a"], WIRING_TENANT) },
    { vars: wiringVars("wiring-platform-key-none"), fetcher: none.fetcher },
  );
  assertEquals(noneRun.res.status, 500);
  assertEquals(noneRun.settlement.requests.length, 0);
  const [noneToken, noneQuery] = none.calls;
  assertEquals(
    new Headers(noneToken.init?.headers).get("Authorization"),
    `Basic ${btoa("wiring-platform-key-none:wiring-platform-secret")}`,
  );
  assertEquals(
    JSON.parse(String(noneQuery.init?.body)).BusinessShortCode,
    "600999",
  );
});

Deno.test("round 23: with the real verifier, missing credentials or a transport outage is a retryable 503 and credits nothing", async () => {
  // Fee callbacks use the tenant's credentials, so the defect is in the
  // tenant row: an incomplete row (no passkey) and an unreachable Daraja.
  const noKey = await drive(
    {
      payments: [feeRow()],
      payment_gateway_settings: await gatewayRows(["tenant-a"], {
        ...TENANT_CREDS,
        passkey: "",
      }),
    },
    { fetcher: confirmingTransport().fetcher },
  );
  assertEquals(noKey.res.status, 503);
  assertEquals(noKey.settlement.requests.length, 0);

  const outage = await drive(
    {
      payments: [feeRow()],
      payment_gateway_settings: await gatewayRows(["tenant-a"], {
        ...TENANT_CREDS,
        consumer_key: "outage-tenant-key",
      }),
    },
    { fetcher: () => Promise.reject(new TypeError("network down")) },
  );
  assertEquals(outage.res.status, 503);
  assertEquals(outage.settlement.requests.length, 0);
  assertEquals(outage.db.writesTo("payments").length, 0);
});

Deno.test("round 23: an empty, whitespace, null or missing MpesaReceiptNumber Value does not stop a confirmed payment settling", async () => {
  const withReceipt = (item: Record<string, unknown>) => {
    const payload = body();
    const metadata = payload.Body.stkCallback.CallbackMetadata;
    metadata.Item = metadata.Item.map((entry) =>
      entry.Name === "MpesaReceiptNumber" ? item : entry
    );
    return payload;
  };
  for (
    const item of [
      { Name: "MpesaReceiptNumber", Value: "" },
      { Name: "MpesaReceiptNumber", Value: "   " },
      { Name: "MpesaReceiptNumber", Value: null },
      { Name: "MpesaReceiptNumber" },
      { Name: "MpesaReceiptNumber", Value: { nested: true } },
    ]
  ) {
    const run = await drive({
      payments: [feeRow()],
      payment_gateway_settings: await gatewayRows(["tenant-a"]),
    }, {
      payload: withReceipt(item),
      fetcher: confirmingTransport().fetcher,
    });
    assertEquals(run.res.status, 200, JSON.stringify(item));
    assertEquals(run.settlement.requests.length, 1, JSON.stringify(item));
    assertEquals(run.db.tables.payments[0].receipt_number, null);
  }
  // Authoritative money fields keep the strict rule.
  const badAmount = body();
  badAmount.Body.stkCallback.CallbackMetadata.Item[0] = {
    Name: "Amount",
    Value: "",
  };
  const run = await drive({
    payments: [feeRow()],
    payment_gateway_settings: await gatewayRows(["tenant-a"]),
  }, {
    payload: badAmount,
    fetcher: confirmingTransport().fetcher,
  });
  assertEquals(run.res.status, 400);
  assertEquals(run.settlement.requests.length, 0);
});

Deno.test("round 23: a fractional ResultCode in the provider answer is a retryable 503 through the handler, not a permanent 403", async () => {
  const run = await drive({
    payments: [feeRow()],
    payment_gateway_settings: await gatewayRows(["tenant-a"], {
      ...TENANT_CREDS,
      consumer_key: "fractional-tenant-key",
    }),
  }, {
    fetcher: scriptedDaraja(() => Response.json(answer(0.5))).fetcher,
  });
  assertEquals(run.res.status, 503);
  assertEquals(run.settlement.requests.length, 0);
  assertEquals(run.db.writesTo("payments").length, 0);
});

Deno.test("round 23: processCallback settles only inside the bound tenant and the bound row, whatever else shares the reference", async () => {
  const foreign = feeRow({ id: "foreign", tenant_id: "tenant-b" });
  // Another tenant's pending row is never reachable from a tenant-a binding.
  const crossTenant = createFakeDb({ payments: [foreign] });
  const first = createFakeSettlement(crossTenant.timeline);
  await assertRejects(
    () =>
      processCallback(
        crossTenant.client,
        body() as Parameters<typeof processCallback>[1],
        ALLOWED_IP,
        first.client,
        "tenant-a",
      ),
    RetryableMpesaSettlementError,
  );
  assertEquals(first.requests.length, 0);
  assertEquals(crossTenant.writes().length, 0);

  // Two pending rows of ONE tenant share the reference: the bound id decides.
  const sameTenant = createFakeDb({
    payments: [feeRow({ id: "other", invoice_id: "inv-9" }), feeRow()],
  });
  const second = createFakeSettlement(sameTenant.timeline);
  await processCallback(
    sameTenant.client,
    body() as Parameters<typeof processCallback>[1],
    ALLOWED_IP,
    second.client,
    "tenant-a",
    { id: "pay-real", flow: "fee" },
  );
  assertEquals(second.requests.map((r) => r.payment_id), ["pay-real"]);
});
