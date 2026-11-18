/**
 * Extended tests for useStudents.ts hooks
 *
 * Covers the hooks defined directly in useStudents.ts (not re-exported ones).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock auth
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 'ten1', school_id: 'sch1' },
    user: { id: 'auth-u1' },
  }),
}));

// Mock student API functions
vi.mock('@/lib/api/students', () => ({
  fetchChildrenForParent: vi.fn().mockResolvedValue([{ id: 'child1', name: 'Child 1' }]),
  fetchStudentProfile: vi.fn().mockResolvedValue({ id: 's1', admission_number: 'ADM-001' }),
  fetchStudentCoursesCount: vi.fn().mockResolvedValue(5),
  fetchStudentRecentGrades: vi.fn().mockResolvedValue([{ id: 'g1', score: 85 }]),
  fetchStudentAllGrades: vi.fn().mockResolvedValue([{ id: 'g1' }, { id: 'g2' }]),
  fetchStudentFees: vi.fn().mockResolvedValue([{ id: 'f1', amount: 5000 }]),
  fetchStudentPayments: vi.fn().mockResolvedValue([{ id: 'p1', amount: 3000 }]),
  fetchStudentFeeSummary: vi.fn().mockResolvedValue({
    invoices: [], payments: [],
    summary: {
      totalInvoiced: '5000.00', totalPaid: '3000.00', balance: '2000.00',
      currencies: ['KES'],
      byCurrency: [{ currency: 'KES', totalInvoiced: '5000.00', totalPaid: '3000.00', totalOutstanding: '2000.00' }],
    },
  }),
  fetchStudentAttendance: vi.fn().mockResolvedValue([{ date: '2026-01-01', status: 'present' }]),
  fetchStudentAttendanceSummary: vi.fn().mockResolvedValue({ present: 90, absent: 10 }),
  fetchStudentMaterials: vi.fn().mockResolvedValue([{ id: 'm1' }]),
  fetchLibraryBooks: vi.fn().mockResolvedValue([{ id: 'b1', title: 'Book 1' }]),
  fetchStudentBookLoans: vi.fn().mockResolvedValue([{ id: 'bl1' }]),
  fetchStudentAnnouncements: vi.fn().mockResolvedValue([{ id: 'ann1' }]),
  fetchStudentTimetableSlots: vi.fn().mockResolvedValue([{ id: 'ts1' }]),
  fetchStudentProfileWithEnrollments: vi.fn().mockResolvedValue({ id: 's1', enrollments: [] }),
  fetchStudentCoursesCountByClass: vi.fn().mockResolvedValue(4),
  fetchRecentGradesWithAssessments: vi.fn().mockResolvedValue([{ id: 'g1' }]),
  fetchStudentIdByProfile: vi.fn().mockResolvedValue('s1'),
  fetchTermsForStudent: vi.fn().mockResolvedValue([{ id: 't1', name: 'Term 1' }]),
  fetchStudentGradesWithDetails: vi.fn().mockResolvedValue([{ id: 'g1' }]),
  fetchStudentInvoices: vi.fn().mockResolvedValue([{ id: 'inv1' }]),
  fetchPaymentsForInvoices: vi.fn().mockResolvedValue([{ id: 'p1' }]),
  fetchStudentAttendanceRecords: vi.fn().mockResolvedValue([{ date: '2026-01-01' }]),
  fetchStudentTimetableByClass: vi.fn().mockResolvedValue([{ id: 'tt1' }]),
  fetchStudentAnnouncementsWithFilters: vi.fn().mockResolvedValue([{ id: 'ann1' }]),
  fetchStudentAssignmentsWithStatus: vi.fn().mockResolvedValue([{ id: 'a1' }]),
  fetchAssignmentDetail: vi.fn().mockResolvedValue({ id: 'a1', title: 'HW 1' }),
  fetchLibraryBooksForStudent: vi.fn().mockResolvedValue([{ id: 'b1' }]),
  fetchStudentBookLoansDetailed: vi.fn().mockResolvedValue([{ id: 'bl1' }]),
  fetchStudentLearningMaterials: vi.fn().mockResolvedValue([{ id: 'lm1' }]),
  fetchStudentSchoolAnnouncements: vi.fn().mockResolvedValue([{ id: 'ann1' }]),
  fetchStudentMessages: vi.fn().mockResolvedValue([{ id: 'msg1' }]),
  fetchStudentIdByUserIdForLibrary: vi.fn().mockResolvedValue('s1'),
  fetchBorrowedBooksWithDetails: vi.fn().mockResolvedValue([{ id: 'bb1' }]),
  fetchStudentWithEnrollmentsForMaterials: vi.fn().mockResolvedValue({ id: 's1' }),
  fetchEnrolledSubjectsFromTimetable: vi.fn().mockResolvedValue([{ id: 'sub1' }]),
  fetchCourseMaterialsForStudent: vi.fn().mockResolvedValue({ data: [{ id: 'cm1' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } }),
  fetchStudentActivities: vi.fn().mockResolvedValue([{ id: 'act1' }]),
  fetchStudentsForExport: vi.fn().mockResolvedValue([{ full_name: 'Student 1', admission_number: 'ADM001', status: 'active' }]),
  fetchStaffForExport: vi.fn().mockResolvedValue([{ full_name: 'Staff 1', employee_number: 'EMP001', role: 'teacher' }]),
}));

// Mock re-exported modules to avoid import errors
vi.mock('@/hooks/queries/useStudents', () => ({}));
vi.mock('@/hooks/queries/useStudentServices', () => ({
  useStudentStats: vi.fn(),
  useUpdateStudentStatus: vi.fn(),
  useCreateStudent: vi.fn(),
  useUpdateStudent: vi.fn(),
  useDeleteStudent: vi.fn(),
  useBulkImportStudents: vi.fn(),
}));

import {
  useChildrenForParent,
  useStudentProfile,
  useStudentCoursesCount,
  useStudentRecentGrades,
  useStudentAllGrades,
  useStudentFees,
  useStudentPayments,
  useStudentFeeSummaryDashboard,
  useStudentAttendanceRecords,
  useStudentAttendanceSummaryDashboard,
  useStudentMaterials,
  useLibraryBooks,
  useStudentBookLoans,
  useStudentAnnouncementsDashboard,
  useStudentTimetableSlots,
  useStudentProfileWithEnrollments,
  useStudentCoursesCountByClass,
  useRecentGradesWithAssessments,
  useStudentIdByProfile,
  useTermsForStudent,
  useStudentGradesWithDetails,
  useStudentInvoices,
  usePaymentsForInvoices,
  useStudentAttendanceRecordsDetailed,
  useStudentTimetableByClass,
  useStudentAnnouncementsWithFilters,
  useStudentAssignmentsWithStatus,
  useAssignmentDetail,
  useLibraryBooksForStudent,
  useStudentBookLoansDetailed,
  useStudentLearningMaterials,
  useStudentSchoolAnnouncements,
  useStudentMessagesInbox,
  useStudentIdByUserIdForLibrary,
  useBorrowedBooksWithDetails,
  useStudentWithEnrollmentsForMaterials,
  useEnrolledSubjectsFromTimetable,
  useCourseMaterialsForStudent,
  useStudentActivities,
  useExportStudents,
  useExportStaff,
} from '@/hooks/useStudents';

import * as studentsApi from '@/lib/api/students';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useStudents hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useChildrenForParent', () => {
    it('should fetch children for parent', async () => {
      const { result } = renderHook(() => useChildrenForParent('parent1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchChildrenForParent).toHaveBeenCalledWith('parent1');
      expect(result.current.data).toHaveLength(1);
    });

    it('should not fetch when parentProfileId is empty', () => {
      const { result } = renderHook(() => useChildrenForParent(''), { wrapper: createWrapper() });
      expect(result.current.isLoading).toBe(false);
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentProfile', () => {
    it('should fetch student profile', async () => {
      const { result } = renderHook(() => useStudentProfile('p1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.admission_number).toBe('ADM-001');
    });

    it('should not fetch when profileId is undefined', () => {
      const { result } = renderHook(() => useStudentProfile(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentCoursesCount', () => {
    it('should fetch courses count', async () => {
      const { result } = renderHook(() => useStudentCoursesCount('s1', 'ten1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBe(5);
    });
  });

  describe('useStudentRecentGrades', () => {
    it('should fetch recent grades with default limit', async () => {
      const { result } = renderHook(() => useStudentRecentGrades('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentRecentGrades).toHaveBeenCalledWith('s1', 5);
    });

    it('should accept custom limit', async () => {
      const { result } = renderHook(() => useStudentRecentGrades('s1', 10), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentRecentGrades).toHaveBeenCalledWith('s1', 10);
    });
  });

  describe('useStudentAllGrades', () => {
    it('should fetch all grades', async () => {
      const { result } = renderHook(() => useStudentAllGrades('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toHaveLength(2);
    });
  });

  describe('useStudentFees', () => {
    it('should fetch student fees', async () => {
      const { result } = renderHook(() => useStudentFees('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.[0].amount).toBe(5000);
    });
  });

  describe('useStudentPayments', () => {
    it('should fetch student payments', async () => {
      const { result } = renderHook(() => useStudentPayments('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentFeeSummaryDashboard', () => {
    it('should fetch fee summary', async () => {
      const { result } = renderHook(() => useStudentFeeSummaryDashboard('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.summary.totalInvoiced).toBe('5000.00');
      expect(result.current.data?.summary.totalPaid).toBe('3000.00');
      expect(result.current.data?.summary.balance).toBe('2000.00');
    });
  });

  describe('useStudentAttendanceRecords', () => {
    it('should fetch attendance records', async () => {
      const { result } = renderHook(() => useStudentAttendanceRecords('s1', '2026-01-01', '2026-03-31'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentAttendance).toHaveBeenCalledWith('s1', '2026-01-01', '2026-03-31');
    });
  });

  describe('useStudentAttendanceSummaryDashboard', () => {
    it('should fetch attendance summary', async () => {
      const { result } = renderHook(() => useStudentAttendanceSummaryDashboard('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentMaterials', () => {
    it('should fetch materials by classId', async () => {
      const { result } = renderHook(() => useStudentMaterials('cls1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentMaterials).toHaveBeenCalledWith('cls1');
    });
  });

  describe('useLibraryBooks', () => {
    it('should fetch library books with search', async () => {
      const { result } = renderHook(() => useLibraryBooks('ten1', 'math'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchLibraryBooks).toHaveBeenCalledWith('ten1', 'math');
    });
  });

  describe('useStudentBookLoans', () => {
    it('should fetch book loans', async () => {
      const { result } = renderHook(() => useStudentBookLoans('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentAnnouncementsDashboard', () => {
    it('should fetch announcements', async () => {
      const { result } = renderHook(() => useStudentAnnouncementsDashboard('ten1', 'cls1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentAnnouncements).toHaveBeenCalledWith('ten1', 'cls1');
    });
  });

  describe('useStudentTimetableSlots', () => {
    it('should fetch timetable slots', async () => {
      const { result } = renderHook(() => useStudentTimetableSlots('cls1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentProfileWithEnrollments', () => {
    it('should fetch profile with enrollments', async () => {
      const { result } = renderHook(() => useStudentProfileWithEnrollments('p1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentProfileWithEnrollments).toHaveBeenCalledWith('p1');
    });
  });

  describe('useStudentCoursesCountByClass', () => {
    it('should fetch courses count by class', async () => {
      const { result } = renderHook(() => useStudentCoursesCountByClass('cls1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBe(4);
    });
  });

  describe('useRecentGradesWithAssessments', () => {
    it('should fetch recent grades with assessment details', async () => {
      const { result } = renderHook(() => useRecentGradesWithAssessments('s1', 3), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchRecentGradesWithAssessments).toHaveBeenCalledWith('s1', 3);
    });
  });

  describe('useStudentIdByProfile', () => {
    it('should fetch student ID by profile', async () => {
      const { result } = renderHook(() => useStudentIdByProfile('p1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBe('s1');
    });
  });

  describe('useTermsForStudent', () => {
    it('should fetch terms', async () => {
      const { result } = renderHook(() => useTermsForStudent('ten1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.[0].name).toBe('Term 1');
    });
  });

  describe('useStudentGradesWithDetails', () => {
    it('should fetch grades with term filter', async () => {
      const { result } = renderHook(() => useStudentGradesWithDetails('s1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentGradesWithDetails).toHaveBeenCalledWith('s1', 't1');
    });
  });

  describe('useStudentInvoices', () => {
    it('should fetch student invoices', async () => {
      const { result } = renderHook(() => useStudentInvoices('s1', 'ten1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentInvoices).toHaveBeenCalledWith('s1', 'ten1');
    });
  });

  describe('usePaymentsForInvoices', () => {
    it('should fetch payments for invoices', async () => {
      const { result } = renderHook(() => usePaymentsForInvoices(['inv1', 'inv2'], 'ten1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchPaymentsForInvoices).toHaveBeenCalledWith(['inv1', 'inv2'], 'ten1');
    });

    it('should not fetch when invoiceIds is empty', () => {
      const { result } = renderHook(() => usePaymentsForInvoices([], 'ten1'), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentAttendanceRecordsDetailed', () => {
    it('should fetch detailed attendance records', async () => {
      const { result } = renderHook(
        () => useStudentAttendanceRecordsDetailed('s1', 'ten1', '2026-01-01', '2026-03-31'),
        { wrapper: createWrapper() }
      );
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentAttendanceRecords).toHaveBeenCalledWith('s1', 'ten1', '2026-01-01', '2026-03-31');
    });
  });

  describe('useStudentTimetableByClass', () => {
    it('should fetch timetable by class', async () => {
      const { result } = renderHook(() => useStudentTimetableByClass('cls1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentAnnouncementsWithFilters', () => {
    it('should fetch announcements with filters', async () => {
      const { result } = renderHook(
        () => useStudentAnnouncementsWithFilters('ten1', { classId: 'cls1', limit: 10 }),
        { wrapper: createWrapper() }
      );
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentAnnouncementsWithFilters).toHaveBeenCalledWith('ten1', { classId: 'cls1', limit: 10 });
    });
  });

  describe('useStudentAssignmentsWithStatus', () => {
    it('should fetch assignments with status', async () => {
      const { result } = renderHook(() => useStudentAssignmentsWithStatus('s1', 'cls1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useAssignmentDetail', () => {
    it('should fetch assignment detail', async () => {
      const { result } = renderHook(() => useAssignmentDetail('a1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.title).toBe('HW 1');
    });
  });

  describe('useLibraryBooksForStudent', () => {
    it('should fetch library books for student', async () => {
      const { result } = renderHook(() => useLibraryBooksForStudent('ten1', 'science'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentBookLoansDetailed', () => {
    it('should fetch detailed book loans', async () => {
      const { result } = renderHook(() => useStudentBookLoansDetailed('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentLearningMaterials', () => {
    it('should fetch learning materials', async () => {
      const { result } = renderHook(() => useStudentLearningMaterials('cls1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentSchoolAnnouncements', () => {
    it('should fetch school announcements with default limit', async () => {
      const { result } = renderHook(() => useStudentSchoolAnnouncements('ten1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentSchoolAnnouncements).toHaveBeenCalledWith('ten1', 50);
    });
  });

  describe('useStudentMessagesInbox', () => {
    it('should fetch student messages', async () => {
      const { result } = renderHook(() => useStudentMessagesInbox('p1', 'ten1', 20), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentMessages).toHaveBeenCalledWith('p1', 'ten1', 20);
    });
  });

  describe('useStudentIdByUserIdForLibrary', () => {
    it('should fetch student ID for library', async () => {
      const { result } = renderHook(() => useStudentIdByUserIdForLibrary('u1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBe('s1');
    });
  });

  describe('useBorrowedBooksWithDetails', () => {
    it('should fetch borrowed books', async () => {
      const { result } = renderHook(() => useBorrowedBooksWithDetails('s1', 'ten1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentWithEnrollmentsForMaterials', () => {
    it('should fetch student with enrollments', async () => {
      const { result } = renderHook(() => useStudentWithEnrollmentsForMaterials('p1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useEnrolledSubjectsFromTimetable', () => {
    it('should fetch enrolled subjects', async () => {
      const { result } = renderHook(() => useEnrolledSubjectsFromTimetable(['cls1']), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('should not fetch when classIds is empty', () => {
      const { result } = renderHook(() => useEnrolledSubjectsFromTimetable([]), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useCourseMaterialsForStudent', () => {
    it('should fetch course materials', async () => {
      const { result } = renderHook(() => useCourseMaterialsForStudent(['c1'], 'ten1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentActivities', () => {
    it('should fetch student activities', async () => {
      const { result } = renderHook(() => useStudentActivities('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useExportStudents', () => {
    it('should fetch students for export', async () => {
      const { result } = renderHook(() => useExportStudents('sch1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudentsForExport).toHaveBeenCalledWith('sch1');
    });

    it('should return empty array when schoolId is undefined', async () => {
      const { result } = renderHook(() => useExportStudents(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useExportStaff', () => {
    it('should fetch staff for export', async () => {
      const { result } = renderHook(() => useExportStaff('sch1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStaffForExport).toHaveBeenCalledWith('sch1');
    });
  });
});
