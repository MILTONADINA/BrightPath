/**
 * Tests for useSessionManagement hooks
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  getAuthSession: vi.fn(),
  fetchUserSessionsWithDetails: vi.fn().mockResolvedValue([
    { id: 'sess1', user_id: 'u1', is_current: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', last_active_at: '2026-01-01T00:00:00Z' },
  ]),
  fetchTenantSessionSettings: vi.fn(),
  fetchSecuritySettings: vi.fn(),
  signOutGlobally: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('@/lib/api/sessions', () => ({
  getAuthSession: mocks.getAuthSession,
  fetchUserSessionsWithDetails: mocks.fetchUserSessionsWithDetails,
  fetchTenantSessionSettings: mocks.fetchTenantSessionSettings,
  fetchSecuritySettings: mocks.fetchSecuritySettings,
  terminateSession: vi.fn().mockResolvedValue(undefined),
  deleteUserSessions: vi.fn().mockResolvedValue(undefined),
  signOutGlobally: mocks.signOutGlobally,
  updateSessionActivity: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: mocks.post,
    patch: mocks.patch,
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 'ten1' },
    signOut: mocks.signOut,
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import {
  useActiveSessions,
  useSessionSettings,
  useUpdateSessionSettings,
  useRevokeSession,
  useLogoutAllDevices,
  useRecordActivity,
  useSessionManagement,
} from '@/hooks/useSessionManagement';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useActiveSessions', () => {
  beforeEach(() => {
    mocks.getAuthSession.mockReset().mockResolvedValue({ id: 'sess1' });
    mocks.fetchUserSessionsWithDetails.mockReset().mockResolvedValue([
      { id: 'sess1', user_id: 'u1', is_current: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', last_active_at: '2026-01-01T00:00:00Z' },
    ]);
  });

  it('returns sessions array after loading', async () => {
    const { result } = renderHook(() => useActiveSessions(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
    expect(result.current.data?.[0]).toHaveProperty('id');
    expect(result.current.data?.[0]).toHaveProperty('is_current');
  });

  it('enriches sessions with device_type, browser, os', async () => {
    const { result } = renderHook(() => useActiveSessions(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data?.[0]).toHaveProperty('device_type', 'unknown');
    expect(result.current.data?.[0]).toHaveProperty('browser');
    expect(result.current.data?.[0]).toHaveProperty('os');
  });

  it('marks the exact JWT-resolved row current instead of the newest row', async () => {
    mocks.getAuthSession.mockResolvedValueOnce({ id: 'sess-current' });
    mocks.fetchUserSessionsWithDetails.mockResolvedValueOnce([
      { id: 'sess-newest-other', user_id: 'u1', is_current: true, created_at: '2026-01-02T00:00:00Z', updated_at: '2026-01-02T00:00:00Z', last_active_at: '2026-01-02T00:00:00Z' },
      { id: 'sess-current', user_id: 'u1', is_current: false, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', last_active_at: '2026-01-01T00:00:00Z' },
    ]);

    const { result } = renderHook(() => useActiveSessions(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data?.map(({ id, is_current }) => ({ id, is_current }))).toEqual([
      { id: 'sess-newest-other', is_current: false },
      { id: 'sess-current', is_current: true },
    ]);
  });

  it('reports a failed server inventory instead of a successful local-only list', async () => {
    mocks.fetchUserSessionsWithDetails.mockRejectedValueOnce(
      new Error('tagged-session-inventory-outage'),
    );

    const { result } = renderHook(() => useActiveSessions(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toMatchObject({
      message: 'tagged-session-inventory-outage',
    });
  });
});

describe('useSessionSettings', () => {
  beforeEach(() => {
    mocks.fetchTenantSessionSettings.mockReset().mockResolvedValue({
      idle_timeout_minutes: 30,
      absolute_timeout_hours: 24,
      remember_me_days: 30,
      max_concurrent_sessions: 5,
      require_2fa_after_days: 7,
    });
    mocks.fetchSecuritySettings.mockReset().mockResolvedValue({
      enforcement: { session_policy: true },
    });
  });

  it('fetches session settings', async () => {
    const { result } = renderHook(() => useSessionSettings(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toHaveProperty('idle_timeout_minutes', 30);
    expect(result.current.data).toHaveProperty('max_concurrent_sessions', 5);
    expect(result.current.data?.enforcement?.session_policy).toBe(true);
  });

  it.each([
    ['session settings', () => mocks.fetchTenantSessionSettings],
    ['security settings', () => mocks.fetchSecuritySettings],
  ])('reports a %s outage without inventing disabled defaults', async (_label, getMock) => {
    getMock().mockRejectedValueOnce(new Error('tagged-policy-outage'));

    const { result } = renderHook(() => useSessionSettings(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toMatchObject({ message: 'tagged-policy-outage' });
  });
});

describe('useUpdateSessionSettings', () => {
  beforeEach(() => {
    mocks.patch.mockReset().mockResolvedValue({});
  });

  it('returns a mutation object', () => {
    const { result } = renderHook(() => useUpdateSessionSettings(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  // The DTO now whitelists the timeout fields; the mutation must forward the
  // whole settings blob to PATCH /auth/session-settings so it actually persists
  // (previously these tripped forbidNonWhitelisted -> 400 and were dropped).
  it('PATCHes /auth/session-settings with the timeout fields', async () => {
    const { result } = renderHook(() => useUpdateSessionSettings(), { wrapper });
    await result.current.mutateAsync({
      idle_timeout_minutes: 45,
      absolute_timeout_hours: 12,
      remember_me_days: 14,
      require_2fa_after_days: 7,
    });
    expect(mocks.patch).toHaveBeenCalledWith(
      '/auth/session-settings',
      expect.objectContaining({
        idle_timeout_minutes: 45,
        absolute_timeout_hours: 12,
        remember_me_days: 14,
        require_2fa_after_days: 7,
      }),
    );
  });
});

describe('useRevokeSession', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useRevokeSession(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useLogoutAllDevices', () => {
  beforeEach(() => {
    mocks.getAuthSession.mockReset().mockResolvedValue({ id: 'sess-current' });
    mocks.signOutGlobally.mockReset().mockResolvedValue(undefined);
    mocks.signOut.mockReset().mockResolvedValue(undefined);
    mocks.post.mockReset().mockResolvedValue({ data: {} });
  });

  it('returns a mutation object', () => {
    const { result } = renderHook(() => useLogoutAllDevices(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  // R15-12: keepCurrent:true must terminate OTHER sessions via the self-service
  // me/terminate-others route, passing the resolved current session id to keep.
  it('keepCurrent:true calls me/terminate-others with the current session id', async () => {
    const { result } = renderHook(() => useLogoutAllDevices(), { wrapper });
    await result.current.mutateAsync({ keepCurrent: true });
    expect(mocks.post).toHaveBeenCalledWith(
      '/security/sessions/me/terminate-others',
      { currentSessionId: 'sess-current' },
    );
    // It must NOT hit the admin-only sign-out-all route (R15-13).
    expect(mocks.signOutGlobally).not.toHaveBeenCalled();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  // R15-13: keepCurrent:false must use the self-service me/terminate-all route,
  // never the admin-only :userId/sign-out-all (which 403s for ordinary users).
  it('keepCurrent:false calls me/terminate-all (not admin sign-out-all)', async () => {
    const { result } = renderHook(() => useLogoutAllDevices(), { wrapper });
    await result.current.mutateAsync({ keepCurrent: false });
    expect(mocks.post).toHaveBeenCalledWith('/security/sessions/me/terminate-all');
    expect(mocks.post).not.toHaveBeenCalledWith(
      '/security/sessions/me/terminate-others',
      expect.anything(),
    );
    expect(mocks.signOutGlobally).not.toHaveBeenCalled();
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });

  // No false success: if the current session can't be resolved, fail honestly
  // instead of toasting success while leaving every session alive (R15-12).
  it('keepCurrent:true rejects when the current session is unresolved', async () => {
    mocks.getAuthSession.mockResolvedValue(null);
    const { result } = renderHook(() => useLogoutAllDevices(), { wrapper });
    await expect(
      result.current.mutateAsync({ keepCurrent: true }),
    ).rejects.toThrow(/current session/i);
    expect(mocks.post).not.toHaveBeenCalled();
  });
});

describe('useRecordActivity', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useRecordActivity(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useSessionManagement', () => {
  it('returns sessions, isLoading, revokeSession, revokeAllOtherSessions', async () => {
    const { result } = renderHook(() => useSessionManagement(), { wrapper });
    expect(result.current).toHaveProperty('sessions');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('revokeSession');
    expect(result.current).toHaveProperty('revokeAllOtherSessions');
  });

  it('loads sessions data', async () => {
    mocks.getAuthSession.mockReset().mockResolvedValue({ id: 'sess-current' });
    const { result } = renderHook(() => useSessionManagement(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.sessions)).toBe(true);
  });

  // R41-06: SessionManagementPage/SessionManagementDashboard destructure `error`
  // and render <ErrorState/> on it. The composite hook must surface the active
  // sessions query error so a backend failure shows the error UI instead of
  // silently degrading to an empty/loading state.
  it('surfaces the active-sessions query error when getAuthSession rejects', async () => {
    mocks.getAuthSession.mockReset().mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useSessionManagement(), { wrapper });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(Error);
  });
});
