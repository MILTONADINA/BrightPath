/**
 * Invitations API Service
 * Handles user invitation management via backend API
 */

import { backendApi } from "./backendApi";
import {
  getRedeemableInvitationEmail,
  INVITATION_EMAIL_REQUIRED_MESSAGE,
} from "@/lib/invitations/invitationEmail";

export interface InvitationData {
  username: string;
  display_name: string;
  email: string;
  phone?: string;
  role: string;
  department_id?: string;
  class_id?: string;
  tenant_note?: string;
  expires_hours?: number;
}

export interface Invitation {
  id: string;
  tenant_id: string;
  invited_by: string | null;
  username: string;
  display_name: string;
  email: string | null;
  phone: string | null;
  role: string;
  department_id: string | null;
  class_id: string | null;
  invitation_token: string;
  status: "pending" | "accepted" | "cancelled" | "expired";
  expires_at: string;
  accepted_at: string | null;
  tenant_note: string | null;
  created_at: string;
  updated_at?: string;
}

export interface InvitationResult {
  success: boolean;
  invitation?: Invitation;
  tempPassword?: string;
  error?: string;
}

/**
 * List invitations for the current tenant
 */
export async function fetchInvitations(tenantId: string, status?: string): Promise<Invitation[]> {
  const { data } = await backendApi.get<Invitation[]>("/invitations", {
    params: { tenantId, status },
  });
  return data;
}

/**
 * Create a new invitation.
 *
 * Maps to the backend CreateInvitationDto (POST /onboarding/invitations).
 * Only DTO-whitelisted fields are sent — the global ValidationPipe runs with
 * forbidNonWhitelisted, so any extra key (e.g. department_id, class_id,
 * tenant_note) would be rejected. `expires_hours` maps to `expires_in_hours`.
 */
export async function createInvitation(invitation: InvitationData): Promise<InvitationResult> {
  const email = getRedeemableInvitationEmail(invitation.email);
  if (!email) {
    throw new Error(INVITATION_EMAIL_REQUIRED_MESSAGE);
  }

  const payload: Record<string, unknown> = {
    email,
    role: invitation.role,
  };
  if (invitation.username !== undefined) payload.username = invitation.username;
  if (invitation.display_name !== undefined) payload.display_name = invitation.display_name;
  if (invitation.phone !== undefined) payload.phone = invitation.phone;
  if (invitation.expires_hours !== undefined) payload.expires_in_hours = invitation.expires_hours;

  const { data } = await backendApi.post<InvitationResult>("/onboarding/invitations", payload);
  return data;
}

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

/**
 * Get invitation by token (public endpoint usually, but typically used in acceptance flow)
 */
export async function getInvitationByToken(token: string): Promise<Invitation | null> {
  try {
    const { data } = await backendApi.get<Invitation>(`/onboarding/invitation/${token}`);
    return data;
  } catch {
    return null;
  }
}
