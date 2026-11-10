import { createHmac, timingSafeEqual } from 'crypto';
import { validatedSecret } from '../config/validated-secrets';

/** Domain separator so this key cannot be replayed against another ENCRYPTION_KEY use. */
const OTP_CODE_DIGEST_NAMESPACE = 'onboarding-otp-code:v1';

/**
 * INV-SEC-062: only this keyed digest of an emailed one-time code is persisted.
 * A 6-digit code is a 10^6 space, so an unkeyed hash is trivially reversed; the
 * HMAC under the server-held ENCRYPTION_KEY means a database read alone cannot
 * recover a live code. The raw code exists only in the delivered message.
 */
export function hashOnboardingOtpCode(code: string): string {
  // FR-020: read through the validated configuration, never process.env.
  const secret = readValidatedSecret('OTP code key is unavailable');
  return createHmac('sha256', secret)
    .update(OTP_CODE_DIGEST_NAMESPACE)
    .update('\0')
    .update(code, 'utf8')
    .digest('hex');
}

/**
 * INV-SEC-062: compare a submitted code against the STORED digest in constant
 * time. Only digests are compared; a plaintext value left by an older row can
 * never match, so in-flight legacy codes simply fail and expire.
 */
export function matchesOnboardingOtpCode(
  storedDigest: string,
  code: string,
): boolean {
  const expected = Buffer.from(hashOnboardingOtpCode(code), 'utf8');
  const stored = Buffer.from(storedDigest, 'utf8');
  return stored.length === expected.length && timingSafeEqual(stored, expected);
}

/** Validated ENCRYPTION_KEY; the error names the use, never the value. */
function readValidatedSecret(message: string): string {
  try {
    return validatedSecret('ENCRYPTION_KEY');
  } catch {
    throw new Error(message);
  }
}
