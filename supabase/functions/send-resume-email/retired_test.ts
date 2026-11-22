// send-resume-email is retired: SIGNUP_RESUME_LINK is sent only by NestJS
// (POST /auth/signup-intents/send-resume) through SystemEmailBoundaryService.
// These tests drive the REAL handler loaded from index.ts (only its serve
// import is redirected) under the conditions in which it used to send.
//
// Replaces, in _shared/provider-config-fail-closed_test.ts, the success-path
// structure test "resume email missing configuration returns before reserving
// cooldown" and the send-resume-email entry of "unconfigured delivery
// endpoints never return simulated success". The positive delivery test lives
// in backend/src/auth/signup-intents.service.spec.ts ("sendResume emails the
// resume link for a pending intent").
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { loadEdgeHandler } from "../_shared/testing/load-edge-handler.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  jsonPost,
  observeRetired,
} from "../_shared/testing/retired-email-harness.ts";

const REPLACEMENT = "/auth/signup-intents/send-resume";
const ENTRYPOINT = new URL("./index.ts", import.meta.url);

configureFormerSendEnvironment();

const loaded = await loadEdgeHandler(ENTRYPOINT, {
  "../_shared/release-contained-serve.ts": new URL(
    "../_shared/testing/serve-capture.ts",
    import.meta.url,
  ).href,
});

function genuineRequest(email: string, token: string): Request {
  return jsonPost(
    "https://edge.test/send-resume-email",
    { email, resume_token: token, signup_step: "school-details" },
    { apikey: "anon-key-shipped-in-every-client" },
  );
}

Deno.test("send-resume-email refuses a genuine resume request with 410 and sends nothing", async () => {
  const outcome = await observeRetired(
    loaded.handler,
    genuineRequest("owner.resume@brightpath.africa", "resume-token-1"),
  );

  assertRefusedWithoutSend(outcome, REPLACEMENT);
});

Deno.test("send-resume-email refusal is fixed and does not depend on the recipient or token", async () => {
  const first = await observeRetired(
    loaded.handler,
    genuineRequest("first.person@brightpath.africa", "token-a"),
  );
  const second = await observeRetired(
    loaded.handler,
    genuineRequest("someone.else@example.test", "token-b"),
  );
  const malformed = await observeRetired(
    loaded.handler,
    new Request("https://edge.test/send-resume-email", {
      method: "POST",
      body: "not json",
    }),
  );

  for (const outcome of [first, second, malformed]) {
    assertRefusedWithoutSend(outcome, REPLACEMENT);
  }
  assertEquals(second.text, first.text);
  assertEquals(malformed.text, first.text);
  assertEquals(
    first.text.includes("first.person") || first.text.includes("token-a"),
    false,
    "the refusal must not reflect any request identifier",
  );
});

Deno.test("send-resume-email entrypoint carries no delivery path", async () => {
  const source = await Deno.readTextFile(ENTRYPOINT);
  assert(source.includes(`retiredEdgeResponse(req, "${REPLACEMENT}")`));
  for (
    const forbidden of [
      "createClient",
      "api.resend.com",
      "runReservedResumeDelivery",
      "signup_intents",
      "fetch(",
    ]
  ) {
    assertEquals(
      source.includes(forbidden),
      false,
      `retired send-resume-email must not contain ${forbidden}`,
    );
  }
});
