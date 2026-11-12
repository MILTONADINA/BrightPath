import type { InvitationFailureClass } from './invitation-generic-failure.helper';

interface PrecheckInvitation {
  tenant_id: string;
  email: string | null;
  expires_at: Date;
}

interface PrecheckUser {
  tenant_id?: string;
  email?: string;
}

/**
 * Feature 96 (FR-009, US-96.3): classify why an invitation cannot be accepted
 * before any write. The class is for logs only; every non-null class answers
 * the same generic body. Contact text never links an identity: the caller's
 * verified e-mail must equal the bound address exactly (fail closed when the
 * JWT carries none), and an identity already bound to another tenant obtains
 * nothing.
 */
export function invitationAcceptPrecheck(
  invitation: PrecheckInvitation | null,
  user: PrecheckUser,
  now: Date,
): InvitationFailureClass | null {
  if (!invitation) return 'not_found_or_used';
  if (invitation.expires_at <= now) return 'expired';
  const invitationEmail = invitation.email?.toLowerCase();
  if (invitationEmail && invitationEmail !== user.email?.toLowerCase()) {
    return 'subject_mismatch';
  }
  if (user.tenant_id && user.tenant_id !== invitation.tenant_id) {
    return 'tenant_mismatch';
  }
  return null;
}
