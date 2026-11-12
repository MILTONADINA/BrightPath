/** Staff invitation lifecycle actions used by the active management surface. */

import { backendApi } from "./backendApi";

/*
 * Feature 96 FR-009: the same-row resend is removed. Re-send is revoke plus a
 * new invitation: use `reissueInvitation` / `revokeInvitation` from
 * `./invitation-revoke`.
 */

/**
 * Cancel an invitation
 */
export async function cancelInvitation(id: string): Promise<{ success: boolean; error?: string }> {
  const { data } = await backendApi.post<{ success: boolean; error?: string }>(
    `/invitations/${id}/cancel`
  );
  return data;
}
