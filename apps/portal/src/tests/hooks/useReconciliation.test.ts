import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    profile: { id: 'user-1', tenant_id: 'tenant-abc' },
  })),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

const {
  mockFetchUnmatchedPayments,
  mockFetchUnpaidInvoices,
  mockFetchStudentInvoices,
  mockMatchPaymentToInvoice,
} = vi.hoisted(() => ({
  mockFetchUnmatchedPayments: vi.fn().mockResolvedValue([
    { id: 'p1', amount: '5000.00', reference: 'REF001' },
  ]),
  mockFetchUnpaidInvoices: vi.fn().mockResolvedValue([
    { id: 'inv1', amount: '5000.00', student_id: 's1' },
  ]),
  mockFetchStudentInvoices: vi.fn().mockResolvedValue([
    { id: 'inv2', amount: '3000.00' },
  ]),
  mockMatchPaymentToInvoice: vi.fn().mockResolvedValue({ matched: true }),
}));

vi.mock('@/lib/api/finance', () => ({
  fetchUnmatchedPayments: mockFetchUnmatchedPayments,
  fetchUnpaidInvoicesForReconciliation: mockFetchUnpaidInvoices,
  fetchStudentInvoicesForMatch: mockFetchStudentInvoices,
  matchPaymentToInvoice: mockMatchPaymentToInvoice,
}));

import {
  useUnmatchedPayments,
  useUnpaidInvoices,
  useStudentInvoicesForMatch,
  useMatchPayment,
} from '@/hooks/useReconciliation';
import * as reconciliationHooks from '@/hooks/useReconciliation';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useReconciliation hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      profile: { id: 'user-1', tenant_id: 'tenant-abc' },
    } as never);
    // Restore mocks after clearAllMocks
    mockFetchUnmatchedPayments.mockResolvedValue([
      { id: 'p1', amount: '5000.00', reference: 'REF001' },
    ]);
    mockFetchUnpaidInvoices.mockResolvedValue([
      { id: 'inv1', amount: '5000.00', student_id: 's1' },
    ]);
    mockFetchStudentInvoices.mockResolvedValue([{ id: 'inv2', amount: '3000.00' }]);
    mockMatchPaymentToInvoice.mockResolvedValue({ matched: true });
  });

  // =========================================================================
  // useUnmatchedPayments
  // =========================================================================
  describe('useUnmatchedPayments', () => {
    it('is disabled when no tenant_id', () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useUnmatchedPayments(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.data).toBeUndefined();
    });

    it('fetches unmatched payments when tenant_id present', async () => {
      const { result } = renderHook(() => useUnmatchedPayments(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toBeDefined();
      expect(result.current.data).toHaveLength(1);
      expect(result.current.data?.[0]?.id).toBe('p1');
    });
  });

  // =========================================================================
  // useUnpaidInvoices
  // =========================================================================
  describe('useUnpaidInvoices', () => {
    it('fetches unpaid invoices', async () => {
      const { result } = renderHook(() => useUnpaidInvoices(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data?.[0]?.id).toBe('inv1');
    });

    it('is disabled when no tenant_id', () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useUnpaidInvoices(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.data).toBeUndefined();
    });
  });

  // =========================================================================
  // useStudentInvoicesForMatch
  // =========================================================================
  describe('useStudentInvoicesForMatch', () => {
    it('is disabled when studentId undefined', () => {
      const { result } = renderHook(
        () => useStudentInvoicesForMatch(undefined),
        { wrapper: makeWrapper() }
      );

      expect(result.current.data).toBeUndefined();
    });

    it('fetches invoices when studentId provided', async () => {
      const { result } = renderHook(
        () => useStudentInvoicesForMatch('student-1'),
        { wrapper: makeWrapper() }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data?.[0]?.id).toBe('inv2');
    });
  });

  // =========================================================================
  // useMatchPayment
  // =========================================================================
  describe('useMatchPayment', () => {
    it('returns mutate function', () => {
      const { result } = renderHook(() => useMatchPayment(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.mutate).toBeTypeOf('function');
    });

    it('calls matchPaymentToInvoice with correct args', async () => {
      const { result } = renderHook(() => useMatchPayment(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          paymentId: 'p1',
          invoiceId: 'inv1',
          paymentAmount: '5000.00',
          invoiceTotalAmount: '5000.00',
          invoiceAmountPaid: '0.00',
        });
      });

      await act(async () => {});
      expect(mockMatchPaymentToInvoice).toHaveBeenCalledWith(
        'p1',
        'inv1',
      );
    });

    it('shows success toast on match success', async () => {
      const { result } = renderHook(() => useMatchPayment(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          paymentId: 'p1',
          invoiceId: 'inv1',
          paymentAmount: '5000.00',
          invoiceTotalAmount: '5000.00',
          invoiceAmountPaid: '0.00',
        });
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringContaining('matched')
      );
    });

    it('shows error toast when not authenticated', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useMatchPayment(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          paymentId: 'p1',
          invoiceId: 'inv1',
          paymentAmount: '5000.00',
          invoiceTotalAmount: '5000.00',
          invoiceAmountPaid: '0.00',
        });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // useAutoMatchPayments (removed)
  // =========================================================================
  // FR-028 R6: POST /finance/reconciliation/auto-match is DISABLE-SPEC
  // (automatic allocation is off by default, FR-013). The portal hook is gone;
  // re-adding a caller must fail this spec.
  describe('useAutoMatchPayments (removed)', () => {
    it('exports no auto-match mutation from the reconciliation hooks', () => {
      expect('useAutoMatchPayments' in reconciliationHooks).toBe(false);
      expect('autoMatchPayments' in reconciliationHooks).toBe(false);
    });
  });
});
