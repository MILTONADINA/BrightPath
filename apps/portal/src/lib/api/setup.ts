import { backendApi } from './backendApi';
import type { InstitutionLevel } from '@/lib/constants/institution-levels';

export interface InitializeTenantInput {
  p_user_id: string;
  p_school_name: string;
  p_country_code: string;
  p_currency: string;
  p_school_type: string;
  p_full_name: string;
  p_email: string;
  p_timezone?: string;
  p_address?: string;
  /** schools.level of the new leaf; never derived from p_school_type. */
  p_institution_level?: InstitutionLevel;
}

export interface InitializeGroupTenantInput {
  p_user_id: string;
  p_organization_name: string;
  p_country_code: string;
  p_currency: string;
  p_full_name: string;
  p_email: string;
  p_timezone?: string;
  p_phone?: string;
  p_region?: string;
}

export interface InitializeOrganizationResult {
  success: true;
  tenant_id: string;
  organization_id: string;
}

export interface InvitationData {
  username: string;
  display_name: string;
  email: string | null;
  role: string;
  status: string;
  expires_at: string;
}

export const setupService = {
  /**
   * Initializes a new tenant for a standalone school signup.
   */
  async initializeTenant(
    params: InitializeTenantInput,
  ): Promise<InitializeOrganizationResult> {
    const slug = params.p_school_name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const { data } = await backendApi.post<InitializeOrganizationResult>(
      '/organization/initialize',
      {
        setupType: 'standalone',
        orgName: params.p_school_name,
        slug,
        countryPresetId: params.p_country_code,
        currency: params.p_currency,
        timezone:
          params.p_timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        locale: 'en',
        principalName: params.p_full_name,
        email: params.p_email,
        address: params.p_address,
        // Was dropped — the tenant's institution level never reached the backend.
        schoolType: params.p_school_type,
        ...(params.p_institution_level
          ? { institutionLevel: params.p_institution_level }
          : {}),
      },
    );
    return data;
  },

  /**
   * Initializes a new tenant/organization for a group signup.
   */
  async initializeGroupTenant(
    params: InitializeGroupTenantInput,
  ): Promise<InitializeOrganizationResult> {
    const slug = params.p_organization_name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const { data } = await backendApi.post<InitializeOrganizationResult>(
      '/organization/initialize',
      {
        setupType: 'group',
        orgName: params.p_organization_name,
        slug,
        countryPresetId: params.p_country_code,
        currency: params.p_currency,
        timezone:
          params.p_timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        locale: 'en',
        principalName: params.p_full_name,
        email: params.p_email,
        phone: params.p_phone,
        address: params.p_region,
      },
    );
    return data;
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
  async acceptInvitation(invitationToken: string): Promise<void> {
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
      // The backend answers a database failure with an error (INV-TRUTH-001),
      // not with null tenant fields. A failed read is "not assigned yet", so
      // keep polling instead of aborting the whole setup on one transient error.
      let tenantId: string | null | undefined = null;
      try {
        const { data: profileCheck } = await backendApi.get(
          '/onboarding/profile-status',
        );
        tenantId = profileCheck?.tenant_id;
      } catch {
        tenantId = null;
      }

      if (tenantId) {
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 400));
      retries++;
    }
    throw new Error('Timeout waiting for tenant setup');
  },
};
