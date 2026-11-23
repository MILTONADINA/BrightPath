import { mockRateLimiterReset, queryClient, webSession } from './AuthContext.fixtures';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { useOnboardingStatus } from '@/hooks/useOnboardingStatus';
import { backendApi } from '@/lib/api/backendApi';
import { resetUserDataReads } from '@/lib/auth/user-data-reads';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * List A run-5 (local staging): after the sign-in MFA challenge the portal
 * sent GET /users/me/profile and /auth/roles about six times within one
 * second. The backend short throttler allows 5 per second per route per user,
 * so one answered 429 and the journey stopped on the error state.
 *
 * Every trigger that fires after a successful challenge is simulated here:
 * the challenge status read emits a same-identity REFRESHED (twice: the
 * status read and a handle rotation), Auth.tsx calls refreshUserData, each
 * authority transition remounts the tree (Fragment key) and the remounted
 * ProtectedRoute re-runs its onboarding check (useOnboardingStatus).
 */
const AAL1 = { userId: 'u1', assurance: 'aal1' };
const AAL2 = { userId: 'u1', assurance: 'aal2' };
const PROFILE = { id: 'u1', status: 'active', tenant_id: 'tenant-1', organization_id: 'org-1' };
const VERSION = `v1:${'c'.repeat(64)}`;

let auth: ReturnType<typeof useAuth> | null = null;
const onboarding: Array<ReturnType<typeof useOnboardingStatus>> = [];

function Probe() {
  auth = useAuth();
  onboarding.push(useOnboardingStatus());
  return null;
}

function Tree({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function isAal2(): boolean {
  return webSession.principal === AAL2;
}

function denied(): Promise<never> {
  return Promise.reject(Object.assign(new Error('Request failed with status code 403'), {
    response: { status: 403, data: { error: { code: 'MFA_REQUIRED' } }, headers: {} },
  }));
}

/** A response arrives after one network round trip, never in the same tick. */
function afterRoundTrip<T>(value: () => Promise<T>): Promise<T> {
  return new Promise((resolve) => setTimeout(resolve, 10)).then(value);
}

const isProfile = (url: unknown) => String(url).endsWith('/users/me/profile');
const isRoles = (url: unknown) => String(url).endsWith('/auth/roles');

describe('sign-in challenge: user-data loads are single-flight per authority epoch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateLimiterReset.mockResolvedValue(undefined);
    queryClient.clear();
    sessionStorage.clear();
    resetUserDataReads();
    onboarding.length = 0;
    auth = null;
    webSession.listeners = [];
    webSession.principal = AAL1;
    webSession.status.mockReset();
    webSession.status.mockResolvedValue(AAL1);
  });

  it('requests profile once and roles twice after the challenge, with every trigger firing', async () => {
    vi.mocked(backendApi.get).mockImplementation((url: string) => {
      const aal2 = isAal2();
      return afterRoundTrip(() => {
        if (!aal2) return denied();
        if (isProfile(url)) return Promise.resolve({ data: PROFILE } as never);
        if (isRoles(url)) return Promise.resolve({ data: { roles: ['admin'] } } as never);
        return Promise.resolve({ data: null } as never);
      });
    });
    const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(() => {
      const aal2 = isAal2();
      return afterRoundTrip(async () =>
        aal2
          ? ({ ok: true, status: 200, json: async () => ({ data: { roles: ['admin'], authorityVersion: VERSION } }) } as Response)
          : ({ ok: false, status: 403, headers: new Headers(), json: async () => ({}) } as Response),
      );
    });

    render(<Tree><Probe /></Tree>);
    await waitFor(() => expect(auth?.isLoading).toBe(false));

    const profileCalls = () =>
      vi.mocked(backendApi.get).mock.calls.filter(([url]) => isProfile(url)).length;
    const rolesCalls = () =>
      vi.mocked(backendApi.get).mock.calls.filter(([url]) => isRoles(url)).length +
      fetchSpy.mock.calls.filter(([url]) => isRoles(url)).length;
    const profileBefore = profileCalls();
    const rolesBefore = rolesCalls();

    // Challenge succeeded: the server session is aal2 and every trigger fires.
    webSession.principal = AAL2;
    let refresh: Promise<void> | undefined;
    await act(async () => {
      for (const listener of [...webSession.listeners]) listener('REFRESHED', AAL2);
      refresh = auth?.refreshUserData();
      for (const listener of [...webSession.listeners]) listener('REFRESHED', AAL2);
      await refresh;
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await waitFor(() => expect(auth?.isLoading).toBe(false));
    await waitFor(() => expect(onboarding[onboarding.length - 1]?.isLoading).toBe(false));

    // Profile: 1 — refreshUserData, both REFRESHED probes and every remounted
    // onboarding check share the one aal2 read. Roles: 2 — one cookie read
    // shared by refreshUserData and the probes (AuthContext), and one
    // /auth/roles API read shared by the remounted onboarding checks; the two
    // readers use different transports, so they cannot share one response.
    // Both stay inside the throttle's 5-per-second budget with room to spare.
    expect(profileCalls() - profileBefore).toBe(1);
    expect(rolesCalls() - rolesBefore).toBe(2);
    expect(auth?.roles).toEqual([{ role: 'admin' }]);
    expect(auth?.profile?.tenant_id).toBe('tenant-1');
    expect(onboarding[onboarding.length - 1]?.error).toBeUndefined();
    fetchSpy.mockRestore();
  });
});
