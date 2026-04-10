import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchAuditLogs: vi.fn().mockResolvedValue([]),
  createAuditLog: vi.fn().mockResolvedValue({ id: 'log-1' }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/utils/correlationId', () => ({
  getCorrelationId: vi.fn().mockReturnValue('corr-1'),
}));

import { useAuditLogs } from '@/hooks/useAuditLogs';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAuditLogs', () => {
  it('returns logs, isLoading, error, and logAuditEvent', () => {
    const { result } = renderHook(() => useAuditLogs(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('logs');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('logAuditEvent');
  });

  it('logAuditEvent is a function', () => {
    const { result } = renderHook(() => useAuditLogs(), { wrapper });
    expect(typeof result.current.logAuditEvent).toBe('function');
  });

  it('accepts filter parameters', () => {
    const { result } = renderHook(
      () => useAuditLogs({ action: 'login', entity_type: 'user' }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });

  it('accepts date range filters', () => {
    const { result } = renderHook(
      () => useAuditLogs({ dateFrom: '2026-01-01', dateTo: '2026-04-09' }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useAuditLogs(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});
