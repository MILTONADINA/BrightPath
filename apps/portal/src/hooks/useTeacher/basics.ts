/**
 * Teacher basic query hooks: staff, classes, stats, materials, messages, homework
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchStaffRecord,
  fetchTeacherClasses,
  fetchTeacherClassSubjects,
  fetchTeacherTodayTimetable,
  fetchTeacherStats,
  fetchLMSStats,
  fetchTeacherAssignments,
  fetchClassEnrollments,
  fetchClassGrades,
  fetchCurrentTerm,
  fetchTeacherMaterials,
  fetchRecentAssignments,
  fetchRecentSubmissions,
  fetchTeacherStudents,
  fetchTeacherMessages,
  fetchHomeworkAssignments,
  fetchTeacherClassesFromTimetable,
  fetchStudentCountForClasses,
  type TeacherClass,
  type TeacherTimetableEntry,
  type TeacherAssignment,
  type TeacherMaterial,
  type TeacherStats,
  type LMSStats,
  type ClassEnrollment,
  type GradeRecord,
  type TeacherClassFromTimetable,
} from '@/lib/api/teacher';

// Re-export types
export type {
  TeacherClass,
  TeacherTimetableEntry,
  TeacherAssignment,
  TeacherMaterial,
  TeacherStats,
  LMSStats,
  ClassEnrollment,
  GradeRecord,
  TeacherClassFromTimetable,
};

// Staff Record
export function useStaffRecord(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['staff-record', userId, tenantId],
    queryFn: () => fetchStaffRecord(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}

// Teacher Classes
export function useTeacherClasses(staffId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-classes', staffId, tenantId],
    queryFn: () => fetchTeacherClasses(staffId!, tenantId!),
    enabled: !!staffId && !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useTeacherClassSubjects(staffId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-class-subjects', staffId, tenantId],
    queryFn: () => fetchTeacherClassSubjects(staffId!, tenantId!),
    enabled: !!staffId && !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useTeacherTodayTimetable(staffId: string | undefined, dayOfWeek: string) {
  return useQuery({
    queryKey: ['teacher-today-timetable', staffId, dayOfWeek],
    queryFn: () => fetchTeacherTodayTimetable(staffId!, dayOfWeek),
    enabled: !!staffId,
    staleTime: 5 * 60 * 1000,
  });
}

// Stats
export function useTeacherStats(staffId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-stats', staffId, tenantId],
    queryFn: () => fetchTeacherStats(staffId!, tenantId!),
    enabled: !!staffId && !!tenantId,
  });
}

export function useLMSStats(staffId: string | undefined) {
  return useQuery({
    queryKey: ['lms-stats', staffId],
    queryFn: () => fetchLMSStats(staffId!),
    enabled: !!staffId,
  });
}

// Assignments & Grades
export function useTeacherAssignments(staffId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-assignments', staffId],
    queryFn: () => fetchTeacherAssignments(staffId!),
    enabled: !!staffId,
  });
}

export function useClassEnrollments(classId: string | undefined) {
  return useQuery({
    queryKey: ['class-enrollments', classId],
    queryFn: () => fetchClassEnrollments(classId!),
    enabled: !!classId,
  });
}

export function useClassGrades(classId: string | undefined, subjectId: string | undefined, termId?: string) {
  return useQuery({
    queryKey: ['class-grades', classId, subjectId, termId],
    queryFn: () => fetchClassGrades(classId!, subjectId!, termId),
    enabled: !!classId && !!subjectId,
  });
}

export function useCurrentTerm(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['current-term', tenantId],
    queryFn: () => fetchCurrentTerm(tenantId!),
    enabled: !!tenantId,
    staleTime: 10 * 60 * 1000,
  });
}

// Materials
export function useTeacherMaterials(staffId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-materials', staffId],
    queryFn: () => fetchTeacherMaterials(staffId!),
    enabled: !!staffId,
  });
}

export function useRecentAssignments(staffId: string | undefined, limit = 5) {
  return useQuery({
    queryKey: ['recent-assignments', staffId, limit],
    queryFn: () => fetchRecentAssignments(staffId!, limit),
    enabled: !!staffId,
  });
}

export function useRecentSubmissions(staffId: string | undefined, limit = 10) {
  return useQuery({
    queryKey: ['recent-submissions', staffId, limit],
    queryFn: () => fetchRecentSubmissions(staffId!, limit),
    enabled: !!staffId,
  });
}

// Messages
export function useTeacherStudents(staffId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-students', staffId],
    queryFn: () => fetchTeacherStudents(staffId!),
    enabled: !!staffId,
  });
}

export function useTeacherMessages(staffId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-messages', staffId, tenantId],
    queryFn: () => fetchTeacherMessages(staffId!, tenantId!),
    enabled: !!staffId && !!tenantId,
  });
}

// Homework Assignments Hook
export function useHomeworkAssignments(tenantId: string | undefined, classId?: string) {
  return useQuery({
    queryKey: ['homework-assignments', tenantId, classId],
    queryFn: () => fetchHomeworkAssignments(tenantId!, classId),
    enabled: !!tenantId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useTeacherClassesFromTimetable(staffId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-classes-timetable', staffId, tenantId],
    queryFn: () => fetchTeacherClassesFromTimetable(staffId!, tenantId!),
    enabled: !!staffId && !!tenantId,
  });
}

export function useStudentCountForClasses(classIds: string[] | undefined) {
  return useQuery({
    queryKey: ['teacher-student-count', classIds],
    queryFn: () => fetchStudentCountForClasses(classIds!),
    enabled: !!classIds && classIds.length > 0,
  });
}
