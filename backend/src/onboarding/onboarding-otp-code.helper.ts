import { createHmac } from 'crypto';

/** Domain separator so this key cannot be replayed against another ENCRYPTION_KEY use. */
const OTP_CODE_DIGEST_NAMESPACE = 'onboarding-otp-code:v1';

/**
 * INV-SEC-062: only this keyed digest of an emailed one-time code is persisted.
 * A 6-digit code is a 10^6 space, so an unkeyed hash is trivially reversed; the
 * HMAC under the server-held ENCRYPTION_KEY means a database read alone cannot
 * recover a live code. The raw code exists only in the delivered message.
 */
export function hashOnboardingOtpCode(code: string): string {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) throw new Error('OTP code key is unavailable');
  return createHmac('sha256', secret)
    .update(OTP_CODE_DIGEST_NAMESPACE)
    .update('\0')
    .update(code, 'utf8')
    .digest('hex');
}
