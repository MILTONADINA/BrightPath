import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  classifyOtpConsumption,
  requireFailedAttemptCount,
  requireOtpLookup,
  requireVerifyAttemptReservation,
  VerifyOtpIntegrityError,
  verifyOtpWithReservedAttempt,
} from "./integrity.ts";

Deno.test("verify-email-otp fails closed when the rate-limit read fails", async () => {
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        requireFailedAttemptCount({
          count: null,
          error: { message: "count failed" },
        })
      ),
    VerifyOtpIntegrityError,
    "count failed",
  );
});

Deno.test("verify-email-otp distinguishes no matching OTP from a lookup failure", async () => {
  assertEquals(requireOtpLookup({ data: null, error: null }), null);
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        requireOtpLookup({
          data: null,
          error: { message: "lookup unavailable" },
        })
      ),
    VerifyOtpIntegrityError,
    "lookup unavailable",
  );
});

Deno.test("verify-email-otp requires a concrete reserved attempt id", async () => {
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        requireVerifyAttemptReservation({
          data: null,
          error: { message: "audit insert failed" },
        })
      ),
    VerifyOtpIntegrityError,
    "audit insert failed",
  );
});

Deno.test("OTP consumption distinguishes a database error from a replay", async () => {
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        classifyOtpConsumption({
          data: null,
          error: { message: "consume unavailable" },
        })
      ),
    VerifyOtpIntegrityError,
    "consume unavailable",
  );
  assertEquals(
    classifyOtpConsumption({ data: [], error: null }),
    "already_consumed",
  );
  assertEquals(
    classifyOtpConsumption({ data: [{ id: "otp-1" }], error: null }),
    "consumed",
  );
});

Deno.test("verification order is reserve then lookup then consume then exact success update", async () => {
  const calls: string[] = [];
  const result = await verifyOtpWithReservedAttempt({
    reserveAttempt: () => {
      calls.push("reserve");
      return Promise.resolve({ data: { id: "attempt-1" }, error: null });
    },
    lookupOtp: () => {
      calls.push("lookup");
      return Promise.resolve({ data: { id: "otp-1" }, error: null });
    },
    consumeOtp: (otp) => {
      calls.push(`consume:${otp.id}`);
      return Promise.resolve({ data: [{ id: otp.id }], error: null });
    },
    markAttemptSuccessful: (attemptId) => {
      calls.push(`success:${attemptId}`);
      return Promise.resolve({ data: { id: attemptId }, error: null });
    },
  });

  assertEquals(calls, [
    "reserve",
    "lookup",
    "consume:otp-1",
    "success:attempt-1",
  ]);
  assertEquals(result, {
    state: "verified",
    attemptId: "attempt-1",
    successAuditRecorded: true,
  });
});

Deno.test("reservation failure performs zero OTP lookups and zero consumes", async () => {
  let lookups = 0;
  let consumes = 0;

  await assertRejects(
    () =>
      verifyOtpWithReservedAttempt({
        reserveAttempt: () =>
          Promise.resolve({
            data: null,
            error: { message: "login_attempts unavailable" },
          }),
        lookupOtp: () => {
          lookups += 1;
          return Promise.resolve({ data: { id: "otp-1" }, error: null });
        },
        consumeOtp: (otp) => {
          consumes += 1;
          return Promise.resolve({ data: [{ id: otp.id }], error: null });
        },
        markAttemptSuccessful: (attemptId) =>
          Promise.resolve({ data: { id: attemptId }, error: null }),
      }),
    VerifyOtpIntegrityError,
    "login_attempts unavailable",
  );

  assertEquals(lookups, 0);
  assertEquals(consumes, 0);
});

Deno.test("a wrong code leaves the reserved attempt failed and never consumes", async () => {
  const calls: string[] = [];
  const result = await verifyOtpWithReservedAttempt({
    reserveAttempt: () => {
      calls.push("reserve");
      return Promise.resolve({ data: { id: "attempt-1" }, error: null });
    },
    lookupOtp: () => {
      calls.push("lookup");
      return Promise.resolve({ data: null, error: null });
    },
    consumeOtp: (_otp: { id: string }) => {
      calls.push("consume");
      return Promise.resolve({ data: [{ id: "otp-1" }], error: null });
    },
    markAttemptSuccessful: (attemptId) => {
      calls.push(`success:${attemptId}`);
      return Promise.resolve({ data: { id: attemptId }, error: null });
    },
  });

  assertEquals(result, { state: "invalid", attemptId: "attempt-1" });
  assertEquals(calls, ["reserve", "lookup"]);
});

Deno.test("a success-update failure stays fail-closed after consuming the OTP", async () => {
  const result = await verifyOtpWithReservedAttempt({
    reserveAttempt: () =>
      Promise.resolve({ data: { id: "attempt-1" }, error: null }),
    lookupOtp: () => Promise.resolve({ data: { id: "otp-1" }, error: null }),
    consumeOtp: (otp) =>
      Promise.resolve({ data: [{ id: otp.id }], error: null }),
    markAttemptSuccessful: () =>
      Promise.resolve({
        data: null,
        error: { message: "audit update unavailable" },
      }),
  });

  assertEquals(result, {
    state: "verified",
    attemptId: "attempt-1",
    successAuditRecorded: false,
  });
});
