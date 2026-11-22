import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { handleSendEmailOtp } from "../send-email-otp/index.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  jsonPost,
  observeRetired,
} from "./testing/retired-email-harness.ts";

const sendSource = await Deno.readTextFile(
  new URL("../send-email-otp/index.ts", import.meta.url),
);
// send-email-otp is retired (SIGNUP_VERIFICATION_CODE is a NestJS system
// email effect via POST /auth/verification/generate); comments are stripped so
// only executable source is inspected.
const sendCode = sendSource.replace(/^\/\/.*$/gm, "");
configureFormerSendEnvironment();
const verifySource = await Deno.readTextFile(
  new URL("../verify-email-otp/index.ts", import.meta.url),
);

// Replaces "send-email-otp atomically counts and persists a tagged slot before
// delivery": the retired endpoint charges no slot, writes no OTP and delivers
// nothing; it answers the fixed 410 refusal.
Deno.test("retired send-email-otp refuses before any count, OTP slot or delivery", async () => {
  const outcome = await observeRetired(
    handleSendEmailOtp,
    jsonPost("https://edge.test/send-email-otp", {
      email: "user@example.test",
    }),
  );

  assertRefusedWithoutSend(outcome, "/auth/verification/generate");
  for (
    const effect of [
      "reserveAction",
      '.from("email_otps")',
      ".insert(",
      "functions.invoke",
      "x-idempotency-key",
    ]
  ) {
    assertEquals(
      sendCode.includes(effect),
      false,
      `retired send-email-otp must not contain ${effect}`,
    );
  }
});

// Replaces effect-order assertions: no effect is permitted after retirement.
Deno.test("retired verify-email-otp has no database, guess or receipt effects", () => {
  const code = verifySource.replace(/^\/\/.*$/gm, "");
  for (const effect of [
    "createClient", "reserveAction", ".from(", ".insert(", ".update(",
    ".rpc(", "loadReceiptOtp(", "reserveOtpVerificationReceipt(",
    "finishReceiptVerification(",
  ]) {
    assertEquals(code.includes(effect), false, `retired verifier must not contain ${effect}`);
  }
  assert(code.includes("retiredEdgeResponse("));
});

// Replaces "definite send failure still returns its exact OTP slot": the
// retired endpoint never creates an OTP slot, so there is nothing to return;
// every request, including one whose delivery would be accepted, is refused
// without any send.
Deno.test("retired send-email-otp creates no OTP slot and sends nothing", async () => {
  for (const email of ["user@example.test", "other@example.test"]) {
    const outcome = await observeRetired(
      handleSendEmailOtp,
      jsonPost("https://edge.test/send-email-otp", { email }),
    );
    assertRefusedWithoutSend(outcome, "/auth/verification/generate");
  }
  assertEquals(sendCode.includes("cleanupUndeliveredOtp("), false);
  assertEquals(sendCode.includes("otpRowId"), false);
  assert(sendCode.includes("retiredEdgeResponse("));
});
