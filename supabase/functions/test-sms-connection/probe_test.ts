// Regression test: the SMS connection-test diagnostic must validate the Infobip
// provider, not only Africa's Talking. Previously an Infobip-only deployment
// (no AFRICASTALKING_API_KEY, INFOBIP_API_KEY + INFOBIP_BASE_URL set) fell
// straight through to {success:false} even when Infobip was correctly wired.
//
// Run: deno test --allow-env --allow-read \
//   supabase/functions/test-sms-connection/probe_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { probeSms } from "./probe.ts";

function fetchStub(
  handler: (url: string) => { ok: boolean } | "throw",
): typeof fetch {
  return ((input: Request | URL | string) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;
    const out = handler(url);
    if (out === "throw") return Promise.reject(new Error("network"));
    return Promise.resolve(new Response("{}", { status: out.ok ? 200 : 401 }));
  }) as typeof fetch;
}

Deno.test("probeSms: no provider configured -> configured:false", async () => {
  const res = await probeSms({}, fetchStub(() => ({ ok: true })));
  assertEquals(res, {
    success: false,
    configured: false,
    message: "No SMS provider configured",
  });
});

Deno.test("probeSms: Infobip-only deployment reports success when Infobip is reachable", async () => {
  const calls: string[] = [];
  const res = await probeSms(
    { infobipKey: "ib-key", infobipBaseUrl: "https://x.api.infobip.com" },
    fetchStub((url) => {
      calls.push(url);
      return { ok: true };
    }),
  );
  assertEquals(res, {
    success: true,
    configured: true,
    provider: "infobip",
    message: "SMS connection successful",
  });
  // It must have actually probed the Infobip endpoint with App auth.
  assertEquals(calls, ["https://x.api.infobip.com/account/1/balance"]);
});

Deno.test("probeSms: Infobip key WITHOUT base url is treated as not configured (matches send-sms)", async () => {
  const res = await probeSms(
    { infobipKey: "ib-key" },
    fetchStub(() => ({ ok: true })),
  );
  assertEquals(res.configured, false);
  assertEquals(res.success, false);
});

Deno.test("probeSms: Africa's Talking success short-circuits before Infobip", async () => {
  const calls: string[] = [];
  const res = await probeSms(
    {
      africasTalkingKey: "at-key",
      infobipKey: "ib-key",
      infobipBaseUrl: "https://x.api.infobip.com",
    },
    fetchStub((url) => {
      calls.push(url);
      return { ok: true };
    }),
  );
  assertEquals((res as { provider: string }).provider, "africas_talking");
  assertEquals(calls.length, 1);
  assertEquals(calls[0].includes("africastalking.com"), true);
});

Deno.test("probeSms: AT failure falls through to a working Infobip", async () => {
  const res = await probeSms(
    {
      africasTalkingKey: "at-key",
      infobipKey: "ib-key",
      infobipBaseUrl: "https://x.api.infobip.com",
    },
    fetchStub((
      url,
    ) => (url.includes("africastalking") ? { ok: false } : { ok: true })),
  );
  assertEquals((res as { provider: string }).provider, "infobip");
});

Deno.test("probeSms: both providers unreachable -> configured:true failure", async () => {
  const res = await probeSms(
    {
      africasTalkingKey: "at-key",
      infobipKey: "ib-key",
      infobipBaseUrl: "https://x.api.infobip.com",
    },
    fetchStub(() => "throw"),
  );
  assertEquals(res, {
    success: false,
    configured: true,
    message: "SMS connection test failed",
  });
});

Deno.test("INV-SEC-044: probeSms percent-encodes the username and account_sid in the provider URL", async () => {
  const calls: string[] = [];
  const stub = fetchStub((url) => {
    calls.push(url);
    return { ok: false };
  });
  await probeSms({
    africasTalkingKey: "k",
    africasTalkingUsername: "a&apiKey=x#../y",
    twilioAccountSid: "AC/../Accounts/ACother?x=1",
    twilioAuthToken: "t",
  }, stub);
  assertEquals(calls, [
    "https://api.africastalking.com/version1/user?username=a%26apiKey%3Dx%23..%2Fy",
    "https://api.twilio.com/2010-04-01/Accounts/AC%2F..%2FAccounts%2FACother%3Fx%3D1.json",
  ]);
});
