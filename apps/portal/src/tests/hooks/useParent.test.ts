/**
 * Tests for useParent hooks
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchParentChildren = vi.fn();
const mockFetchChildGrades = vi.fn();
const mockFetchChildAttendance = vi.fn();
const mockFetchChildFees = vi.fn();
const mockFetchParentMessages = vi.fn();
const mockFetchParentProfile = vi.fn();
const mockFetchNotificationPreferences = vi.fn();
const mockUpdateParentProfile = vi.fn();
const mockUpdateNotificationPreferences = vi.fn();
const mockFetchParentTerms = vi.fn();
const mockFetchParentGradesForTerm = vi.fn();
const mockFetchParentalConsents = vi.fn();
const mockUpdateConsentResponse = vi.fn();
const mockFetchParentLinkedStudents = vi.fn();
const mockFetchConsentRecords = vi.fn();
const mockGrantConsent = vi.fn();
const mockFetchStudentClassInfo = vi.fn();
const mockFetchPrincipal = vi.fn();
const mockFetchChildFeesDetails = vi.fn();
const mockFetchChildInvoices = vi.fn();
const mockFetchChildPayments = vi.fn();
const mockFetchCurrentTerm = vi.fn();
const mockFetchParentLinkedChildrenActive = vi.fn();
const mockFetchChildAttendanceForMonth = vi.fn();
const mockFetchPaymentReceipts = vi.fn();

vi.mock('@/lib/api/parent', () => ({
  fetchParentChildren: (...args: unknown[]) => mockFetchParentChildren(...args),
  fetchChildGrades: (...args: unknown[]) => mockFetchChildGrades(...args),
  fetchChildAttendance: (...args: unknown[]) => mockFetchChildAttendance(...args),
  fetchChildFees: (...args: unknown[]) => mockFetchChildFees(...args),
  fetchParentMessages: (...args: unknown[]) => mockFetchParentMessages(...args),
  fetchParentProfile: (...args: unknown[]) => mockFetchParentProfile(...args),
  fetchNotificationPreferences: (...args: unknown[]) =>
    mockFetchNotificationPreferences(...args),
  updateParentProfile: (...args: unknown[]) => mockUpdateParentProfile(...args),
  updateNotificationPreferences: (...args: unknown[]) =>
    mockUpdateNotificationPreferences(...args),
  fetchParentTerms: (...args: unknown[]) => mockFetchParentTerms(...args),
  fetchParentGradesForTerm: (...args: unknown[]) => mockFetchParentGradesForTerm(...args),
  fetchParentalConsents: (...args: unknown[]) => mockFetchParentalConsents(...args),
  updateConsentResponse: (...args: unknown[]) => mockUpdateConsentResponse(...args),
  fetchParentLinkedStudents: (...args: unknown[]) => mockFetchParentLinkedStudents(...args),
  fetchConsentRecords: (...args: unknown[]) => mockFetchConsentRecords(...args),
  grantConsent: (...args: unknown[]) => mockGrantConsent(...args),
  fetchStudentClassInfo: (...args: unknown[]) => mockFetchStudentClassInfo(...args),
  fetchPrincipal: (...args: unknown[]) => mockFetchPrincipal(...args),
  fetchChildFeesDetails: (...args: unknown[]) => mockFetchChildFeesDetails(...args),
  fetchChildInvoices: (...args: unknown[]) => mockFetchChildInvoices(...args),
  fetchChildPayments: (...args: unknown[]) => mockFetchChildPayments(...args),
  fetchCurrentTerm: (...args: unknown[]) => mockFetchCurrentTerm(...args),
  fetchParentLinkedChildrenActive: (...args: unknown[]) =>
    mockFetchParentLinkedChildrenActive(...args),
  fetchChildAttendanceForMonth: (...args: unknown[]) =>
    mockFetchChildAttendanceForMonth(...args),
  fetchPaymentReceipts: (...args: unknown[]) => mockFetchPaymentReceipts(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'parent-1', tenant_id: 'tenant-1' },
    user: { id: 'parent-1' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import {
  useParentChildren,
  useChildGrades,
  useChildAttendance,
  useChildFees,
  useParentMessages,
  useParentProfile,
  useUpdateParentProfile,
  useParentTerms,
  useParentalConsents,
  useUpdateConsentResponse,
  useCurrentTerm,
  useChildInvoices,
  usePaymentReceipts,
} from '@/hooks/useParent';
import { toast } from 'sonner';

describe('useParent hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('useParentChildren', () => {
    it('fetches children for a parent', async () => {
      const children = [{ id: 'student-1', name: 'Alice', class: 'Grade 3' }];
      mockFetchParentChildren.mockResolvedValue(children);

      const { result } = renderHook(() => useParentChildren('parent-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(children);
      expect(mockFetchParentChildren).toHaveBeenCalledWith('parent-1');
    });

    it('does not fetch when parentId is undefined', () => {
      const { result } = renderHook(() => useParentChildren(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useChildGrades', () => {
    it('fetches grades for a student', async () => {
      const grades = [{ subject: 'Math', score: 85 }];
      mockFetchChildGrades.mockResolvedValue(grades);

      const { result } = renderHook(() => useChildGrades('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(grades);
    });

    it('does not fetch when studentId is undefined', () => {
      const { result } = renderHook(() => useChildGrades(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useChildAttendance', () => {
    it('fetches attendance for a student', async () => {
      const attendance = [{ date: '2024-01-15', status: 'present' }];
      mockFetchChildAttendance.mockResolvedValue(attendance);

      const { result } = renderHook(() => useChildAttendance('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(attendance);
    });
  });

  describe('useChildFees', () => {
    it('fetches fees for a student', async () => {
      const fees = [{ id: 'fee-1', amount: 5000, status: 'unpaid' }];
      mockFetchChildFees.mockResolvedValue(fees);

      const { result } = renderHook(() => useChildFees('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(fees);
    });
  });

  describe('useParentProfile', () => {
    it('fetches parent profile', async () => {
      const profile = { id: 'parent-1', full_name: 'Jane Doe', email: 'jane@example.com' };
      mockFetchParentProfile.mockResolvedValue(profile);

      const { result } = renderHook(() => useParentProfile('parent-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(profile);
    });
  });

  describe('useUpdateParentProfile', () => {
    it('updates profile and shows success toast', async () => {
      mockUpdateParentProfile.mockResolvedValue({ id: 'parent-1', full_name: 'Jane Smith' });

      const { result } = renderHook(() => useUpdateParentProfile(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          userId: 'parent-1',
          data: { full_name: 'Jane Smith' },
        });
      });

      expect(mockUpdateParentProfile).toHaveBeenCalledWith('parent-1', { full_name: 'Jane Smith' });
      expect(toast.success).toHaveBeenCalledWith('Profile updated');
    });

    it('shows error toast on update failure', async () => {
      mockUpdateParentProfile.mockRejectedValue(new Error('Update failed'));

      const { result } = renderHook(() => useUpdateParentProfile(), { wrapper });

      await act(async () => {
        try {
          await result.current.mutateAsync({ userId: 'parent-1', data: {} });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith('Update failed: Update failed');
    });
  });

  describe('useParentTerms', () => {
    it('fetches academic terms', async () => {
      const terms = [{ id: 'term-1', name: 'Term 1 2024' }];
      mockFetchParentTerms.mockResolvedValue(terms);

      const { result } = renderHook(() => useParentTerms('tenant-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(terms);
    });
  });

  describe('useParentalConsents', () => {
    it('fetches consents when both ids provided', async () => {
      const consents = [{ id: 'consent-1', type: 'medical', granted: true }];
      mockFetchParentalConsents.mockResolvedValue(consents);

      const { result } = renderHook(
        () => useParentalConsents('parent-1', 'tenant-1'),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(consents);
    });

    it('does not fetch when parentId is undefined', () => {
      const { result } = renderHook(
        () => useParentalConsents(undefined, 'tenant-1'),
        { wrapper }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useUpdateConsentResponse', () => {
    it('updates consent and shows success toast', async () => {
      mockUpdateConsentResponse.mockResolvedValue({ id: 'consent-1', response: 'approved' });

      const { result } = renderHook(() => useUpdateConsentResponse(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          consentId: 'consent-1',
          response: 'approved',
        });
      });

      expect(mockUpdateConsentResponse).toHaveBeenCalledWith('consent-1', 'approved');
      expect(toast.success).toHaveBeenCalledWith('Consent response recorded');
    });
  });

  describe('useCurrentTerm', () => {
    it('fetches current term', async () => {
      const term = { id: 'term-1', name: 'Term 1 2024', is_current: true };
      mockFetchCurrentTerm.mockResolvedValue(term);

      const { result } = renderHook(() => useCurrentTerm('tenant-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(term);
    });
  });

  describe('useChildInvoices', () => {
    it('fetches child invoices when both ids provided', async () => {
      const invoices = [{ id: 'inv-1', amount: 5000, status: 'unpaid' }];
      mockFetchChildInvoices.mockResolvedValue(invoices);

      const { result } = renderHook(
        () => useChildInvoices('student-1', 'tenant-1'),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(invoices);
    });
  });

  describe('usePaymentReceipts', () => {
    it('fetches receipts for an invoice', async () => {
      const receipts = [{ id: 'receipt-1', amount: 1000 }];
      mockFetchPaymentReceipts.mockResolvedValue(receipts);

      const { result } = renderHook(() => usePaymentReceipts('inv-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(receipts);
    });

    it('does not fetch when invoiceId is undefined', () => {
      const { result } = renderHook(() => usePaymentReceipts(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });
});
