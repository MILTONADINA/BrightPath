/**
 * Feature 21 one-time-link calls (owner ruling O10: email is off, staff hand
 * links over in person). Split from identity-api.ts to keep that file under the
 * portal size cap; same transport wrapper, same rules: nothing here queues,
 * caches, persists or replays, and no response is kept past its caller.
 */
import { backendApi } from "@/lib/api/backendApi";
import { withStepUp } from "@/lib/web-session/step-up-broker";
import { identityCall } from "./identity-api";
import type {
  IdentityInvitationIssued,
  IdentityInvitationReissueBody,
  IdentityRecoveryLinkBody,
  IdentityRecoveryLinkIssued,
} from "./identity-api-types";

/**
 * INV-SEC-221: replace a pending invitation whose one-time link was lost. The
 * response carries the new link once; nothing here keeps it.
 */
export function reissueIdentityInvitation(
  invitationId: string,
  body: IdentityInvitationReissueBody,
): Promise<IdentityInvitationIssued> {
  return identityCall(
    (headers) =>
      withStepUp("ROLE_GRANT", () =>
        backendApi.post<IdentityInvitationIssued>(
          `/identity/invitations/${encodeURIComponent(invitationId)}/reissue`,
          body,
          { headers },
        ),
      ),
    body.intent_id,
  );
}

/**
 * INV-SEC-220: a school administrator creates a one-time password-reset link
 * for a member of their school. The response carries the link once.
 */
export function createIdentityRecoveryLink(
  userId: string,
  body: IdentityRecoveryLinkBody,
): Promise<IdentityRecoveryLinkIssued> {
  return identityCall(
    (headers) =>
      withStepUp("ROLE_GRANT", () =>
        backendApi.post<IdentityRecoveryLinkIssued>(
          `/identity/users/${encodeURIComponent(userId)}/recovery-link`,
          body,
          { headers },
        ),
      ),
    body.intent_id,
  );
}
