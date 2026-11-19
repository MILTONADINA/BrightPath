import { mockRateLimiterReset,queryClient,webSession,wrapper } from './AuthContext.fixtures';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/auth/supabase-client';
import { renderHook,waitFor } from '@testing-library/react';
import { beforeEach,describe,expect,it,vi } from 'vitest';
describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateLimiterReset.mockResolvedValue(undefined);
    queryClient.clear();
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null } as never);
    // Reset getSession to return no session (unauthenticated default)
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    } as never);
    webSession.listeners = [];
    webSession.principal = null;
    webSession.status.mockReset();
    webSession.status.mockResolvedValue(null);
    webSession.login.mockReset();
    webSession.login.mockRejectedValue(new Error('denied'));
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    webSession.refresh.mockReset();
    webSession.refresh.mockResolvedValue(null);
  });
describe('role/permission helpers', () => {

    it('hasRole returns false when no roles', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.hasRole('admin')).toBe(false);
    });

    it('hasAnyRole returns false when no roles', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.hasAnyRole(['admin', 'owner'])).toBe(false);
    });

    it('getCurrentTenantId returns null when no profile', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.getCurrentTenantId()).toBeNull();
    });

    it('getCurrentSchoolId returns null when no profile', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.getCurrentSchoolId()).toBeNull();
    });

    it('getCurrentUserRoles returns empty array', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.getCurrentUserRoles()).toEqual([]);
    });
});

});
