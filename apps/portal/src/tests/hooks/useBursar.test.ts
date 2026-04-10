import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/bursar', () => ({
  fetchBursarStats: vi.fn().mockResolvedValue({ totalRevenue: 0, pendingInvoices: 0, overdueInvoices: 0, thisMonthRevenue: 0 }),
  fetchRecentPayments: vi.fn().mockResolvedValue([]),
  fetchOutstandingAccounts: vi.fn().mockResolvedValue([]),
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

import {
  useBursarStats,
  useRecentPayments,
  useOutstandingAccounts,
  useSendPaymentReminder,
} from '@/hooks/useBursar';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBursar', () => {
  describe('useBursarStats', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => useBursarStats(), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('data');
      expect(result.current).toHaveProperty('isLoading');
    });

    it('isLoading is boolean', () => {
      const { result } = renderHook(() => useBursarStats(), { wrapper });
      expect(typeof result.current.isLoading).toBe('boolean');
    });
  });

  describe('useRecentPayments', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => useRecentPayments(), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('isLoading');
    });

    it('accepts optional limit', () => {
      const { result } = renderHook(() => useRecentPayments(10), { wrapper });
      expect(result.current).toBeDefined();
    });
  });

  describe('useOutstandingAccounts', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => useOutstandingAccounts(), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('isLoading');
    });
  });

  describe('useSendPaymentReminder', () => {
    it('returns mutation object', () => {
      const { result } = renderHook(() => useSendPaymentReminder(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });

    it('isPending is boolean', () => {
      const { result } = renderHook(() => useSendPaymentReminder(), { wrapper });
      expect(typeof result.current.isPending).toBe('boolean');
    });
  });
});
