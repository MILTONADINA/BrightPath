// Authenticity of Daraja callbacks (INV-SEC-036): the server-side STK Push
// Query re-query is the authentication control, run before ANY state change,
// and the callback is then bound to the STORED local payment. The Daraja
// answers below have the documented production shape: no Amount, receipt or
// phone field.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleMpesaWebhook } from "./index.ts";
import {
  createTokenCache,
  verifyMpesaCallback,
} from "../_shared/mpesa-stk-query.ts";
import {
  appendMpesaReservationHint,
  MPESA_HANDOFF_ALIAS_PROVIDER,
} from "../_shared/mpesa-reference-handoff.ts";
import {
  createFakeDb,
  createFakeSettlement,
  type Row,
  type ScriptedDaraja,
  scriptedDaraja,
  secretComparisonProblems,
  type Timeline,
} from "./test-support.ts";

const SECRET = "s3cret-value";
const CHECKOUT = "ws_CO_260720261200001234567890";
const TENANT = "tenant-a";
const ALLOWED_IP = "196.201.214.200";
const RECEIPT = "TGP7ABC123";
const VARS: Record<string, string> = {
  MPESA_WEBHOOK_SECRET: SECRET,
  MPESA_CALLBACK_ALLOWED_CIDRS: ALLOWED_IP,
  MPESA_CONSUMER_KEY: "k",
  MPESA_CONSUMER_SECRET: "s",
  MPESA_PASSKEY: "p",
  MPESA_SHORTCODE: "174379",
  MPESA_ENVIRONMENT: "sandbox",
};
const readEnv = (name: string) => VARS[name];

function body(resultCode: number, amount = 150.5) {
  return {
    Body: {
      stkCallback: {
        MerchantRequestID: "merchant-1",
        CheckoutRequestID: CHECKOUT,
        ResultCode: resultCode,
        ResultDesc: "x",
        ...(resultCode === 0
          ? {
            CallbackMetadata: {
              Item: [
                { Name: "Amount", Value: amount },
                { Name: "MpesaReceiptNumber", Value: RECEIPT },
                { Name: "TransactionDate", Value: 20260726120000 },
                { Name: "PhoneNumber", Value: 254700000001 },
              ],
            },
          }
          : {}),
      },
    },
  };
}

const feeRow = (overrides: Row = {}): Row => ({
  id: "pay-1",
  tenant_id: TENANT,
  invoice_id: "inv-1",
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
  status: "pending",
  amount: "150.50",
  currency: "KES",
  receipt_number: null,
  metadata: {},
  ...overrides,
});

const subRow = (overrides: Row = {}): Row => ({
  id: "sub-1",
  tenant_id: TENANT,
  invoice_id: "inv-1",
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
  status: "pending",
  amount: "150.50",
  currency: "KES",
  ...overrides,
});

// Documented production shape of the STK Push Query answer: no Amount.
const answer = (code: string | number = "0") => ({
  ResponseCode: "0",
  ResponseDescription: "The service request has been accepted successsfully",
  MerchantRequestID: "merchant-1",
  CheckoutRequestID: CHECKOUT,
  ResultCode: code,
  ResultDesc: "x",
});

const confirms = (code: string | number = "0") =>
  scriptedDaraja(() => Response.json(answer(code)));

interface Seed {
  payments?: Row[];
  subscription_payments?: Row[];
  webhook_logs?: Row[];
}

async function drive(
  payload: unknown,
  daraja: ScriptedDaraja,
  seed: Seed = {},
  url = `https://x.test/mpesa-webhook?s=${SECRET}`,
) {
  const timeline: Timeline = [];
  const db = createFakeDb(seed, timeline);
  const settlement = createFakeSettlement(timeline);
  const res = await handleMpesaWebhook(
    new Request(url, {
      method: "POST",
      headers: { "x-forwarded-for": ALLOWED_IP },
      body: JSON.stringify(payload),
    }),
    readEnv,
    {
      supabase: db.client,
      settlementClient: settlement.client,
      verify: (facts) => {
        timeline.push("verify");
        return verifyMpesaCallback(facts, VARS, daraja.fetcher, {
          tokenCache: createTokenCache(),
        });
      },
    },
  );
  return { res, db, settlement, timeline };
}

type Driven = Awaited<ReturnType<typeof drive>>;

function assertNoStateChange(run: Driven, label: string) {
  assertEquals(
    run.db.writesTo("payments").length +
      run.db.writesTo("subscription_payments").length,
    0,
    `${label}: no payment-table write`,
  );
  assertEquals(run.settlement.requests.length, 0, `${label}: no settlement`);
}

/** Exactly one durable record, free of the unauthenticated callback body. */
function assertOneScopedRecord(
  run: Driven,
  tenantId: string | null,
  outcome: string,
) {
  const logs = run.db.writesTo("webhook_logs");
  assertEquals(logs.length, 1, "exactly one durable record");
  const row = logs[0].values ?? {};
  assertEquals(row.tenant_id, tenantId);
  const text = JSON.stringify(row);
  assert(text.includes(outcome), `record names ${outcome}`);
  assert(!text.includes(RECEIPT), "record never stores the callback receipt");
  assert(!text.includes("CallbackMetadata"), "record never stores the body");
  assert(!text.includes("254700000001"), "record never stores the phone");
}

Deno.test("forged callback the provider contradicts => 403, row untouched, tenant-less record", async () => {
  const run = await drive(body(0), confirms("1032"), {
    payments: [feeRow()],
  });
  assertEquals(run.res.status, 403);
  assertEquals(run.timeline[0], "verify", "verification precedes every DB op");
  assertNoStateChange(run, "contradicted");
  assertEquals(run.db.tables.payments[0].status, "pending");
  assertEquals(run.db.tables.payments[0].receipt_number, null);
  assertOneScopedRecord(run, null, "verification_rejected");
});

Deno.test("forged callback for a different checkout/merchant reference => 403, no state change", async () => {
  for (
    const forged of [
      { ...answer(), CheckoutRequestID: "ws_CO_other" },
      { ...answer(), MerchantRequestID: "merchant-other" },
    ]
  ) {
    const run = await drive(
      body(0),
      scriptedDaraja(() => Response.json(forged)),
      { payments: [feeRow()] },
    );
    assertEquals(run.res.status, 403);
    assertNoStateChange(run, "reference mismatch");
    assertEquals(run.db.tables.payments[0].receipt_number, null);
  }
});

Deno.test("provider confirms but callback amount differs from the STORED fee payment => 403, no receipt, no credit", async () => {
  // The production Daraja answer carries no Amount, so only the stored
  // payment can expose the wrong amount.
  const run = await drive(body(0, 999), confirms(), {
    payments: [feeRow()],
  });
  assertEquals(run.res.status, 403);
  assertNoStateChange(run, "fee amount mismatch");
  assertEquals(run.db.tables.payments[0].status, "pending");
  assertEquals(run.db.tables.payments[0].receipt_number, null);
  assertOneScopedRecord(run, TENANT, "local_binding_mismatch");
});

Deno.test("provider confirms but callback amount differs from the STORED subscription payment => 403, no credit", async () => {
  const run = await drive(body(0, 999), confirms(), {
    subscription_payments: [subRow()],
  });
  assertEquals(run.res.status, 403);
  assertNoStateChange(run, "subscription amount mismatch");
  assertEquals(run.db.tables.subscription_payments[0].status, "pending");
  assertOneScopedRecord(run, TENANT, "local_binding_mismatch");
});

Deno.test("a stored non-KES payment or a stored row without a tenant is never credited", async () => {
  for (
    const row of [
      feeRow({ currency: "USD" }),
      feeRow({ tenant_id: null }),
    ]
  ) {
    const run = await drive(body(0), confirms(), { payments: [row] });
    assertEquals(run.res.status, 403);
    assertNoStateChange(run, "currency/tenant");
    assertEquals(run.db.tables.payments[0].receipt_number, null);
  }
});

Deno.test("confirmed callback matching the stored amount is credited only after verification", async () => {
  const run = await drive(body(0), confirms(), { payments: [feeRow()] });
  assertEquals(run.res.status, 200);
  assertEquals(run.settlement.requests.length, 1);
  const request = run.settlement.requests[0];
  assertEquals(request.kind, "fee");
  assertEquals(request.payment_id, "pay-1");
  assertEquals(request.tenant_id, TENANT);
  assertEquals(request.provider_amount, "150.50");
  // Every write sits behind the provider re-query.
  const verifyAt = run.timeline.indexOf("verify");
  assertEquals(verifyAt, 0);
  const firstWrite = run.timeline.findIndex((e) => e.startsWith("update:"));
  const settleAt = run.timeline.indexOf("settle:fee");
  assert(firstWrite > verifyAt, "receipt write after verification");
  assert(settleAt > firstWrite, "credit after receipt write");
});

Deno.test("replay of a settled payment: a wrong callback amount is rejected, the stored amount re-settles", async () => {
  const wrong = await drive(body(0, 999), confirms(), {
    payments: [feeRow({ status: "completed" })],
  });
  assertEquals(wrong.res.status, 403);
  assertNoStateChange(wrong, "replay mismatch");

  const right = await drive(body(0), confirms(), {
    payments: [feeRow({ status: "completed" })],
  });
  assertEquals(right.res.status, 200);
  assertEquals((await right.res.json()).ResultDesc, "Already processed");
  assertEquals(right.settlement.requests.length, 1);
  assertEquals(right.settlement.requests[0].provider_amount, "150.50");
  assertEquals(right.db.writesTo("payments").length, 0);
  assert(
    right.timeline.indexOf("verify") < right.timeline.indexOf("settle:fee"),
  );
});

Deno.test("re-query outage, config error or unusable answer => retryable 503, row untouched, no unscoped lookup", async () => {
  const cases: ScriptedDaraja[] = [
    scriptedDaraja(
      () => Response.json(answer()),
      () => new Response("no", { status: 500 }),
    ),
    scriptedDaraja(
      () => Response.json(answer()),
      () => new Response("no", { status: 401 }),
    ),
    scriptedDaraja(() =>
      Response.json({ errorCode: "500.001.1001" }, { status: 500 })
    ),
    scriptedDaraja(() => Response.json({ ResponseCode: "0" })), // no ResultCode
    scriptedDaraja(() => Response.json("not an object")),
    scriptedDaraja(() => Response.json(answer(4999))), // still processing
    scriptedDaraja(() => new Response("<html>", { status: 200 })), // not JSON
  ];
  for (const daraja of cases) {
    const run = await drive(body(0), daraja, { payments: [feeRow()] });
    assertEquals(run.res.status, 503);
    assertEquals((await run.res.json()).ResultCode, 1, "non-ACK: retry");
    assertNoStateChange(run, "outage");
    assertEquals(run.db.tables.payments[0].status, "pending");
    assertEquals(run.db.tables.payments[0].receipt_number, null);
    assertEquals(
      run.db.events.filter((e) => e.kind === "select").length,
      0,
      "no payments lookup keyed on the unverified CheckoutRequestID",
    );
    assertOneScopedRecord(run, null, "verification_unavailable");
  }
});

Deno.test("a definitive Daraja 4xx on the query is a rejection (403), not an outage", async () => {
  const run = await drive(
    body(0),
    scriptedDaraja(() =>
      Response.json({ errorCode: "400.002.02" }, { status: 400 })
    ),
    { payments: [feeRow()] },
  );
  assertEquals(run.res.status, 403);
  assertNoStateChange(run, "4xx");
  assertOneScopedRecord(run, null, "verification_rejected");
});

Deno.test("confirmed callbacks with no local row keep the existing settlement semantics", async () => {
  // Cancelled and confirmed, nothing stored: logged and ACKed.
  const cancelled = await drive(body(1032), confirms(1032));
  assertEquals(cancelled.res.status, 200);
  // Success confirmed but no stored target: retryable 500, never an ACK.
  const success = await drive(body(0), confirms("0"));
  assertEquals(success.res.status, 500);
  assertEquals(success.settlement.requests.length, 0);
});

const IDENTITY = {
  reservationId: "sub-1",
  tenantId: TENANT,
  invoiceId: "inv-1",
  localReference: "mpesa-reservation:local-a",
};
const HINTED_URL = appendMpesaReservationHint(
  `https://x.test/mpesa-webhook?s=${SECRET}`,
  IDENTITY,
);
const aliasLog = (): Row => ({
  id: "alias-1",
  provider: MPESA_HANDOFF_ALIAS_PROVIDER,
  event_id: CHECKOUT,
  payload: {
    reservation_id: IDENTITY.reservationId,
    tenant_id: IDENTITY.tenantId,
    invoice_id: IDENTITY.invoiceId,
    local_reference: IDENTITY.localReference,
    checkout_request_id: CHECKOUT,
  },
});
const unmappedSub = () =>
  subRow({ payment_reference: IDENTITY.localReference });

Deno.test("reference repair is a state change: it runs only after verification and only for an aliased reservation", async () => {
  // Unconfirmed: the reference stays unrepaired.
  const forged = await drive(
    body(1032),
    confirms("0"),
    { subscription_payments: [unmappedSub()], webhook_logs: [aliasLog()] },
    HINTED_URL,
  );
  assertEquals(forged.res.status, 403);
  assertEquals(forged.db.writesTo("subscription_payments").length, 0);
  assertEquals(
    forged.db.tables.subscription_payments[0].payment_reference,
    IDENTITY.localReference,
  );

  // Confirmed + durable alias: repaired after the re-query.
  const ok = await drive(
    body(1032),
    confirms(1032),
    { subscription_payments: [unmappedSub()], webhook_logs: [aliasLog()] },
    HINTED_URL,
  );
  assertEquals(ok.res.status, 200);
  assertEquals(
    ok.db.tables.subscription_payments[0].payment_reference,
    CHECKOUT,
  );
  assert(
    ok.timeline.indexOf("verify") <
      ok.timeline.indexOf("update:subscription_payments"),
  );
});

Deno.test("a callback-URL hint with no durable alias cannot repair a reservation", async () => {
  const run = await drive(
    body(1032),
    confirms(1032),
    { subscription_payments: [unmappedSub()] },
    HINTED_URL,
  );
  assertEquals(run.res.status, 500, "retryable until the alias exists");
  assertEquals((await run.res.json()).ResultCode, 1);
  assertEquals(run.db.writesTo("subscription_payments").length, 0);
  assertEquals(
    run.db.tables.subscription_payments[0].payment_reference,
    IDENTITY.localReference,
  );
});

Deno.test("the secret gate is the single constant-time decision and runs before everything else", async () => {
  const seen: [string, string][] = [];
  let verifierCalls = 0;
  const deny = await handleMpesaWebhook(
    new Request(`https://x.test/mpesa-webhook?s=${SECRET}`, {
      method: "POST",
      headers: { "x-forwarded-for": ALLOWED_IP },
      body: JSON.stringify(body(0)),
    }),
    readEnv,
    {
      secretEquals: (presented, expected) => {
        seen.push([presented, expected]);
        return false;
      },
      verify: () => {
        verifierCalls += 1;
        return Promise.resolve({ kind: "confirmed" });
      },
    },
  );
  assertEquals(deny.status, 403, "comparator verdict decides");
  assertEquals(seen, [[SECRET, SECRET]]);
  assertEquals(verifierCalls, 0);

  const allow = await handleMpesaWebhook(
    new Request("https://x.test/mpesa-webhook?s=wrong", {
      method: "GET",
      headers: { "x-forwarded-for": ALLOWED_IP },
    }),
    readEnv,
    { secretEquals: () => true },
  );
  assertEquals(allow.status, 405, "a true verdict passes the gate");
});

Deno.test("handler source: the secret is compared with timingSafeEqual, never == / ===", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(secretComparisonProblems(source), []);
});

Deno.test("an empty ?s= does not suppress the path-secret fallback", async () => {
  for (
    const url of [
      `https://x.test/mpesa-webhook/${SECRET}?s=`,
      `https://x.test/mpesa-webhook?s=&secret=${SECRET}`,
    ]
  ) {
    const res = await handleMpesaWebhook(
      new Request(url, {
        method: "GET",
        headers: { "x-forwarded-for": ALLOWED_IP },
      }),
      readEnv,
    );
    assertEquals(res.status, 405, `${url} must pass the secret gate`);
  }
});

Deno.test("missing platform configuration fails closed with a retryable 503 instead of building a client on nothing", async () => {
  const res = await handleMpesaWebhook(
    new Request(`https://x.test/mpesa-webhook?s=${SECRET}`, {
      method: "POST",
      headers: { "x-forwarded-for": ALLOWED_IP },
      body: JSON.stringify(body(0)),
    }),
    readEnv,
  );
  assertEquals(res.status, 503);
  assertEquals((await res.json()).ResultCode, 1);
});

Deno.test("startup validation is report-only and wired into the entrypoint before serve()", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const start = source.indexOf("if (import.meta.main) {");
  const main = source.slice(start, source.indexOf("\n}\n", start));
  const reportAt = main.indexOf("startupReport(");
  const logAt = main.indexOf("console.error(startupProblem)");
  const serveAt = main.indexOf("serve(");
  assert(reportAt > 0 && logAt > reportAt && serveAt > logAt, "wiring order");
  assert(
    main.includes("Deno.env.get(ALLOWLIST_ENV)") &&
      main.includes("Deno.env.get(TRUSTED_HOPS_ENV)"),
    "reads the real settings",
  );
  assert(!/throw|Deno\.exit/.test(main), "report-only: never aborts startup");
});
