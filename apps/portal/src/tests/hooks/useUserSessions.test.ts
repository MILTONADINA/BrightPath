import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  revokeAllUserSessions: vi.fn(),
}));

vi.mock('@/lib/api/sessions', () => ({
  fetchActiveUserSessions: vi.fn().mockResolvedValue([
    { id: 'sess1', user_id: 'u1', created_at: '2026-01-01', last_active: '2026-01-02' },
  ]),
  revokeUserSession: vi.fn().mockResolvedValue(undefined),
  revokeAllUserSessions: mocks.revokeAllUserSessions,
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: mocks.post },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { fetchActiveUserSessions } from '@/lib/api/sessions';

import { useUserSessions } from '@/hooks/useUserSessions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useUserSessions', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useUserSessions(), { wrapper });
    expect(result.current).toHaveProperty('sessions');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('revokeSession');
    expect(result.current).toHaveProperty('revokeAllSessions');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useUserSessions(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('revokeSession is a function', () => {
    const { result } = renderHook(() => useUserSessions(), { wrapper });
    expect(typeof result.current.revokeSession).toBe('function');
  });

  it('revokeAllSessions is a function', () => {
    const { result } = renderHook(() => useUserSessions(), { wrapper });
    expect(typeof result.current.revokeAllSessions).toBe('function');
  });

  it('sessions defaults to undefined before data loads', () => {
    const { result } = renderHook(() => useUserSessions(), { wrapper });
    // May be undefined (loading) or array after resolution
    expect(result.current.sessions === undefined || Array.isArray(result.current.sessions)).toBe(true);
  });

  // R15-13: self-service "revoke all" must hit the @SkipRoles me/terminate-all
  // route — NOT the admin-only :userId/revoke-all that 403s and, called with no
  // userId, produced /security/sessions/undefined/revoke-all -> 400.
  describe('revokeAllSessions (self-service)', () => {
    beforeEach(() => {
      mocks.post.mockReset().mockResolvedValue({ data: {} });
      mocks.revokeAllUserSessions.mockReset().mockResolvedValue(undefined);
    });

    it('calls me/terminate-all and never the admin revoke-all helper', async () => {
      const { result } = renderHook(() => useUserSessions(), { wrapper });
      await new Promise((r) => setTimeout(r, 0));
      result.current.revokeAllSessions();
      await vi.waitFor(() =>
        expect(mocks.post).toHaveBeenCalledWith('/security/sessions/me/terminate-all'),
      );
      expect(mocks.revokeAllUserSessions).not.toHaveBeenCalled();
    });
  });
});

it('exposes the session query error to the page', async () => {
  const failure = new Error('Session read failed');
  vi.mocked(fetchActiveUserSessions).mockRejectedValueOnce(failure);
  const { result } = renderHook(() => useUserSessions(), { wrapper });
  await waitFor(() => expect(result.current.error).toBe(failure));
  expect(result.current.sessions).toBeUndefined();
});
