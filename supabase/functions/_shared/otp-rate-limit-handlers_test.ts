import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleSendEmailOtp } from "../send-email-otp/index.ts";
import { handleVerifyEmailOtp } from "../verify-email-otp/index.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  observeRetired,
} from "./testing/retired-email-harness.ts";

function forbiddenClient(counter: { downstream: number }) {
  return {
    from(table: string) {
      if (table === "idempotency_keys") {
        const chain = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        };
        return chain;
      }
      counter.downstream++;
      throw new Error("rate-limited request reached a database mutation");
    },
    functions: {
      invoke() {
        counter.downstream++;
        throw new Error("rate-limited request reached email delivery");
      },
    },
  };
}

// Replaces "send-email-otp returns 429 and performs no OTP or delivery effect
// when denied": send-email-otp is retired (SIGNUP_VERIFICATION_CODE is sent by
// NestJS POST /auth/verification/generate), so it answers the fixed 410 before
// any rate-limit, OTP or delivery effect, even with configuration present.
Deno.test("send-email-otp returns 410 and performs no OTP or delivery effect", async () => {
  configureFormerSendEnvironment();
  const outcome = await observeRetired(
    handleSendEmailOtp,
    new Request("https://example.test/send-email-otp", {
      method: "POST",
      body: JSON.stringify({ email: "user@example.test" }),
    }),
  );
  assertRefusedWithoutSend(outcome, "/auth/verification/generate");
});

Deno.test("verify-email-otp returns 429 and performs no lookup or consume when denied", async () => {
  const counter = { downstream: 0 };
  const response = await handleVerifyEmailOtp(
    new Request("https://example.test/verify-email-otp", {
      method: "POST",
      headers: { apikey: "test-key" },
      body: JSON.stringify({
        email: "user@example.test",
        otp: "123456",
        verification_id: "22222222-2222-4222-8222-222222222222",
        operation_id: "11111111-1111-4111-8111-111111111111",
      }),
    }),
    {
      createClient: () => forbiddenClient(counter),
      reserveAction: async () => ({ allowed: false, count: 10 }),
    },
  );
  assertEquals(response.status, 429);
  assertEquals(counter.downstream, 0);
});
