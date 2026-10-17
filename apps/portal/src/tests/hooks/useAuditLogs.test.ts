import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createAuditLogMock = vi.fn().mockResolvedValue({ id: 'log-1' });

vi.mock('@/lib/api/sessions', () => ({
  fetchAuditLogs: vi.fn().mockResolvedValue([]),
  createAuditLog: (...args: unknown[]) => createAuditLogMock(...args),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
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

  it('logAuditEvent calls createAuditLog with a single body arg (no stranded tenant_id/correlationId args)', async () => {
    createAuditLogMock.mockClear();
    const { result } = renderHook(() => useAuditLogs(), { wrapper });
    act(() => {
      result.current.logAuditEvent({
        action: 'void_invoice',
        entity_type: 'invoice',
        entity_id: '11111111-1111-4111-8111-111111111111',
      });
    });
    await waitFor(() => expect(createAuditLogMock).toHaveBeenCalled());
    // Exactly one argument — the 3-arg call (event, tenant_id, correlationId)
    // silently dropped the 2nd/3rd args against a 1-arg fn. Must be one body.
    expect(createAuditLogMock.mock.calls[0]).toHaveLength(1);
    const body = createAuditLogMock.mock.calls[0][0] as Record<string, unknown>;
    expect(body.action).toBe('void_invoice');
    expect(body.entity_type).toBe('invoice');
    expect(body.entity_id).toBe('11111111-1111-4111-8111-111111111111');
    // correlationId is folded into metadata (a whitelisted DTO field), not a
    // dropped positional arg.
    expect((body.metadata as Record<string, unknown>).correlationId).toBe('corr-1');
    // tenant_id is derived server-side from the JWT — never sent in the body.
    expect(body).not.toHaveProperty('tenant_id');
  });
});
