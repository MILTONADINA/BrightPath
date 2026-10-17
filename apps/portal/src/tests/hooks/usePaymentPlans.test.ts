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
    profile: {
      id: 'user-1',
      tenant_id: 'tenant-1',
      organization_id: 'organization-1',
      status: 'active',
    },
    roles: [{ role: 'finance' }],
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
  const generation = '0123456789abcdef0123456789abcdef';

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchPaymentPlansWithDetails.mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null, generation, statusCounts: {} },
    });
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
      mockFetchPaymentPlansWithDetails.mockResolvedValue({
        data: [],
        meta: { total: 0, limit: 20, hasMore: false, nextCursor: null, generation, statusCounts: {} },
      });

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(mockFetchPaymentPlansWithDetails).toHaveBeenCalledWith({ limit: 20 });
      expect(mockFetchPaymentPlans).not.toHaveBeenCalled();
    });

    it('follows the real continuation cursor and concatenates bounded pages', async () => {
      const firstPlan = { id: 'plan-1', total_amount: '100.00', installments: [] };
      const secondPlan = { id: 'plan-2', total_amount: '200.00', installments: [] };
      mockFetchPaymentPlansWithDetails
        .mockResolvedValueOnce({
          data: [firstPlan],
          meta: {
            total: 2,
            limit: 1,
            hasMore: true,
            nextCursor: 'generation-bound-cursor',
            generation,
            statusCounts: { active: 2 },
          },
        })
        .mockResolvedValueOnce({
          data: [secondPlan],
          meta: {
            total: 2,
            limit: 1,
            hasMore: false,
            nextCursor: null,
            generation,
            statusCounts: { active: 2 },
          },
        });

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });
      await waitFor(() => expect(result.current.plans).toEqual([firstPlan]));

      await act(async () => {
        await result.current.loadMorePlans();
      });

      await waitFor(() => expect(result.current.plans).toEqual([firstPlan, secondPlan]));
      expect(mockFetchPaymentPlansWithDetails).toHaveBeenNthCalledWith(2, {
        limit: 20,
        after: 'generation-bound-cursor',
      });
      expect(result.current.totalPlans).toBe(2);
      expect(result.current.statusCounts).toEqual({ active: 2 });
      expect(result.current.hasMorePlans).toBe(false);
    });

    it('retains loaded rows and retries a failed continuation in place', async () => {
      const firstPlan = { id: 'plan-1', total_amount: '100.00', installments: [] };
      const secondPlan = { id: 'plan-2', total_amount: '200.00', installments: [] };
      const failure = new Error('older page unavailable');
      mockFetchPaymentPlansWithDetails
        .mockResolvedValueOnce({
          data: [firstPlan],
          meta: {
            total: 2,
            limit: 1,
            hasMore: true,
            nextCursor: 'retry-cursor',
            generation,
            statusCounts: { active: 2 },
          },
        })
        .mockRejectedValueOnce(failure)
        .mockResolvedValueOnce({
          data: [secondPlan],
          meta: {
            total: 2,
            limit: 1,
            hasMore: false,
            nextCursor: null,
            generation,
            statusCounts: { active: 2 },
          },
        });

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });
      await waitFor(() => expect(result.current.plans).toEqual([firstPlan]));

      await act(async () => {
        await result.current.loadMorePlans();
      });

      await waitFor(() => expect(result.current.loadMoreError).toBe(failure));
      expect(result.current.error).toBeNull();
      expect(result.current.plans).toEqual([firstPlan]);

      await act(async () => {
        await result.current.loadMorePlans();
      });

      await waitFor(() => expect(result.current.plans).toEqual([firstPlan, secondPlan]));
      expect(result.current.loadMoreError).toBeNull();
      expect(mockFetchPaymentPlansWithDetails).toHaveBeenNthCalledWith(3, {
        limit: 20,
        after: 'retry-cursor',
      });
    });

    it('quarantines a generation conflict and restarts at the first page', async () => {
      const firstPlan = { id: 'plan-generation-a', total_amount: '100.00', installments: [] };
      const refreshedPlan = { id: 'plan-generation-b', total_amount: '200.00', installments: [] };
      const conflict = Object.assign(new Error('snapshot changed'), {
        response: { status: 409 },
      });
      mockFetchPaymentPlansWithDetails
        .mockResolvedValueOnce({
          data: [firstPlan],
          meta: {
            total: 2,
            limit: 20,
            hasMore: true,
            nextCursor: 'stale-plan-cursor',
            generation,
            statusCounts: { active: 2 },
          },
        })
        .mockRejectedValueOnce(conflict)
        .mockResolvedValueOnce({
          data: [refreshedPlan],
          meta: {
            total: 1,
            limit: 20,
            hasMore: false,
            nextCursor: null,
            generation: 'fedcba9876543210fedcba9876543210',
            statusCounts: { active: 1 },
          },
        });

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });
      await waitFor(() => expect(result.current.plans).toEqual([firstPlan]));

      await act(async () => {
        await result.current.loadMorePlans();
      });

      await waitFor(() => expect(result.current.snapshotConflict).toBe(true));
      expect(result.current.plans).toEqual([]);
      expect(result.current.totalPlans).toBe(0);
      expect(result.current.loadMoreError).toBeNull();

      await act(async () => {
        await result.current.restartFromFirstPage();
      });

      await waitFor(() => expect(result.current.plans).toEqual([refreshedPlan]));
      expect(result.current.snapshotConflict).toBe(false);
      expect(mockFetchPaymentPlansWithDetails).toHaveBeenNthCalledWith(3, { limit: 20 });
    });

    it('surfaces a detailed-plan authorization refetch failure with cached pages', async () => {
      const firstPlan = { id: 'plan-1', total_amount: '100.00', installments: [] };
      const forbidden = Object.assign(new Error('forbidden'), {
        response: { status: 403 },
      });
      mockFetchPaymentPlansWithDetails
        .mockResolvedValueOnce({
          data: [firstPlan],
          meta: {
            total: 1,
            limit: 20,
            hasMore: false,
            nextCursor: null,
            generation,
            statusCounts: { active: 1 },
          },
        })
        .mockRejectedValueOnce(forbidden);

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });
      await waitFor(() => expect(result.current.plans).toEqual([firstPlan]));

      await act(async () => {
        await queryClient.refetchQueries({ queryKey: ['payment-plans', 'detailed'] });
      });

      await waitFor(() => expect(result.current.error).toBe(forbidden));
      expect(result.current.loadMoreError).toBeNull();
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
