import { mockRateLimiterReset, queryClient, webSession, wrapper } from './AuthContext.fixtures';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The sign-in challenge sequence measured on local staging (run-4): the aal1
 * load settled profile (tenant) + roles [] (/auth/roles 403); the challenge
 * status read then emitted a same-identity REFRESHED and Auth.tsx called
 * refreshUserData. While that reload is in flight no guard may read the aal1
 * snapshot as settled (isLoading=false with roles []); once it resolves the
 * fresh roles are the settled state.
 */
describe('refreshUserData snapshot', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateLimiterReset.mockResolvedValue(undefined);
    queryClient.clear();
    sessionStorage.clear();
    webSession.listeners = [];
    webSession.principal = { userId: 'u1' };
    webSession.status.mockReset();
    webSession.status.mockResolvedValue({ userId: 'u1' });
  });

  it('keeps the aal1 snapshot loading while the post-challenge reload is in flight', async () => {
    const profile = { id: 'u1', status: 'active', tenant_id: 'tenant-1' };
    vi.mocked(backendApi.get).mockResolvedValue({ data: profile } as never);
    const pendingRoles: Array<(response: Response) => void> = [];
    let aal2 = false;
    const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(() =>
      aal2
        ? new Promise<Response>((resolve) => pendingRoles.push(resolve))
        : Promise.resolve({ ok: false, status: 403, json: async () => ({}) } as Response),
    );
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.profile?.tenant_id).toBe('tenant-1');
    expect(result.current.roles).toEqual([]);

    aal2 = true;
    let refresh: Promise<void> | undefined;
    await act(async () => {
      for (const listener of webSession.listeners) listener('REFRESHED', { userId: 'u1' });
      refresh = result.current.refreshUserData();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    // Reload in flight: the aal1 snapshot must not read as settled.
    expect(pendingRoles.length).toBeGreaterThan(0);
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      for (const resolve of pendingRoles.splice(0)) {
        resolve({
          ok: true,
          json: async () => ({ data: { roles: ['admin'], authorityVersion: `v1:${'b'.repeat(64)}` } }),
        } as Response);
      }
      await refresh;
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.roles).toEqual([{ role: 'admin' }]);
    expect(result.current.profile?.tenant_id).toBe('tenant-1');
    fetchSpy.mockRestore();
  });
});
