/**
 * Tests for useSessionManagement hooks
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  getAuthSession: vi.fn().mockResolvedValue({
    session: { access_token: 'tok', expires_at: Math.floor(Date.now() / 1000) + 3600 },
  }),
  fetchUserSessionsWithDetails: vi.fn().mockResolvedValue([
    { id: 'sess1', user_id: 'u1', is_current: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', last_activity_at: '2026-01-01T00:00:00Z' },
  ]),
  fetchTenantSessionSettings: vi.fn().mockResolvedValue({
    idle_timeout_minutes: 30,
    absolute_timeout_hours: 24,
    remember_me_days: 30,
    max_concurrent_sessions: 5,
    require_2fa_after_days: 7,
  }),
  terminateSession: vi.fn().mockResolvedValue(undefined),
  deleteUserSessions: vi.fn().mockResolvedValue(undefined),
  signOutGlobally: vi.fn().mockResolvedValue(undefined),
  updateSessionActivity: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 'ten1' },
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
    expect(result.current.data?.[0]).toHaveProperty('device_type');
    expect(result.current.data?.[0]).toHaveProperty('browser');
    expect(result.current.data?.[0]).toHaveProperty('os');
  });
});

describe('useSessionSettings', () => {
  it('fetches session settings', async () => {
    const { result } = renderHook(() => useSessionSettings(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toHaveProperty('idle_timeout_minutes', 30);
    expect(result.current.data).toHaveProperty('max_concurrent_sessions', 5);
  });
});

describe('useUpdateSessionSettings', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useUpdateSessionSettings(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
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
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useLogoutAllDevices(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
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
    const { result } = renderHook(() => useSessionManagement(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.sessions)).toBe(true);
  });
});
