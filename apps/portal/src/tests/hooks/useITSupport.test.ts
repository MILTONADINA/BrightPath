import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/itSupport', () => ({
  fetchITStats: vi.fn().mockResolvedValue({ open: 2, resolved: 10, total: 12 }),
  fetchITTickets: vi.fn().mockResolvedValue([]),
  createITTicket: vi.fn().mockResolvedValue({ id: 'tk1', title: 'Broken projector' }),
  updateITTicketStatus: vi.fn().mockResolvedValue({ id: 'tk1', status: 'resolved' }),
  fetchITDevices: vi.fn().mockResolvedValue([]),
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useITStats,
  useITTickets,
  useCreateITTicket,
  useUpdateITTicketStatus,
  useITDevices,
} from '@/hooks/useITSupport';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useITSupport', () => {
  it('useITStats returns a query', () => {
    const { result } = renderHook(() => useITStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('useITTickets returns a query', () => {
    const { result } = renderHook(() => useITTickets(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useITTickets accepts a limit param', () => {
    const { result } = renderHook(() => useITTickets(10), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCreateITTicket returns a mutation', () => {
    const { result } = renderHook(() => useCreateITTicket(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useUpdateITTicketStatus returns a mutation', () => {
    const { result } = renderHook(() => useUpdateITTicketStatus(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useITDevices returns a query', () => {
    const { result } = renderHook(() => useITDevices(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
