import type { CeremonyFailure } from './ceremonies';

/**
 * Fixed, user-safe copy for every ceremony outcome (INV-SEC-030). The words
 * never name an account, a token or a provider, and a refused link reads the
 * same whatever made it unusable. Only the server's own invitation message
 * and its listed password rules are shown as received, both bounded by the
 * parser.
 */
export type CeremonyContext = 'recovery' | 'setup' | 'invitation' | 'change' | 'reauth' | 'request';

const LINK_INVALID: Readonly<Record<CeremonyContext, string>> = Object.freeze({
  recovery: 'This password reset link is invalid or has expired. Request a new one.',
  setup: 'This account setup link is invalid or has expired. Ask your administrator to send you a new one.',
  invitation:
    'This invitation link is invalid, has already been used or has expired. Ask the sender for a new invitation.',
  change: 'This request is no longer valid. Reload the page and try again.',
  reauth: 'This request is no longer valid. Reload the page and try again.',
  request: 'This request is no longer valid. Reload the page and try again.',
});

const UNAVAILABLE: Readonly<Record<CeremonyContext, string>> = Object.freeze({
  recovery: 'Setting a new password is temporarily unavailable. Please try again later.',
  setup: 'Setting your password is temporarily unavailable. Please try again later.',
  invitation: 'Accepting invitations is temporarily unavailable. Please try again later.',
  change: 'Changing your password is temporarily unavailable. Please try again later.',
  reauth: 'Confirming your password is temporarily unavailable. Please try again later.',
  request: 'Password recovery is not available right now. Please try again later or contact your administrator.',
});

export function ceremonyFailureCopy(failure: CeremonyFailure, context: CeremonyContext): string {
  switch (failure.kind) {
    case 'link-invalid':
      return LINK_INVALID[context];
    case 'password-rejected':
      return 'That password was not accepted. Choose a different password.';
    case 'password-policy':
      return 'Your password does not meet the requirements.';
    case 'indeterminate':
      return 'We could not confirm the password change. Try again. If your old password no longer works, request a new link.';
    case 'current-password-invalid':
      return 'The current password is not correct.';
    case 'locked':
      return 'Too many password attempts. Please wait a while before trying again.';
    case 'account-exists':
      return 'An account already exists for this email. Enter its password to sign in and accept the invitation.';
    case 'invitation-unavailable':
      return failure.message ?? 'This invitation cannot be accepted online. Ask your administrator.';
    case 'invalid-input':
      return 'Check what you entered and try again.';
    case 'unauthenticated':
      return 'Your session has ended. Please sign in again.';
    case 'refused':
      return 'That request was refused. Reload the page and try again.';
    case 'throttled':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'unsupported':
      return 'This action is not available on the web yet.';
    case 'unavailable':
      return UNAVAILABLE[context];
  }
}

/** A ceremony refusal carried as an Error: the message is the fixed copy above, safe to show. */
export class CeremonyFailureError extends Error {
  constructor(
    readonly failure: CeremonyFailure,
    context: CeremonyContext,
  ) {
    super(ceremonyFailureCopy(failure, context));
    this.name = 'CeremonyFailureError';
  }
}
