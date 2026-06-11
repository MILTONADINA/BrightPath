/**
 * Tests for useProfileManager hook
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mock supabase
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      signOut: vi.fn().mockResolvedValue({}),
    },
  },
}));

// Mock backendApi
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: null }),
  },
}));

// Mock production logger
vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock auth-utils
vi.mock('@/contexts/auth-utils', () => ({
  normalizeRoles: vi.fn((roles: unknown[]) => roles),
}));

import { useProfileManager } from '@/contexts/useProfileManager';
import { backendApi } from '@/lib/api/backendApi';
import { supabase } from '@/integrations/supabase/client';

describe('useProfileManager', () => {
  const mockSetProfile = vi.fn();
  const mockSetRoles = vi.fn();
  const mockSetUser = vi.fn();
  const mockSetSession = vi.fn();
  const mockSetIsLoading = vi.fn();
  const mockNavigate = vi.fn();

  const defaultCallbacks = {
    user: { id: 'user1', user_metadata: { role: 'admin', full_name: 'Test User' }, email: 'test@test.com' } as any,
    setProfile: mockSetProfile,
    setRoles: mockSetRoles,
    setUser: mockSetUser,
    setSession: mockSetSession,
    setIsLoading: mockSetIsLoading,
    navigate: mockNavigate,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Fully reset the backendApi.get mock between tests. Several tests queue
    // responses with mockResolvedValueOnce; because roles are now fetched via a
    // raw fetch() (not backendApi.get), a test's second queued "once" can go
    // unconsumed and LEAK into the next test, making it read the wrong profile.
    // mockReset drains the queue; we then restore the safe default.
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.get).mockResolvedValue({ data: null } as any);
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should return fetchUserData function', () => {
    const { result } = renderHook(() => useProfileManager(defaultCallbacks));
    expect(result.current.fetchUserData).toBeDefined();
    expect(typeof result.current.fetchUserData).toBe('function');
  });

  describe('fetchUserData', () => {
    it('should handle invalid userId', async () => {
      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('', undefined);
      });

      expect(mockSetProfile).toHaveBeenCalledWith(null);
      expect(mockSetRoles).toHaveBeenCalledWith([]);
      expect(mockSetIsLoading).toHaveBeenCalledWith(false);
    });

    it('should handle empty string userId after trim', async () => {
      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('   ', undefined);
      });

      expect(mockSetProfile).toHaveBeenCalledWith(null);
      expect(mockSetRoles).toHaveBeenCalledWith([]);
    });

    it('should fetch profile and set it when successful', async () => {
      const mockProfile = {
        id: 'user1',
        tenant_id: 'tenant1',
        school_id: 'school1',
        full_name: 'Test User',
        email: 'test@test.com',
        status: 'active',
      };
      vi.mocked(backendApi.get)
        .mockResolvedValueOnce({ data: mockProfile } as any) // profile
        .mockResolvedValueOnce({ data: { roles: ['admin'] } } as any); // roles

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(mockSetProfile).toHaveBeenCalledWith(mockProfile);
      expect(mockSetIsLoading).toHaveBeenCalledWith(false);
    });

    it('should handle suspended user by signing out and redirecting', async () => {
      const suspendedProfile = {
        id: 'user1',
        status: 'suspended',
      };
      vi.mocked(backendApi.get).mockResolvedValueOnce({ data: suspendedProfile } as any);

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(supabase.auth.signOut).toHaveBeenCalled();
      expect(mockSetUser).toHaveBeenCalledWith(null);
      expect(mockSetSession).toHaveBeenCalledWith(null);
      expect(mockSetProfile).toHaveBeenCalledWith(null);
      expect(mockSetRoles).toHaveBeenCalledWith([]);
      expect(mockNavigate).toHaveBeenCalledWith('/auth?error=suspended');
    });

    it('should handle archived user by signing out and redirecting', async () => {
      const archivedProfile = {
        id: 'user1',
        status: 'archived',
      };
      vi.mocked(backendApi.get).mockResolvedValueOnce({ data: archivedProfile } as any);

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(supabase.auth.signOut).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/auth?error=archived');
    });

    it('should use fallback profile from user metadata on profile error', async () => {
      vi.mocked(backendApi.get)
        .mockRejectedValueOnce(new Error('Network error')) // profile fails
        .mockResolvedValueOnce({ data: { roles: ['admin'] } } as any); // roles succeed

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      // Should set a fallback profile from user metadata
      expect(mockSetProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'user1',
          full_name: 'Test User',
        })
      );
    });

    it('should use cached roles from sessionStorage', async () => {
      const cachedRoles = {
        roles: [{ role: 'teacher' }],
        timestamp: Date.now(), // fresh cache
      };
      sessionStorage.setItem('authContext_roles_user1', JSON.stringify(cachedRoles));

      vi.mocked(backendApi.get)
        .mockResolvedValueOnce({ data: { id: 'user1', status: 'active' } } as any); // profile only

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(mockSetRoles).toHaveBeenCalledWith([{ role: 'teacher' }]);
    });

    it('should fallback to metadata role when role fetch fails', async () => {
      vi.mocked(backendApi.get)
        .mockResolvedValueOnce({ data: { id: 'user1', status: 'active' } } as any) // profile
        .mockRejectedValueOnce(new Error('Roles fetch failed')); // roles fail

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      // Should fallback to metadata role 'admin'
      expect(mockSetRoles).toHaveBeenCalledWith([{ role: 'admin' }]);
    });

    it('should set isLoading to false even on unexpected errors', async () => {
      vi.mocked(backendApi.get).mockRejectedValue(new Error('Unexpected'));

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1');
      });

      expect(mockSetIsLoading).toHaveBeenCalledWith(false);
    });

    it('should handle profile not found (null user) by setting profile to null', async () => {
      const noUserCallbacks = { ...defaultCallbacks, user: null };
      vi.mocked(backendApi.get).mockRejectedValueOnce(new Error('Not found'));

      const { result } = renderHook(() => useProfileManager(noUserCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1');
      });

      expect(mockSetProfile).toHaveBeenCalledWith(null);
    });
  });
});
