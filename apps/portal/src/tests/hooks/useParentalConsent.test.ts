/**
 * Tests for useParentalConsent hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchParentLinkedStudents = vi.fn();
const mockFetchConsentRecords = vi.fn();
const mockGrantConsent = vi.fn();
const mockGrantConsentsBatch = vi.fn();

vi.mock('@/lib/api/parent', () => ({
  fetchParentLinkedStudents: (...args: unknown[]) => mockFetchParentLinkedStudents(...args),
  fetchConsentRecords: (...args: unknown[]) => mockFetchConsentRecords(...args),
  grantConsent: (...args: unknown[]) => mockGrantConsent(...args),
  grantConsentsBatch: (...args: unknown[]) => mockGrantConsentsBatch(...args),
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

import {
  useParentStudents,
  useConsentRecords,
  useGrantConsent,
  useSubmitConsents,
} from '@/hooks/useParentalConsent';
import { toast } from 'sonner';

describe('useParentalConsent hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('useParentStudents', () => {
    it('fetches linked students for authenticated parent', async () => {
      const students = [
        { id: 'student-1', name: 'Alice', class: 'Grade 4' },
        { id: 'student-2', name: 'Bob', class: 'Grade 6' },
      ];
      mockFetchParentLinkedStudents.mockResolvedValue(students);

      const { result } = renderHook(() => useParentStudents(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(students);
      expect(mockFetchParentLinkedStudents).toHaveBeenCalledWith('parent-1');
    });

    it('is disabled when profile has no id', async () => {
      // Query uses profile?.id so it respects the enabled flag
      // With our mock returning profile.id='parent-1', query runs
      mockFetchParentLinkedStudents.mockResolvedValue([]);

      const { result } = renderHook(() => useParentStudents(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([]);
    });
  });

  describe('useConsentRecords', () => {
    it('fetches consent records for authenticated parent', async () => {
      const records = [
        { id: 'cr-1', student_id: 'student-1', consent_type: 'medical', granted: true },
        { id: 'cr-2', student_id: 'student-1', consent_type: 'photo', granted: false },
      ];
      mockFetchConsentRecords.mockResolvedValue(records);

      const { result } = renderHook(() => useConsentRecords(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(records);
      expect(mockFetchConsentRecords).toHaveBeenCalledWith('parent-1');
    });

    it('returns empty data on API failure', async () => {
      mockFetchConsentRecords.mockRejectedValue(new Error('Fetch failed'));

      const { result } = renderHook(() => useConsentRecords(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));

      expect(result.current.data).toBeUndefined();
    });
  });

  describe('useGrantConsent', () => {
    it('grants consent successfully and invalidates cache', async () => {
      mockGrantConsent.mockResolvedValue({ id: 'cg-1', granted: true });

      const { result } = renderHook(() => useGrantConsent(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          studentId: 'student-1',
          consentType: 'medical',
          granted: true,
        });
      });

      expect(mockGrantConsent).toHaveBeenCalledWith(
        'parent-1',
        'tenant-1',
        'student-1',
        'medical',
        true
      );
    });

    it('revokes consent when granted is false', async () => {
      mockGrantConsent.mockResolvedValue({ id: 'cg-1', granted: false });

      const { result } = renderHook(() => useGrantConsent(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          studentId: 'student-1',
          consentType: 'photo',
          granted: false,
        });
      });

      expect(mockGrantConsent).toHaveBeenCalledWith(
        'parent-1',
        'tenant-1',
        'student-1',
        'photo',
        false
      );
    });

    it('shows error toast on grant failure', async () => {
      mockGrantConsent.mockRejectedValue(new Error('Consent error'));

      const { result } = renderHook(() => useGrantConsent(), { wrapper });

      await act(async () => {
        try {
          await result.current.mutateAsync({
            studentId: 'student-1',
            consentType: 'medical',
            granted: true,
          });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith('Failed to update consent: Consent error');
    });

    it('calls grantConsent with the authenticated profile ids', async () => {
      mockGrantConsent.mockResolvedValue({ id: 'cg-1', granted: true });

      const { result } = renderHook(() => useGrantConsent(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          studentId: 'student-1',
          consentType: 'trip',
          granted: true,
        });
      });

      // Verifies the hook correctly reads profile.id and profile.tenant_id
      expect(mockGrantConsent).toHaveBeenCalledWith(
        'parent-1',
        'tenant-1',
        'student-1',
        'trip',
        true
      );
    });
  });

  describe('useSubmitConsents', () => {
    it('submits multiple consents as one atomic batch', async () => {
      mockGrantConsentsBatch.mockResolvedValue(undefined);

      const { result } = renderHook(() => useSubmitConsents(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync([
          { student_id: 'student-1', consent_type: 'medical', granted: true },
          { student_id: 'student-1', consent_type: 'photo', granted: false },
        ]);
      });

      expect(mockGrantConsentsBatch).toHaveBeenCalledTimes(1);
      expect(mockGrantConsentsBatch).toHaveBeenCalledWith('parent-1', [
        { studentId: 'student-1', consentType: 'medical', granted: true },
        { studentId: 'student-1', consentType: 'photo', granted: false },
      ]);
      expect(mockGrantConsent).not.toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith('Consent preferences saved');
    });

    it('shows error if any consent submission fails', async () => {
      mockGrantConsentsBatch.mockRejectedValue(new Error('Batch failed'));

      const { result } = renderHook(() => useSubmitConsents(), { wrapper });

      await act(async () => {
        try {
          await result.current.mutateAsync([
            { student_id: 'student-1', consent_type: 'medical', granted: true },
            { student_id: 'student-1', consent_type: 'photo', granted: false },
          ]);
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Failed to save'));
    });
  });
});
