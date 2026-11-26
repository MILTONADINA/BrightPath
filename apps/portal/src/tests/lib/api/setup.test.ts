/**
 * Tests for setup.ts API service layer
 *
 * Mocks backendApi and tests each method on setupService.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import { setupService } from '@/lib/api/setup';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);

describe('setupService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // initializeTenant
  // ==========================================================================

  describe('initializeTenant', () => {
    it('BP-INSTITUTION-MODEL-SEMANTICS-001 sends p_institution_level as institutionLevel', async () => {
      mockPost.mockResolvedValue({ data: {} } as never);
      await setupService.initializeTenant({
        p_user_id: 'user-1',
        p_school_name: 'Nairobi Academy',
        p_country_code: 'KE',
        p_currency: 'KES',
        p_school_type: 'primary',
        p_institution_level: 'primary',
        p_full_name: 'John Admin',
        p_email: 'admin@nairobi.edu',
      });
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body).toMatchObject({ schoolType: 'primary', institutionLevel: 'primary' });
    });

    it('should initialize a standalone tenant', async () => {
      mockPost.mockResolvedValue({ data: {} } as never);

      await setupService.initializeTenant({
        p_user_id: 'user-1',
        p_school_name: 'Nairobi Academy',
        p_country_code: 'KE',
        p_currency: 'KES',
        p_school_type: 'secondary',
        p_full_name: 'John Admin',
        p_email: 'admin@nairobi.edu',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/organization/initialize',
        expect.objectContaining({
          setupType: 'standalone',
          orgName: 'Nairobi Academy',
          slug: 'nairobi-academy',
          countryPresetId: 'KE',
          currency: 'KES',
          principalName: 'John Admin',
          email: 'admin@nairobi.edu',
        }),
      );
    });

    it('should generate slug from school name', async () => {
      mockPost.mockResolvedValue({ data: {} } as never);

      await setupService.initializeTenant({
        p_user_id: 'user-1',
        p_school_name: "  St. Mary's School  ",
        p_country_code: 'KE',
        p_currency: 'KES',
        p_school_type: 'primary',
        p_full_name: 'Jane Doe',
        p_email: 'jane@school.com',
      });

      const callBody = mockPost.mock.calls[0][1] as any;
      expect(callBody.slug).toBe('st-mary-s-school');
    });

    it('should use provided timezone', async () => {
      mockPost.mockResolvedValue({ data: {} } as never);

      await setupService.initializeTenant({
        p_user_id: 'user-1',
        p_school_name: 'Test School',
        p_country_code: 'KE',
        p_currency: 'KES',
        p_school_type: 'secondary',
        p_full_name: 'Admin',
        p_email: 'admin@test.com',
        p_timezone: 'Africa/Nairobi',
      });

      const callBody = mockPost.mock.calls[0][1] as any;
      expect(callBody.timezone).toBe('Africa/Nairobi');
    });

    it('should use system timezone when not provided', async () => {
      mockPost.mockResolvedValue({ data: {} } as never);

      await setupService.initializeTenant({
        p_user_id: 'user-1',
        p_school_name: 'Test School',
        p_country_code: 'KE',
        p_currency: 'KES',
        p_school_type: 'secondary',
        p_full_name: 'Admin',
        p_email: 'admin@test.com',
      });

      const callBody = mockPost.mock.calls[0][1] as any;
      expect(callBody.timezone).toBeDefined();
      expect(typeof callBody.timezone).toBe('string');
    });
  });

  // ==========================================================================
  // initializeGroupTenant
  // ==========================================================================

  describe('initializeGroupTenant', () => {
    it('should initialize a group tenant', async () => {
      const receipt = {
        success: true as const,
        tenant_id: 'tenant-1',
        organization_id: 'organization-1',
      };
      mockPost.mockResolvedValue({ data: receipt } as any);

      const result = await setupService.initializeGroupTenant({
        p_user_id: 'user-1',
        p_organization_name: 'Education Group Ltd',
        p_country_code: 'NG',
        p_currency: 'NGN',
        p_full_name: 'Group Admin',
        p_email: 'admin@group.com',
        p_timezone: 'Africa/Lagos',
        p_phone: '+2347000000000',
        p_region: 'Lagos',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/organization/initialize',
        expect.objectContaining({
          setupType: 'group',
          orgName: 'Education Group Ltd',
          slug: 'education-group-ltd',
          countryPresetId: 'NG',
          currency: 'NGN',
          principalName: 'Group Admin',
          email: 'admin@group.com',
          timezone: 'Africa/Lagos',
          phone: '+2347000000000',
          address: 'Lagos',
        }),
      );
      expect(result).toEqual(receipt);
    });

    it('should generate slug from organization name', async () => {
      mockPost.mockResolvedValue({ data: {} } as never);

      await setupService.initializeGroupTenant({
        p_user_id: 'user-1',
        p_organization_name: 'ABC & XYZ Schools',
        p_country_code: 'GH',
        p_currency: 'GHS',
        p_full_name: 'Admin',
        p_email: 'admin@abc.com',
      });

      const callBody = mockPost.mock.calls[0][1] as any;
      expect(callBody.slug).toBe('abc-xyz-schools');
    });
  });

  // ==========================================================================
  // getInvitationByToken
  // ==========================================================================

  describe('getInvitationByToken', () => {
    it('should fetch invitation by token', async () => {
      const invitation = {
        username: 'johndoe',
        display_name: 'John Doe',
        email: 'john@example.com',
        role: 'teacher',
        status: 'pending',
        expires_at: '2099-01-01T00:00:00.000Z',
      };
      mockGet.mockResolvedValue({ data: invitation } as any);

      const result = await setupService.getInvitationByToken('abc123');

      expect(mockGet).toHaveBeenCalledWith('/onboarding/invitation/abc123');
      expect(result).toEqual(invitation);
    });

    it('should throw on error response', async () => {
      mockGet.mockResolvedValue({ data: { error: 'Token expired' } } as any);

      await expect(
        setupService.getInvitationByToken('expired-token'),
      ).rejects.toThrow('Token expired');
    });
  });

  // ==========================================================================
  // acceptInvitation
  // ==========================================================================

  describe('acceptInvitation', () => {
    it('should accept an invitation', async () => {
      mockPost.mockResolvedValue({ data: {} } as never);

      await setupService.acceptInvitation('token-123');

      expect(mockPost).toHaveBeenCalledWith('/onboarding/invitation/accept', {
        invitationToken: 'token-123',
      });
    });

    it('should throw on error response', async () => {
      mockPost.mockResolvedValue({
        data: { error: 'Already accepted' },
      } as any);

      await expect(setupService.acceptInvitation('token-123')).rejects.toThrow(
        'Already accepted',
      );
    });
  });

  // ==========================================================================
  // waitForTenantSetup
  // ==========================================================================

  describe('waitForTenantSetup', () => {
    it('should resolve when tenant_id is set', async () => {
      mockGet.mockResolvedValue({ data: { tenant_id: 'tenant-1' } } as any);

      await expect(
        setupService.waitForTenantSetup('user-1'),
      ).resolves.toBeUndefined();

      expect(mockGet).toHaveBeenCalledWith('/onboarding/profile-status');
    });

    it('should poll multiple times until tenant_id appears', async () => {
      mockGet
        .mockResolvedValueOnce({ data: { tenant_id: null } } as any)
        .mockResolvedValueOnce({ data: { tenant_id: null } } as any)
        .mockResolvedValueOnce({ data: { tenant_id: 'tenant-1' } } as any);

      await setupService.waitForTenantSetup('user-1');

      expect(mockGet).toHaveBeenCalledTimes(3);
    });

    it('keeps polling through a transient profile-status failure until the tenant is assigned', async () => {
      mockGet
        .mockRejectedValueOnce(new Error('503 from profile-status'))
        .mockResolvedValueOnce({ data: { tenant_id: 'tenant-1' } } as any);

      await expect(setupService.waitForTenantSetup('user-1')).resolves.toBeUndefined();

      expect(mockGet).toHaveBeenCalledTimes(2);
    });

    it('should throw timeout error after max retries', async () => {
      // Track how many times get is called
      let callCount = 0;
      mockGet.mockImplementation(async () => {
        callCount++;
        return { data: { tenant_id: null } } as any;
      });

      // Override setTimeout to be instant during this test
      const originalSetTimeout = globalThis.setTimeout;
      globalThis.setTimeout = ((fn: (...args: unknown[]) => void) => {
        fn();
        return 0;
      }) as any;

      try {
        await expect(setupService.waitForTenantSetup('user-1')).rejects.toThrow(
          'Timeout waiting for tenant setup',
        );
        expect(callCount).toBe(50); // maxRetries
      } finally {
        globalThis.setTimeout = originalSetTimeout;
      }
    }, 10000);
  });
});
