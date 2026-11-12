/**
 * Course Credits & GPA Hooks - with authorization
 */

import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as gradesApi from "@/lib/api/grades";
import { registerStudentForCourse } from "@/lib/api/tertiary";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { StudentEnrollment as CourseEnrollment, GPARecord, TranscriptRequest } from "@/lib/api/grades";

/** Graduation thresholds checked by {@link checkGraduationEligibility}. */
export interface ProgramRequirements {
  total_credits_required: number;
  min_gpa_required: number;
}
export { gradeToPoints } from "@/lib/api/grades";

// BR-08 / FR-021 / FR-025: `getStandingLabel` was removed. It rendered honour labels
// ("Dean's List", "President's List") and probation from a GPA-derived standing code.
// Standing is a reasoned decision (see hooks/useAcademicDecisions.ts) and recognition
// labels come only from award decisions plus the issuer disclosure policy.

export function checkGraduationEligibility(gpa: number, creditsEarned: number, requirements: ProgramRequirements): { eligible: boolean; issues: string[] } {
  const issues: string[] = [];
  if (creditsEarned < requirements.total_credits_required) issues.push(`Need ${requirements.total_credits_required - creditsEarned} more credits`);
  if (gpa < requirements.min_gpa_required) issues.push(`GPA ${gpa.toFixed(2)} below minimum ${requirements.min_gpa_required}`);
  return { eligible: issues.length === 0, issues };
}

// Course Enrollment Hooks. Paged by server cursor (INV-TRUTH-022): `data` is the
// rows loaded so far, `total` the server population, and `complete` is true only
// once the cursor is exhausted, so no consumer derives a population KPI from a page.
export function useStudentEnrollments(studentId?: string, termId?: string) {
  const { profile } = useAuth();
  const query = useInfiniteQuery({
    queryKey: ["course-enrollments", studentId, termId, profile?.tenant_id],
    queryFn: async ({ pageParam }) => { if (!profile?.tenant_id || !studentId) throw new Error("Missing context"); return gradesApi.fetchStudentEnrollments(profile.tenant_id, studentId, termId, pageParam); },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    enabled: !!profile?.tenant_id && !!studentId,
  });
  const pages = query.data?.pages ?? [];
  return {
    ...query,
    data: pages.flatMap((p) => p.data),
    total: pages[0]?.meta.total ?? 0,
    complete: pages.length > 0 && !query.hasNextPage,
  };
}

export function useEnrollInCourse() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    // Tertiary/university course registration routes through the dedicated
    // tertiary API: registerStudentForCourse(studentId, courseOfferingId,
    // enrollmentId). The prior call passed (tenant_id, enrollmentObject) into
    // gradesApi.createCourseEnrollment(studentId, courseId, termId?) — the
    // tenant id was being used as the student id and the whole enrollment
    // object as the course id.
    mutationFn: async (enrollment: { student_id: string; course_offering_id: string; enrollment_id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "course_enrollments");
      const result = await registerStudentForCourse(
        enrollment.student_id,
        enrollment.course_offering_id,
        enrollment.enrollment_id,
      );
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "course.enrolled", entityType: "course_enrollment", entityId: result?.id, details: { studentId: enrollment.student_id, courseOfferingId: enrollment.course_offering_id } });
      return result;
    },
    onSuccess: (_, variables) => { void queryClient.invalidateQueries({ queryKey: ["course-enrollments", variables.student_id] }); toast.success("Course enrollment successful"); },
    onError: (error: Error) => { toast.error(`Enrollment failed: ${error.message}`); },
  });
}

export function useUpdateEnrollmentGrade() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ enrollmentId, letterGrade, status }: { enrollmentId: string; letterGrade: string; status?: "completed" | "failed" }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "course_enrollments", enrollmentId);
      const result = await gradesApi.updateEnrollmentGrade(enrollmentId, letterGrade);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "course_enrollment.graded", entityType: "course_enrollment", entityId: enrollmentId, details: { letterGrade, status } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["course-enrollments"] }); void queryClient.invalidateQueries({ queryKey: ["gpa-records"] }); toast.success("Grade updated"); },
    onError: (error: Error) => { toast.error(`Failed to update grade: ${error.message}`); },
  });
}

// GPA Hooks
export function useStudentGPA(studentId?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["gpa-records", studentId, profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id || !studentId) throw new Error("Missing context"); return gradesApi.fetchStudentGPA(profile.tenant_id, studentId); },
    enabled: !!profile?.tenant_id && !!studentId,
  });
}

export function useCalculateGPA() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ studentId, termId, gpaType = "cumulative" }: { studentId: string; termId?: string; gpaType?: "term" | "cumulative" | "major" }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "gpa_records");
      const result = await gradesApi.calculateStudentGPA(studentId, termId, gpaType);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "gpa.calculated", entityType: "gpa_record", details: { studentId, gpaType } });
      return result;
    },
    onSuccess: (_, variables) => { void queryClient.invalidateQueries({ queryKey: ["gpa-records", variables.studentId] }); toast.success("GPA calculated"); },
    onError: (error: Error) => { toast.error(`GPA calculation failed: ${error.message}`); },
  });
}

// Transcript Hooks
export function useTranscriptRequests(studentId?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["transcript-requests", studentId, profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant context"); return gradesApi.fetchTranscriptRequests(studentId); },
    enabled: !!profile?.tenant_id,
  });
}

export function useRequestTranscript() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: { student_id: string; transcript_type: "official" | "unofficial" | "sealed"; purpose?: string; recipient_name?: string; recipient_address?: string; delivery_method?: "email" | "mail" | "pickup"; copies_requested?: number }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "transcript_requests");
      const result = await gradesApi.createTranscriptRequest(request);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "transcript.requested", entityType: "transcript_request", entityId: result?.id, details: { studentId: request.student_id, type: request.transcript_type } });
      return result;
    },
    onSuccess: (_, variables) => { void queryClient.invalidateQueries({ queryKey: ["transcript-requests", variables.student_id] }); toast.success("Transcript request submitted"); },
    onError: (error: Error) => { toast.error(`Request failed: ${error.message}`); },
  });
}

export function useUpdateTranscriptStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ requestId, status, feePaid }: { requestId: string; status?: gradesApi.TranscriptRequest["status"]; feePaid?: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "transcript_requests", requestId);
      const result = await gradesApi.updateTranscriptStatus(requestId, { status, fee_paid: feePaid });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "transcript_request.updated", entityType: "transcript_request", entityId: requestId, details: { status, feePaid } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["transcript-requests"] }); toast.success("Request updated"); },
    onError: (error: Error) => { toast.error(`Update failed: ${error.message}`); },
  });
}

// Program Requirements Hooks
export function useProgramRequirements() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["program-requirements", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant context"); return gradesApi.fetchProgramRequirements(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
  });
}
