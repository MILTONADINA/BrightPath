import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  cleanupUndeliveredOtp,
  OtpSendIntegrityError,
  requirePersistedOtp,
  requireRateLimitCount,
} from "./integrity.ts";

Deno.test("send-email-otp fails closed when its rate-limit read fails", async () => {
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        requireRateLimitCount({
          count: null,
          error: { message: "database unavailable" },
        })
      ),
    OtpSendIntegrityError,
    "database unavailable",
  );
});

Deno.test("send-email-otp does not send unless the OTP row was persisted", async () => {
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        requirePersistedOtp({
          data: null,
          error: { message: "insert rejected" },
        })
      ),
    OtpSendIntegrityError,
    "insert rejected",
  );
});

Deno.test("failed-delivery cleanup is only confirmed by one deleted row", async () => {
  assertEquals(
    await cleanupUndeliveredOtp(() =>
      Promise.resolve({ data: [{ id: "otp-1" }], error: null })
    ),
    true,
  );
  assertEquals(
    await cleanupUndeliveredOtp(() =>
      Promise.resolve({ data: null, error: { message: "delete failed" } })
    ),
    false,
  );
  assertEquals(
    await cleanupUndeliveredOtp(() =>
      Promise.resolve({ data: [], error: null })
    ),
    false,
  );
});
