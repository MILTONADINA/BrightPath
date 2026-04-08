/**
 * Tests for useTeacherCourses hooks
 *
 * Tests each hook by mocking timetable API, auth context, and audit/permission helpers.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
vi.mock('@/lib/api/timetable', () => ({
  fetchAvailableSubjects: vi.fn(),
  fetchAvailableClasses: vi.fn(),
  fetchTeacherSubjects: vi.fn(),
  assignTeacherToSubject: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user1' },
    profile: { id: 'profile1', tenant_id: 'tenant1' },
    roles: [{ role: 'school_admin' }],
    isLoading: false,
    hasRole: vi.fn(),
    hasAnyRole: vi.fn(),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 5),
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    session: null,
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import * as timetableApi from '@/lib/api/timetable';
import { toast } from 'sonner';

import {
  useAvailableSubjects,
  useAvailableCourses,
  useAvailableClasses,
  useTeacherCourses,
  useTeacherSubjects,
  useAssignTeacherCourse,
  useAssignTeacherSubject,
} from '@/hooks/useTeacherCourses';

const mockedFetchSubjects = timetableApi.fetchAvailableSubjects as ReturnType<typeof vi.fn>;
const mockedFetchClasses = timetableApi.fetchAvailableClasses as ReturnType<typeof vi.fn>;
const mockedFetchTeacherSubjects = timetableApi.fetchTeacherSubjects as ReturnType<typeof vi.fn>;
const mockedAssignTeacher = timetableApi.assignTeacherToSubject as ReturnType<typeof vi.fn>;

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useTeacherCourses hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useAvailableSubjects', () => {
    it('fetches available subjects for the tenant', async () => {
      const subjects = [{ id: 's1', name: 'Math', code: 'MAT' }];
      mockedFetchSubjects.mockResolvedValueOnce(subjects);

      const { result } = renderHook(() => useAvailableSubjects(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(subjects);
      expect(mockedFetchSubjects).toHaveBeenCalledWith('tenant1');
    });
  });

  describe('useAvailableCourses (alias)', () => {
    it('is an alias for useAvailableSubjects', () => {
      expect(useAvailableCourses).toBe(useAvailableSubjects);
    });
  });

  describe('useAvailableClasses', () => {
    it('fetches available classes for the tenant', async () => {
      const classes = [{ id: 'c1', name: 'Form 1A', code: 'F1A', grade_levels: { name: 'Form 1' } }];
      mockedFetchClasses.mockResolvedValueOnce(classes);

      const { result } = renderHook(() => useAvailableClasses(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(classes);
      expect(mockedFetchClasses).toHaveBeenCalledWith('tenant1');
    });
  });

  describe('useTeacherCourses', () => {
    it('fetches teacher subjects by userId', async () => {
      const subjects = [{ id: 's1', name: 'Math' }];
      mockedFetchTeacherSubjects.mockResolvedValueOnce(subjects);

      const { result } = renderHook(() => useTeacherCourses('user1'), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(subjects);
      expect(mockedFetchTeacherSubjects).toHaveBeenCalledWith('user1');
    });

    it('returns empty array when userId is undefined', async () => {
      const { result } = renderHook(() => useTeacherCourses(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useTeacherSubjects (alias)', () => {
    it('is an alias for useTeacherCourses', () => {
      expect(useTeacherSubjects).toBe(useTeacherCourses);
    });
  });

  describe('useAssignTeacherCourse', () => {
    it('assigns a subject to a teacher and shows success toast', async () => {
      mockedAssignTeacher.mockResolvedValueOnce({ id: 'entry1' });

      const { result } = renderHook(() => useAssignTeacherCourse(), { wrapper: createWrapper() });

      await act(async () => {
        await result.current.mutateAsync({
          userId: 'teacher1',
          subjectId: 's1',
          classId: 'c1',
          timetableId: 'tt1',
        });
      });

      expect(mockedAssignTeacher).toHaveBeenCalledWith('teacher1', 's1', 'c1', 'tenant1', 'tt1');
      expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('Subject assigned'));
    });

    it('throws when subjectId is missing', async () => {
      const { result } = renderHook(() => useAssignTeacherCourse(), { wrapper: createWrapper() });

      await act(async () => {
        try {
          await result.current.mutateAsync({
            userId: 'teacher1',
            subjectId: '',
            classId: 'c1',
          });
        } catch {
          // Expected
        }
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalled();
    });

    it('shows error toast on API failure', async () => {
      mockedAssignTeacher.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useAssignTeacherCourse(), { wrapper: createWrapper() });

      await act(async () => {
        try {
          await result.current.mutateAsync({
            userId: 'teacher1',
            subjectId: 's1',
            classId: 'c1',
          });
        } catch {
          // Expected
        }
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalled();
    });
  });

  describe('useAssignTeacherSubject (alias)', () => {
    it('is an alias for useAssignTeacherCourse', () => {
      expect(useAssignTeacherSubject).toBe(useAssignTeacherCourse);
    });
  });
});
