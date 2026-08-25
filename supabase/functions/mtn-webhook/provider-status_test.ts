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
              financialTransactionId: "receipt-tag",
            }),
            { status: 200 },
          ),
      );
    }) as typeof fetch,
  );

  assertEquals(result.status, "SUCCESSFUL");
  assertEquals(result.amount, "100.00");
  assertEquals(
    calls[1].url,
    "https://sandbox.momodeveloper.mtn.com/collection/v1_0/requesttopay/mtn-reference%2Fwith-slash",
  );
  assertEquals(calls[1].init?.method, "GET");
});
