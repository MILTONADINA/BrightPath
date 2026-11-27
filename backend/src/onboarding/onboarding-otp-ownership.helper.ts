import { onboardingVerificationCodeIdentifier } from '../communication/email/system-email/resolvers/onboarding-verification-code.template';

export interface OnboardingOtpActor {
  userId: string;
  email?: string;
}

type OtpOwnership =
  | {
      owned: true;
      userId: string;
      deliveryEmail: string;
      storageIdentifier: string;
    }
  | { owned: false; error: string };

/**
 * Bind an onboarding challenge to the authenticated Supabase account without
 * requiring a schema change to the legacy verification_codes table.
 */
export function resolveOnboardingOtpOwnership(
  submittedIdentifier: string,
  actor?: OnboardingOtpActor,
): OtpOwnership {
  if (!actor?.userId || !actor.email) {
    return {
      owned: false,
      error: 'Authentication is required to request an onboarding code.',
    };
  }

  const submitted = submittedIdentifier.trim().toLowerCase();
  if (!submitted.includes('@')) {
    return {
      owned: false,
      error: 'Phone OTP delivery is not supported. Please use email.',
    };
  }

  const accountEmail = actor.email.trim().toLowerCase();
  if (submitted !== accountEmail) {
    return {
      owned: false,
      error: 'The email must match the authenticated account.',
    };
  }

  return {
    owned: true,
    userId: actor.userId,
    deliveryEmail: accountEmail,
    // One source for the identifier the ONBOARDING_VERIFICATION_CODE resolver
    // parses to recover the exact account mailbox the caller minted for.
    storageIdentifier: onboardingVerificationCodeIdentifier(
      actor.userId,
      accountEmail,
    ),
  };
}
