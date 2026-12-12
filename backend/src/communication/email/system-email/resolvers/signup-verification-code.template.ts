/**
 * ONE rendering source for SIGNUP_VERIFICATION_CODE.
 *
 * The pre-tenant signup challenge has no tenant, but it is a system identity
 * message: the caller mints the code and holds it, the server resolver reloads
 * the challenge row and renders the reserved envelope. Slice B rejects a send
 * whose compatibility options differ from that envelope, so both sides derive
 * the bytes and the source identifier from this module instead of copies that
 * can drift.
 */
import { normalizeMailboxIdentifier } from '../../../../common/session-custody/budget-identifier.helper';
import type {
  VerificationCodeMessage,
  VerificationCodeTemplate,
} from './verification-code-resolution.helper';

export const SIGNUP_VERIFICATION_CODE_TEMPLATE_VERSION =
  'signup-verification-code-v1';
export const SIGNUP_VERIFICATION_CODE_SUBJECT =
  'Your BrightPath verification code';
/** The challenge row's `identifier` namespace for a pre-tenant signup code. */
export const SIGNUP_VERIFICATION_CODE_IDENTIFIER_PREFIX = 'email-verify:';

const MAILBOX = /^[^\s@<>,;\r\n]+@[^\s@<>,;\r\n]+\.[^\s@<>,;\r\n]+$/;

/** The one normalized mailbox a signup code may be addressed to. */
export function signupVerificationMailbox(email: string): string {
  return normalizeMailboxIdentifier(email);
}

/** Identifier stamped on the challenge row; the resolver reads it back. */
export function signupVerificationCodeIdentifier(email: string): string {
  return `${SIGNUP_VERIFICATION_CODE_IDENTIFIER_PREFIX}${signupVerificationMailbox(email)}`;
}

/** The stored mailbox of a challenge row, or null when it is not this purpose. */
export function signupVerificationCodeMailbox(
  identifier: string,
): string | null {
  if (typeof identifier !== 'string') return null;
  if (!identifier.startsWith(SIGNUP_VERIFICATION_CODE_IDENTIFIER_PREFIX))
    return null;
  const mailbox = identifier.slice(
    SIGNUP_VERIFICATION_CODE_IDENTIFIER_PREFIX.length,
  );
  return mailbox === mailbox.toLowerCase() && MAILBOX.test(mailbox)
    ? mailbox
    : null;
}

export const SIGNUP_VERIFICATION_CODE_TEMPLATE: VerificationCodeTemplate =
  Object.freeze({
    version: SIGNUP_VERIFICATION_CODE_TEMPLATE_VERSION,
    render(code: string): VerificationCodeMessage {
      return {
        subject: SIGNUP_VERIFICATION_CODE_SUBJECT,
        html: `<p>Your BrightPath email verification code is:</p>
      <p style="font-size:24px;font-weight:700;letter-spacing:3px">${code}</p>
      <p>It expires in 10 minutes. If you didn't request it, ignore this email.</p>`,
        text: `Your BrightPath email verification code is: ${code}

It expires in 10 minutes. If you didn't request it, ignore this email.`,
      };
    },
  });
