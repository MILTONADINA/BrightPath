// Regression test for R8-23 / R8-34: verify-email-otp MUST enforce the per-
// identifier verify-attempt cap its comment claimed. Before the fix the only
// gate was a presence check for the public apikey header, so a 6-digit OTP
// valid for 10 minutes could be brute-forced with unlimited guesses.
//
// isVerifyRateLimited() locks out once VERIFY_OTP_MAX_FAILED_ATTEMPTS failed
// guesses have been recorded for the email in the window.
//
// Run: deno test supabase/functions/verify-email-otp/rate-limit_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  isVerifyRateLimited,
  VERIFY_OTP_MAX_FAILED_ATTEMPTS,
  VERIFY_OTP_WINDOW_MS,
  verifyWindowStartIso,
} from "./rate-limit.ts";

Deno.test("R8-23: zero prior failures is allowed", () => {
  assertFalse(isVerifyRateLimited(0));
});

Deno.test("R8-23: exactly MAX-1 failures is still allowed", () => {
  assertFalse(isVerifyRateLimited(VERIFY_OTP_MAX_FAILED_ATTEMPTS - 1));
});

Deno.test("R8-23: hitting the cap locks out the next guess (was unlimited)", () => {
  // The core of the finding: a brute-forcer must be stopped at the cap.
  assert(isVerifyRateLimited(VERIFY_OTP_MAX_FAILED_ATTEMPTS));
  assert(isVerifyRateLimited(VERIFY_OTP_MAX_FAILED_ATTEMPTS + 50));
});

Deno.test("R8-23: a 6-digit space (1e6) is far larger than the cap — so a cap is essential", () => {
  // Documents WHY the limit matters: without it, ~1e6 guesses brute-force the
  // code inside its 10-minute TTL. With it, only MAX guesses are allowed.
  assert(VERIFY_OTP_MAX_FAILED_ATTEMPTS < 1_000_000);
});

Deno.test("R8-23: window start is exactly VERIFY_OTP_WINDOW_MS before now", () => {
  const now = 1_700_000_000_000;
  assertEquals(
    verifyWindowStartIso(now),
    new Date(now - VERIFY_OTP_WINDOW_MS).toISOString(),
  );
});
