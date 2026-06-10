/**
 * Auth API - Invitations, Email Whitelist & Re-exports
 */

import { supabase } from '@/integrations/supabase/client';
import { backendApi } from '../backendApi';

// ============================================================================
// INVITATION FUNCTIONS
// ============================================================================

export interface UserInvitation {
    id: string; tenant_id: string; invited_by: string; username: string; display_name: string;
    email: string | null; phone: string | null; role: string; department_id: string | null;
    class_id: string | null; status: string; invitation_token: string; expires_at: string;
    accepted_at: string | null; created_at: string; tenant_note: string | null;
}

export async function fetchInvitationByToken(token: string): Promise<UserInvitation | null> {
    try { const { data } = await backendApi.get(`/invitations/${token}`); return data; } catch { return null; }
}

export async function signUpForInvitation(email: string, password: string, displayName: string, username: string): Promise<{ userId: string } | null> {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: displayName, username: username } } });
    if (error) throw error; return data.user ? { userId: data.user.id } : null;
}

export async function acceptInvitation(invitationToken: string, userId: string): Promise<boolean> {
    await backendApi.post('/onboarding/invitation/accept', { token: invitationToken, userId }); return true;
}

// ============================================================================
// RE-EXPORTS FROM TENANT.TS FOR BACKWARD COMPATIBILITY
// ============================================================================

export { fetchPlanDefinitions, upgradePlan } from '../tenant';

// ============================================================================
// EMAIL WHITELIST FUNCTIONS
// ============================================================================

export interface EmailWhitelistEntry {
    id: string; tenant_id: string; email: string; user_type: 'student' | 'parent' | 'staff';
    status: 'pending' | 'approved' | 'rejected'; created_at: string;
}

export async function fetchEmailWhitelist(tenantId: string): Promise<EmailWhitelistEntry[]> {
    try { const { data } = await backendApi.get(`/tenants/${tenantId}/email-whitelist`); return data || []; } catch { return []; }
}

export async function addEmailToWhitelist(entry: { tenant_id: string; email: string; user_type: 'student' | 'parent' | 'staff' }): Promise<EmailWhitelistEntry> {
    const { data } = await backendApi.post(`/tenants/${entry.tenant_id}/email-whitelist`, entry); return data;
}

export async function deleteEmailFromWhitelist(id: string): Promise<void> { await backendApi.delete(`/email-whitelist/${id}`); }
