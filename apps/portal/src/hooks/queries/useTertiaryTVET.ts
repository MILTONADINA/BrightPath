/**
 * React Query Hooks for Tertiary Education and TVET - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchPrograms, fetchCourses, fetchCourseOfferings, fetchCourseOfferingPage, enrollStudentInProgram, registerStudentForCourse, fetchStudentCourseRegistrations, updateCourseGrade, generateTranscript, type CourseOfferingPageParams } from '@/lib/api/tertiary';
import { fetchCompetencyUnits, assessCompetency, fetchStudentCompetencies, createIndustryAttachment, approveIndustryAttachment, updateAttachmentStatus, gradeIndustryAttachment, fetchStudentAttachments, createLogbookEntry, fetchAttachmentLogbook, getCompetencyCompletionSummary, IndustryAttachment, CompetencyAssessment, AttachmentLogbook } from '@/lib/api/tvet';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

type RegisterCourseInput = { studentId: string; courseOfferingId: string; enrollmentId?: string };
type AssessCompetencyInput = Omit<CompetencyAssessment, 'id' | 'tenant_id' | 'overall_result' | 'created_at' | 'updated_at'>;
type CreateLogbookInput = Omit<AttachmentLogbook, 'id' | 'tenant_id' | 'uploaded_at' | 'created_at' | 'updated_at'>;
type UpdateGradeInput = { registrationId: string; input: { grade?: string; marks?: number; grade_points?: number; status?: string } };

export const tertiaryKeys = { all: ['tertiary'] as const, programs: (orgId?: string) => [...tertiaryKeys.all, 'programs', orgId] as const, courses: (level?: number) => [...tertiaryKeys.all, 'courses', level] as const, offerings: (yearId?: string, semester?: number, search?: string) => [...tertiaryKeys.all, 'offerings', yearId, semester, search] as const, offeringPage: (params: CourseOfferingPageParams) => [...tertiaryKeys.all, 'offering-page', params] as const, registrations: (studentId: string, enrollmentId?: string) => [...tertiaryKeys.all, 'registrations', studentId, enrollmentId] as const, transcript: (enrollmentId: string) => [...tertiaryKeys.all, 'transcript', enrollmentId] as const };
export const tvetKeys = { all: ['tvet'] as const, units: (programId: string) => [...tvetKeys.all, 'units', programId] as const, competencies: (studentId: string, enrollmentId?: string) => [...tvetKeys.all, 'competencies', studentId, enrollmentId] as const, attachments: (studentId: string) => [...tvetKeys.all, 'attachments', studentId] as const, logbook: (attachmentId: string) => [...tvetKeys.all, 'logbook', attachmentId] as const, summary: (studentId: string, programId: string) => [...tvetKeys.all, 'summary', studentId, programId] as const };

// Tertiary Queries
export function usePrograms(organizationId?: string) { return useQuery({ queryKey: tertiaryKeys.programs(organizationId), queryFn: () => fetchPrograms(organizationId) }); }
export function useCourses(level?: number) { return useQuery({ queryKey: tertiaryKeys.courses(level), queryFn: () => fetchCourses(level) }); }
export function useCourseOfferings(academicYearId?: string, semester?: number, search?: string) { return useQuery({ queryKey: tertiaryKeys.offerings(academicYearId, semester, search), queryFn: () => fetchCourseOfferings(academicYearId, semester, search) }); }
export function useCourseOfferingPage(params: CourseOfferingPageParams) { return useQuery({ queryKey: tertiaryKeys.offeringPage(params), queryFn: () => fetchCourseOfferingPage(params) }); }
export function useStudentCourseRegistrations(studentId: string, enrollmentId?: string) { return useQuery({ queryKey: tertiaryKeys.registrations(studentId, enrollmentId), queryFn: () => fetchStudentCourseRegistrations(studentId, enrollmentId), enabled: !!studentId }); }
export function useTranscript(enrollmentId: string) { return useQuery({ queryKey: tertiaryKeys.transcript(enrollmentId), queryFn: () => generateTranscript(enrollmentId), enabled: !!enrollmentId }); }
export function useCompetencyUnits(programId: string) { return useQuery({ queryKey: tvetKeys.units(programId), queryFn: () => fetchCompetencyUnits(programId), enabled: !!programId }); }
export function useStudentCompetencies(studentId: string, enrollmentId?: string) { return useQuery({ queryKey: tvetKeys.competencies(studentId, enrollmentId), queryFn: () => fetchStudentCompetencies(studentId, enrollmentId), enabled: !!studentId }); }
export function useStudentAttachments(studentId: string) { return useQuery({ queryKey: tvetKeys.attachments(studentId), queryFn: () => fetchStudentAttachments(studentId), enabled: !!studentId }); }
export function useAttachmentLogbook(attachmentId: string) { return useQuery({ queryKey: tvetKeys.logbook(attachmentId), queryFn: () => fetchAttachmentLogbook(attachmentId), enabled: !!attachmentId }); }
export function useCompetencyCompletion(studentId: string, programId: string) { return useQuery({ queryKey: tvetKeys.summary(studentId, programId), queryFn: () => getCompetencyCompletionSummary(studentId, programId), enabled: !!studentId && !!programId }); }

// Tertiary Mutations
export function useEnrollInProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (enrollment: Parameters<typeof enrollStudentInProgram>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "program_enrollments");
      const result = await enrollStudentInProgram(enrollment);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "program.enrolled", entityType: "program_enrollment", entityId: result?.id, details: { studentId: enrollment.student_id, programId: enrollment.program_id } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: tertiaryKeys.all }); },
  });
}

export function useRegisterForCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ studentId, courseOfferingId, enrollmentId }: RegisterCourseInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "course_registrations");
      const result = await registerStudentForCourse(studentId, courseOfferingId, enrollmentId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "course.registered", entityType: "course_registration", entityId: result?.id, details: { studentId, courseOfferingId } });
      return result;
    },
    onSuccess: (_, variables) => { void queryClient.invalidateQueries({ queryKey: tertiaryKeys.registrations(variables.studentId, variables.enrollmentId) }); },
  });
}

export function useUpdateCourseGrade() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ registrationId, input }: UpdateGradeInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "course_registrations", registrationId);
      const result = await updateCourseGrade(registrationId, input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "course_grade.updated", entityType: "course_registration", entityId: registrationId, details: { grade: input.grade } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: tertiaryKeys.all }); },
  });
}

// TVET Mutations
export function useAssessCompetency() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: AssessCompetencyInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "competency_assessments");
      const result = await assessCompetency(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency.assessed", entityType: "competency_assessment", entityId: result?.id, details: { studentId: input.student_id } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: tvetKeys.all }); },
  });
}

export function useCreateAttachment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (attachment: Parameters<typeof createIndustryAttachment>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "industry_attachments");
      const result = await createIndustryAttachment(attachment);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.created", entityType: "industry_attachment", entityId: result?.id, details: { studentId: attachment.student_id } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: tvetKeys.all }); },
  });
}

export function useApproveAttachment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ attachmentId, baseVersion, reason }: { attachmentId: string; baseVersion: number; reason: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", attachmentId);
      const result = await approveIndustryAttachment(attachmentId, { baseVersion, reason });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.approved", entityType: "industry_attachment", entityId: attachmentId, details: { approved: true } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: tvetKeys.all }); },
  });
}

export function useUpdateAttachmentStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ attachmentId, status }: { attachmentId: string; status: IndustryAttachment['status'] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", attachmentId);
      const result = await updateAttachmentStatus(attachmentId, status);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.status_updated", entityType: "industry_attachment", entityId: attachmentId, details: { status } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: tvetKeys.all }); },
  });
}

export function useGradeAttachment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ attachmentId, scores }: { attachmentId: string; scores: { industry_supervisor_score: number; institution_assessor_score: number } }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", attachmentId);
      const result = await gradeIndustryAttachment(attachmentId, scores);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.graded", entityType: "industry_attachment", entityId: attachmentId, details: { scores } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: tvetKeys.all }); },
  });
}

export function useCreateLogbookEntry() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: CreateLogbookInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "attachment_logbook");
      const result = await createLogbookEntry(input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "logbook_entry.created", entityType: "attachment_logbook", entityId: result?.id, details: { attachmentId: input.attachment_id } });
      return result;
    },
    onSuccess: (_, variables) => { void queryClient.invalidateQueries({ queryKey: tvetKeys.logbook(variables.attachment_id) }); },
  });
}
