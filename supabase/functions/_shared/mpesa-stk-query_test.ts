// Branch coverage for the Daraja STK Push Query client (INV-SEC-036).
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  createTokenCache,
  darajaTimestamp,
  matchQueryToCallback,
  MpesaQueryConfigError,
  MpesaStatusUnavailableError,
  queryDarajaStkStatus,
  STILL_PROCESSING_RESULT_CODE,
  verifyMpesaCallback,
} from "./mpesa-stk-query.ts";
import { scriptedDaraja } from "../mpesa-webhook/test-support.ts";

const CHECKOUT = "ws_CO_1";
const ENV = {
  MPESA_CONSUMER_KEY: "k",
  MPESA_CONSUMER_SECRET: "s",
  MPESA_PASSKEY: "p",
  MPESA_SHORTCODE: "174379",
  MPESA_ENVIRONMENT: "sandbox",
};
const FACTS = {
  checkoutRequestId: CHECKOUT,
  merchantRequestId: "m-1",
  resultCode: 0,
  amount: "150.50",
};
const ok = (code: string | number = "0") =>
  Response.json({
    MerchantRequestID: "m-1",
    CheckoutRequestID: CHECKOUT,
    ResultCode: code,
  });

Deno.test("the documented answer has no Amount, so a wrong callback amount is NOT caught here (the stored-payment binding owns it)", () => {
  const verdict = matchQueryToCallback(
    { MerchantRequestID: "m-1", CheckoutRequestID: CHECKOUT, ResultCode: "0" },
    { ...FACTS, amount: "999.00" },
  );
  assertEquals(verdict.kind, "confirmed");
  const explicit = matchQueryToCallback(
    {
      MerchantRequestID: "m-1",
      CheckoutRequestID: CHECKOUT,
      ResultCode: 0,
      Amount: 150.5,
    },
    { ...FACTS, amount: "999.00" },
  );
  assertEquals(
    explicit.kind,
    "mismatch",
    "an Amount, if returned, is compared",
  );
  const equal = matchQueryToCallback(
    {
      MerchantRequestID: "m-1",
      CheckoutRequestID: CHECKOUT,
      ResultCode: 0,
      Amount: 150.5,
    },
    FACTS,
  );
  assertEquals(equal.kind, "confirmed", "an equal returned Amount confirms");
});

Deno.test("still-processing ResultCode 4999 is retryable, never a permanent mismatch", () => {
  for (const code of [STILL_PROCESSING_RESULT_CODE, "4999"]) {
    let caught: unknown;
    try {
      matchQueryToCallback(
        { CheckoutRequestID: CHECKOUT, ResultCode: code },
        { ...FACTS, resultCode: 1032 },
      );
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof MpesaStatusUnavailableError, `${code} retryable`);
  }
});

Deno.test("non-JSON token body, non-JSON query body and a missing access_token are unavailable", async () => {
  const cases = [
    scriptedDaraja(ok, () => new Response("<html>", { status: 200 })),
    scriptedDaraja(ok, () => Response.json({ expires_in: "3599" })),
    scriptedDaraja(() => new Response("<html>", { status: 200 })),
  ];
  for (const daraja of cases) {
    await assertRejects(
      () =>
        verifyMpesaCallback(FACTS, ENV, daraja.fetcher, {
          tokenCache: createTokenCache(),
        }),
      MpesaStatusUnavailableError,
    );
  }
});

Deno.test("query HTTP: no non-2xx answer is a verdict; other 4xx and 401/403 are operator config errors, 408/429/5xx plain outages", async () => {
  const run = (status: number) =>
    verifyMpesaCallback(
      FACTS,
      ENV,
      scriptedDaraja(() => new Response("{}", { status })).fetcher,
      { tokenCache: createTokenCache() },
    );
  // A 4xx may be OUR bad shortcode, passkey or base URL: never a permanent
  // "not confirmed", always a retryable non-credit that names the operator.
  for (const status of [400, 404, 422, 401, 403]) {
    await assertRejects(
      () => run(status),
      MpesaQueryConfigError,
      undefined,
      `HTTP ${status}`,
    );
  }
  for (const status of [408, 429, 500, 503]) {
    const error = await assertRejects(
      () => run(status),
      MpesaStatusUnavailableError,
    );
    assertEquals(error instanceof MpesaQueryConfigError, false, `${status}`);
  }
});

Deno.test("token 401/403 and incomplete credentials are config errors; other token failures are outages", async () => {
  for (const status of [401, 403]) {
    await assertRejects(
      () =>
        verifyMpesaCallback(
          FACTS,
          ENV,
          scriptedDaraja(ok, () => new Response("no", { status })).fetcher,
          { tokenCache: createTokenCache() },
        ),
      MpesaQueryConfigError,
    );
  }
  await assertRejects(
    () =>
      verifyMpesaCallback(FACTS, { ...ENV, MPESA_PASSKEY: " " }, fetch, {
        tokenCache: createTokenCache(),
      }),
    MpesaQueryConfigError,
  );
  let caught: unknown;
  try {
    await verifyMpesaCallback(
      FACTS,
      ENV,
      scriptedDaraja(ok, () => new Response("no", { status: 500 })).fetcher,
      { tokenCache: createTokenCache() },
    );
  } catch (e) {
    caught = e;
  }
  assert(caught instanceof MpesaStatusUnavailableError);
  assert(!(caught instanceof MpesaQueryConfigError), "500 is not config");
});

Deno.test("base URL: production selects api.safaricom.co.ke, anything else the sandbox", async () => {
  for (
    const [environment, host] of [
      ["production", "https://api.safaricom.co.ke"],
      ["sandbox", "https://sandbox.safaricom.co.ke"],
    ] as const
  ) {
    const daraja = scriptedDaraja(ok);
    await verifyMpesaCallback(
      FACTS,
      { ...ENV, MPESA_ENVIRONMENT: environment },
      daraja.fetcher,
      { tokenCache: createTokenCache() },
    );
    assertEquals(daraja.calls.length, 2);
    for (const call of daraja.calls) {
      assert(call.url.startsWith(host), `${call.url} on ${host}`);
    }
  }
});

Deno.test("Daraja timestamp is Nairobi time (UTC+3), including across midnight", async () => {
  assertEquals(
    darajaTimestamp(new Date("2026-07-26T12:00:00Z")),
    "20260726150000",
  );
  assertEquals(
    darajaTimestamp(new Date("2026-12-31T21:30:15Z")),
    "20270101003015",
  );
  const daraja = scriptedDaraja(ok);
  const at = Date.parse("2026-07-26T21:30:15Z");
  await queryDarajaStkStatus(CHECKOUT, ENV, daraja.fetcher, {
    now: () => at,
    tokenCache: createTokenCache(() => at),
  });
  const query = daraja.calls.find((c) => c.url.includes("stkpushquery"));
  const sent = JSON.parse(String(query?.init?.body));
  assertEquals(sent.Timestamp, "20260727003015");
  assertEquals(sent.Password, btoa(`174379p20260727003015`));
  assertEquals(sent.CheckoutRequestID, CHECKOUT);
});

Deno.test("token cache: one OAuth call serves several queries until it expires; a 401 evicts it", async () => {
  let clock = 1_000_000;
  const cache = createTokenCache(() => clock);
  const daraja = scriptedDaraja(ok);
  const options = { now: () => clock, tokenCache: cache };
  const oauthCalls = () =>
    daraja.calls.filter((c) => c.url.includes("/oauth/")).length;

  await verifyMpesaCallback(FACTS, ENV, daraja.fetcher, options);
  await verifyMpesaCallback(FACTS, ENV, daraja.fetcher, options);
  assertEquals(oauthCalls(), 1, "second query reuses the cached token");
  clock += 3_600_000;
  await verifyMpesaCallback(FACTS, ENV, daraja.fetcher, options);
  assertEquals(oauthCalls(), 2, "expired token is fetched again");

  const refused = scriptedDaraja(() => new Response("{}", { status: 401 }));
  await assertRejects(
    () => verifyMpesaCallback(FACTS, ENV, refused.fetcher, options),
    MpesaQueryConfigError,
  );
  await verifyMpesaCallback(FACTS, ENV, daraja.fetcher, options);
  assertEquals(oauthCalls(), 3, "a refused token was evicted");
});

Deno.test("total budget: a slow token call leaves no time for the query, which is never issued", async () => {
  let clock = 0;
  const daraja = scriptedDaraja(ok, () => {
    clock += 20_000; // the token call alone overruns the 15 s budget
    return Response.json({ access_token: "tok", expires_in: "3599" });
  });
  await assertRejects(
    () =>
      verifyMpesaCallback(FACTS, ENV, daraja.fetcher, {
        now: () => clock,
        tokenCache: createTokenCache(() => clock),
      }),
    MpesaStatusUnavailableError,
    "budget",
  );
  assertEquals(daraja.calls.length, 1, "only the token call ran");
  const signal = daraja.calls[0].init?.signal;
  assert(signal instanceof AbortSignal, "every call carries a timeout signal");
});

Deno.test("an unset or misspelt MPESA_ENVIRONMENT is a config error, never a silent sandbox query", async () => {
  for (const environment of [undefined, "", "Production", "prod", "live"]) {
    const daraja = scriptedDaraja(ok);
    await assertRejects(
      () =>
        verifyMpesaCallback(
          FACTS,
          { ...ENV, MPESA_ENVIRONMENT: environment },
          daraja.fetcher,
          { tokenCache: createTokenCache() },
        ),
      MpesaQueryConfigError,
      "MPESA_ENVIRONMENT",
      String(environment),
    );
    assertEquals(daraja.calls.length, 0, "no outbound call was made");
  }
});

Deno.test("a network error on the QUERY call alone (token call succeeds) is unavailable, never a verdict", async () => {
  const queryDown: typeof fetch = (input) => {
    const url = String(input instanceof Request ? input.url : input);
    return url.includes("/oauth/")
      ? Promise.resolve(
        Response.json({ access_token: "tok", expires_in: "3599" }),
      )
      : Promise.reject(new Error("net"));
  };
  await assertRejects(
    () =>
      verifyMpesaCallback(FACTS, ENV, queryDown, {
        tokenCache: createTokenCache(),
      }),
    MpesaStatusUnavailableError,
    "status query unavailable",
  );
});

Deno.test("a thrown network error on either call is unavailable, never a verdict", async () => {
  const failing: typeof fetch = () => Promise.reject(new Error("net"));
  await assertRejects(
    () =>
      verifyMpesaCallback(FACTS, ENV, failing, {
        tokenCache: createTokenCache(),
      }),
    MpesaStatusUnavailableError,
  );
});

Deno.test("credentials btoa cannot encode are a config error, never a generic outage", async () => {
  for (
    const env of [
      { ...ENV, MPESA_CONSUMER_SECRET: "s\u20ac" }, // Basic auth header
      { ...ENV, MPESA_PASSKEY: "p\u20ac" }, // query Password
    ]
  ) {
    await assertRejects(
      () =>
        verifyMpesaCallback(FACTS, env, scriptedDaraja(ok).fetcher, {
          tokenCache: createTokenCache(),
        }),
      MpesaQueryConfigError,
    );
  }
});

Deno.test("round 23: a fractional, non-finite or unsafe ResultCode is a malformed (retryable) answer, never a permanent mismatch", () => {
  for (
    const code of [
      0.5,
      -0.5,
      1e-7,
      NaN,
      Infinity,
      2 ** 53,
      "0.5",
      "9007199254740993",
      "1e3",
      "",
      null,
      {},
    ]
  ) {
    let thrown: unknown = null;
    try {
      matchQueryToCallback(
        { ResultCode: code, CheckoutRequestID: CHECKOUT },
        FACTS,
      );
    } catch (error) {
      thrown = error;
    }
    assert(
      thrown instanceof MpesaStatusUnavailableError,
      `ResultCode ${String(code)} must be retryable, got ${String(thrown)}`,
    );
  }
  // Integer spellings still compare normally.
  assertEquals(
    matchQueryToCallback(
      {
        ResultCode: "0",
        CheckoutRequestID: CHECKOUT,
        MerchantRequestID: "m-1",
      },
      FACTS,
    ).kind,
    "confirmed",
  );
  assertEquals(
    matchQueryToCallback(
      { ResultCode: 1032, CheckoutRequestID: CHECKOUT },
      FACTS,
    ),
    { kind: "mismatch", reason: "result code differs" },
  );
});
