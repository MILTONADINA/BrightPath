import { createHmac, randomUUID } from 'crypto';
import { validatedSecret } from '../config/validated-secrets';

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

/** Domain separator so this key cannot be replayed against another ENCRYPTION_KEY use. */
const INVITATION_TOKEN_DIGEST_NAMESPACE = 'invitation-token:v1';

/**
 * Only this keyed digest is persisted in user_invitations_v2.invitation_token.
 * OWNER-INVITE-001 requires a keyed hash: an unkeyed SHA-256 of a known token
 * can be checked offline, so the digest is HMAC-SHA256 under the server-held
 * ENCRYPTION_KEY. The Edge writer computes the identical value. The raw token
 * exists in the delivered link and in request bodies, never at rest.
 */
export function hashInvitationToken(token: string): string {
  // FR-020: read through the validated configuration, never process.env.
  const secret = readValidatedSecret('Invitation token key is unavailable');
  return createHmac('sha256', secret)
    .update(INVITATION_TOKEN_DIGEST_NAMESPACE)
    .update('\0')
    .update(token, 'utf8')
    .digest('hex');
}

/** Validated ENCRYPTION_KEY; the error names the use, never the value. */
function readValidatedSecret(message: string): string {
  try {
    return validatedSecret('ENCRYPTION_KEY');
  } catch {
    throw new Error(message);
  }
}
