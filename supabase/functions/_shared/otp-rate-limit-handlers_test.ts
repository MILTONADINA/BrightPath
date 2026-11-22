import { handleSendEmailOtp } from "../send-email-otp/index.ts";
import { handleVerifyEmailOtp } from "../verify-email-otp/index.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  jsonPost,
  observeRetired,
} from "./testing/retired-email-harness.ts";

configureFormerSendEnvironment();

Deno.test("send-email-otp returns 410 and performs no OTP or delivery effect", async () => {
  const outcome = await observeRetired(
    handleSendEmailOtp,
    jsonPost("https://example.test/send-email-otp", { email: "user@example.test" }),
  );
  assertRefusedWithoutSend(outcome, "/auth/verification/generate");
});

// Replaces the former 429 assertion: retirement refuses even valid credentials
// without a rate-limit read, attempt reservation, OTP lookup or consume.
Deno.test("verify-email-otp returns 410 and performs no lookup or consume", async () => {
  for (const email of ["user@example.test", "other@example.test"]) {
    const outcome = await observeRetired(
      handleVerifyEmailOtp,
      jsonPost("https://example.test/verify-email-otp", {
        email,
        otp: "123456",
        verification_id: "22222222-2222-4222-8222-222222222222",
        operation_id: "11111111-1111-4111-8111-111111111111",
      }, { apikey: "public-test-key" }),
    );
    assertRefusedWithoutSend(outcome, "/auth/verification/verify");
  }
});