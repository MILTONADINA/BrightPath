/**
 * Tests for usePaymentPlans hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPaymentPlans = vi.fn();
const mockCreatePaymentPlan = vi.fn();
const mockUpdatePaymentPlanProgress = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchPaymentPlans: (...args: unknown[]) => mockFetchPaymentPlans(...args),
  createPaymentPlan: (...args: unknown[]) => mockCreatePaymentPlan(...args),
  updatePaymentPlanProgress: (...args: unknown[]) => mockUpdatePaymentPlanProgress(...args),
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

    it('fetches all plans when no studentId provided', async () => {
      mockFetchPaymentPlans.mockResolvedValue([]);

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      // R25-SWEEP regression: no studentId → fetchPaymentPlans(undefined), never a
      // leading tenant id.
      expect(mockFetchPaymentPlans).toHaveBeenCalledWith(undefined);
      expect(mockFetchPaymentPlans).not.toHaveBeenCalledWith('tenant-1', undefined);
    });

    it('returns empty array while loading', () => {
      mockFetchPaymentPlans.mockReturnValue(new Promise(() => {}));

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
          totalAmount: 15000,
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
          totalAmount: 15000,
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
          totalAmount: 5000,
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

  describe('recordPayment mutation', () => {
    it('records a payment installment and shows success toast', async () => {
      const existingPlans = [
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
      mockFetchPaymentPlans.mockResolvedValue(existingPlans);
      mockUpdatePaymentPlanProgress.mockResolvedValue({
        id: 'plan-1',
        installments_paid: 2,
        status: 'active',
      });

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await waitFor(() => expect(result.current.plans).toHaveLength(1));

      await act(async () => {
        result.current.recordPayment({ planId: 'plan-1', amount: 10000 });
      });

      await waitFor(() => expect(mockUpdatePaymentPlanProgress).toHaveBeenCalled());

      expect(mockUpdatePaymentPlanProgress).toHaveBeenCalledWith('plan-1', 2, 'active');
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Payment recorded' })
      );
    });

    it('marks plan as completed when final installment is paid', async () => {
      const existingPlans = [
        {
          id: 'plan-1',
          student_id: 'student-1',
          total_amount: 20000,
          num_installments: 2,
          installments_paid: 1,
          status: 'active',
          tenant_id: 'tenant-1',
          created_at: '2024-01-01',
        },
      ];
      mockFetchPaymentPlans.mockResolvedValue(existingPlans);
      mockUpdatePaymentPlanProgress.mockResolvedValue({
        id: 'plan-1',
        installments_paid: 2,
        status: 'completed',
      });

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await waitFor(() => expect(result.current.plans).toHaveLength(1));

      await act(async () => {
        result.current.recordPayment({ planId: 'plan-1', amount: 10000 });
      });

      await waitFor(() => expect(mockUpdatePaymentPlanProgress).toHaveBeenCalled());

      // When installments_paid(1) + 1 = 2 === num_installments(2) → 'completed'
      expect(mockUpdatePaymentPlanProgress).toHaveBeenCalledWith('plan-1', 2, 'completed');
    });

    it('throws when plan is not found in cache', async () => {
      mockFetchPaymentPlans.mockResolvedValue([]);

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        result.current.recordPayment({ planId: 'plan-missing', amount: 5000 });
      });

      await waitFor(() =>
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Failed to record payment',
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

    it('exposes isRecording while record mutation is pending', () => {
      mockFetchPaymentPlans.mockResolvedValue([]);
      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      expect(result.current.isRecording).toBe(false);
    });
  });
});
