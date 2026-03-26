/**
 * Teacher Dashboard Hooks
 * 
 * React Query hooks for teacher-facing pages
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
  type TeacherClass,
  type TeacherTimetableEntry,
  type TeacherAssignment,
  type TeacherMaterial,
  type TeacherStats,
  type LMSStats,
  type ClassEnrollment,
  type GradeRecord,
} from '@/lib/api/teacher';
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// Re-export types
export type { TeacherClass, TeacherTimetableEntry, TeacherAssignment, TeacherMaterial, TeacherStats, LMSStats, ClassEnrollment, GradeRecord };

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
import { fetchHomeworkAssignments } from '@/lib/api/teacher';

export function useHomeworkAssignments(tenantId: string | undefined, classId?: string) {
  return useQuery({
    queryKey: ['homework-assignments', tenantId, classId],
    queryFn: () => fetchHomeworkAssignments(tenantId!, classId),
    enabled: !!tenantId,
    staleTime: 2 * 60 * 1000,
  });
}
// ============================================================================

import {
  fetchTeacherClassesFromTimetable,
  fetchStudentCountForClasses,
  type TeacherClassFromTimetable,
} from '@/lib/api/teacher';

export type { TeacherClassFromTimetable };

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

// ============================================================================
// MY CLASSES PAGE - Hooks
// ============================================================================

import {
  fetchTeacherClassesWithDetails,
  fetchClassRoster,
  type TeacherClassWithDetails,
  type ClassRosterStudent,
} from '@/lib/api/teacher';

export type { TeacherClassWithDetails, ClassRosterStudent };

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

import {
  fetchTeacherSubjectsFromTimetable,
  fetchTeacherMaterialsWithCourses,
  type TeacherCourse,
  type TeacherMaterialItem,
} from '@/lib/api/teacher';

export type { TeacherCourse, TeacherMaterialItem };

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

import {
  fetchLMSDashboardStats,
  fetchLMSRecentAssignments,
  fetchLMSForumActivity,
  type LMSDashboardStats,
  type LMSAssignment,
  type LMSForumActivity,
} from '@/lib/api/teacher';

export type { LMSDashboardStats, LMSAssignment, LMSForumActivity };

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

// ============================================================================
// TEACHER ANALYTICS PAGE - Hooks
// ============================================================================

import {
  fetchTeacherClassSubjectCombos,
  fetchTeacherClassPerformance,
  fetchTeacherAssignmentStats,
  type TeacherClassSubjectCombo,
  type ClassPerformanceData,
  type TeacherAssignmentStats,
} from '@/lib/api/teacher';

export type { TeacherClassSubjectCombo, ClassPerformanceData, TeacherAssignmentStats };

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

import {
  fetchTeacherClassesAndSubjects,
  fetchCurrentTermBySchool,
  fetchTeacherAssessmentsList,
  type TeacherClassesAndSubjects,
  type TeacherAssessmentItem,
} from '@/lib/api/teacher';

export type { TeacherClassesAndSubjects, TeacherAssessmentItem };

export function useTeacherClassesAndSubjects(userId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['teacher-classes-subjects', userId, tenantId],
    queryFn: () => fetchTeacherClassesAndSubjects(userId!, tenantId!),
    enabled: !!userId && !!tenantId,
  });
}

// Note: useCurrentTerm(tenantId) already exists above (line 113)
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
// MUTATION HOOKS - Centralized for error handling, audit logging, testing
// ============================================================================

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  deleteCourseMaterial,
  uploadCourseMaterial,
  createTeacherAssessment,
  deleteTeacherAssessment,
  type DeleteMaterialParams,
  type UploadMaterialParams,
  type UploadMaterialResult,
  type CreateAssessmentParams,
} from '@/lib/api/teacher';

export type { DeleteMaterialParams, UploadMaterialParams, UploadMaterialResult, CreateAssessmentParams };

export function useDeleteCourseMaterial() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: DeleteMaterialParams) => {
       if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
       
       // Material deletion usually requires 'update' or 'delete' on 'course_material'
       await requirePermission(profile.id, "delete", "course_material");
       
       await deleteCourseMaterial(params);

       await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "course_material.deleted",
        entityType: "course_material",
        entityId: params.materialId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-materials'] });
      toast.success("Material deleted");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUploadCourseMaterial() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: UploadMaterialParams) => {
       if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
       
       await requirePermission(profile.id, "create", "course_material");
       
       const result = await uploadCourseMaterial(params);

       await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "course_material.uploaded",
        entityType: "course_material",
        entityId: result?.id,
        details: { fileName: params.file.name, title: params.title },
      });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-materials'] });
      toast.success("Material uploaded");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useCreateTeacherAssessment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: CreateAssessmentParams) => {
       if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
       
       await requirePermission(profile.id, "create", "assessment");

       const result = await createTeacherAssessment(params);

       await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessment.created",
        entityType: "assessment",
        entityId: result?.id,
        details: { title: params.title, type: params.type },
      });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-assessments'] });
      toast.success("Assessment created");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteTeacherAssessment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (assessmentId: string) => {
       if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
       
       await requirePermission(profile.id, "delete", "assessment", assessmentId);

       await deleteTeacherAssessment(assessmentId);

       await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessment.deleted",
        entityType: "assessment",
        entityId: assessmentId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-assessments'] });
      toast.success("Assessment deleted");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

// ============================================================================
// GRADE ENTRY & CREATE ASSIGNMENT PAGE - Hooks
// ============================================================================

import {
  fetchTeacherCourses,
  fetchTerms,
  fetchTermAssessments,
  fetchGradeStatus,
  fetchClassStudentCount,
  type TeacherCourseWithClasses,
  type TermItem,
  type TermAssessment,
} from '@/lib/api/teacher';

export type { TeacherCourseWithClasses, TermItem, TermAssessment };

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
// GRADE ENTRY DETAIL PAGE - Hooks
// ============================================================================

import {
  fetchAssessmentDetail,
  fetchGradeRoster,
  saveGrades,
  fetchClassParents,
  fetchAllParents,
  fetchNotificationHistory,
  type AssessmentDetail,
  type GradeRosterData,
  type SaveGradeEntry,
  type ParentProfile,
  type NotificationHistoryItem,
} from '@/lib/api/teacher';

export type { AssessmentDetail, GradeRosterData, SaveGradeEntry, ParentProfile, NotificationHistoryItem };

export function useAssessmentDetail(assessmentId: string | undefined) {
  return useQuery({
    queryKey: ['assessment-detail', assessmentId],
    queryFn: () => fetchAssessmentDetail(assessmentId!),
    enabled: !!assessmentId,
  });
}

export function useGradeRoster(
  assessmentId: string | undefined,
  classId: string | undefined,
  subjectId: string | undefined,
  tenantId: string | undefined
) {
  return useQuery({
    queryKey: ['grade-roster', assessmentId, classId, subjectId, tenantId],
    queryFn: () => fetchGradeRoster(tenantId!, assessmentId!, classId!, subjectId!),
    enabled: !!assessmentId && !!classId && !!subjectId && !!tenantId,
  });
}

export function useSaveGrades() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      tenantId: string;
      assessmentId: string;
      classId: string;
      subjectId: string;
      termId: string;
      enteredBy: string;
      maxMarks: number;
      grades: SaveGradeEntry[];
    }) => {
       if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
       
       // Verify tenantId match
       if (params.tenantId !== profile.tenant_id) throw new Error("Tenant mismatch");

       await requirePermission(profile.id, "update", "assessment_result");

      const result = await saveGrades(
        params.tenantId,
        params.assessmentId,
        params.classId,
        params.subjectId,
        params.termId,
        params.enteredBy,
        params.maxMarks,
        params.grades
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "grades.saved",
        entityType: "assessment_result",
        entityId: params.assessmentId,
        details: { count: params.grades.length, classId: params.classId },
      });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['grade-roster'] });
      queryClient.invalidateQueries({ queryKey: ['grade-status'] });
      toast.success("Grades saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

// ============================================================================
// TEACHER MESSAGES PAGE - Hooks
// ============================================================================

export function useClassParents(classId: string | undefined, schoolId: string | undefined) {
  return useQuery({
    queryKey: ['class-parents', classId],
    queryFn: () => fetchClassParents(schoolId!, classId!),
    enabled: !!classId && !!schoolId,
  });
}

export function useAllParents(schoolId: string | undefined, enabled: boolean = true) {
  return useQuery({
    queryKey: ['all-parents', schoolId],
    queryFn: () => fetchAllParents(schoolId!),
    enabled: !!schoolId && enabled,
  });
}

export function useNotificationHistory(senderId: string | undefined) {
  return useQuery({
    queryKey: ['sent-notifications', senderId],
    queryFn: () => fetchNotificationHistory(senderId!),
    enabled: !!senderId,
  });
}
// ============================================================================
// HOMEWORK MUTATIONS
// ============================================================================

import { createHomeworkAssignment } from '@/lib/api/teacher';

export function useCreateHomeworkAssignment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (homework: Parameters<typeof createHomeworkAssignment>[0]) => {
       if (!profile?.id) throw new Error("Not authenticated");
       
       const result = await createHomeworkAssignment(homework);
       
       await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "homework.created",
        entityType: "homework_assignment",
        entityId: result?.id,
        details: { title: homework.title, classId: homework.class_id },
      });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['homework-assignments'] });
      toast.success("Homework assignment created!");
    },
    onError: (error: Error) => toast.error(`Failed to create homework: ${error.message}`),
  });
}

// ============================================================================
// CAT MUTATIONS
// ============================================================================

import { fetchCATs } from '@/lib/api/teacher';

export function useCATs(tenantId: string | undefined, classId: string, termId: string) {
    return useQuery({
        queryKey: ['cats', tenantId, classId, termId],
        queryFn: () => fetchCATs(tenantId!, classId, termId),
        enabled: !!tenantId,
        staleTime: 5 * 60 * 1000,
    });
}
