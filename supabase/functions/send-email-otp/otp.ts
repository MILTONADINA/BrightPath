// CSPRNG OTP generator for send-email-otp (R21-03 / CWE-338 / OWASP ASVS V6.3.1).
//
// The email-verification OTP is a live authentication credential — it is hashed
// and stored in `email_otps` and consumed by `verify-email-otp`. Random material
// for it MUST come from a cryptographically secure RNG. The previous code used
// the non-cryptographic `Math.random` call (V8/Deno's xorshift128+ PRNG, whose
// internal state and future/past outputs are recoverable from a handful of
// observed values), which carries no security guarantee for token generation.
//
// In the Deno edge runtime the CSPRNG is the Web Crypto API
// (`crypto.getRandomValues`). NEVER reintroduce the `Math.random` call here. This
// mirrors the rest of the repo, which standardised on
// crypto.getRandomValues / randomBytes / randomUUID for every auth/verification
// secret (invitation tokens, API keys, MFA backup codes, bulk-import passwords —
// see R7-13).
//
// Kept as a pure, side-effect-free module so the runtime and its regression test
// agree (index.ts runs serve() at import time, so it cannot itself be imported).

/** Inclusive count of 6-digit values: 100000..999999. */
export const OTP_MIN = 100000;
export const OTP_RANGE = 900000;

/**
 * Generate a uniformly-distributed 6-digit numeric OTP (100000–999999) using a
 * cryptographically secure RNG (Web Crypto).
 *
 * Rejection sampling discards any draw at or above the largest multiple of
 * OTP_RANGE that fits in a uint32, eliminating modulo bias — every code in the
 * range is exactly equally likely. The leading digit is never 0, so the result
 * is always a full 6 characters.
 */
export function generateNumericOtp(): string {
  // Largest multiple of OTP_RANGE that fits in a uint32; draws >= it are rejected.
  const limit = Math.floor(0xffffffff / OTP_RANGE) * OTP_RANGE;
  const buf = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return (OTP_MIN + (value % OTP_RANGE)).toString();
}
