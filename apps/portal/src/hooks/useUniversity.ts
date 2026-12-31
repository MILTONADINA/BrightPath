/**
 * University Hooks
 * 
 * React Query hooks for university dashboards.
 * Wraps API functions from lib/api/university.ts
 */

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  // VC Dashboard
  fetchVCStats,
  fetchFaculties,
  fetchVCAnnouncements,
  // Dean Dashboard
  fetchDeanStats,
  fetchDeanDepartments,
  fetchDeanCourseSections,
  // Lecturer Dashboard
  fetchLecturerStats,
  fetchLecturerCourses,
  // Registrar Dashboard
  fetchRegistrarStats,
  fetchRecentStudents,
  fetchTranscriptRequests,
  // DVC Dashboard
  fetchDVCStats,
  fetchDVCFaculties,
  fetchResearchProjects,
  fetchThesisSubmissions,
  fetchPendingTheses,
  fetchDVCPending,
  // Department Chair Dashboard
  fetchDeptChairStats,
  fetchDeptCourses,
  fetchDeptStaff,
} from '@/lib/api/university';

// Re-export types for use in components
export type {
  VCStats,
  Faculty,
  Announcement,
  Department,
  CourseSection,
  Student,
  TranscriptRequest,
  ResearchProject,
  ThesisSubmission,
  StaffMember,
  Course,
  DeanStats,
  LecturerStats,
  RegistrarStats,
  DVCStats,
  DVCPendingItem,
  DVCPendingPage,
  DeptChairStats,
} from '@/lib/api/university';

// ============================================================================
// VC DASHBOARD HOOKS
// ============================================================================

export function useVCStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['vc-dashboard-stats', tenantId],
    queryFn: () => fetchVCStats(tenantId!),
    enabled: !!tenantId,
  });
}

export function useVCFaculties(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['vc-faculties', tenantId],
    queryFn: () => fetchFaculties(tenantId!),
    enabled: !!tenantId,
  });
}

export function useVCAnnouncements(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['vc-announcements', tenantId],
    queryFn: () => fetchVCAnnouncements(tenantId!),
    enabled: !!tenantId,
  });
}

// ============================================================================
// DEAN DASHBOARD HOOKS
// ============================================================================

export function useDeanStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dean-dashboard-stats', tenantId],
    queryFn: () => fetchDeanStats(tenantId!),
    enabled: !!tenantId,
  });
}

export function useDeanDepartments(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dean-departments', tenantId],
    queryFn: () => fetchDeanDepartments(tenantId!),
    enabled: !!tenantId,
  });
}

export function useDeanCourseSections(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dean-course-sections', tenantId],
    queryFn: () => fetchDeanCourseSections(tenantId!),
    enabled: !!tenantId,
  });
}

// ============================================================================
// LECTURER DASHBOARD HOOKS
// ============================================================================

export function useLecturerStats(tenantId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['lecturer-stats', tenantId, userId],
    queryFn: () => fetchLecturerStats(tenantId!, userId!),
    enabled: !!tenantId && !!userId,
  });
}

export function useLecturerCourses(tenantId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['lecturer-courses', tenantId, userId],
    queryFn: () => fetchLecturerCourses(tenantId!, userId!),
    enabled: !!tenantId && !!userId,
  });
}

// ============================================================================
// REGISTRAR DASHBOARD HOOKS
// ============================================================================

export function useRegistrarStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['registrar-stats', tenantId],
    queryFn: () => fetchRegistrarStats(tenantId!),
    enabled: !!tenantId,
  });
}

export function useRecentStudents(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['registrar-recent-students', tenantId],
    queryFn: () => fetchRecentStudents(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTranscriptRequests(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['registrar-transcript-requests', tenantId],
    queryFn: () => fetchTranscriptRequests(tenantId!),
    enabled: !!tenantId,
  });
}

// ============================================================================
// DVC DASHBOARD HOOKS
// ============================================================================

export function useDVCStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dvc-stats', tenantId],
    queryFn: () => fetchDVCStats(tenantId!),
    enabled: !!tenantId,
  });
}

export function useDVCFaculties(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dvc-faculties', tenantId],
    queryFn: () => fetchDVCFaculties(tenantId!),
    enabled: !!tenantId,
  });
}

export function useResearchProjects(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dvc-research-projects', tenantId],
    queryFn: () => fetchResearchProjects(tenantId!),
    enabled: !!tenantId,
  });
}

export function useThesisSubmissions(tenantId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['dvc-thesis-submissions', tenantId],
    queryFn: ({ pageParam }) => fetchThesisSubmissions(tenantId!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: !!tenantId,
  });
}

export function usePendingTheses(tenantId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['dvc-pending-theses', tenantId],
    queryFn: ({ pageParam }) => fetchPendingTheses(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: !!tenantId,
  });
}

export function useDVCPending(tenantId: string | undefined, kind: 'research', page: number, enabled = true) {
  return useQuery({
    queryKey: ['dvc-pending', tenantId, kind, page],
    queryFn: () => fetchDVCPending(kind, page),
    enabled: !!tenantId && enabled,
  });
}

// ============================================================================
// DEPARTMENT CHAIR DASHBOARD HOOKS
// ============================================================================

export function useDeptChairStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dept-chair-stats', tenantId],
    queryFn: () => fetchDeptChairStats(tenantId!),
    enabled: !!tenantId,
  });
}

export function useDeptCourses(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dept-chair-courses', tenantId],
    queryFn: () => fetchDeptCourses(tenantId!),
    enabled: !!tenantId,
  });
}

export function useDeptStaff(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['dept-chair-staff', tenantId],
    queryFn: () => fetchDeptStaff(tenantId!),
    enabled: !!tenantId,
  });
}
