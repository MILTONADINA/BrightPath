// INV-VERIFY-024: behavioural proof for the served, retired verify-email-otp
// handler. The tests build the handler through its exported factory (the same
// one that produces the deployed `handleVerifyEmailOtp`) and assert its
// response and its lack of any database, receipt or delivery request.
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import { createVerifyEmailOtpHandler, handleVerifyEmailOtp } from "./index.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  jsonPost,
  observeRetired,
  RETIRED_EDGE_CODE,
} from "../_shared/testing/retired-email-harness.ts";

const REPLACEMENT = "/auth/verification/verify";
const PORTAL = "https://bright-path-ten.vercel.app";

configureFormerSendEnvironment();

function recordingCors() {
  const origins: Array<string | null | undefined> = [];
  const policy = (origin?: string | null) => {
    origins.push(origin);
    return { "Access-Control-Allow-Origin": "https://policy.test" };
  };
  return { policy, origins };
}

Deno.test("verify-email-otp handler: preflight answers through the injected origin policy", async () => {
  const cors = recordingCors();
  const handler = createVerifyEmailOtpHandler({ corsHeaders: cors.policy });

  const response = handler(
    new Request("https://edge.test/verify-email-otp", {
      method: "OPTIONS",
      headers: { origin: PORTAL },
    }),
  );

  assertEquals(response.status, 200);
  assertEquals(await response.text(), "ok");
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://policy.test",
  );
  assertEquals(cors.origins, [PORTAL]);
});

Deno.test("verify-email-otp handler: a code guess is refused with 410 and consumes nothing", async () => {
  const cors = recordingCors();
  const handler = createVerifyEmailOtpHandler({ corsHeaders: cors.policy });
  const request = jsonPost("https://edge.test/verify-email-otp", {
    email: "user@example.test",
    code: "123456",
  });

  const response = handler(request.clone());
  assertEquals(response.status, 410);
  const body = await response.json();
  assertEquals(body.code, RETIRED_EDGE_CODE);
  assertEquals(body.replacement, REPLACEMENT);
  assertEquals(JSON.stringify(body).includes("123456"), false);

  const outcome = await observeRetired(handler, request);
  assertRefusedWithoutSend(outcome, REPLACEMENT);
  assertEquals(cors.origins, []);
});

Deno.test("verify-email-otp handler: the served refusal never echoes a look-alike origin", async () => {
  const response = handleVerifyEmailOtp(
    jsonPost(
      "https://edge.test/verify-email-otp",
      { email: "user@example.test", code: "000000" },
      { origin: `${PORTAL}.evil.test` },
    ),
  );

  assertEquals(response.status, 410);
  assertEquals(response.headers.get("Access-Control-Allow-Origin"), PORTAL);
  assertEquals((await response.json()).replacement, REPLACEMENT);
});
