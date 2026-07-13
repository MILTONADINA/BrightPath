/**
 * Tests for user-context.ts API service layer
 *
 * Mocks supabase auth and backendApi, tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import { supabase } from '@/integrations/supabase/client';
import { backendApi } from '@/lib/api/backendApi';
import {
  getCurrentUser,
  getCurrentUserProfile,
  getCurrentTenantId,
} from '@/lib/api/user-context';

const mockAuthGetUser = vi.mocked(supabase.auth.getUser);
const mockGet = vi.mocked(backendApi.get);

describe('User Context API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // getCurrentUser
  // ============================================================================

  describe('getCurrentUser', () => {
    it('returns the current authenticated user', async () => {
      const user = { id: 'user-1', email: 'alice@example.com' };
      mockAuthGetUser.mockResolvedValue({ data: { user } as any, error: null });
      const result = await getCurrentUser();
      expect(supabase.auth.getUser).toHaveBeenCalled();
      expect(result?.id).toBe('user-1');
    });

    it('returns null when no user is authenticated', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: null } as any, error: null });
      const result = await getCurrentUser();
      expect(result).toBeNull();
    });

    it('throws when supabase returns an error', async () => {
      mockAuthGetUser.mockResolvedValue({
        data: { user: null } as any,
        error: new Error('Auth error') as any,
      });
      await expect(getCurrentUser()).rejects.toThrow('Auth error');
    });
  });

  // ============================================================================
  // getCurrentUserProfile
  // ============================================================================

  describe('getCurrentUserProfile', () => {
    it('returns user and profile when both exist', async () => {
      const user = { id: 'user-1', email: 'alice@example.com' };
      const profile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        role: 'principal',
        status: 'active',
        created_at: '',
        updated_at: '',
      };
      mockAuthGetUser.mockResolvedValue({ data: { user } as any, error: null });
      mockGet.mockResolvedValue({ data: profile });

      const result = await getCurrentUserProfile();
      expect(result?.user.id).toBe('user-1');
      expect(result?.profile.tenant_id).toBe('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
    });

    it('returns null when user is not authenticated', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: null } as any, error: null });
      const result = await getCurrentUserProfile();
      expect(result).toBeNull();
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('returns null when supabase auth returns error', async () => {
      mockAuthGetUser.mockResolvedValue({
        data: { user: null } as any,
        error: new Error('Session expired') as any,
      });
      const result = await getCurrentUserProfile();
      expect(result).toBeNull();
    });
  });

  // ============================================================================
  // getCurrentTenantId
  // ============================================================================

  describe('getCurrentTenantId', () => {
    it('returns the tenant ID from user profile', async () => {
      const user = { id: 'user-1', email: 'alice@example.com' };
      const profile = {
        id: 'user-1',
        tenant_id: 'tenant-abc',
        role: 'admin',
        status: 'active',
        created_at: '',
        updated_at: '',
      };
      mockAuthGetUser.mockResolvedValue({ data: { user } as any, error: null });
      mockGet.mockResolvedValue({ data: profile });

      const result = await getCurrentTenantId();
      expect(result).toBe('tenant-abc');
    });

    it('returns null when not authenticated', async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: null } as any, error: null });
      const result = await getCurrentTenantId();
      expect(result).toBeNull();
    });

    it('returns null when profile has no tenant_id', async () => {
      const user = { id: 'user-1', email: 'alice@example.com' };
      const profile = { id: 'user-1', tenant_id: null, role: 'guest', status: 'active', created_at: '', updated_at: '' };
      mockAuthGetUser.mockResolvedValue({ data: { user } as any, error: null });
      mockGet.mockResolvedValue({ data: profile });

      const result = await getCurrentTenantId();
      expect(result).toBeNull();
    });
  });
});
