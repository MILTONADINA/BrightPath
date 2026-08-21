import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchImpersonationLogs: vi.fn().mockResolvedValue([]),
  fetchImpersonationStats: vi.fn().mockResolvedValue({ total: 0, active: 0 }),
  endImpersonationSession: vi.fn().mockResolvedValue({ success: true }),
  logImpersonationAction: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1', role: 'admin' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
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

describe('useImpersonationAudit', () => {
  it('useImpersonationAudit returns a query', () => {
    const { result } = renderHook(() => useImpersonationAudit(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.isLoading).toBe('boolean');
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
