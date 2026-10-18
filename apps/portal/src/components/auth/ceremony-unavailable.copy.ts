/**
 * INV-SEC-028 / INV-SEC-030: the ceremonies a web session deliberately does NOT
 * offer (ADR-005 AUTH-WEB-AC-006; the owner decision that could enable them
 * is OWNER-IDENTITY-001). Each one is refused by the backend for a cookie
 * principal and, here, answered with one fixed explanation instead of a failed
 * request, a blank screen or a raw provider error.
 */
export type RefusedCeremony = 'signup' | 'oauth' | 'mfa' | 'passkey' | 'impersonation';

export interface CeremonyUnavailableCopy {
  title: string;
  body: string;
}

export const CEREMONY_UNAVAILABLE_COPY: Readonly<Record<RefusedCeremony, CeremonyUnavailableCopy>> =
  Object.freeze({
    signup: {
      title: 'Self-service sign-up is not available here',
      body: 'New accounts are created from an invitation. Ask your school administrator to invite you, then open the link in your invitation email. If you already have an account, sign in with your email and password.',
    },
    oauth: {
      title: 'This sign-in option is not available yet',
      body: 'Sign in with your email and password instead. If you do not have a password yet, use the setup link in your invitation email or choose Forgot password.',
    },
    mfa: {
      title: 'Two-factor settings cannot be changed on the web yet',
      body: 'Turning two-factor authentication on or off, replacing backup codes and removing methods are not available in the web portal. Contact your administrator if your two-factor settings need to change.',
    },
    passkey: {
      title: 'Passkeys cannot be added on the web yet',
      body: 'Adding a passkey is not available in the web portal. Keep signing in with your email and password.',
    },
    impersonation: {
      title: 'Viewing as another user is not available on the web yet',
      body: 'Support sessions as another user cannot be started from the web portal.',
    },
  });
