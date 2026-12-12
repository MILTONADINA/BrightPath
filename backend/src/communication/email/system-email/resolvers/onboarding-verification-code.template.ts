/**
 * ONE rendering source for ONBOARDING_VERIFICATION_CODE.
 *
 * The onboarding challenge is bound to an authenticated account and stored un-
 * der `onboarding-otp:<userId>:<account email>`; the caller mints the code and
 * holds it, the server resolver reloads that exact row and renders the reserved
 * envelope. Slice B compares the caller's compatibility options against the
 * envelope, so the bytes and the source identifier come from here only.
 */
import { normalizeMailboxIdentifier } from '../../../../common/session-custody/budget-identifier.helper';
import type {
  VerificationCodeMessage,
  VerificationCodeTemplate,
} from './verification-code-resolution.helper';

export const ONBOARDING_VERIFICATION_CODE_TEMPLATE_VERSION =
  'onboarding-verification-code-v1';
export const ONBOARDING_VERIFICATION_CODE_SUBJECT = 'Your Verification Code';
/** The challenge row's `identifier` namespace for an onboarding code. */
export const ONBOARDING_VERIFICATION_CODE_IDENTIFIER_PREFIX = 'onboarding-otp:';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAILBOX = /^[^\s@<>,;\r\n]+@[^\s@<>,;\r\n]+\.[^\s@<>,;\r\n]+$/;

/** The one normalized mailbox an onboarding code may be addressed to. */
export function onboardingVerificationMailbox(email: string): string {
  return normalizeMailboxIdentifier(email);
}

/** Identifier stamped on the challenge row; the resolver reads it back. */
export function onboardingVerificationCodeIdentifier(
  userId: string,
  email: string,
): string {
  return `${ONBOARDING_VERIFICATION_CODE_IDENTIFIER_PREFIX}${userId}:${onboardingVerificationMailbox(email)}`;
}

/**
 * The stored mailbox of a challenge row, or null when the row is not this
 * purpose or does not carry exactly one account UUID plus one mailbox.
 */
export function onboardingVerificationCodeMailbox(
  identifier: string,
): string | null {
  if (typeof identifier !== 'string') return null;
  if (!identifier.startsWith(ONBOARDING_VERIFICATION_CODE_IDENTIFIER_PREFIX))
    return null;
  const rest = identifier.slice(
    ONBOARDING_VERIFICATION_CODE_IDENTIFIER_PREFIX.length,
  );
  const separator = rest.indexOf(':');
  if (separator <= 0) return null;
  const userId = rest.slice(0, separator);
  const mailbox = rest.slice(separator + 1);
  return UUID.test(userId) &&
    mailbox === mailbox.toLowerCase() &&
    MAILBOX.test(mailbox)
    ? mailbox
    : null;
}

export const ONBOARDING_VERIFICATION_CODE_TEMPLATE: VerificationCodeTemplate =
  Object.freeze({
    version: ONBOARDING_VERIFICATION_CODE_TEMPLATE_VERSION,
    render(code: string): VerificationCodeMessage {
      return {
        subject: ONBOARDING_VERIFICATION_CODE_SUBJECT,
        html: `<p>Your verification code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`,
        text: `Your verification code is: ${code}

This code expires in 15 minutes.`,
      };
    },
  });
