import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const sendSource = await Deno.readTextFile(
  new URL("../send-email-otp/index.ts", import.meta.url),
);
const verifySource = await Deno.readTextFile(
  new URL("../verify-email-otp/index.ts", import.meta.url),
);

Deno.test("send-email-otp atomically counts and persists a tagged slot before delivery", () => {
  const reservationAt = sendSource.indexOf("reserveRateLimitedAction({");
  const countAt = sendSource.indexOf('.from("email_otps")', reservationAt);
  const insertAt = sendSource.indexOf(".insert({", countAt);
  const deliveryAt = sendSource.indexOf("supabase.functions", insertAt);

  assert(reservationAt >= 0);
  assert(countAt > reservationAt);
  assert(insertAt > countAt);
  assert(deliveryAt > insertAt);
  assertEquals(sendSource.includes('namespace: "email-otp-send"'), true);
  assertEquals(sendSource.includes("limit: 5"), true);
  assertEquals(sendSource.includes("const otpRowId = slot.value"), true);
  assertEquals(
    sendSource.includes('"x-idempotency-key": `email-otp:${otpRowId}`'),
    true,
  );
});

Deno.test("verify-email-otp atomically persists the exact guess slot before lookup", () => {
  const reservationAt = verifySource.indexOf("reserveRateLimitedAction({");
  const countAt = verifySource.indexOf(
    '.from("login_attempts")',
    reservationAt,
  );
  const insertAt = verifySource.indexOf(".insert({", countAt);
  const lookupAt = verifySource.indexOf("lookupOtp:", insertAt);

  assert(reservationAt >= 0);
  assert(countAt > reservationAt);
  assert(insertAt > countAt);
  assert(lookupAt > insertAt);
  assertEquals(verifySource.includes('namespace: "email-otp-verify"'), true);
  assertEquals(verifySource.includes("limit: 10"), true);
  assertEquals(
    verifySource.includes("data: { id: attemptSlot.value }"),
    true,
  );
});

Deno.test("definite send failure still returns its exact OTP slot", () => {
  const cleanupAt = sendSource.indexOf("cleanupUndeliveredOtp(");
  const exactRowAt = sendSource.indexOf('.eq("id", otpRowId)', cleanupAt);
  const sendFailureAt = sendSource.indexOf(
    'error: "Failed to send OTP"',
    exactRowAt,
  );

  assert(cleanupAt >= 0);
  assert(exactRowAt > cleanupAt);
  assert(sendFailureAt > exactRowAt);
});
