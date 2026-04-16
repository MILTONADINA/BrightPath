/**
 * My Classes page and Materials page hooks, LMS Dashboard
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchTeacherClassesWithDetails,
  fetchClassRoster,
  fetchTeacherSubjectsFromTimetable,
  fetchTeacherMaterialsWithCourses,
  fetchLMSDashboardStats,
  fetchLMSRecentAssignments,
  fetchLMSForumActivity,
  type TeacherClassWithDetails,
  type ClassRosterStudent,
  type TeacherCourse,
  type TeacherMaterialItem,
  type LMSDashboardStats,
  type LMSAssignment,
  type LMSForumActivity,
} from '@/lib/api/teacher';

export type {
  TeacherClassWithDetails,
  ClassRosterStudent,
  TeacherCourse,
  TeacherMaterialItem,
  LMSDashboardStats,
  LMSAssignment,
  LMSForumActivity,
};

// ============================================================================
// MY CLASSES PAGE - Hooks
// ============================================================================

export function useTeacherClassesWithDetails(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-my-classes', userId, tenantId],
    queryFn: () => fetchTeacherClassesWithDetails(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
  });
}

export function useClassRoster(classId: string | undefined, tenantId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['class-roster', classId, tenantId],
    queryFn: () => fetchClassRoster(classId!, tenantId!),
    enabled: !!classId && !!tenantId && enabled,
  });
}

// ============================================================================
// MATERIALS PAGE - Hooks
// ============================================================================

export function useTeacherSubjectsFromTimetable(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-subjects', userId, tenantId],
    queryFn: () => fetchTeacherSubjectsFromTimetable(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
  });
}

export function useTeacherMaterialsWithCourses(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-materials', userId, tenantId],
    queryFn: () => fetchTeacherMaterialsWithCourses(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
  });
}

// ============================================================================
// LMS DASHBOARD PAGE - Hooks
// ============================================================================

export function useLMSDashboardStats(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['lms-stats', userId, tenantId],
    queryFn: () => fetchLMSDashboardStats(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
  });
}

export function useLMSRecentAssignments(userId: string | undefined, tenantId: string | undefined, limit = 5) {
  return useQuery({
    queryKey: ['lms-recent-assignments', userId, tenantId, limit],
    queryFn: () => fetchLMSRecentAssignments(userId!, tenantId!, limit),
    enabled: !!userId && !!tenantId,
  });
}

export function useLMSForumActivity(userId: string | undefined, tenantId: string | undefined, limit = 5) {
  return useQuery({
    queryKey: ['lms-forum-activity', userId, tenantId, limit],
    queryFn: () => fetchLMSForumActivity(userId!, tenantId!, limit),
    enabled: !!userId && !!tenantId,
  });
}
