/**
 * Tests for user-context.ts API service layer.
 * Identity comes from the BFF web session, not a provider session.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const web = vi.hoisted(() => ({
  currentWebSessionPrincipal: vi.fn(() => null as null | Record<string, unknown>),
  webSessionStatus: vi.fn(),
}));

const supabaseAuth = vi.fn();
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: new Proxy({}, { get: () => supabaseAuth }) },
}));

vi.mock('@/lib/api/auth/web-session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/auth/web-session')>(
    '@/lib/api/auth/web-session',
  );
  return { ...actual, ...web };
});

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  getCurrentUser,
  getCurrentUserProfile,
  getCurrentTenantId,
} from '@/lib/api/user-context';

const mockGet = vi.mocked(backendApi.get);

const principal = {
  userId: 'user-1',
  tenantId: 'tenant-1',
  role: 'principal',
  mustChangePassword: false,
  assurance: 'aal1' as const,
  mfaRequired: false,
};

describe('User Context API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    web.currentWebSessionPrincipal.mockReturnValue(null);
  });

  describe('getCurrentUser', () => {
    it('returns the current authenticated user from the BFF principal', async () => {
      web.webSessionStatus.mockResolvedValue(principal);
      const result = await getCurrentUser();
      expect(web.webSessionStatus).toHaveBeenCalled();
      expect(result?.id).toBe('user-1');
      expect(JSON.stringify(result)).not.toContain('access_token');
      expect(JSON.stringify(result)).not.toContain('provider-');
      expect(supabaseAuth).not.toHaveBeenCalled();
    });

    it('returns null when no user is authenticated', async () => {
      web.webSessionStatus.mockResolvedValue(null);
      const result = await getCurrentUser();
      expect(result).toBeNull();
      expect(supabaseAuth).not.toHaveBeenCalled();
    });

    it('rethrows an outage instead of treating it as signed out', async () => {
      web.webSessionStatus.mockRejectedValue(new Error('Auth error'));
      await expect(getCurrentUser()).rejects.toThrow('Auth error');
      expect(supabaseAuth).not.toHaveBeenCalled();
    });
  });

  describe('getCurrentUserProfile', () => {
    it('returns user and profile when both exist', async () => {
      const profile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        role: 'principal',
        status: 'active',
        created_at: '',
        updated_at: '',
      };
      web.webSessionStatus.mockResolvedValue(principal);
      mockGet.mockResolvedValue({ data: profile });

      const result = await getCurrentUserProfile();
      expect(result?.user.id).toBe('user-1');
      expect(result?.profile.tenant_id).toBe('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
      expect(supabaseAuth).not.toHaveBeenCalled();
    });

    it('returns null when user is not authenticated', async () => {
      web.webSessionStatus.mockResolvedValue(null);
      const result = await getCurrentUserProfile();
      expect(result).toBeNull();
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('rethrows an outage instead of reporting no profile', async () => {
      web.webSessionStatus.mockRejectedValue(new Error('Session expired'));
      await expect(getCurrentUserProfile()).rejects.toThrow('Session expired');
      expect(mockGet).not.toHaveBeenCalled();
      expect(supabaseAuth).not.toHaveBeenCalled();
    });
  });

  describe('getCurrentTenantId', () => {
    it('returns the tenant ID from user profile', async () => {
      const profile = {
        id: 'user-1',
        tenant_id: 'tenant-abc',
        role: 'admin',
        status: 'active',
        created_at: '',
        updated_at: '',
      };
      web.webSessionStatus.mockResolvedValue(principal);
      mockGet.mockResolvedValue({ data: profile });

      const result = await getCurrentTenantId();
      expect(result).toBe('tenant-abc');
    });

    it('returns null when not authenticated', async () => {
      web.webSessionStatus.mockResolvedValue(null);
      const result = await getCurrentTenantId();
      expect(result).toBeNull();
    });

    it('returns null when profile has no tenant_id', async () => {
      const profile = { id: 'user-1', tenant_id: null, role: 'guest', status: 'active', created_at: '', updated_at: '' };
      web.webSessionStatus.mockResolvedValue(principal);
      mockGet.mockResolvedValue({ data: profile });

      const result = await getCurrentTenantId();
      expect(result).toBeNull();
    });
  });
});
