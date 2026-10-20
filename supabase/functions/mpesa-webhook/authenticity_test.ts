// Authenticity of Daraja callbacks (INV-SEC-036): the server-side STK Push
// Query re-query is the authentication control, run before ANY state change.
import { handleMpesaWebhook } from "./index.ts";
import {
  matchQueryToCallback,
  MpesaStatusUnavailableError,
  verifyMpesaCallback,
} from "../_shared/mpesa-stk-query.ts";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

const SECRET = "s3cret-value";
const CHECKOUT = "ws_CO_260720261200001234567890";
const VARS: Record<string, string> = {
  MPESA_WEBHOOK_SECRET: SECRET,
  MPESA_CALLBACK_ALLOWED_CIDRS: "196.201.214.200",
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
                { Name: "MpesaReceiptNumber", Value: "TGP7ABC123" },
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

// Records every operation; reads resolve empty, so any write is a state change.
function recorder() {
  const ops: string[] = [];
  const chain = (path: string): unknown =>
    new Proxy(() => undefined, {
      get(_t, prop) {
        if (prop === "then") {
          return (resolve: (v: unknown) => void) =>
            resolve({ data: null, error: null });
        }
        return chain(`${path}.${String(prop)}`);
      },
      apply() {
        ops.push(path);
        return chain(path);
      },
    });
  return { ops, client: chain("db") };
}
const WRITE = /\.(update|insert|upsert|delete|rpc)$/;

function post(payload: unknown) {
  return new Request(`https://x.test/mpesa-webhook?s=${SECRET}`, {
    method: "POST",
    headers: { "x-forwarded-for": "196.201.214.200" },
    body: JSON.stringify(payload),
  });
}

function fakeDaraja(
  answer: unknown,
  opts: { tokenOk?: boolean; queryStatus?: number } = {},
) {
  const calls: string[] = [];
  const fetcher = ((url: string | URL | Request) => {
    const u = String(url);
    calls.push(u);
    if (u.includes("/oauth/")) {
      return Promise.resolve(
        opts.tokenOk === false
          ? new Response("no", { status: 500 })
          : Response.json({ access_token: "tok" }),
      );
    }
    return Promise.resolve(
      Response.json(answer, { status: opts.queryStatus ?? 200 }),
    );
  }) as typeof fetch;
  return { fetcher, calls };
}

const confirmedAnswer = (code: string | number = "0") => ({
  ResponseCode: "0",
  MerchantRequestID: "merchant-1",
  CheckoutRequestID: CHECKOUT,
  ResultCode: code,
  ResultDesc: "x",
});

function run(
  payload: unknown,
  daraja: ReturnType<typeof fakeDaraja>,
  db: ReturnType<typeof recorder>,
  settlementOps: string[] = [],
) {
  const settlement = new Proxy({}, {
    get(_t, prop) {
      return () => {
        settlementOps.push(String(prop));
        return Promise.resolve({ data: null, error: null });
      };
    },
  });
  return handleMpesaWebhook(post(payload), readEnv, {
    supabase: db.client,
    settlementClient: settlement as never,
    verify: (facts) => verifyMpesaCallback(facts, VARS, daraja.fetcher),
  });
}

Deno.test("forged callback the provider contradicts => 403 and no state change", async () => {
  // Attacker claims success; Daraja says the transaction was cancelled.
  const daraja = fakeDaraja(confirmedAnswer("1032"));
  const db = recorder();
  const settle: string[] = [];
  const res = await run(body(0), daraja, db, settle);
  assert(res.status === 403, `forged must 403, got ${res.status}`);
  assert(daraja.calls.some((u) => u.includes("stkpushquery")), "re-query ran");
  assert(db.ops.length === 0, `no DB access at all, got ${db.ops.join(",")}`);
  assert(settle.length === 0, "no settlement call");
});

Deno.test("forged callback for a different checkout/merchant reference => 403, no state change", async () => {
  for (
    const answer of [
      { ...confirmedAnswer(), CheckoutRequestID: "ws_CO_other" },
      { ...confirmedAnswer(), MerchantRequestID: "merchant-other" },
    ]
  ) {
    const db = recorder();
    const settle: string[] = [];
    const res = await run(body(0), fakeDaraja(answer), db, settle);
    assert(
      res.status === 403,
      `reference mismatch must 403, got ${res.status}`,
    );
    assert(db.ops.length === 0 && settle.length === 0, "no state change");
  }
});

Deno.test("amount mismatch against the provider's answer => no credit", async () => {
  const db = recorder();
  const settle: string[] = [];
  const res = await run(
    body(0, 999),
    fakeDaraja({ ...confirmedAnswer(), Amount: 150.5 }),
    db,
    settle,
  );
  assert(res.status === 403, `amount mismatch must 403, got ${res.status}`);
  assert(db.ops.length === 0 && settle.length === 0, "no state change");
  const v = matchQueryToCallback(
    { ...confirmedAnswer(), Amount: 150.5 },
    {
      checkoutRequestId: CHECKOUT,
      merchantRequestId: "merchant-1",
      resultCode: 0,
      amount: "150.50",
    },
  );
  assert(v.kind === "confirmed", "equal amount confirms");
});

Deno.test("re-query outage => retryable 503, never a credit or a silent ACK", async () => {
  const cases = [
    fakeDaraja(confirmedAnswer(), { tokenOk: false }),
    fakeDaraja({ errorCode: "500.001.1001" }, { queryStatus: 500 }),
    fakeDaraja({ ResponseCode: "0" }), // still processing: no ResultCode
    fakeDaraja("not an object"),
  ];
  for (const daraja of cases) {
    const db = recorder();
    const settle: string[] = [];
    const res = await run(body(0), daraja, db, settle);
    assert(res.status === 503, `outage must 503, got ${res.status}`);
    const json = await res.json();
    assert(json.ResultCode === 1, "non-ACK so the provider retries");
    const writes = db.ops.filter((o) => WRITE.test(o));
    assert(
      writes.length === 1 && writes[0] === "db.from.insert",
      `only the durable error row may be written, got ${writes.join(",")}`,
    );
    assert(settle.length === 0, "no settlement call");
  }
  const thrown =
    ((): Promise<Response> => Promise.reject(new Error("net"))) as typeof fetch;
  let caught: unknown;
  try {
    await verifyMpesaCallback(
      {
        checkoutRequestId: CHECKOUT,
        merchantRequestId: "m",
        resultCode: 0,
        amount: null,
      },
      VARS,
      thrown,
    );
  } catch (e) {
    caught = e;
  }
  assert(
    caught instanceof MpesaStatusUnavailableError,
    "network error is unavailable",
  );
  let missing: unknown;
  try {
    await verifyMpesaCallback(
      {
        checkoutRequestId: CHECKOUT,
        merchantRequestId: "m",
        resultCode: 0,
        amount: null,
      },
      { ...VARS, MPESA_PASSKEY: "" },
      thrown,
    );
  } catch (e) {
    missing = e;
  }
  assert(
    missing instanceof MpesaStatusUnavailableError,
    "missing creds is unavailable",
  );
});

Deno.test("confirmed callback proceeds into the existing settlement path", async () => {
  // Cancelled (1032) callback confirmed by Daraja reaches processCallback,
  // finds no local row and logs it: reads then a webhook_logs insert, 200.
  const db = recorder();
  const res = await run(body(1032), fakeDaraja(confirmedAnswer(1032)), db);
  assert(res.status === 200, `confirmed must proceed, got ${res.status}`);
  assert(db.ops.length > 0, "settlement path touched the database");
  // Success confirmed but no local target => existing retryable 500.
  const db2 = recorder();
  const res2 = await run(body(0), fakeDaraja(confirmedAnswer("0")), db2);
  assert(
    res2.status === 500,
    `confirmed success without row retries, got ${res2.status}`,
  );
});

Deno.test("handler source: re-query precedes reference repair and processCallback", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const verify = source.indexOf("Authenticity: server-side re-query");
  const repair = source.indexOf("repairMpesaReferenceForCallback({");
  const process = source.indexOf("await processCallback(");
  assert(verify > 0 && verify < repair && repair < process, "ordering");
});
