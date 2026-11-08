// OWNER-INVITE-001 and digest-only token storage. Mirrors
// backend/src/onboarding/invitation-token.helper.ts: the same expiry, the same
// 64-hex token shape and the same SHA-256 hex digest, so the NestJS acceptance
// lookup (which hashes the presented token) matches the stored value.

/** An invitation expires 72 hours after issue; a delivered token is never extended. */
export const INVITATION_EXPIRY_HOURS = 72;
export const INVITATION_EXPIRY_MS = INVITATION_EXPIRY_HOURS * 60 * 60 * 1000;

/** 244 bits of randomness from two v4 UUIDs; emailed once, never stored. */
export function issueInvitationToken(): string {
  return crypto.randomUUID().replace(/-/g, "") +
    crypto.randomUUID().replace(/-/g, "");
}

/** The only form persisted in user_invitations_v2.invitation_token. */
export async function hashInvitationToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return [...new Uint8Array(digest)].map((byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}
