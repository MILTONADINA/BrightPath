import { backendApi } from './backendApi';

export interface InitializeTenantInput {
  p_user_id: string;
  p_school_name: string;
  p_country_code: string;
  p_currency: string;
  p_school_type: string;
  p_full_name: string;
  p_email: string;
  p_timezone?: string;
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
    const slug = params.p_school_name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    await backendApi.post('/organization/initialize', {
      setupType: 'standalone',
      orgName: params.p_school_name,
      slug,
      countryPresetId: params.p_country_code,
      currency: params.p_currency,
      timezone: params.p_timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: 'en',
      principalName: params.p_full_name,
      email: params.p_email,
      // Was dropped — the tenant's institution level never reached the backend.
      schoolType: params.p_school_type,
    });
  },

  /**
   * Initializes a new tenant/organization for a group signup.
   */
  async initializeGroupTenant(params: InitializeGroupTenantInput): Promise<void> {
    const slug = params.p_organization_name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    await backendApi.post('/organization/initialize', {
      setupType: 'group',
      orgName: params.p_organization_name,
      slug,
      countryPresetId: params.p_country_code,
      currency: params.p_currency,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: 'en',
      principalName: params.p_full_name,
      email: params.p_email,
    });
  },

  /**
   * Fetches an invitation by token.
   * Routes through backend API (server-side Prisma query).
   */
  async getInvitationByToken(token: string): Promise<InvitationData> {
    const { data } = await backendApi.get(`/onboarding/invitation/${token}`);
    if (data.error) throw new Error(data.error);
    return data as InvitationData;
  },

  /**
   * Accepts a user invitation via backend API.
   * Server-side calls the accept_user_invitation RPC.
   */
  async acceptInvitation(invitationToken: string, _userId: string): Promise<void> {
    const { data } = await backendApi.post('/onboarding/invitation/accept', {
      invitationToken,
    });
    if (data.error) throw new Error(data.error);
  },

  /**
   * Polls until the user's profile has a tenant_id assigned.
   * Routes through backend API for profile status check.
   */
  async waitForTenantSetup(_userId: string): Promise<void> {
    let retries = 0;
    const maxRetries = 50;
    while (retries < maxRetries) {
      const { data: profileCheck } = await backendApi.get('/onboarding/profile-status');

      if (profileCheck?.tenant_id) {
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 400));
      retries++;
    }
    throw new Error("Timeout waiting for tenant setup");
  }
};
