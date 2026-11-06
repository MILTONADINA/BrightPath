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
  type Row,
  scriptedDaraja,
} from "./test-support.ts";

const SECRET = "s3cret-value-0123456789-abcdefghij";
const CHECKOUT = "ws_CO_260720261200001234567890";
const MERCHANT = "merchant-1";
const ALLOWED_IP = "196.201.214.200";
const DEFAULT_VARS: Record<string, string> = {
  MPESA_WEBHOOK_SECRET: SECRET,
  MPESA_CALLBACK_ALLOWED_CIDRS: ALLOWED_IP,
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

interface Seed {
  payments?: Row[];
  subscription_payments?: Row[];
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
  } = {},
) {
  const db = createFakeDb(seed);
  const settlement = createFakeSettlement(db.timeline);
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
    { payments: [planted, feeRow({ status: "completed" })] },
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

Deno.test("round 23: a genuine PENDING fee payment settles even when a completed manual row shares the reference", async () => {
  const manual = feeRow({
    id: "manual-completed",
    status: "completed",
    metadata: {},
  });
  const run = await drive(
    { payments: [manual, feeRow()] },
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

Deno.test("round 23: production wiring forwards the platform credentials to the Daraja query (verifier not injected)", async () => {
  const vars = {
    ...DEFAULT_VARS,
    // Unique values: the module token cache must not hide the token call.
    MPESA_CONSUMER_KEY: "wiring-key",
    MPESA_CONSUMER_SECRET: "wiring-secret",
    MPESA_SHORTCODE: "600999",
    MPESA_ENVIRONMENT: "production",
  };
  const daraja = confirmingTransport();
  const run = await drive({ payments: [feeRow()] }, {
    vars,
    fetcher: daraja.fetcher,
  });
  assertEquals(run.res.status, 200);
  assertEquals(run.settlement.requests.length, 1);
  const [token, query] = daraja.calls;
  assertEquals(
    token.url,
    "https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
  );
  assertEquals(
    new Headers(token.init?.headers).get("Authorization"),
    `Basic ${btoa("wiring-key:wiring-secret")}`,
  );
  assertEquals(
    query.url,
    "https://api.safaricom.co.ke/mpesa/stkpushquery/v1/query",
  );
  const sent = JSON.parse(String(query.init?.body));
  assertEquals(sent.BusinessShortCode, "600999");
  assertEquals(sent.CheckoutRequestID, CHECKOUT);
});

Deno.test("round 23: with the real verifier, missing credentials or a transport outage is a retryable 503 and credits nothing", async () => {
  const noKey = await drive({ payments: [feeRow()] }, {
    vars: { ...DEFAULT_VARS, MPESA_PASSKEY: "" },
    fetcher: confirmingTransport().fetcher,
  });
  assertEquals(noKey.res.status, 503);
  assertEquals(noKey.settlement.requests.length, 0);

  const outage = await drive({ payments: [feeRow()] }, {
    vars: { ...DEFAULT_VARS, MPESA_CONSUMER_KEY: "outage-key" },
    fetcher: () => Promise.reject(new TypeError("network down")),
  });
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
    const run = await drive({ payments: [feeRow()] }, {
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
  const run = await drive({ payments: [feeRow()] }, {
    payload: badAmount,
    fetcher: confirmingTransport().fetcher,
  });
  assertEquals(run.res.status, 400);
  assertEquals(run.settlement.requests.length, 0);
});

Deno.test("round 23: a fractional ResultCode in the provider answer is a retryable 503 through the handler, not a permanent 403", async () => {
  const run = await drive({ payments: [feeRow()] }, {
    vars: { ...DEFAULT_VARS, MPESA_CONSUMER_KEY: "fractional-key" },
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
