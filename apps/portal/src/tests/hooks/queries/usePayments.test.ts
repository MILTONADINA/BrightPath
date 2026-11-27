/**
 * Tests for usePayments hooks (hooks/queries/usePayments.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  fetchPaymentPlans: vi.fn().mockResolvedValue([{ id: 'pp1' }]),
  fetchPayments: vi.fn().mockResolvedValue([{ id: 'pay1', amount: '500.00' }]),
  fetchOverduePayments: vi.fn().mockResolvedValue([{ id: 'pay2', status: 'overdue' }]),
  getPaymentStats: vi.fn().mockResolvedValue({ total: 10000, collected: 8000 }),
  recordPayment: vi.fn().mockResolvedValue({ id: 'pay1', amount: '500.00' }),
  refundPayment: vi.fn().mockResolvedValue({ id: 'ref1', status: 'requested' }),
  requestMeasuredRefund: vi.fn().mockResolvedValue({ id: 'ref1', status: 'requested' }),
  fetchRefunds: vi.fn().mockResolvedValue({
    data: [{ id: 'ref1' }],
    meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: 'g1' },
  }),
  approveRefund: vi.fn().mockResolvedValue(undefined),
  rejectRefund: vi.fn().mockResolvedValue(undefined),
  confirmAppliedRefund: vi.fn().mockResolvedValue({ id: 'ref1', status: 'applied', amount: '731.25' }),
  fetchTenantPayments: vi.fn().mockResolvedValue([{ id: 'tp1' }]),
  fetchPaymentHistory: vi.fn().mockResolvedValue([{ id: 'pay3' }]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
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

vi.mock('@/lib/posthog', () => ({
  trackEvent: vi.fn(),
}));

import { trackEvent } from '@/lib/posthog';

import {
  usePaymentPlans,
  usePayments,
  useOverduePayments,
  usePaymentStats,
  useRecordPayment,
  useRefundPayment,
  useRefunds,
  useApproveRefund,
  useRejectRefund,
  useConfirmRefund,
  useTenantPayments,
  usePaymentHistory,
} from '@/hooks/queries/usePayments';

import * as financialApi from '@/lib/api/financial';

describe('usePayments hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('usePaymentPlans', () => {
    it('fetches payment plans', async () => {
      const { result } = renderHook(() => usePaymentPlans(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'pp1' }]);
      expect(financialApi.fetchPaymentPlans).toHaveBeenCalledWith(undefined);
    });

    it('fetches payment plans for a student', async () => {
      const { result } = renderHook(() => usePaymentPlans('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.fetchPaymentPlans).toHaveBeenCalledWith('s1');
    });
  });

  describe('usePayments', () => {
    it('fetches payments without filters', async () => {
      const { result } = renderHook(() => usePayments(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'pay1', amount: '500.00' }]);
    });

    it('fetches payments with filters', async () => {
      const { result } = renderHook(() => usePayments({ studentId: 's1' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.fetchPayments).toHaveBeenCalledWith({ studentId: 's1' });
    });
  });

  describe('useOverduePayments', () => {
    it('fetches overdue payments', async () => {
      const { result } = renderHook(() => useOverduePayments(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'pay2', status: 'overdue' }]);
    });
  });

  describe('usePaymentStats', () => {
    it('fetches payment statistics', async () => {
      const { result } = renderHook(() => usePaymentStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ total: 10000, collected: 8000 });
    });

    it('passes Date values and the tenant timezone without converting to UTC strings', async () => {
      const start = new Date('2026-03-01T00:30:00Z');
      const end = new Date('2026-03-31T18:00:00Z');
      const { result } = renderHook(
        () => usePaymentStats(start, end, 'Africa/Nairobi'),
        { wrapper },
      );
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.getPaymentStats).toHaveBeenCalledWith(
        start,
        end,
        'Africa/Nairobi',
      );
    });
  });

  describe('useRecordPayment', () => {
    it('records a payment', async () => {
      const { result } = renderHook(() => useRecordPayment(), { wrapper });
      await act(async () => {
        result.current.mutate({
          amount: '500.00',
          student_id: 's1',
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.recordPayment).toHaveBeenCalled();
    });

    // R16-05 regression: the SG-8 payment_created funnel event must fire at
    // the real action site (this mutation's onSuccess), not be a dead helper.
    it('fires the SG-8 payment_created PostHog event on success', async () => {
      const { result } = renderHook(() => useRecordPayment(), { wrapper });
      await act(async () => {
        result.current.mutate({
          amount: '500.00',
          student_id: 's1',
          payment_method: 'mpesa',
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(trackEvent).toHaveBeenCalledWith('payment_created', {
        amount: '500.00',
        currency: 'tenant_default',
        gateway: 'mpesa',
      });
    });
  });

  describe('useRefundPayment (FR-029)', () => {
    it('requests one measured ledger refund with its destination and amount', async () => {
      const { result } = renderHook(() => useRefundPayment(), { wrapper });
      await act(async () => {
        result.current.mutate({
          paymentId: 'pay1',
          reason: 'Overpayment',
          destinationKind: 'cash',
          custodyEvidenceRef: 'CUSTODY-1',
          operationId: 'op-1',
          amount: '250.00',
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.requestMeasuredRefund).toHaveBeenCalledWith(
        {
          paymentId: 'pay1',
          reason: 'Overpayment',
          destinationKind: 'cash',
          custodyEvidenceRef: 'CUSTODY-1',
          operationId: 'op-1',
        },
        '250.00',
      );
    });
  });

  describe('useRefunds', () => {
    it('fetches refunds', async () => {
      const { result } = renderHook(() => useRefunds(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'ref1' }]);
    });

    it('forwards bounded filters to the refund API', async () => {
      const params = { status: 'approved', limit: 25 };
      const { result } = renderHook(() => useRefunds(params), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.fetchRefunds).toHaveBeenCalledWith(params);
    });

    it('follows an authoritative refund cursor and appends the older page', async () => {
      vi.mocked(financialApi.fetchRefunds)
        .mockResolvedValueOnce({
          data: [{ id: 'ref-new' }] as never[],
          meta: { total: 2, limit: 25, hasMore: true, nextCursor: 'refund-next', generation: 'g1' },
        })
        .mockResolvedValueOnce({
          data: [{ id: 'ref-old' }] as never[],
          meta: { total: 2, limit: 25, hasMore: false, nextCursor: null, generation: 'g1' },
        });
      const { result } = renderHook(() => useRefunds({ limit: 25 }), { wrapper });
      await waitFor(() => expect(result.current.hasNextPage).toBe(true));
      await result.current.fetchNextPage();
      await waitFor(() => expect(result.current.data).toEqual([
        { id: 'ref-new' },
        { id: 'ref-old' },
      ]));
      expect(financialApi.fetchRefunds).toHaveBeenLastCalledWith({
        limit: 25,
        after: 'refund-next',
      });
    });
  });

  describe('useApproveRefund', () => {
    it('approves a refund', async () => {
      const { result } = renderHook(() => useApproveRefund(), { wrapper });
      await act(async () => {
        result.current.mutate('ref1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // approved_by is derived server-side from the JWT — the client must NOT
      // pass an actor id (IDOR guard), so approveRefund takes only the refund id.
      expect(financialApi.approveRefund).toHaveBeenCalledWith('ref1');
    });
  });

  describe('useRejectRefund', () => {
    it('rejects a refund', async () => {
      const { result } = renderHook(() => useRejectRefund(), { wrapper });
      await act(async () => {
        result.current.mutate('ref1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.rejectRefund).toHaveBeenCalledWith('ref1');
    });
  });

  describe('useConfirmRefund (FR-029)', () => {
    it('confirms an applied refund and invalidates every changed ledger', async () => {
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      const { result } = renderHook(() => useConfirmRefund(), { wrapper });
      await act(async () => {
        result.current.mutate('ref1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(financialApi.confirmAppliedRefund).toHaveBeenCalledTimes(1);
      expect(financialApi.confirmAppliedRefund).toHaveBeenCalledWith('ref1');
      expect(invalidate.mock.calls.map(([arg]) => arg)).toEqual([
        { queryKey: ['refunds'] },
        { queryKey: ['payments'] },
        { queryKey: ['invoices'] },
        { queryKey: ['credit-notes'] },
      ]);
    });
  });

  describe('useTenantPayments', () => {
    it('fetches tenant payments', async () => {
      const { result } = renderHook(() => useTenantPayments(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'tp1' }]);
    });
  });

  describe('usePaymentHistory', () => {
    it('fetches payment history', async () => {
      const { result } = renderHook(() => usePaymentHistory(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.fetchPaymentHistory).toHaveBeenCalledWith(undefined);
    });

    it('fetches payment history with filters', async () => {
      const { result } = renderHook(() => usePaymentHistory({ method: 'mpesa' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.fetchPaymentHistory).toHaveBeenCalledWith({ method: 'mpesa' });
    });
  });
});
