/** Staff invitation lifecycle actions used by the active management surface. */

import { backendApi } from "./backendApi";

/**
 * Resend an invitation
 */
export async function resendInvitation(id: string): Promise<{ success: boolean; error?: string }> {
  const { data } = await backendApi.post<{ success: boolean; error?: string }>(
    `/invitations/${id}/resend`
  );
  return data;
}

/**
 * Cancel an invitation
 */
export async function cancelInvitation(id: string): Promise<{ success: boolean; error?: string }> {
  const { data } = await backendApi.post<{ success: boolean; error?: string }>(
    `/invitations/${id}/cancel`
  );
  return data;
}
