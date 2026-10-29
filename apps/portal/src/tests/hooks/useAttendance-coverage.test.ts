/**
 * Extended tests for useAttendance hook
 *
 * Tests the actual hook with React Query, mocked backendApi, AuthContext,
 * permissions, and audit logging.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { AxiosHeaders } from 'axios';

// Mock dependencies
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn().mockReturnValue({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/lib/posthog', () => ({
  trackEvent: vi.fn(),
}));

import { useAttendance } from '@/hooks/useAttendance';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { toast } from 'sonner';
import { trackEvent } from '@/lib/posthog';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useAttendance hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] } as any);
  });

  describe('query', () => {
    it('should fetch attendance records', async () => {
      const records = [{ id: 'rec-1', class_id: 'c1', date: '2025-01-15' }];
      mockGet.mockResolvedValue({ data: records } as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.attendanceRecords).toEqual(records);
    });

    it('forwards the startDate/endDate window and page limit to the backend DTO names', async () => {
      mockGet.mockResolvedValue({
        data: [],
        status: 200,
        statusText: 'OK',
        headers: {},
        config: { headers: new AxiosHeaders() },
      });
      renderHook(
        () => useAttendance({ startDate: '2026-06-01', endDate: '2026-08-22', limit: 100 }),
        { wrapper: createWrapper() },
      );
      await waitFor(() => expect(mockGet).toHaveBeenCalled());
      const url = String(mockGet.mock.calls[0][0]);
      expect(url).toContain('startDate=2026-06-01');
      expect(url).toContain('endDate=2026-08-22');
      expect(url).toContain('limit=100');
    });

    it('should pass filter params to the API', async () => {
      mockGet.mockResolvedValue({ data: [] } as any);

      // class_id is @IsUUID() on the backend, so the hook only appends it when
      // the supplied classId is a valid UUID (otherwise it would 400). Use a
      // real UUID so the filter is forwarded.
      const classUuid = '11111111-1111-4111-8111-111111111111';
      renderHook(() => useAttendance({ classId: classUuid, date: '2025-01-15' }), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(mockGet).toHaveBeenCalledWith(
          expect.stringContaining(`class_id=${classUuid}`)
        );
      });
      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('date=2025-01-15')
      );
    });

    it('preserves server pagination metadata and requests the selected page', async () => {
      const records = [{ id: 'rec-26', class_id: 'c1', date: '2025-01-14' }];
      const meta = { total: 26, page: 2, limit: 25, hasMore: false };
      mockGet.mockResolvedValue({ data: { data: records, meta } } as any);

      const { result } = renderHook(
        () => useAttendance({ page: 2, limit: 25 }),
        { wrapper: createWrapper() },
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('page=2'));
      expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('limit=25'));
      expect(result.current.attendanceRecords).toEqual(records);
      expect(result.current.pagination).toEqual(meta);
    });

    it('should return empty array when data is non-array', async () => {
      mockGet.mockResolvedValue({ data: null } as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.attendanceRecords).toEqual([]);
    });
  });

  describe('createAttendanceSession', () => {
    it('should create attendance and log audit event', async () => {
      mockPost.mockResolvedValue({
        data: { id: 'rec-new', class_id: 'c1', date: '2025-01-15' },
      } as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.createAttendanceSession({
          class_id: 'c1',
          date: '2025-01-15',
        });
      });

      expect(requirePermission).toHaveBeenCalledWith('user-1', 'create', 'attendance_records');
      expect(mockPost).toHaveBeenCalledWith('/attendance/records', {
        class_id: 'c1',
        date: '2025-01-15',
      });
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'attendance.created',
        entityType: 'attendance_record',
      }));
      expect(toast.success).toHaveBeenCalledWith('Attendance session created successfully');
    });

    // Regression: CreateAttendanceRecordDto whitelists only record-level fields
    // and the global ValidationPipe runs with forbidNonWhitelisted, so an `entries`
    // array on the payload would 400 the entire save. The hook must strip it before POST.
    it('strips `entries` from the record POST so forbidNonWhitelisted does not 400', async () => {
      mockPost.mockResolvedValue({
        data: { id: 'rec-new', class_id: 'c1', date: '2025-01-15' },
      } as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.createAttendanceSession({
          class_id: 'c1',
          date: '2025-01-15',
          entries: [{ student_id: 'stu-1', status: 'present' }],
        });
      });

      expect(mockPost).toHaveBeenCalledWith('/attendance/records', {
        class_id: 'c1',
        date: '2025-01-15',
      });
      const postedBody = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(postedBody).not.toHaveProperty('entries');
    });

    it('should show error toast on failure', async () => {
      mockPost.mockRejectedValue(new Error('Server error'));

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        try {
          await result.current.createAttendanceSession({
            class_id: 'c1',
            date: '2025-01-15',
          });
        } catch {
          // Expected
        }
      });

      expect(toast.error).toHaveBeenCalled();
    });

    it('should throw when not authenticated', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let errorCaught = false;
      await act(async () => {
        try {
          await result.current.createAttendanceSession({
            class_id: 'c1',
            date: '2025-01-15',
          });
        } catch (e: any) {
          errorCaught = true;
          expect(e.message).toBe('Not authenticated');
        }
      });
      expect(errorCaught).toBe(true);

      // Restore mock
      vi.mocked(useAuth).mockReturnValue({
        profile: { id: 'user-1', tenant_id: 'tenant-1' },
      } as any);
    });
  });

  describe('bulkUpsertAttendance', () => {
    it('should bulk upsert attendance entries', async () => {
      const entries = [
        { student_id: 'stu-1', status: 'present' as const },
        { student_id: 'stu-2', status: 'absent' as const },
      ];
      mockPost.mockResolvedValue({ data: entries } as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.bulkUpsertAttendance(entries);
      });

      expect(requirePermission).toHaveBeenCalledWith('user-1', 'create', 'attendance_entries');
      expect(mockPost).toHaveBeenCalledWith('/attendance/entries/bulk', entries);
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'attendance.bulk_upsert',
        details: { count: 2 },
      }));
    });

    // R16-05 regression: the SG-8 attendance_marked funnel event must fire at
    // the real action site (bulk-upsert onSuccess), not remain a dead helper.
    it('fires the SG-8 attendance_marked PostHog event on success', async () => {
      const entries = [
        { student_id: 'stu-1', status: 'present' as const, attendance_record_id: 'rec-1' },
        { student_id: 'stu-2', status: 'absent' as const, attendance_record_id: 'rec-1' },
      ];
      mockPost.mockResolvedValue({ data: entries } as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.bulkUpsertAttendance(entries);
      });

      expect(trackEvent).toHaveBeenCalledWith('attendance_marked', {
        class_id: 'rec-1',
        student_count: 2,
        status: 'bulk',
      });
    });
  });

  describe('updateAttendance', () => {
    it('should update an attendance record', async () => {
      mockPatch.mockResolvedValue({
        data: { id: 'rec-1', date: '2025-01-16' },
      } as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.updateAttendance({
          id: 'rec-1',
          data: { date: '2025-01-16' },
        });
      });

      await waitFor(() => {
        expect(mockPatch).toHaveBeenCalledWith('/attendance/records/rec-1', { date: '2025-01-16' });
      });
    });
  });

  describe('deleteAttendance', () => {
    it('should delete an attendance record', async () => {
      mockDelete.mockResolvedValue({} as any);

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.deleteAttendance('rec-1');
      });

      expect(requirePermission).toHaveBeenCalledWith('user-1', 'delete', 'attendance_records', 'rec-1');
      expect(mockDelete).toHaveBeenCalledWith('/attendance/records/rec-1');
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'attendance.deleted',
      }));
      expect(toast.success).toHaveBeenCalledWith('Attendance session deleted successfully');
    });
  });

  describe('status flags', () => {
    it('should expose isMarking flag', () => {
      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      expect(result.current.isMarking).toBe(false);
    });

    it('should expose isUpdating flag', () => {
      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      expect(result.current.isUpdating).toBe(false);
    });

    it('should expose isDeleting flag', () => {
      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() });
      expect(result.current.isDeleting).toBe(false);
    });
  });
});
