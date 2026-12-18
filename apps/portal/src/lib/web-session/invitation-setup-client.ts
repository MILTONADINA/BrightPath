/**
 * OWNER-INVITE-001 Option A / feature 05 US-05.3: the invitation setup step on
 * the BFF ceremony route. It lives beside bff-ceremonies-client (which owns the
 * recovery and setup-link calls) so neither module grows past the portal file
 * cap, and shares that module's error classification and password mirror.
 *
 * The invitation's own single-use token is the link secret; the typed address
 * is checked against the invitation's contact digest by the backend, which then
 * creates the provider subject (or sets nothing when one already exists) and
 * answers one generic body either way. A lost response is retried once with the
 * SAME intent_id, so nothing is completed twice.
 */
import { bffRequest, newIntentId, type FetchLike } from "./bff-session-http";
import {
  classifyCeremonyFailure,
  isValidRecoveryEmail,
  meetsCeremonyPasswordPolicy,
  type CeremonyResult,
} from "./bff-ceremonies-client";

/** Feature 21 invitation token (two UUIDs without dashes, 64 hex). */
const INVITATION_TOKEN = /^[0-9a-f]{64}$/;

const defaultFetch: FetchLike = (input, init) => globalThis.fetch(input, init);

export async function completeInvitationSetup(
  token: string,
  contactEmail: string,
  newPassword: string,
  fetcher: FetchLike = defaultFetch,
  intentId: string = newIntentId(),
): Promise<CeremonyResult<null>> {
  if (!INVITATION_TOKEN.test(token)) return { ok: false, failure: "link_invalid" };
  if (!isValidRecoveryEmail(contactEmail.trim())) {
    return { ok: false, failure: "rejected" };
  }
  if (!meetsCeremonyPasswordPolicy(newPassword)) {
    return { ok: false, failure: "password_policy" };
  }
  const request = {
    method: "POST" as const,
    path: "/setup/complete",
    body: {
      token,
      contact_email: contactEmail.trim(),
      new_password: newPassword,
      intent_id: intentId,
    },
  };
  let result = await bffRequest(fetcher, request);
  if (result.status === 0) result = await bffRequest(fetcher, request);
  if (result.status === 200) return { ok: true, value: null };
  return { ok: false, failure: classifyCeremonyFailure(result, false) };
}

/** True when the URL fragment marks the link as an invitation setup artifact. */
export function isInvitationSetupFragment(hash: string): boolean {
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  return params.get("purpose") === "setup";
}

/**
 * INV-AUTHZ-170: what the invitee still owes after a successful setup and a
 * fresh BFF sign-in. For a subject setup created, setup/complete already
 * consumed the invitation, bound the profile's tenant and wrote the grant in
 * one transaction (backend first-school-invitation-setup.helper.ts), so the
 * fresh session is tenant-bound and a later invitations/accept is a replay
 * the server refuses (409). Only an account that already existed is answered
 * with the same opaque 200 while the invitation stays pending; when that
 * account has no tenant yet, the server-derived tenantId is null and the
 * acceptance is still owed. Nothing else in the answer distinguishes the two.
 */
export function requiresInvitationAccept(principal: { tenantId: string | null }): boolean {
  return principal.tenantId === null;
}
