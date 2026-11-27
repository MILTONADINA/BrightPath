// The webhook re-queries Daraja with the credentials of the merchant that
// initiated the checkout (INV-SEC-036). These tests run the REAL handler and
// the REAL verifier and intercept only the outbound Daraja transport, so they
// observe which shortcode, key, passkey and host were actually used.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleMpesaWebhook } from "./index.ts";
import { createTokenCache } from "../_shared/mpesa-stk-query.ts";
import {
  createFakeDb,
  createFakeSettlement,
  encryptGatewaySettingsForTest,
  type Row,
  type ScriptedDaraja,
  scriptedDaraja,
  type Timeline,
} from "./test-support.ts";

const SECRET = "s3cret-value-0123456789-abcdefghij";
const ALLOWED_IP = "196.201.214.200";
const CHECKOUT = "ws_CO_260720261200001234567890";
const KEY = "tenant-mpesa-test-key-32-characters-long";
const TENANT_A = "11111111-1111-1111-1111-111111111111";
const TENANT_B = "22222222-2222-2222-2222-222222222222";
const SANDBOX = "https://sandbox.safaricom.co.ke";
const PRODUCTION = "https://api.safaricom.co.ke";
const PLATFORM = {
  MPESA_CONSUMER_KEY: "platform-key",
  MPESA_CONSUMER_SECRET: "platform-secret",
  MPESA_PASSKEY: "platform-passkey",
  MPESA_SHORTCODE: "174379",
  MPESA_ENVIRONMENT: "sandbox",
};
const CREDS_A = {
  consumer_key: "tenant-a-key",
  consumer_secret: "tenant-a-secret",
  passkey: "tenant-a-passkey",
  business_shortcode: "600100",
};
const CREDS_B = {
  consumer_key: "tenant-b-key",
  consumer_secret: "tenant-b-secret",
  passkey: "tenant-b-passkey",
  business_shortcode: "600200",
};
const BASE_ENV: Record<string, string | undefined> = {
  MPESA_WEBHOOK_SECRET: SECRET,
  MPESA_CALLBACK_ALLOWED_CIDRS: ALLOWED_IP,
  ENCRYPTION_KEY: KEY,
  ...PLATFORM,
};

const callback = {
  Body: {
    stkCallback: {
      MerchantRequestID: "merchant-1",
      CheckoutRequestID: CHECKOUT,
      ResultCode: 0,
      ResultDesc: "The service request is processed successfully.",
      CallbackMetadata: {
        Item: [
          { Name: "Amount", Value: 150.5 },
          { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
          { Name: "TransactionDate", Value: 20260726120000 },
          { Name: "PhoneNumber", Value: 254700000001 },
        ],
      },
    },
  },
};

// Documented production shape of the STK Push Query answer.
const confirmingDaraja = (): ScriptedDaraja =>
  scriptedDaraja(() =>
    Response.json({
      ResponseCode: "0",
      MerchantRequestID: "merchant-1",
      CheckoutRequestID: CHECKOUT,
      ResultCode: "0",
      ResultDesc: "The service request is processed successfully.",
    })
  );

const feeRow = (tenant: string): Row => ({
  id: "pay-1",
  tenant_id: tenant,
  invoice_id: "inv-1",
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
  status: "pending",
  amount: "150.50",
  currency: "KES",
  receipt_number: null,
  metadata: {},
});

const subRow: Row = {
  id: "sub-1",
  tenant_id: TENANT_A,
  invoice_id: "inv-1",
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
  status: "pending",
  amount: "150.50",
  currency: "KES",
};

async function gatewayRow(
  tenant: string,
  creds: Record<string, unknown> | null,
  extra: Row = {},
  encryptionKey = KEY,
): Promise<Row> {
  return {
    tenant_id: tenant,
    gateway: "mpesa",
    settings: creds
      ? { _enc: await encryptGatewaySettingsForTest(creds, encryptionKey) }
      : {},
    is_active: true,
    test_mode: true,
    ...extra,
  };
}

interface Seed {
  payments?: Row[];
  subscription_payments?: Row[];
  payment_gateway_settings?: Row[];
  webhook_logs?: Row[];
}

async function drive(
  seed: Seed,
  daraja: ScriptedDaraja,
  options: {
    env?: Record<string, string | undefined>;
    failReads?: readonly string[];
  } = {},
) {
  const timeline: Timeline = [];
  const db = createFakeDb(seed, timeline, { failReads: options.failReads });
  const settlement = createFakeSettlement(timeline);
  const vars = { ...BASE_ENV, ...options.env };
  const res = await handleMpesaWebhook(
    new Request(`https://x.test/mpesa-webhook?s=${SECRET}`, {
      method: "POST",
      headers: { "x-forwarded-for": ALLOWED_IP },
      body: JSON.stringify(callback),
    }),
    (name: string) => vars[name],
    {
      supabase: db.client,
      settlementClient: settlement.client,
      queryFetcher: daraja.fetcher,
      queryTokenCache: createTokenCache(),
    },
  );
  return { res, db, settlement, daraja };
}

function headerOf(init: RequestInit | undefined, name: string): string {
  return String((init?.headers as Record<string, string>)[name]);
}

const basic = (key: string, secret: string) =>
  `Basic ${btoa(`${key}:${secret}`)}`;

function tokenCall(daraja: ScriptedDaraja) {
  const call = daraja.calls.find((c) => c.url.includes("/oauth/"));
  assert(call, "the OAuth token request was made");
  return call;
}

function queryCall(daraja: ScriptedDaraja) {
  const call = daraja.calls.find((c) => !c.url.includes("/oauth/"));
  assert(call, "the STK status query was made");
  return call;
}

/** Proves the query carried this shortcode and passkey, not another merchant's. */
function assertQueriedAs(
  daraja: ScriptedDaraja,
  shortcode: string,
  passkey: string,
) {
  const body = JSON.parse(String(queryCall(daraja).init?.body));
  assertEquals(body.BusinessShortCode, shortcode);
  assertEquals(body.CheckoutRequestID, CHECKOUT);
  assertEquals(
    atob(body.Password),
    `${shortcode}${passkey}${body.Timestamp}`,
    "password is built from the initiating merchant's shortcode and passkey",
  );
}

function assertNoCredit(run: Awaited<ReturnType<typeof drive>>) {
  assertEquals(run.settlement.requests.length, 0, "nothing credited");
  assertEquals(
    run.db.writesTo("payments").length +
      run.db.writesTo("subscription_payments").length,
    0,
    "no payment-table write",
  );
}

Deno.test("a fee callback is verified with the initiating tenant's sandbox credentials, shortcode and passkey", async () => {
  const daraja = confirmingDaraja();
  const run = await drive(
    {
      payments: [feeRow(TENANT_A)],
      payment_gateway_settings: [
        await gatewayRow(TENANT_A, CREDS_A),
        await gatewayRow(TENANT_B, CREDS_B),
      ],
    },
    daraja,
  );
  assertEquals(run.res.status, 200);
  assertEquals(run.settlement.requests.map((r) => r.kind), ["fee"]);
  assertEquals(run.settlement.requests[0].tenant_id, TENANT_A);
  const token = tokenCall(daraja);
  assert(token.url.startsWith(`${SANDBOX}/oauth/v1/generate`), "sandbox host");
  assertEquals(
    headerOf(token.init, "Authorization"),
    basic(CREDS_A.consumer_key, CREDS_A.consumer_secret),
  );
  assertQueriedAs(daraja, "600100", "tenant-a-passkey");
  assert(
    queryCall(daraja).url.startsWith(SANDBOX),
    "query uses the sandbox host",
  );
});

Deno.test("test_mode false sends the fee query to the production host with the tenant's credentials", async () => {
  const daraja = confirmingDaraja();
  const run = await drive(
    {
      payments: [feeRow(TENANT_A)],
      payment_gateway_settings: [
        await gatewayRow(TENANT_A, CREDS_A, { test_mode: false }),
      ],
    },
    daraja,
  );
  assertEquals(run.res.status, 200);
  assert(tokenCall(daraja).url.startsWith(`${PRODUCTION}/oauth/`));
  assert(queryCall(daraja).url.startsWith(PRODUCTION));
  assertEquals(
    headerOf(tokenCall(daraja).init, "Authorization"),
    basic(CREDS_A.consumer_key, CREDS_A.consumer_secret),
  );
  assertQueriedAs(daraja, "600100", "tenant-a-passkey");
});

Deno.test("a subscription callback is still verified with the platform env", async () => {
  const daraja = confirmingDaraja();
  const run = await drive(
    {
      subscription_payments: [subRow],
      payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
    },
    daraja,
  );
  assertEquals(run.res.status, 200);
  assertEquals(run.settlement.requests.map((r) => r.kind), ["subscription"]);
  assertEquals(
    headerOf(tokenCall(daraja).init, "Authorization"),
    basic(PLATFORM.MPESA_CONSUMER_KEY, PLATFORM.MPESA_CONSUMER_SECRET),
  );
  assertQueriedAs(daraja, "174379", "platform-passkey");
});

Deno.test("an unknown CheckoutRequestID is verified with the platform env, unchanged", async () => {
  const daraja = confirmingDaraja();
  const run = await drive(
    { payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)] },
    daraja,
  );
  // A confirmed success with no stored target is a retryable 500 (existing rule).
  assertEquals(run.res.status, 500);
  assertEquals(run.settlement.requests.length, 0);
  assertEquals(
    headerOf(tokenCall(daraja).init, "Authorization"),
    basic(PLATFORM.MPESA_CONSUMER_KEY, PLATFORM.MPESA_CONSUMER_SECRET),
  );
  assertQueriedAs(daraja, "174379", "platform-passkey");
});

Deno.test("a fee tenant without a usable M-Pesa row is a retryable 503 with nothing credited and no Daraja call", async () => {
  const cases: Array<
    { label: string; seed: Seed; env?: Record<string, string | undefined> }
  > = [
    {
      label: "no gateway row",
      seed: { payments: [feeRow(TENANT_A)] },
    },
    {
      label: "inactive row",
      seed: {
        payments: [feeRow(TENANT_A)],
        payment_gateway_settings: [
          await gatewayRow(TENANT_A, CREDS_A, { is_active: false }),
        ],
      },
    },
    {
      label: "missing ENCRYPTION_KEY",
      seed: {
        payments: [feeRow(TENANT_A)],
        payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
      },
      env: { ENCRYPTION_KEY: undefined },
    },
    {
      label: "undecryptable settings",
      seed: {
        payments: [feeRow(TENANT_A)],
        payment_gateway_settings: [
          await gatewayRow(
            TENANT_A,
            CREDS_A,
            {},
            "another-key-of-at-least-32-characters-long",
          ),
        ],
      },
    },
  ];
  for (const testCase of cases) {
    const daraja = confirmingDaraja();
    const run = await drive(testCase.seed, daraja, { env: testCase.env });
    assertEquals(run.res.status, 503, testCase.label);
    assertEquals((await run.res.json()).ResultCode, 1, testCase.label);
    assertNoCredit(run);
    assertEquals(daraja.calls.length, 0, `${testCase.label}: no Daraja call`);
    const logs = run.db.writesTo("webhook_logs");
    assertEquals(logs.length, 1, `${testCase.label}: one durable record`);
    assertEquals(
      logs[0].values?.tenant_id,
      null,
      `${testCase.label}: null tenant`,
    );
    const text = JSON.stringify(logs[0].values);
    assert(
      !text.includes("tenant-a-"),
      `${testCase.label}: no credential in log`,
    );
    assert(!text.includes(TENANT_A), `${testCase.label}: no tenant id in log`);
  }
});

Deno.test("tenant A's checkout never uses tenant B's credentials", async () => {
  // A has no row; B's is active. A's reference must not reach B's account.
  const onlyB = confirmingDaraja();
  const runB = await drive(
    {
      payments: [feeRow(TENANT_A)],
      payment_gateway_settings: [await gatewayRow(TENANT_B, CREDS_B)],
    },
    onlyB,
  );
  assertEquals(runB.res.status, 503);
  assertEquals(onlyB.calls.length, 0);
  assertNoCredit(runB);

  // The same reference stored for A and B is ambiguous: refused, never resolved.
  const both = confirmingDaraja();
  const runBoth = await drive(
    {
      payments: [feeRow(TENANT_A), { ...feeRow(TENANT_B), id: "pay-2" }],
      payment_gateway_settings: [
        await gatewayRow(TENANT_A, CREDS_A),
        await gatewayRow(TENANT_B, CREDS_B),
      ],
    },
    both,
  );
  assertEquals(runBoth.res.status, 503);
  assertEquals(both.calls.length, 0);
  assertNoCredit(runBoth);
});

Deno.test("a reference held by both payment tables with no stored fee identity is verified with the platform env and ends as a no-credit mismatch", async () => {
  // The fee row carries no server-written initiation identity, so it cannot be
  // the genuine payment (round 23): its tenant's credentials are never used.
  // The binding then refuses the ambiguous reference (403, durable record).
  const daraja = confirmingDaraja();
  const run = await drive(
    {
      payments: [feeRow(TENANT_A)],
      subscription_payments: [subRow],
      payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
    },
    daraja,
  );
  assertEquals(run.res.status, 403);
  assertEquals(
    headerOf(tokenCall(daraja).init, "Authorization"),
    basic(PLATFORM.MPESA_CONSUMER_KEY, PLATFORM.MPESA_CONSUMER_SECRET),
  );
  assertQueriedAs(daraja, "174379", "platform-passkey");
  assertNoCredit(run);
});

Deno.test("a failed read while choosing credentials is a retryable 503, nothing credited, no Daraja call", async () => {
  const seed: Seed = {
    payments: [feeRow(TENANT_A)],
    payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
  };
  for (
    const table of [
      "payments",
      "subscription_payments",
      "payment_gateway_settings",
    ]
  ) {
    const daraja = confirmingDaraja();
    const run = await drive(seed, daraja, { failReads: [table] });
    assertEquals(run.res.status, 503, table);
    assertEquals((await run.res.json()).ResultCode, 1, table);
    assertEquals(daraja.calls.length, 0, `${table}: no Daraja call`);
    assertNoCredit(run);
  }
});
