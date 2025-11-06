/**
 * Invitation Service
 * Phase 1: Create and manage username-based invitations
 */

import { supabase } from "@/integrations/supabase/client.ts";
import { checkRateLimit, recordUsage } from "@/lib/rate-limiting/rateLimitService";

export interface InvitationData {
  username: string;
  display_name: string;
  email?: string;
  phone?: string;
  role: string;
  department_id?: string;
  class_id?: string;
  tenant_note?: string;
  expires_hours?: number; // Default 72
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
  status: string;
  expires_at: string;
  accepted_at: string | null;
  tenant_note: string | null;
  created_at: string;
}

/**
 * Generate a secure random password
 */
function generateTempPassword(): string {
  const length = 16;
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);

  let password = '';
  for (let i = 0; i < length; i++) {
    password += charset[array[i] % charset.length];
  }

  // Ensure complexity
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*]/.test(password);

  if (hasLower && hasUpper && hasNumber && hasSpecial) {
    return password;
  }

  // Regenerate if not complex enough
  return generateTempPassword();
}

/**
 * Generate invitation token
 */
function generateInvitationToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Create a new invitation
 * Edge function should be called to actually send the invite
 */
export async function createInvitation(
  invitation: InvitationData
): Promise<{ success: boolean; invitation?: Invitation; tempPassword?: string; error?: string }> {
  try {
    // Check rate limit before creating invitation
    const rateLimit = await checkRateLimit('invite_send', 1);
    if (!rateLimit.allowed) {
      return {
        success: false,
        error: rateLimit.message || 'Invitation rate limit exceeded. Please try again later.'
      };
    }

    const tempPassword = generateTempPassword();
    const token = generateInvitationToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + (invitation.expires_hours || 72));

    // Hash password using bcrypt via edge function
    // For now, we'll call an edge function to create the invitation with hashed password
    const { data, error } = await supabase.functions.invoke('create-invitation', {
      body: {
        ...invitation,
        temp_password: tempPassword,
        invitation_token: token,
        expires_at: expiresAt.toISOString()
      }
    });

    if (error) throw error;

    // Record usage after successful creation
    await recordUsage('invite_send', 1);

    return {
      success: true,
      invitation: data.invitation,
      tempPassword // Return to caller for delivery
    };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Create invitation error:', error);
    const message = error instanceof Error ? error.message : 'Failed to create invitation';
    return {
      success: false,
      error: message
    };
  }
}

/**
 * Get invitation by token
 */
export async function getInvitationByToken(token: string): Promise<Invitation | null> {
  try {
    const { data, error } = await (supabase as Record<string, unknown>)
      .from('user_invitations_v2')
      .select('id, tenant_id, invited_by, username, display_name, email, phone, role, department_id, class_id, status, created_at, expires_at, accepted_at, invitation_token, tenant_note')
      .eq('invitation_token', token)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (error) throw error;
    return data as Invitation | null;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Get invitation error:', error);
    return null;
  }
}

/**
 * List invitations for current tenant
 */
export async function listInvitations(tenantId?: string, status?: string): Promise<Invitation[]> {
  try {
    let query = (supabase as Record<string, unknown>)
      .from('user_invitations_v2')
      .select('id, tenant_id, invited_by, username, display_name, email, phone, role, department_id, class_id, status, created_at, expires_at, accepted_at, invitation_token, tenant_note')
      .order('created_at', { ascending: false });

    if (tenantId) {
      query = query.eq('tenant_id', tenantId);
    }

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as Invitation[];
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('List invitations error:', error);
    return [];
  }
}

/**
 * Resend invitation (extends expiry and optionally sends email)
 */
export async function resendInvitation(invitationId: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Extend expiry by 72 hours from now
    const newExpiresAt = new Date();
    newExpiresAt.setHours(newExpiresAt.getHours() + 72);

    const { error } = await (supabase as Record<string, unknown>)
      .from('user_invitations_v2')
      .update({
        expires_at: newExpiresAt.toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', invitationId)
      .eq('status', 'pending');

    if (error) throw error;

    // Email notification - optional feature; can be enabled via edge function
    // await supabase.functions.invoke('send-invitation-email', {
    //   body: { invitation_id: invitationId }
    // });

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Resend invitation error:', error);
    return {
      success: false,
      error: (error instanceof Error ? error.message : String(error)) || 'Failed to resend invitation'
    };
  }
}

/**
 * Cancel invitation
 */
export async function cancelInvitation(invitationId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await (supabase as Record<string, unknown>)
      .from('user_invitations_v2')
      .update({ status: 'cancelled' })
      .eq('id', invitationId)
      .eq('status', 'pending');

    if (error) throw error;
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Cancel invitation error:', error);
    return {
      success: false,
      error: (error instanceof Error ? error.message : String(error)) || 'Failed to cancel invitation'
    };
  }
}

/**
 * Accept invitation and create account
 * This should be called via edge function for security
 */
export async function acceptInvitation(
  token: string,
  tempPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('accept-invitation', {
      body: {
        token,
        temp_password: tempPassword,
        new_password: newPassword
      }
    });

    if (error) throw error;
    if (!data.success) {
      return { success: false, error: data.error };
    }

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Accept invitation error:', error);
    return {
      success: false,
      error: (error instanceof Error ? error.message : String(error)) || 'Failed to accept invitation'
    };
  }
}
