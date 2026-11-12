/**
 * Feature 96 (FR-008, FR-009, US-96.3, SC-004): every invalid-link cause —
 * unknown, revoked, expired, already used, replayed, re-issued, swapped
 * subject, different e-mail, other tenant — answers the SAME generic body, so
 * a response never tells an attacker (or a confused invitee) which rule
 * refused. The cause is logged as a class with the invitation id only.
 */
export const INVITATION_INVALID_CODE = 'INVITATION.INVALID';

export const INVITATION_INVALID_MESSAGE =
  'This invitation link is not valid. Ask your administrator for a new invitation.';

export interface GenericInvitationFailure {
  success: false;
  error: string;
}

export function genericInvitationFailure(): GenericInvitationFailure {
  return { success: false, error: INVITATION_INVALID_MESSAGE };
}

/** Failure classes used only in server logs and metrics, never in bodies. */
export type InvitationFailureClass =
  | 'not_found_or_used'
  | 'expired'
  | 'subject_mismatch'
  | 'tenant_mismatch'
  | 'claim_lost'
  | 'guard'
  | 'internal';

export function invitationFailureLogLine(
  failureClass: InvitationFailureClass,
  invitationId?: string | null,
): string {
  return `invitation accept failed class=${failureClass}${
    invitationId ? ` invitation_id=${invitationId}` : ''
  }`;
}

/**
 * E-mail masking for the pre-principal preview (Screen Requirements: "a masked
 * address, for example j***@example.org, never the full address").
 */
export function maskInvitationEmail(email: string | null): string | null {
  if (!email) return null;
  const at = email.lastIndexOf('@');
  if (at <= 0) return '***';
  return `${email[0]}***${email.slice(at)}`;
}
