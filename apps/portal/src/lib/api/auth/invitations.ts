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
    try { const { data } = await backendApi.get(`/onboarding/invitation/${token}`); return data; } catch { return null; }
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

// NOTE: There is no email-whitelist table or `/tenants/:id/email-whitelist`
// backend route. The live whitelist UI (EmailWhitelistManagement.tsx) uses the
// separate useEmailWhitelist hook against `/admin/email-whitelist`; these
// `/tenants/...` helpers are a legacy code path not wired to any rendered
// component. They are gated to no-op/empty so they cannot 404. Building the
// feature is a BLOCKED migration — no backing model exists.
export async function fetchEmailWhitelist(_tenantId: string): Promise<EmailWhitelistEntry[]> {
    return [];
}

export async function addEmailToWhitelist(_entry: { tenant_id: string; email: string; user_type: 'student' | 'parent' | 'staff' }): Promise<EmailWhitelistEntry> {
    throw new Error('Email whitelist is not available: no backing endpoint exists.');
}

export async function deleteEmailFromWhitelist(_id: string): Promise<void> {
    // BLOCKED: DELETE /email-whitelist/:id has no backend route and no
    // email_whitelist model exists (building it is a guarded migration). Gated
    // to a no-op so this legacy, unrendered code path cannot 404.
}
