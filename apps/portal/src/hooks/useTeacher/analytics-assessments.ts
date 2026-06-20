/**
 * Teacher Analytics, Assessments, CATs, Grade Entry & Create Assignment hooks
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchTeacherClassSubjectCombos,
  fetchTeacherClassPerformance,
  fetchTeacherAssignmentStats,
  fetchTeacherClassesAndSubjects,
  fetchCurrentTermBySchool,
  fetchTeacherAssessmentsList,
  fetchTeacherCourses,
  fetchTerms,
  fetchTermAssessments,
  fetchGradeStatus,
  fetchClassStudentCount,
  fetchCATs,
  type TeacherClassSubjectCombo,
  type ClassPerformanceData,
  type TeacherAssignmentStats,
  type TeacherClassesAndSubjects,
  type TeacherAssessmentItem,
  type TeacherCourseWithClasses,
  type TermItem,
  type TermAssessment,
} from '@/lib/api/teacher';

export type {
  TeacherClassSubjectCombo,
  ClassPerformanceData,
  TeacherAssignmentStats,
  TeacherClassesAndSubjects,
  TeacherAssessmentItem,
  TeacherCourseWithClasses,
  TermItem,
  TermAssessment,
};

// ============================================================================
// TEACHER ANALYTICS PAGE - Hooks
// ============================================================================

export function useTeacherClassSubjectCombos(userId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-analytics-classes', userId],
    queryFn: () => fetchTeacherClassSubjectCombos(userId!),
    enabled: !!userId,
  });
}

export function useTeacherClassPerformance(
  userId: string | undefined,
  tenantId: string | undefined,
  teacherClasses: TeacherClassSubjectCombo[] | undefined
) {
  return useQuery({
    queryKey: ['teacher-class-performance', userId, tenantId],
    queryFn: () => fetchTeacherClassPerformance(userId!, tenantId!, teacherClasses!),
    enabled: !!userId && !!tenantId && !!teacherClasses && teacherClasses.length > 0,
  });
}

export function useTeacherAssignmentStats(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-assignment-stats', userId, tenantId],
    queryFn: () => fetchTeacherAssignmentStats(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
  });
}

// ============================================================================
// TEACHER ASSESSMENTS PAGE - Hooks
// ============================================================================

export function useTeacherClassesAndSubjects(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-classes-subjects', userId, tenantId],
    queryFn: () => fetchTeacherClassesAndSubjects(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
  });
}

// Note: useCurrentTerm(tenantId) already exists in basics.ts
export function useCurrentTermBySchool(schoolId: string | undefined) {
  return useQuery({
    queryKey: ['current-term', schoolId],
    queryFn: () => fetchCurrentTermBySchool(schoolId!),
    enabled: !!schoolId,
  });
}

export function useTeacherAssessmentsList(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-assessments', userId, tenantId],
    queryFn: () => fetchTeacherAssessmentsList(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
  });
}

// ============================================================================
// GRADE ENTRY & CREATE ASSIGNMENT PAGE - Hooks
// ============================================================================

export function useTeacherCourses(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-courses', tenantId],
    queryFn: () => fetchTeacherCourses(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTerms(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['terms', tenantId],
    queryFn: () => fetchTerms(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTermAssessments(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['term-assessments', tenantId],
    queryFn: () => fetchTermAssessments(tenantId!),
    enabled: !!tenantId,
  });
}

export function useGradeStatus(
  classId: string | undefined,
  subjectId: string | undefined,
  tenantId: string | undefined
) {
  return useQuery({
    queryKey: ['grade-status', classId, subjectId, tenantId],
    queryFn: () => fetchGradeStatus(tenantId!, classId!, subjectId!),
    enabled: !!classId && !!subjectId && !!tenantId,
  });
}

export function useClassStudentCount(classId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['class-student-count', classId, tenantId],
    queryFn: () => fetchClassStudentCount(tenantId!, classId!),
    enabled: !!classId && !!tenantId,
  });
}

// ============================================================================
// CAT Queries
// ============================================================================

export function useCATs(tenantId: string | undefined, classId?: string, termId?: string) {
  return useQuery({
    queryKey: ['cats', tenantId, classId, termId],
    queryFn: () => fetchCATs(tenantId!, classId, termId),
    enabled: !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}
