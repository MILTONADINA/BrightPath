import { createHash, randomUUID } from 'crypto';

/**
 * OWNER-INVITE-001: an invitation expires 72 hours after issue. The expiry is
 * fixed at issue and a delivered token is never extended; re-send re-issues.
 */
export const INVITATION_EXPIRY_HOURS = 72;
export const INVITATION_EXPIRY_MS = INVITATION_EXPIRY_HOURS * 60 * 60 * 1000;

/** 244 bits of randomness from two v4 UUIDs; emailed once, never stored. */
export function issueInvitationToken(): string {
  return randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
}

/**
 * Only this digest is persisted in user_invitations_v2.invitation_token. The
 * raw token exists in the delivered link and in request bodies, never at rest.
 */
export function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
