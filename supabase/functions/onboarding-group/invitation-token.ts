// OWNER-INVITE-001 and keyed-digest token storage. Mirrors
// backend/src/onboarding/invitation-token.helper.ts: the same expiry, the same
// 64-hex token shape and the same HMAC-SHA256 hex digest under ENCRYPTION_KEY,
// so the NestJS acceptance lookup (which hashes the presented token) matches.

/** An invitation expires 72 hours after issue; a delivered token is never extended. */
export const INVITATION_EXPIRY_HOURS = 72;
export const INVITATION_EXPIRY_MS = INVITATION_EXPIRY_HOURS * 60 * 60 * 1000;

/** 244 bits of randomness from two v4 UUIDs; emailed once, never stored. */
export function issueInvitationToken(): string {
  return crypto.randomUUID().replace(/-/g, "") +
    crypto.randomUUID().replace(/-/g, "");
}

/** Domain separator; must match backend invitation-token.helper.ts exactly. */
const INVITATION_TOKEN_DIGEST_NAMESPACE = "invitation-token:v1";

/**
 * The only form persisted in user_invitations_v2.invitation_token: HMAC-SHA256
 * under the server-held ENCRYPTION_KEY (OWNER-INVITE-001 keyed hash). Fails
 * closed when the key is absent, so no token is persisted without it.
 */
export async function hashInvitationToken(token: string): Promise<string> {
  const secret = Deno.env.get("ENCRYPTION_KEY");
  if (!secret) throw new Error("Invitation token key is unavailable");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${INVITATION_TOKEN_DIGEST_NAMESPACE}\0${token}`),
  );
  return [...new Uint8Array(mac)].map((byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}
