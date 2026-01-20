import { supabase } from '@/integrations/supabase/client';

export interface InitializeTenantInput {
  p_user_id: string;
  p_school_name: string;
  p_country_code: string;
  p_currency: string;
  p_school_type: string;
  p_full_name: string;
  p_email: string;
}

export interface InitializeGroupTenantInput {
  p_user_id: string;
  p_organization_name: string;
  p_country_code: string;
  p_currency: string;
  p_full_name: string;
  p_email: string;
}

export interface InvitationData {
  id: string;
  tenant_id: string;
  invited_by: string;
  username: string;
  display_name: string;
  email: string | null;
  phone: string | null;
  role: string;
  department_id: string | null;
  class_id: string | null;
  status: string;
  invitation_token: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
  tenant_note: string | null;
}

export const setupService = {
  /**
   * Initializes a new tenant for a standalone school signup.
   */
  async initializeTenant(params: InitializeTenantInput): Promise<void> {
    const { error } = await supabase.rpc('initialize_tenant_for_signup', params);
    if (error) throw error;
  },

  /**
   * Initializes a new tenant/organization for a group signup.
   */
  async initializeGroupTenant(params: InitializeGroupTenantInput): Promise<void> {
    const { error } = await supabase.rpc('initialize_tenant_for_group_signup', params);
    if (error) throw error;
  },

  /**
   * Fetches an invitation by token.
   */
  async getInvitationByToken(token: string): Promise<InvitationData> {
    const { data, error } = await supabase
      .from("user_invitations_v2")
      .select("id, tenant_id, invited_by, username, display_name, email, phone, role, department_id, class_id, status, invitation_token, expires_at, accepted_at, created_at, tenant_note")
      .eq("invitation_token", token)
      .eq("status", "pending")
      .single();

    if (error) throw error;
    return data as InvitationData;
  },

  /**
   * Accepts a user invitation via RPC.
   */
  async acceptInvitation(invitationToken: string, userId: string): Promise<void> {
    const { error } = await supabase.rpc('accept_user_invitation', {
      p_invitation_token: invitationToken,
      p_user_id: userId,
    });
    if (error) throw error;
  },

  /**
   * Polls until the user's profile has a tenant_id assigned.
   */
  async waitForTenantSetup(userId: string): Promise<void> {
    let retries = 0;
    const maxRetries = 25;
    while (retries < maxRetries) {
      const { data: profileCheck } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", userId)
        .maybeSingle();

      if (profileCheck?.tenant_id) {
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
      retries++;
    }
    throw new Error("Timeout waiting for tenant setup");
  }
};
