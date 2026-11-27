// INV-VERIFY-024: behavioural proof for the served, retired send-email-otp
// handler. The tests build the handler through its exported factory (the same
// one that produces the deployed `handleSendEmailOtp`) and assert its response
// and its lack of any outbound effect, instead of reading index.ts as text.
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import { createSendEmailOtpHandler, handleSendEmailOtp } from "./index.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  jsonPost,
  observeRetired,
  RETIRED_EDGE_CODE,
} from "../_shared/testing/retired-email-harness.ts";

const REPLACEMENT = "/auth/verification/generate";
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

Deno.test("send-email-otp handler: preflight answers through the injected origin policy", async () => {
  const cors = recordingCors();
  const handler = createSendEmailOtpHandler({ corsHeaders: cors.policy });

  const response = handler(
    new Request("https://edge.test/send-email-otp", {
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

Deno.test("send-email-otp handler: a genuine OTP request is refused with 410 and no send", async () => {
  const cors = recordingCors();
  const handler = createSendEmailOtpHandler({ corsHeaders: cors.policy });
  const request = jsonPost("https://edge.test/send-email-otp", {
    email: "new.user@brightpath.africa",
  });

  const response = handler(request.clone());
  assertEquals(response.status, 410);
  const body = await response.json();
  assertEquals(body.code, RETIRED_EDGE_CODE);
  assertEquals(body.replacement, REPLACEMENT);
  assertEquals(JSON.stringify(body).includes("new.user"), false);

  const outcome = await observeRetired(handler, request);
  assertRefusedWithoutSend(outcome, REPLACEMENT);
  // The refusal is not a preflight: the injected preflight policy is unused.
  assertEquals(cors.origins, []);
});

Deno.test("send-email-otp handler: the served refusal never echoes a look-alike origin", async () => {
  const response = handleSendEmailOtp(
    jsonPost(
      "https://edge.test/send-email-otp",
      { email: "user@example.test" },
      { origin: `${PORTAL}.evil.test` },
    ),
  );

  assertEquals(response.status, 410);
  assertEquals(response.headers.get("Access-Control-Allow-Origin"), PORTAL);
  assertEquals((await response.json()).replacement, REPLACEMENT);
});
