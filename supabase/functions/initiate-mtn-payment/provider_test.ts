import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type MtnProviderConfig,
  MtnProviderRequestError,
  resolveMtnProviderConfig,
  sendMtnRequestToPay,
} from "./provider.ts";

const CONFIG: MtnProviderConfig = {
  apiUser: "api-user",
  apiKey: "api-key",
  subscriptionKey: "subscription-key",
  callbackUrl: "https://example.test/functions/v1/mtn-webhook",
  environment: "sandbox",
};

const REQUEST = {
  externalId: "11111111-1111-4111-8111-111111111111",
  amount: 500,
  phoneNumber: "256700000001",
  payerMessage: "Invoice payment",
  payeeNote: "Invoice inv-1",
};

type FetchCall = { url: string; init?: RequestInit };

function fakeMtn(
  calls: FetchCall[],
  tokenBody: Record<string, unknown> = { access_token: "mtn-token" },
) {
  return async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith("/collection/token/")) {
      return new Response(JSON.stringify(tokenBody), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(null, { status: 202 });
  };
}

Deno.test("documented MTN variables resolve without substituting one secret for another", () => {
  assertEquals(
    resolveMtnProviderConfig({
      MTN_SUBSCRIPTION_KEY: CONFIG.subscriptionKey,
      MTN_API_USER: CONFIG.apiUser,
      MTN_API_KEY: CONFIG.apiKey,
      MTN_CALLBACK_URL: CONFIG.callbackUrl,
      MTN_ENVIRONMENT: CONFIG.environment,
    }),
    CONFIG,
  );
});

Deno.test("undocumented MTN_USER_ID cannot stand in for the documented contract", () => {
  assertEquals(
    resolveMtnProviderConfig({
      MTN_SUBSCRIPTION_KEY: CONFIG.subscriptionKey,
      MTN_USER_ID: CONFIG.apiUser,
      MTN_API_KEY: CONFIG.apiKey,
      MTN_CALLBACK_URL: CONFIG.callbackUrl,
      MTN_ENVIRONMENT: CONFIG.environment,
    }),
    null,
  );
});

Deno.test("every provider variable is required and no value is invented", () => {
  const complete = {
    MTN_SUBSCRIPTION_KEY: CONFIG.subscriptionKey,
    MTN_API_USER: CONFIG.apiUser,
    MTN_API_KEY: CONFIG.apiKey,
    MTN_CALLBACK_URL: CONFIG.callbackUrl,
    MTN_ENVIRONMENT: CONFIG.environment,
  };
  for (const key of Object.keys(complete) as Array<keyof typeof complete>) {
    assertEquals(
      resolveMtnProviderConfig({ ...complete, [key]: undefined }),
      null,
    );
  }
});

Deno.test("MTN token exchange uses API user/key Basic auth and the distinct subscription key", async () => {
  const calls: FetchCall[] = [];
  await sendMtnRequestToPay(fakeMtn(calls), CONFIG, REQUEST);

  assertEquals(calls.length, 2);
  assertEquals(
    calls[0].url,
    "https://sandbox.momodeveloper.mtn.com/collection/token/",
  );
  const headers = new Headers(calls[0].init?.headers);
  assertEquals(
    headers.get("Authorization"),
    `Basic ${btoa(`${CONFIG.apiUser}:${CONFIG.apiKey}`)}`,
  );
  assertEquals(
    headers.get("Ocp-Apim-Subscription-Key"),
    CONFIG.subscriptionKey,
  );
});

Deno.test("request-to-pay uses the returned bearer, distinct subscription key, and callback URL", async () => {
  const calls: FetchCall[] = [];
  await sendMtnRequestToPay(fakeMtn(calls), CONFIG, REQUEST);

  const requestCall = calls.at(-1)!;
  assertEquals(
    requestCall.url,
    "https://sandbox.momodeveloper.mtn.com/collection/v1_0/requesttopay",
  );
  const headers = new Headers(requestCall.init?.headers);
  assertEquals(headers.get("Authorization"), "Bearer mtn-token");
  assertEquals(
    headers.get("Ocp-Apim-Subscription-Key"),
    CONFIG.subscriptionKey,
  );
  assertEquals(headers.get("X-Callback-Url"), CONFIG.callbackUrl);
});

Deno.test("a token response without an access token fails closed", async () => {
  const calls: FetchCall[] = [];
  await assertRejects(
    () => sendMtnRequestToPay(fakeMtn(calls, {}), CONFIG, REQUEST),
    MtnProviderRequestError,
    "access token",
  );
  assertEquals(calls.length, 1);
});

Deno.test("an invalid token response is a definite pre-collection failure", async () => {
  const error = await assertRejects(
    () =>
      sendMtnRequestToPay(
        () => Promise.resolve(new Response("not-json", { status: 200 })),
        CONFIG,
        REQUEST,
      ),
    MtnProviderRequestError,
    "token response was invalid",
  );
  assertEquals(error.collectionMayExist, false);
});

Deno.test("token failure is definitely pre-collection but a lost request response is ambiguous", async () => {
  const tokenFailure = await assertRejects(
    () =>
      sendMtnRequestToPay(
        () => Promise.reject(new Error("token network down")),
        CONFIG,
        REQUEST,
      ),
    MtnProviderRequestError,
    "token network down",
  );
  assertEquals(tokenFailure.collectionMayExist, false);

  let calls = 0;
  const requestFailure = await assertRejects(
    () =>
      sendMtnRequestToPay(
        () => {
          calls += 1;
          if (calls === 1) {
            return Promise.resolve(
              new Response(JSON.stringify({ access_token: "token" }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          return Promise.reject(new Error("response lost"));
        },
        CONFIG,
        REQUEST,
      ),
    MtnProviderRequestError,
    "response lost",
  );
  assertEquals(requestFailure.collectionMayExist, true);
  assertEquals(calls, 2);
});
