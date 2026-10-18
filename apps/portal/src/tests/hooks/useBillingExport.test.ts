import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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

// Mock DOM APIs used by the downloadCSV helper
Object.defineProperty(global, 'URL', {
  value: { createObjectURL: vi.fn().mockReturnValue('blob:mock'), revokeObjectURL: vi.fn() },
  writable: true,
});

import { useBillingExport } from '@/hooks/useBillingExport';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBillingExport', () => {
  it('returns all export mutation objects', () => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('exportInvoices');
    expect(result.current).toHaveProperty('exportPayments');
    expect(result.current).toHaveProperty('exportBillingHistory');
    expect(result.current).toHaveProperty('exportRevenueReport');
  });

  it('exportInvoices has mutate function', () => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    expect(typeof result.current.exportInvoices.mutate).toBe('function');
  });

  it('exportPayments has mutate function', () => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    expect(typeof result.current.exportPayments.mutate).toBe('function');
  });

  it('exportBillingHistory has mutate function', () => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    expect(typeof result.current.exportBillingHistory.mutate).toBe('function');
  });

  it('exportRevenueReport has mutate function', () => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    expect(typeof result.current.exportRevenueReport.mutate).toBe('function');
  });

  it('all mutations start as not pending', () => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    expect(result.current.exportInvoices.isPending).toBe(false);
    expect(result.current.exportPayments.isPending).toBe(false);
    expect(result.current.exportBillingHistory.isPending).toBe(false);
    expect(result.current.exportRevenueReport.isPending).toBe(false);
  });
});
