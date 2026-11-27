import { randomUUID } from 'crypto';
import {
  purposeDigest,
  purposeDigestCandidates,
} from '../common/purpose-keys.helper';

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

/** Domain separator inside the INVITATION_TOKEN purpose. */
const INVITATION_TOKEN_DIGEST_NAMESPACE = 'invitation-token:v1';

/**
 * Only this keyed digest is persisted in user_invitations_v2.invitation_token.
 * OWNER-INVITE-001 requires a keyed hash: an unkeyed SHA-256 of a known token
 * can be checked offline, so the digest is HMAC-SHA256. FR-005: the key is the
 * dedicated INVITATION_TOKEN purpose key (HKDF from the validated root), never
 * the raw ENCRYPTION_KEY. The raw token exists in the delivered link and in
 * request bodies, never at rest.
 *
 * The Edge writer must derive the identical purpose key before it issues
 * tokens (see the feature 80 wiring notes); until then the Edge path is the
 * legacy form, accepted only inside the bounded legacy-digest window.
 */
export function hashInvitationToken(token: string): string {
  try {
    return purposeDigest('INVITATION_TOKEN', [
      INVITATION_TOKEN_DIGEST_NAMESPACE,
      token,
    ]);
  } catch {
    throw new Error('Invitation token key is unavailable');
  }
}

/**
 * Digests a stored invitation may carry: the purpose-key digest, plus the
 * legacy raw-root digest only while PURPOSE_KEY_LEGACY_DIGEST_UNTIL is open.
 * Lookups use `{ in: invitationTokenDigestCandidates(token) }`.
 */
export function invitationTokenDigestCandidates(token: string): string[] {
  try {
    return purposeDigestCandidates('INVITATION_TOKEN', [
      INVITATION_TOKEN_DIGEST_NAMESPACE,
      token,
    ]);
  } catch {
    throw new Error('Invitation token key is unavailable');
  }
}
