import {
  matchesPurposeDigest,
  purposeDigest,
} from '../common/purpose-keys.helper';

/** Domain separator inside the ONBOARDING_OTP purpose. */
const OTP_CODE_DIGEST_NAMESPACE = 'onboarding-otp-code:v1';

/**
 * INV-SEC-062: only this keyed digest of an emailed one-time code is persisted.
 * A 6-digit code is a 10^6 space, so an unkeyed hash is trivially reversed; the
 * HMAC under a server-held key means a database read alone cannot recover a
 * live code. FR-005: the key is the dedicated ONBOARDING_OTP purpose key (HKDF
 * from the validated root), never the raw ENCRYPTION_KEY.
 */
export function hashOnboardingOtpCode(code: string): string {
  try {
    return purposeDigest('ONBOARDING_OTP', [OTP_CODE_DIGEST_NAMESPACE, code]);
  } catch {
    throw new Error('OTP code key is unavailable');
  }
}

/**
 * INV-SEC-062: compare a submitted code against the STORED digest in constant
 * time. Only digests are compared; a plaintext value left by an older row can
 * never match. FR-005 overlap: a code digested under the raw root before the
 * switch still matches only while PURPOSE_KEY_LEGACY_DIGEST_UNTIL is open.
 */
export function matchesOnboardingOtpCode(
  storedDigest: string,
  code: string,
): boolean {
  try {
    return matchesPurposeDigest('ONBOARDING_OTP', storedDigest, [
      OTP_CODE_DIGEST_NAMESPACE,
      code,
    ]);
  } catch {
    throw new Error('OTP code key is unavailable');
  }
}
