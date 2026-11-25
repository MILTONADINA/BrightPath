// send-email-otp is retired: a pre-account email verification code is a
// SIGNUP_VERIFICATION_CODE system email effect sent only by NestJS
// (POST /auth/verification/generate) through SystemEmailBoundaryService.
// These tests drive the REAL exported handler under the conditions in which it
// used to mint an email_otps row and relay the code through send-email.
//
// The positive delivery test lives in
// backend/src/auth/auth-verification.service.spec.ts ("sends the code
// OUT-OF-BAND via email (never trusts the caller to have it)").
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { handleSendEmailOtp } from "./index.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  jsonPost,
  observeRetired,
} from "../_shared/testing/retired-email-harness.ts";

const REPLACEMENT = "/auth/verification/generate";

configureFormerSendEnvironment();

Deno.test("send-email-otp refuses a genuine OTP request with 410 and sends nothing", async () => {
  const outcome = await observeRetired(
    handleSendEmailOtp,
    jsonPost("https://edge.test/send-email-otp", {
      email: "new.user@brightpath.africa",
    }),
  );

  assertRefusedWithoutSend(outcome, REPLACEMENT);
});

Deno.test("send-email-otp refusal is fixed and does not depend on the recipient", async () => {
  const first = await observeRetired(
    handleSendEmailOtp,
    jsonPost("https://edge.test/send-email-otp", {
      email: "first.person@brightpath.africa",
    }),
  );
  const second = await observeRetired(
    handleSendEmailOtp,
    jsonPost("https://edge.test/send-email-otp", { email: "x@example.test" }),
  );
  const empty = await observeRetired(
    handleSendEmailOtp,
    new Request("https://edge.test/send-email-otp", { method: "POST" }),
  );

  for (const outcome of [first, second, empty]) {
    assertRefusedWithoutSend(outcome, REPLACEMENT);
  }
  assertEquals(second.text, first.text);
  assertEquals(empty.text, first.text);
  assertEquals(first.text.includes("first.person"), false);
});

Deno.test("send-email-otp entrypoint carries no OTP issuance or delivery path", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(source.includes(`retiredEdgeResponse(req, "${REPLACEMENT}")`));
  for (
    const forbidden of [
      "createClient",
      "email_otps",
      "functions",
      "generateNumericOtp",
      "fetch(",
    ]
  ) {
    assertEquals(
      source.replace(/^\/\/.*$/gm, "").includes(forbidden),
      false,
      `retired send-email-otp must not contain ${forbidden}`,
    );
  }
});
