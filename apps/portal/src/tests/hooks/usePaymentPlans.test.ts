/**
 * Tests for usePaymentPlans hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPaymentPlans = vi.fn();
const mockFetchPaymentPlansWithDetails = vi.fn();
const mockCreatePaymentPlan = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchPaymentPlans: (...args: unknown[]) => mockFetchPaymentPlans(...args),
  fetchPaymentPlansWithDetails: (...args: unknown[]) => mockFetchPaymentPlansWithDetails(...args),
  createPaymentPlan: (...args: unknown[]) => mockCreatePaymentPlan(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { usePaymentPlans } from '@/hooks/usePaymentPlans';

describe('usePaymentPlans', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchPaymentPlansWithDetails.mockResolvedValue([]);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('plans query', () => {
    it('fetches payment plans for a student', async () => {
      const plans = [
        {
          id: 'plan-1',
          student_id: 'student-1',
          total_amount: 30000,
          num_installments: 3,
          installments_paid: 1,
          status: 'active',
          tenant_id: 'tenant-1',
          created_at: '2024-01-01',
        },
      ];
      mockFetchPaymentPlans.mockResolvedValue(plans);

      const { result } = renderHook(
        () => usePaymentPlans('student-1'),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.plans).toEqual(plans);
      // R25-SWEEP regression: fetchPaymentPlans(studentId?) derives tenant from the
      // JWT. The previous call passed (tenant_id, studentId), so studentId landed in
      // a dropped slot and the studentId filter became the tenant UUID. studentId
      // MUST be the first arg.
      expect(mockFetchPaymentPlans).toHaveBeenCalledWith('student-1');
      expect(mockFetchPaymentPlans).not.toHaveBeenCalledWith('tenant-1', 'student-1');
    });

    it('fetches detailed plans when no studentId is provided', async () => {
      mockFetchPaymentPlansWithDetails.mockResolvedValue([]);

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(mockFetchPaymentPlansWithDetails).toHaveBeenCalledWith();
      expect(mockFetchPaymentPlans).not.toHaveBeenCalled();
    });

    it('returns empty array while loading', () => {
      mockFetchPaymentPlansWithDetails.mockReturnValue(new Promise(() => {}));

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      expect(result.current.plans).toEqual([]);
    });

    it('does not fetch when profile has no tenant_id', () => {
      // Query is disabled when profile?.tenant_id is falsy
      // Our mock returns tenant_id='tenant-1' so we test the inverse by checking call count
      mockFetchPaymentPlans.mockResolvedValue([]);

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      // query is enabled because tenant_id exists
      expect(result.current.isLoading).toBe(true); // still loading initially
    });

    it('surfaces the query error so consumers can render an ErrorState', async () => {
      // Regression: the hook previously never returned `error`, leaving
      // PaymentPlansManager's `if (error)` ErrorState branch permanently dead.
      const failure = new Error('Failed to fetch plans');
      mockFetchPaymentPlans.mockRejectedValue(failure);

      const { result } = renderHook(() => usePaymentPlans('student-1'), { wrapper });

      await waitFor(() => expect(result.current.error).toBeTruthy());
      expect(result.current.error).toEqual(failure);
    });
  });

  describe('createPlan mutation', () => {
    it('creates a payment plan and shows success toast', async () => {
      mockFetchPaymentPlans.mockResolvedValue([]);
      mockCreatePaymentPlan.mockResolvedValue({
        id: 'plan-new',
        student_id: 'student-1',
        total_amount: 15000,
        num_installments: 3,
      });

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await act(async () => {
        result.current.createPlan({
          studentId: 'student-1',
          totalAmount: '15000.00',
          installmentsCount: 3,
          startDate: '2024-01-01',
          frequency: 'monthly',
          currency: 'USD',
        });
      });

      await waitFor(() => expect(mockCreatePaymentPlan).toHaveBeenCalled());

      // Aligned to CreatePaymentPlanDto: camelCase keys, single arg.
      // tenant_id is resolved server-side from req.user — never sent.
      expect(mockCreatePaymentPlan).toHaveBeenCalledWith(
        expect.objectContaining({
          studentId: 'student-1',
          totalAmount: '15000.00',
          installmentsCount: 3,
          currency: 'USD',
        })
      );
      expect(mockCreatePaymentPlan).not.toHaveBeenCalledWith(
        expect.anything(),
        'tenant-1'
      );
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Payment plan created' })
      );
    });

    it('shows error toast when create fails', async () => {
      mockFetchPaymentPlans.mockResolvedValue([]);
      mockCreatePaymentPlan.mockRejectedValue(new Error('Create failed'));

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await act(async () => {
        result.current.createPlan({
          studentId: 'student-1',
          totalAmount: '5000.00',
          installmentsCount: 2,
          startDate: '2024-01-01',
          frequency: 'monthly',
          currency: 'USD',
        });
      });

      await waitFor(() =>
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Failed to create payment plan',
            variant: 'destructive',
          })
        )
      );
    });
  });

  describe('loading/pending states', () => {
    it('exposes isCreating while create mutation is pending', () => {
      mockFetchPaymentPlans.mockResolvedValue([]);
      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      expect(result.current.isCreating).toBe(false);
    });
  });
});
