/**
 * Feature 96 (BP-INVITATION-REVOKE-001) — presentation model for the portal
 * invitations list: access mirror, status derivation and copy.
 *
 * Access is presentation-only. It mirrors backend `FEATURE96_ROLE_GRANTS`
 * (backend/src/common/capabilities/feature96.capabilities.ts): the school
 * administrator roles hold BP-INVITATION-REVOKE-001:staff and the platform
 * operator holds BP-INVITATION-REVOKE-001:administrator. Deny by default: any
 * other actor sees no Revoke / Re-issue action. The server re-checks the
 * class, delegation ceiling and scope on every call (FR-011, FR-012).
 */
import type { InvitationReasonClass } from '@/lib/api/invitation-revoke';

export const INVITATION_REVOKE_ROLES: readonly string[] = [
  'admin',
  'principal',
  'owner',
  'platform_admin',
];

export function canUseInvitationActions(hasRole: (role: string) => boolean): boolean {
  return INVITATION_REVOKE_ROLES.some((role) => hasRole(role));
}

export type InvitationDisplayStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

/**
 * The four chips the screen shows. A pending row past its fixed expiry is
 * Expired; the legacy `cancelled` state is the pre-feature-96 revoke and is
 * shown as Revoked.
 */
export function invitationDisplayStatus(
  status: string,
  expiresAt: string,
  now: Date = new Date(),
): InvitationDisplayStatus {
  if (status === 'accepted') return 'accepted';
  if (status === 'revoked' || status === 'cancelled') return 'revoked';
  if (status === 'expired') return 'expired';
  return new Date(expiresAt).getTime() <= now.getTime() ? 'expired' : 'pending';
}

export type InvitationActionMode = 'revoke' | 'reissue';

export const INVITATION_ACTION_COPY = {
  status: {
    pending: 'Pending',
    accepted: 'Accepted',
    revoked: 'Revoked',
    expired: 'Expired',
  } satisfies Record<InvitationDisplayStatus, string>,
  revoke: {
    button: (name: string) => `Revoke invitation for ${name}`,
    title: 'Revoke invitation',
    body:
      'The emailed link will stop working immediately. The person will not be notified.',
    confirm: 'Revoke',
    done: 'Invitation revoked. The emailed link no longer works.',
  },
  reissue: {
    button: (name: string) => `Re-issue invitation for ${name}`,
    title: 'Re-issue invitation',
    body:
      'The emailed link will stop working immediately. A new invitation with a new 72-hour link is created and emailed.',
    confirm: 'Re-issue',
    done: 'A new invitation was issued. The old link no longer works.',
    deliveryNotConfirmed:
      'A new invitation was issued, but delivery is not confirmed. The old link no longer works.',
  },
  reasonLabel: 'Reason',
  cancel: 'Keep invitation',
  errors: {
    notRevocable:
      'This invitation can no longer be changed. It may have been accepted, revoked or expired. Refresh the list.',
    intentReused: 'This action was already used for a different request. Close and try again.',
    transport:
      'No answer arrived. Nothing is confirmed yet. Retry: the same request is replayed, not repeated.',
    denied: 'You do not have permission to change this invitation.',
    generic: 'The invitation could not be changed.',
  },
} as const;

export const INVITATION_REASON_LABELS: Record<InvitationReasonClass, string> = {
  sent_in_error: 'Sent in error',
  wrong_recipient: 'Wrong recipient',
  wrong_role: 'Wrong role',
  no_longer_required: 'No longer required',
  suspected_compromise: 'Link may be compromised',
};
