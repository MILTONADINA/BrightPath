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

const SECRET = "s3cret-value-0123456789-abcdefghij";
const CHECKOUT = "ws_CO_260720261200001234567890";
const TENANT = "tenant-a";
const ALLOWED_IP = "196.201.214.200";
const RECEIPT = "TGP7ABC123";
// The receipt a real M-Pesa fee row carries from initiation: the backend mints
// it with createPaymentWithReceiptRetry("MPE", ...) (financial-receipt-number
// .helper.ts). payments.receipt_number is NOT NULL, so no fixture seeds null.
const FEE_RECEIPT = "MPE-MKX7Q9Z0-4F2A9C1B7D3E";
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
  receipt_number: FEE_RECEIPT,
  metadata: {},
  ...overrides,
});

const refusedCallbackProjection = (row: Row) => ({
  status: row.status,
  payment_method: row.payment_method,
  payment_reference: row.payment_reference,
  receipt_number: row.receipt_number,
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
  options: {
    /** webhook_logs inserts resolve with { error }: the record cannot land. */
    failLogs?: boolean;
    /** The canonical settlement transport fails after binding. */
    failSettlement?: boolean;
    /** The reference-repair write on subscription_payments resolves with { error }. */
    failRepairWrite?: boolean;
    /** Runs once, right after the binding's last read (a racing insert). */
    afterBinding?: (tables: ReturnType<typeof createFakeDb>["tables"]) => void;
    verify?: Parameters<typeof handleMpesaWebhook>[2] extends infer D
      ? D extends { verify?: infer V } ? V : never
      : never;
  } = {},
) {
  const timeline: Timeline = [];
  const db = createFakeDb(seed, timeline);
  let bound = false;
  const base = options.afterBinding
    ? {
      from(table: string) {
        // The binding reads payments then subscription_payments; the first
        // subscription_payments read ends it.
        if (table === "subscription_payments" && !bound) {
          bound = true;
          options.afterBinding?.(db.tables);
        }
        return db.client.from(table);
      },
    }
    : db.client;
  const failingWrite = () => {
    const chain = {
      eq: () => chain,
      select: () => chain,
      then: <T>(resolve: (value: unknown) => T) =>
        Promise.resolve({ data: null, error: { message: "write down" } })
          .then(resolve),
    };
    return chain;
  };
  const repairBase = options.failRepairWrite
    ? {
      from(table: string) {
        const query = base.from(table);
        return table === "subscription_payments"
          ? { ...query, update: failingWrite }
          : query;
      },
    }
    : base;
  const client = options.failLogs
    ? {
      from(table: string) {
        const query = repairBase.from(table);
        return table === "webhook_logs"
          ? {
            ...query,
            insert: () =>
              Promise.resolve({ data: null, error: { message: "logs down" } }),
          }
          : query;
      },
    }
    : repairBase;
  const settlement = createFakeSettlement(timeline);
  const res = await handleMpesaWebhook(
    new Request(url, {
      method: "POST",
      headers: { "x-forwarded-for": ALLOWED_IP },
      body: JSON.stringify(payload),
    }),
    readEnv,
    {
      supabase: client,
      settlementClient: options.failSettlement
        ? {
          settleMobileMoney: () =>
            Promise.resolve({ data: null, error: { message: "rpc down" } }),
        }
        : settlement.client,
      verify: options.verify ?? ((facts) => {
        timeline.push("verify");
        return verifyMpesaCallback(facts, VARS, daraja.fetcher, {
          tokenCache: createTokenCache(),
        });
      }),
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
  assertEquals(run.db.tables.payments[0].receipt_number, FEE_RECEIPT);
  assertOneScopedRecord(run, null, "verification_rejected");
  // R-M2: the refused callback leaves the row exactly as seeded, in the shape
  // the backend reconcile spec starts from
  // (backend/src/finance/payments-write.service.spec.ts, "R-M2: settles ...").
  assertEquals(run.db.tables.payments[0], feeRow());
  assertEquals(refusedCallbackProjection(run.db.tables.payments[0]), {
    status: "pending",
    payment_method: "mpesa",
    payment_reference: CHECKOUT,
    receipt_number: FEE_RECEIPT,
  }, "REFUSED_CALLBACK_ROW_PROJECTION");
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
    assertEquals(run.db.tables.payments[0].receipt_number, FEE_RECEIPT);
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
  assertEquals(run.db.tables.payments[0].receipt_number, FEE_RECEIPT);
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
    assertEquals(run.db.tables.payments[0].receipt_number, FEE_RECEIPT);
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
  const settleAt = run.timeline.indexOf("settle:fee");
  assert(settleAt > verifyAt, "credit after verification");
  // The unauthenticated callback receipt is never written before settlement:
  // the only payments write is the post-claim reference-data write.
  const updates = run.timeline.filter((e) => e.startsWith("update:"));
  assertEquals(updates, ["update:payments"], "one post-settlement write");
  assert(
    run.timeline.lastIndexOf("update:payments") > settleAt,
    "receipt reference is written only after settlement",
  );
  // This fake settlement does not complete the row, so the guarded
  // (status = completed) reference write stores nothing here.
  assertEquals(run.db.tables.payments[0].receipt_number, FEE_RECEIPT);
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

Deno.test("replay of a settled payment with a stored (minted) receipt writes nothing to payments", async () => {
  // payments.receipt_number is NOT NULL: a real settled row always has one,
  // so there is no unset receipt for a replay to "heal" (INV-SEC-036).
  const run = await drive(body(0), confirms(), {
    payments: [feeRow({ status: "completed", receipt_number: "BP-MINTED-1" })],
  });
  assertEquals(run.res.status, 200);
  assertEquals(run.db.writesTo("payments").length, 0);
  assertEquals(run.db.tables.payments[0].receipt_number, "BP-MINTED-1");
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
    assertEquals(run.db.tables.payments[0].receipt_number, FEE_RECEIPT);
    assertEquals(
      run.db.events.filter((e) => e.kind === "select").length,
      0,
      "no payments lookup keyed on the unverified CheckoutRequestID",
    );
    assertOneScopedRecord(run, null, "verification_unavailable");
  }
});

Deno.test("a Daraja 4xx on the query is a retryable operator-visible non-credit, never a permanent 403", async () => {
  const run = await drive(
    body(0),
    scriptedDaraja(() =>
      Response.json({ errorCode: "400.002.02" }, { status: 400 })
    ),
    { payments: [feeRow()] },
  );
  // Our own bad shortcode/passkey/base URL must not drop real payments.
  assertEquals(run.res.status, 503);
  assertEquals((await run.res.json()).ResultCode, 1, "non-ACK: retry");
  assertNoStateChange(run, "4xx");
  assertOneScopedRecord(run, null, "verification_unavailable");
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

Deno.test("a rejected reference repair is a 403 recorded under the aliased reservation's tenant, never a null tenant", async () => {
  const run = await drive(
    body(0, 999),
    confirms(),
    { subscription_payments: [unmappedSub()], webhook_logs: [aliasLog()] },
    HINTED_URL,
  );
  assertEquals(run.res.status, 403);
  assertEquals(run.db.writesTo("subscription_payments").length, 0);
  assertOneScopedRecord(run, TENANT, "local_binding_mismatch");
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

Deno.test("a whitespace-padded MPESA_WEBHOOK_SECRET is trimmed for both the floor and the comparison in the handler", async () => {
  // The backend initiator registers the TRIMMED secret in the callback URL,
  // so the handler must compare against the trimmed env value.
  assertEquals(
    await gateStatus({ MPESA_WEBHOOK_SECRET: `  ${SECRET}\n` }, ALLOWED_IP),
    400,
    "padded env secret, trimmed URL secret: both gates pass",
  );
  // The floor is measured after trimming: 31 characters plus padding is 503.
  assertEquals(
    await gateStatus(
      { MPESA_WEBHOOK_SECRET: `  ${"a".repeat(31)}  ` },
      ALLOWED_IP,
    ),
    503,
    "31 characters padded to 35 is still below the floor",
  );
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
    main.includes("Deno.env.get(ALLOWLIST_SETTING)") &&
      main.includes("Deno.env.get(TRUSTED_HOPS_ENV)"),
    "reads the real settings",
  );
  assert(!/throw|Deno\.exit/.test(main), "report-only: never aborts startup");
});

// --- Round 4: durable records, stored amount, unauthenticated receipt ------

Deno.test("a 403 whose durable record cannot be written answers a retryable 503, never a 403 that stops Safaricom", async () => {
  const rejected = await drive(
    body(0),
    confirms("1032"),
    { payments: [feeRow()] },
    undefined,
    { failLogs: true },
  );
  assertEquals(rejected.res.status, 503);
  assertEquals((await rejected.res.json()).ResultCode, 1, "non-ACK: retry");
  assertNoStateChange(rejected, "unrecorded provider rejection");

  const mismatch = await drive(
    body(0, 999),
    confirms(),
    { payments: [feeRow()] },
    undefined,
    { failLogs: true },
  );
  assertEquals(mismatch.res.status, 503);
  assertEquals((await mismatch.res.json()).ResultCode, 1, "non-ACK: retry");
  assertNoStateChange(mismatch, "unrecorded binding mismatch");
});

Deno.test("a binding mismatch whose record DID land is still a 403 with the stored tenant", async () => {
  const run = await drive(body(0, 999), confirms(), { payments: [feeRow()] });
  assertEquals(run.res.status, 403);
  assertNoStateChange(run, "binding mismatch");
  assertOneScopedRecord(run, TENANT, "local_binding_mismatch");
});

Deno.test("a reference stored by two tenants is a durable tenant-less 403, not a permanent 500; nothing is settled", async () => {
  const run = await drive(body(0), confirms(), {
    payments: [
      feeRow(),
      feeRow({ id: "pay-other-tenant", tenant_id: "tenant-other" }),
    ],
  });
  assertEquals(run.res.status, 403);
  assertNoStateChange(run, "cross-tenant duplicate reference");
  assertOneScopedRecord(run, null, "local_binding_mismatch");
});

Deno.test("a reference present in both payment tables is a durable tenant-less 403; nothing is settled on either row", async () => {
  const run = await drive(body(0), confirms(), {
    payments: [feeRow({ status: "pending" })],
    subscription_payments: [subRow({ amount: "999.00", status: "pending" })],
  });
  assertEquals(run.res.status, 403);
  assertNoStateChange(run, "ambiguous reference");
  assertOneScopedRecord(run, null, "local_binding_mismatch");
});

Deno.test("an error before the provider confirmed the callback stores no body, resolves no tenant and gives no ACK", async () => {
  const run = await drive(
    body(0),
    confirms(),
    { payments: [feeRow()] },
    undefined,
    { verify: () => Promise.reject(new Error("unexpected verifier bug")) },
  );
  assertEquals(run.res.status, 503);
  assertEquals((await run.res.json()).ResultCode, 1, "non-ACK: retry");
  assertNoStateChange(run, "pre-confirmation error");
  assertEquals(
    run.db.events.filter((e) => e.kind === "select").length,
    0,
    "no lookup keyed on the unverified CheckoutRequestID",
  );
  assertOneScopedRecord(run, null, "unverified_error");
});

Deno.test("a tenant-less stored row is a mismatch with no tenant attributed", async () => {
  const run = await drive(body(0), confirms(), {
    payments: [feeRow({ tenant_id: "" })],
  });
  assertEquals(run.res.status, 403);
  assertNoStateChange(run, "tenant-less row");
  assertOneScopedRecord(run, null, "local_binding_mismatch");
});

Deno.test("an error after confirmation keeps the body and the tenant of the STORED row, resolved by no extra lookup", async () => {
  const run = await drive(
    body(0),
    confirms(),
    { payments: [feeRow()] },
    undefined,
    { failSettlement: true },
  );
  assertEquals(run.res.status, 500);
  assertEquals((await run.res.json()).ResultCode, 1, "retryable, not an ACK");
  const logs = run.db.writesTo("webhook_logs");
  assertEquals(logs.length, 1);
  assertEquals(logs[0].values?.tenant_id, TENANT);
  assertEquals(logs[0].values?.status, "error");
  assert(
    JSON.stringify(logs[0].values).includes(RECEIPT),
    "the confirmed body is kept for reconciliation",
  );
  // Selects: binding (2 tables), idempotency (2), processCallback (1 fee).
  // None is a tenant lookup keyed on the callback for the error record.
  const selects = run.db.events.filter((e) => e.kind === "select").length;
  assert(selects <= 7, `unexpected extra lookups: ${selects}`);
});

Deno.test("a CheckoutRequestID longer than 128 characters is a 400 before any verification", async () => {
  const long = body(0);
  long.Body.stkCallback.CheckoutRequestID = "w".repeat(129);
  const run = await drive(long, confirms());
  assertEquals(run.res.status, 400);
  assertEquals(run.timeline.includes("verify"), false);
});

// --- Round 4: behavioural (not source-text) gates ---------------------------

/** Status of a request that carries a body the handler rejects as 400 once the gates pass. */
async function gateStatus(
  vars: Record<string, string | undefined>,
  forwardedFor: string,
  path = `/mpesa-webhook?s=${SECRET}`,
): Promise<number> {
  const res = await handleMpesaWebhook(
    new Request(`https://x.test${path}`, {
      method: "POST",
      headers: { "x-forwarded-for": forwardedFor },
      body: "{",
    }),
    (name) => ({ ...VARS, ...vars })[name],
    {
      supabase: createFakeDb({}).client,
      settlementClient: createFakeSettlement().client,
    },
  );
  return res.status;
}

Deno.test("MPESA_CALLBACK_TRUSTED_HOPS=2 through the handler selects the second-from-right entry", async () => {
  const hops = { MPESA_CALLBACK_TRUSTED_HOPS: "2" };
  // 400 = both gates passed and the (invalid JSON) body was reached.
  assertEquals(
    await gateStatus(hops, `203.0.113.9, ${ALLOWED_IP}, 10.0.0.1`),
    400,
  );
  // The same chain with the default single hop reads 10.0.0.1: denied.
  assertEquals(
    await gateStatus({}, `203.0.113.9, ${ALLOWED_IP}, 10.0.0.1`),
    403,
  );
  // Spoofed left-hand entry never decides: hop 2 here is the attacker's own.
  assertEquals(
    await gateStatus(hops, `${ALLOWED_IP}, 203.0.113.9, 10.0.0.1`),
    403,
  );
});

Deno.test("a hop count outside 1..8 or not an integer answers 503 through the handler", async () => {
  for (const hops of ["0", "9", "-1", "1.5", "two", "08", "1e1"]) {
    assertEquals(
      await gateStatus({ MPESA_CALLBACK_TRUSTED_HOPS: hops }, ALLOWED_IP),
      503,
      `hops=${hops}`,
    );
  }
  for (const hops of ["1", "8"]) {
    // Valid: reaches the body (a single entry is too short for hops=8: 403).
    const status = await gateStatus(
      { MPESA_CALLBACK_TRUSTED_HOPS: hops },
      ALLOWED_IP,
    );
    assertEquals(status, hops === "1" ? 400 : 403, `hops=${hops}`);
  }
});

Deno.test("the allowlist is not authentication: an allowed IP with a wrong secret is 403, a forged allowed-IP callback still needs the re-query", async () => {
  assertEquals(await gateStatus({}, ALLOWED_IP, "/mpesa-webhook?s=wrong"), 403);
  // Allowed IP + right secret + forged callback the provider never confirmed:
  // the re-query contradicts it, so nothing is credited.
  const run = await drive(body(0), confirms("1032"), { payments: [feeRow()] });
  assertEquals(run.res.status, 403);
  assertNoStateChange(run, "allowed IP, forged callback");
});

Deno.test("the secret decision is exactly the injected comparator's answer (no side-channel equality)", async () => {
  const calls: [string, string][] = [];
  const handle = (presented: string, verdict: boolean) =>
    handleMpesaWebhook(
      new Request(`https://x.test/mpesa-webhook?s=${presented}`, {
        method: "POST",
        headers: { "x-forwarded-for": ALLOWED_IP },
        body: "{",
      }),
      readEnv,
      {
        supabase: createFakeDb({}).client,
        settlementClient: createFakeSettlement().client,
        secretEquals: (a, b) => {
          calls.push([a, b]);
          return verdict;
        },
      },
    );
  // Right secret but comparator says no => 403; wrong secret but yes => gate passes.
  assertEquals((await handle(SECRET, false)).status, 403);
  assertEquals((await handle("not-the-secret", true)).status, 400);
  assertEquals(calls, [[SECRET, SECRET], ["not-the-secret", SECRET]]);
});

Deno.test("round 5: a row inserted after the binding read is never settled or replayed under another tenant", async () => {
  // A foreign-tenant COMPLETED row with the same reference appears after the
  // binding: an unscoped idempotency lookup would replay-settle it.
  const run = await drive(
    body(0),
    confirms(),
    { payments: [feeRow()] },
    undefined,
    {
      afterBinding: (tables) => {
        tables.payments.push(
          feeRow({
            id: "pay-foreign",
            tenant_id: "tenant-b",
            status: "completed",
          }),
        );
      },
    },
  );
  assertEquals(run.res.status, 200);
  assert(run.settlement.requests.length > 0, "the bound payment settles");
  for (const request of run.settlement.requests) {
    assertEquals(request.tenant_id, TENANT);
    assertEquals(request.payment_id, "pay-1");
  }
});

Deno.test("round 5: with no stored payment at binding time a later-appearing pending row is never settled", async () => {
  const run = await drive(
    body(0),
    confirms(),
    {},
    undefined,
    {
      afterBinding: (tables) => {
        tables.payments.push(feeRow({ amount: "1.00" }));
      },
    },
  );
  assertEquals(run.res.status, 500, "retryable, never an ACK");
  assertEquals(
    run.settlement.requests.length,
    0,
    "an unbound row is not credited",
  );
});

Deno.test("round 5: a confirmed callback with the wrong amount repairs nothing before the 403", async () => {
  const run = await drive(
    body(0, 999),
    confirms(),
    { subscription_payments: [unmappedSub()], webhook_logs: [aliasLog()] },
    HINTED_URL,
  );
  assertEquals(run.res.status, 403);
  assertEquals(run.db.writesTo("subscription_payments").length, 0);
  assertEquals(
    run.db.tables.subscription_payments[0].payment_reference,
    IDENTITY.localReference,
  );
  assertEquals(run.settlement.requests.length, 0);
});

Deno.test("round 20: an aliased reservation with a NULL currency repairs nothing and is refused (403)", async () => {
  const run = await drive(
    body(0),
    confirms(),
    {
      subscription_payments: [{ ...unmappedSub(), currency: null }],
      webhook_logs: [aliasLog()],
    },
    HINTED_URL,
  );
  assertEquals(run.res.status, 403);
  assertEquals(run.db.writesTo("subscription_payments").length, 0);
  assertEquals(
    run.db.tables.subscription_payments[0].payment_reference,
    IDENTITY.localReference,
  );
  assertEquals(run.settlement.requests.length, 0);
});

Deno.test("round 5: a confirmed callback with the right amount still repairs the aliased reservation", async () => {
  const run = await drive(
    body(0),
    confirms(),
    { subscription_payments: [unmappedSub()], webhook_logs: [aliasLog()] },
    HINTED_URL,
  );
  assertEquals(run.res.status, 200);
  assertEquals(
    run.db.tables.subscription_payments[0].payment_reference,
    CHECKOUT,
  );
});

Deno.test("round 13: a repair-write failure keeps the aliased reservation's tenant on the durable error record", async () => {
  const run = await drive(
    body(1032),
    confirms(1032),
    { subscription_payments: [unmappedSub()], webhook_logs: [aliasLog()] },
    HINTED_URL,
    { failRepairWrite: true },
  );
  assertEquals(run.res.status, 500);
  assertEquals((await run.res.json()).ResultCode, 1, "retryable, not an ACK");
  const logs = run.db.writesTo("webhook_logs");
  assertEquals(logs.length, 1, "exactly one durable record");
  assertEquals(logs[0].values?.status, "error");
  assertEquals(logs[0].values?.tenant_id, TENANT);
});

Deno.test("round 13: a confirmed success with no MpesaReceiptNumber settles on amount + CheckoutRequestID; a forged receipt decides nothing", async () => {
  const noReceipt = body(0);
  const items = noReceipt.Body.stkCallback.CallbackMetadata?.Item ?? [];
  noReceipt.Body.stkCallback.CallbackMetadata = {
    Item: items.filter((item) => item.Name !== "MpesaReceiptNumber"),
  };
  const credited = await drive(noReceipt, confirms(), {
    payments: [feeRow()],
  });
  assertEquals(credited.res.status, 200);
  assertEquals(credited.settlement.requests.length, 1, "credited once");
  assertEquals(credited.db.writesTo("payments").length, 0, "no receipt stored");

  const forgedReceipt = body(0);
  forgedReceipt.Body.stkCallback.CallbackMetadata = {
    Item: (forgedReceipt.Body.stkCallback.CallbackMetadata?.Item ?? []).map((
      item,
    ) => item.Name === "MpesaReceiptNumber" ? { ...item, Value: 12345 } : item),
  };
  const run = await drive(forgedReceipt, confirms(), { payments: [feeRow()] });
  assertEquals(run.res.status, 200);
  assertEquals(
    run.settlement.requests.length,
    1,
    "malformed receipt is ignored",
  );
});

const withItems = (extra: unknown[], code = 0) => {
  const payload = body(code);
  const meta = payload.Body.stkCallback.CallbackMetadata;
  if (meta) meta.Item.push(...extra as typeof meta.Item);
  return payload;
};

Deno.test("round 24: an extra CallbackMetadata item (Balance, with or without a value) never blocks a confirmed success", async () => {
  for (const extra of [{ Name: "Balance" }, { Name: "Balance", Value: 10 }]) {
    const run = await drive(withItems([extra]), confirms("0"), {
      payments: [feeRow()],
    });
    assertEquals(run.res.status, 200, JSON.stringify(extra));
    assertEquals(run.settlement.requests.length, 1, JSON.stringify(extra));
  }
});

Deno.test("round 24: a terminal non-zero ResultCode (1031, 1019, 1025, 1001, unknown) closes the payment, never leaves it pending", async () => {
  for (const code of [1031, 1019, 1025, 1001, 9999]) {
    const run = await drive(body(code), confirms(code), {
      payments: [feeRow()],
    });
    assertEquals(run.res.status, 200, String(code));
    assert(run.db.tables.payments[0].status !== "pending", String(code));
    assertEquals(run.settlement.requests.length, 0, String(code));
  }
});

Deno.test("round 24: a confirmed success for a failed or cancelled row is logged for review, ACKed, and never loops or credits", async () => {
  for (const status of ["failed", "cancelled"]) {
    const run = await drive(body(0), confirms("0"), {
      payments: [feeRow({ status })],
    });
    assertEquals(run.res.status, 200, status);
    assertEquals((await run.res.json()).needs_review, true, status);
    assertEquals(run.db.tables.payments[0].status, status);
    assertEquals(run.settlement.requests.length, 0, status);
    assertEquals(run.db.tables.webhook_logs.length, 1, status);
  }
  const lost = await drive(
    body(0),
    confirms("0"),
    {
      payments: [feeRow({ status: "failed" })],
    },
    undefined,
    { failLogs: true },
  );
  assertEquals(lost.res.status, 500, "no durable record: retry");
});

Deno.test("R-24.5: a confirmed success for a failed or cancelled SUBSCRIPTION row is logged for review, ACKed, and never replayed or credited", async () => {
  for (const status of ["failed", "cancelled"]) {
    const run = await drive(body(0), confirms("0"), {
      subscription_payments: [subRow({ status })],
    });
    assertEquals(run.res.status, 200, status);
    assertEquals((await run.res.json()).needs_review, true, status);
    assertEquals(run.db.tables.subscription_payments[0].status, status);
    assertEquals(run.db.writesTo("subscription_payments").length, 0, status);
    assertEquals(run.settlement.requests.length, 0, status);
    assertEquals(run.db.tables.webhook_logs.length, 1, status);
  }
  const lost = await drive(
    body(0),
    confirms("0"),
    { subscription_payments: [subRow({ status: "failed" })] },
    undefined,
    { failLogs: true },
  );
  assertEquals(lost.res.status, 500, "no durable record: retry");
});

Deno.test("R-24.5: a confirmed redelivery for a refunded/disputed/refund_required row is not intercepted by the failed/cancelled review guard", async () => {
  const runs = [
    ["fee refunded", await drive(body(0), confirms("0"), { payments: [feeRow({ status: "refunded" })] })],
    ["fee disputed", await drive(body(0), confirms("0"), { payments: [feeRow({ status: "disputed" })] })],
    ["sub refund_required", await drive(body(0), confirms("0"), { subscription_payments: [subRow({ status: "refund_required" })] })],
  ] as const;
  for (const [label, run] of runs) {
    assertEquals(run.res.status, 200, label);
    assertEquals((await run.res.json()).ResultDesc, "Already processed", label);
    assertEquals(run.db.tables.webhook_logs.length, 0, label);
    assertEquals(run.settlement.requests.length, 1, label);
  }
});

Deno.test("round 24: the refused-callback row projection pinned here is the one the backend reconcile spec starts from", async () => {
  const spec = await Deno.readTextFile(
    new URL(
      "../../../backend/src/finance/payments-write.service.spec.ts",
      import.meta.url,
    ),
  );
  const start = spec.indexOf("R-M2: settles an M-Pesa payment whose webhook");
  assert(start >= 0, "backend R-M2 reconcile spec was renamed or removed");
  const block = spec.slice(start, start + 2500);
  const projection = refusedCallbackProjection(feeRow());
  assertEquals(projection, {
    status: "pending",
    payment_method: "mpesa",
    payment_reference: CHECKOUT,
    receipt_number: FEE_RECEIPT,
  });
  for (const [key, value] of Object.entries(projection)) {
    if (key === "payment_reference") continue; // backend uses its own checkout id
    const literal = value === null ? "null" : `'${value}'`;
    assert(
      block.includes(`${key}: ${literal}`),
      `backend reconcile spec no longer seeds ${key}: ${literal}`,
    );
  }
});

// L1/L2: the settlement.ts comments must match the code (no behaviour change).
// (The docs/ prose for M2 is outside the edge runner's read grant; see report.)
Deno.test("L1/L2: settlement.ts comments describe the code (no receipt pre-write; missing metadata is answered 500, not ACKed)", async () => {
  const src = await Deno.readTextFile(new URL("./settlement.ts", import.meta.url));
  const header = src.slice(0, src.indexOf("/** Minimal pending-payment shape"));
  assert(!header.includes("pre-write"), "header still describes a receipt pre-write");
  assert(
    header.includes("the receipt is stored only after that claim"),
    "header no longer states the post-claim receipt write",
  );
  assert(!src.includes("still ACKing Daraja"), "settlement comment still says the caller ACKs");
  assert(
    /caller \(index\.ts\)[\s\S]{0,200}answers 500/.test(src),
    "settlement comment does not state the caller answers 500",
  );
});
