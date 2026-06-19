// Constant-time string comparison for edge functions.
//
// Comparing secrets/tokens/signatures with `a === b` / `a !== b` leaks, via
// the early-exit timing of the comparison, how many leading bytes of a forged
// value match the real one — letting an attacker recover the secret byte by
// byte. This helper folds the length difference into the accumulator and always
// scans the FULL expected value (no early return), so the running time does not
// depend on where the first mismatch occurs.
//
// Mirrors the hardened implementation in `whatsapp-webhook/verify.ts` and
// `_shared/webauthn.ts#timingSafeEqualStr`.

/**
 * Constant-time string equality.
 *
 * @param a the presented (untrusted) value
 * @param b the expected (secret) value — its full length is always scanned
 */
export function timingSafeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) {
    // a.charCodeAt(i) is NaN past the end of `a`; `NaN | 0 === 0`, but since the
    // length XOR above is already non-zero in that case the result stays !== 0.
    diff |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
