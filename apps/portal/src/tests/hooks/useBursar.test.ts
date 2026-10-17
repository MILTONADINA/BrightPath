import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/bursar', () => ({
  fetchBursarStats: vi.fn().mockResolvedValue({ totalRevenue: 0, pendingInvoices: 0, overdueInvoices: 0, thisMonthRevenue: 0 }),
  fetchRecentPayments: vi.fn().mockResolvedValue([]),
  fetchOutstandingAccounts: vi.fn().mockResolvedValue([]),
}));

const backendPost = vi.fn().mockResolvedValue({ data: { success: true, log_id: 'log-1' } });
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...args: unknown[]) => backendPost(...args) },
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

const logAuditEventMock = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: (...args: unknown[]) => logAuditEventMock(...args),
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) } }));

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
    beforeEach(() => {
      backendPost.mockReset().mockResolvedValue({ data: { success: true, log_id: 'log-1' } });
      logAuditEventMock.mockClear();
      toastSuccess.mockClear();
      toastError.mockClear();
    });

    it('returns mutation object', () => {
      const { result } = renderHook(() => useSendPaymentReminder(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });

    it('isPending is boolean', () => {
      const { result } = renderHook(() => useSendPaymentReminder(), { wrapper });
      expect(typeof result.current.isPending).toBe('boolean');
    });

    // R8-17: the reminder must be dispatched through the backend, and success /
    // the 'payment_reminder.sent' audit row must only be recorded on a real send.
    it('POSTs to the backend send-reminder endpoint before auditing', async () => {
      const { result } = renderHook(() => useSendPaymentReminder(), { wrapper });
      await result.current.mutateAsync('inv-9');

      expect(backendPost).toHaveBeenCalledWith(
        '/finance/invoices/inv-9/send-reminder',
        expect.objectContaining({ channel: 'email' }),
      );
      expect(logAuditEventMock).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'payment_reminder.sent', entityId: 'inv-9' }),
      );
      // Audit happens only after the backend send resolved (invocation order).
      expect(backendPost.mock.invocationCallOrder[0]).toBeLessThan(
        logAuditEventMock.mock.invocationCallOrder[0],
      );
      await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    });

    it('does NOT write a sent audit log or claim success when the backend send fails', async () => {
      backendPost.mockRejectedValueOnce(new Error('send failed'));
      const { result } = renderHook(() => useSendPaymentReminder(), { wrapper });

      await expect(result.current.mutateAsync('inv-bad')).rejects.toThrow('send failed');

      expect(backendPost).toHaveBeenCalledTimes(1);
      expect(logAuditEventMock).not.toHaveBeenCalled();
      expect(toastSuccess).not.toHaveBeenCalled();
    });

    it('rejects a resolved failed delivery without auditing or claiming success', async () => {
      backendPost.mockResolvedValueOnce({
        data: {
          success: false,
          status: 'failed',
          message: 'No recipient email addresses',
        },
      });
      const { result } = renderHook(() => useSendPaymentReminder(), { wrapper });

      await expect(result.current.mutateAsync('inv-no-email')).rejects.toThrow(
        'No recipient email addresses',
      );

      expect(logAuditEventMock).not.toHaveBeenCalled();
      expect(toastSuccess).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(toastError).toHaveBeenCalledWith(
          'Failed: No recipient email addresses',
        ),
      );
    });
  });
});
