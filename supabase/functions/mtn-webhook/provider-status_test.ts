import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { queryAuthoritativeMtnStatus } from "./provider-status.ts";

Deno.test("MTN callback authenticity comes from an authoritative status query", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const result = await queryAuthoritativeMtnStatus(
    "mtn-reference/with-slash",
    {
      MTN_SUBSCRIPTION_KEY: "subscription-tag",
      MTN_API_USER: "user-tag",
      MTN_API_KEY: "key-tag",
      MTN_ENVIRONMENT: "sandbox",
    },
    ((url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return Promise.resolve(
        calls.length === 1
          ? new Response(JSON.stringify({ access_token: "access-tag" }), {
            status: 200,
          })
          : new Response(
            JSON.stringify({
              status: "SUCCESSFUL",
              amount: "100.00",
              currency: "UGX",
              financialTransactionId: "receipt-tag",
            }),
            { status: 200 },
          ),
      );
    }) as typeof fetch,
  );

  assertEquals(result.status, "SUCCESSFUL");
  assertEquals(result.amount, "100.00");
  assertEquals(result.currency, "UGX");
  assertEquals(
    calls[1].url,
    "https://sandbox.momodeveloper.mtn.com/collection/v1_0/requesttopay/mtn-reference%2Fwith-slash",
  );
  assertEquals(calls[1].init?.method, "GET");
});

Deno.test("MTN authoritative status rejects unknown, extra, and malformed money", async () => {
  for (
    const statusPayload of [
      { status: "MAYBE", amount: "100.00", currency: "UGX" },
      { status: "SUCCESSFUL", amount: "100", currency: "UGX" },
      { status: "SUCCESSFUL", amount: "100.00", currency: "ugx" },
      {
        status: "SUCCESSFUL",
        amount: "100.00",
        currency: "UGX",
        unexpected: true,
      },
    ]
  ) {
    let calls = 0;
    let rejected = false;
    try {
      await queryAuthoritativeMtnStatus(
        "mtn-reference",
        {
          MTN_SUBSCRIPTION_KEY: "subscription-tag",
          MTN_API_USER: "user-tag",
          MTN_API_KEY: "key-tag",
          MTN_ENVIRONMENT: "sandbox",
        },
        (() => {
          calls += 1;
          return Promise.resolve(
            new Response(JSON.stringify(
              calls === 1 ? { access_token: "access-tag" } : statusPayload,
            )),
          );
        }) as typeof fetch,
      );
    } catch {
      rejected = true;
    }
    assertEquals(rejected, true);
  }
});
