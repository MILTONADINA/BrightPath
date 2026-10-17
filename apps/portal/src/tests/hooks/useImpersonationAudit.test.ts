import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({
  role: 'admin',
  fetchImpersonationLogs: vi.fn(),
  fetchImpersonationStats: vi.fn(),
}));

vi.mock('@/lib/api/sessions', () => ({
  fetchImpersonationLogs: state.fetchImpersonationLogs,
  fetchImpersonationStats: state.fetchImpersonationStats,
  endImpersonationSession: vi.fn().mockResolvedValue({ success: true }),
  logImpersonationAction: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    // Matches /users/me/profile: identity/tenant fields only, never role.
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: state.role }],
    hasRole: (role: string) => role === state.role,
    hasAnyRole: (roles: string[]) => roles.includes(state.role),
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useImpersonationAudit,
  useImpersonationStats,
  useEndImpersonation,
  useLogImpersonationAction,
} from '@/hooks/useImpersonationAudit';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

beforeEach(() => {
  state.role = 'admin';
  state.fetchImpersonationLogs.mockReset().mockResolvedValue([]);
  state.fetchImpersonationStats.mockReset().mockResolvedValue({
    total_sessions: 0,
    active_sessions: 0,
    unique_impersonators: 0,
    unique_targets: 0,
    avg_session_duration_minutes: 0,
  });
});

describe('useImpersonationAudit', () => {
  it('loads audit rows for an admin role even though the profile payload has no role field', async () => {
    const { result } = renderHook(() => useImpersonationAudit(), { wrapper });
    expect(result.current.canAudit).toBe(true);
    await waitFor(() => expect(state.fetchImpersonationLogs).toHaveBeenCalledTimes(1));
  });

  it('useImpersonationAudit accepts filters', () => {
    const { result } = renderHook(
      () => useImpersonationAudit({ isActive: true, limit: 20 }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });

  it('useImpersonationStats returns a query for 7d period', () => {
    const { result } = renderHook(() => useImpersonationStats('7d'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useImpersonationStats returns a query for 30d period (default)', () => {
    const { result } = renderHook(() => useImpersonationStats(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useEndImpersonation returns a mutation', () => {
    const { result } = renderHook(() => useEndImpersonation(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useLogImpersonationAction returns a mutation', () => {
    const { result } = renderHook(() => useLogImpersonationAction(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });
});
