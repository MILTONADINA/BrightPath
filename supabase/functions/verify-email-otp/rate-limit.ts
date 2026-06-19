// Per-identifier verify-attempt rate limiting for verify-email-otp (R8-23 / R8-34).
//
// The function's header comment claimed "max 10 verify attempts per 15 minutes"
// but the only gate was a presence check for the (public) apikey header, which
// every caller trivially satisfies. A 6-digit OTP (1e6 space) valid for 10
// minutes with NO guess cap is brute-forceable within its validity window.
//
// We enforce a real cap by recording each verify attempt in `login_attempts`
// (email, success, failure_reason, created_at — RLS insert policy is
// `WITH CHECK (true)`, so the service-role insert is unaffected) and counting
// recent FAILED attempts per email before each comparison. This mirrors the
// send-email-otp rate-limit pattern (count rows in a time window) and needs no
// new table/migration.
//
// These helpers are pure so the runtime and its regression test agree.

// Max FAILED verify attempts per email inside the window before lockout.
export const VERIFY_OTP_MAX_FAILED_ATTEMPTS = 10;
// Sliding window, in milliseconds (15 minutes).
export const VERIFY_OTP_WINDOW_MS = 15 * 60 * 1000;

/** ISO timestamp marking the start of the rate-limit window from `now`. */
export function verifyWindowStartIso(now: number = Date.now()): string {
  return new Date(now - VERIFY_OTP_WINDOW_MS).toISOString();
}

/**
 * Decide whether a caller is locked out given the number of FAILED verify
 * attempts already recorded for this email inside the window.
 *
 * Lockout triggers at >= VERIFY_OTP_MAX_FAILED_ATTEMPTS so that exactly
 * VERIFY_OTP_MAX_FAILED_ATTEMPTS bad guesses are allowed and the next one is
 * blocked with 429.
 */
export function isVerifyRateLimited(recentFailedCount: number): boolean {
  return recentFailedCount >= VERIFY_OTP_MAX_FAILED_ATTEMPTS;
}
