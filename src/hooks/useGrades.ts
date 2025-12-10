import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

type Assessment = Database["public"]["Tables"]["assessments"]["Row"];
type AssessmentInsert = Database["public"]["Tables"]["assessments"]["Insert"];
type Grade = Database["public"]["Tables"]["grades"]["Row"];
type GradeInsert = Database["public"]["Tables"]["grades"]["Insert"];

export interface AssessmentWithDetails extends Assessment {
  class_sections: {
    name: string;
    programs: {
      name: string;
    } | null;
  } | null;
  courses: {
    name: string;
    code: string;
  } | null;
  terms: {
    name: string;
    is_current: boolean;
  } | null;
  _count?: {
    grades: number;
  };
}

export interface GradeWithDetails extends Grade {
  students: {
    admission_number: string;
    profiles: {
      full_name: string;
    } | null;
  } | null;
  assessments: {
    name: string;
    total_marks: number;
  } | null;
}

// ============================================================================
// ASSESSMENTS QUERIES
// ============================================================================

/**
 * Get all assessments for a school
 */
export function useAssessments(classId?: string, termId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      "assessments",
      profile?.tenant_id,
      profile?.school_id,
      classId,
      termId,
    ],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return [];

      let query = supabase
        .from("assessments")
        .select(
          `
          *,
          class_sections!inner(
            name,
            programs(name)
          ),
          courses(name, code),
          terms(name, is_current),
          grades(count)
        `
        )
        .eq("tenant_id", profile.tenant_id);

      if (classId) {
        query = query.eq("class_section_id", classId);
      }

      if (termId) {
        query = query.eq("term_id", termId);
      }

      const { data, error } = await query.order("date", { ascending: false });

      if (error) throw error;

      // Transform data to include count
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const assessmentsWithCounts = (data || []).map((assessment: any) => ({
        ...assessment,
        _count: { grades: assessment.grades?.[0]?.count || 0 },
        grades: undefined,
      }));

      return assessmentsWithCounts as AssessmentWithDetails[];
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get single assessment with full details
 */
export function useAssessment(assessmentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["assessment", assessmentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("assessments")
        .select(
          `
          *,
          class_sections(
            name,
            capacity,
            programs(name, level)
          ),
          courses(name, code, credits),
          terms(name, term_number, is_current)
        `
        )
        .eq("id", assessmentId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Assessment not found");
      return data;
    },
    enabled: !!assessmentId,
  });
}

/**
 * Get grades for an assessment
 */
export function useAssessmentGrades(assessmentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["grades", "assessment", assessmentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("grades")
        .select(
          `
          *,
          students(
            admission_number,
            profiles(full_name)
          )
        `
        )
        .eq("assessment_id", assessmentId)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as GradeWithDetails[];
    },
    enabled: !!assessmentId && !!profile?.tenant_id,
  });
}

/**
 * Get student grades
 */
export function useStudentGrades(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["grades", "student", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("grades")
        .select(
          `
          *,
          assessments(
            name,
            total_marks,
            assessment_type,
            date,
            courses(name, code),
            terms(name)
          )
        `
        )
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

// ============================================================================
// ASSESSMENT MUTATIONS
// ============================================================================

/**
 * Create assessment
 */
export function useCreateAssessment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (
      data: Omit<AssessmentInsert, "created_by" | "tenant_id">
    ) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { data: result, error } = await supabase
        .from("assessments")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
          created_by: profile.id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create assessment");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_assessment",
        entity_type: "assessment",
        entity_id: result.id,
        description: `Assessment created: ${data.name || "Unnamed"}`,
        metadata: {
          assessment_name: data.name,
          class_section_id: data.class_section_id,
          term_id: data.term_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create assessment: ${error.message}`);
    },
  });
}

/**
 * Update assessment
 */
export function useUpdateAssessment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Assessment>;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "assessments", id);

      // Get old values for audit log
      const { data: oldData } = await supabase
        .from("assessments")
        .select("*")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: result, error } = await supabase
        .from("assessments")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Assessment not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_assessment",
        entity_type: "assessment",
        entity_id: id,
        description: `Assessment updated: ${result.name || "Unnamed"}`,
        old_values: oldData
          ? { name: oldData.name, status: oldData.status }
          : undefined,
        new_values: { name: result.name, status: result.status },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      queryClient.invalidateQueries({ queryKey: ["assessment"] });
      toast.success("Assessment updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update assessment: ${error.message}`);
    },
  });
}

/**
 * Delete assessment
 */
export function useDeleteAssessment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "assessments", id);

      // Get assessment data before deletion for audit
      const { data: assessment } = await supabase
        .from("assessments")
        .select("name")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("assessments")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete assessment: ${error.message}`);
    },
  });
}

/**
 * Change assessment status
 */
export function useUpdateAssessmentStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "draft" | "published" | "submitted" | "verified" | "released";
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "assessments", id);

      // Get old values for audit log
      const { data: oldAssessment } = await supabase
        .from("assessments")
        .select("status, name")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("assessments")
        .update({ status })
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_assessment_status",
        entity_type: "assessment",
        entity_id: id,
        description: `Assessment status changed: ${
          oldAssessment?.name || "Unknown"
        } from ${oldAssessment?.status} to ${status}`,
        old_values: { status: oldAssessment?.status },
        new_values: { status },
        metadata: {
          assessment_name: oldAssessment?.name,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      queryClient.invalidateQueries({ queryKey: ["assessment"] });
      toast.success("Assessment status updated");
    },
    onError: (error) => {
      toast.error(`Failed to update status: ${error.message}`);
    },
  });
}

// ============================================================================
// GRADE MUTATIONS
// ============================================================================

/**
 * Create or update grade
 */
export function useUpsertGrade() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (
      data: Omit<GradeInsert, "submitted_by" | "submitted_at" | "tenant_id">
    ) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "grades", data.student_id);

      const gradeData = {
        ...data,
        submitted_by: profile.id,
        submitted_at: new Date().toISOString(),
        // Include tenant_id if grades table has this column (for data isolation)
        // Note: If grades table doesn't have tenant_id, this will be ignored by Supabase
        tenant_id: profile.tenant_id,
      };

      const { data: result, error } = await supabase
        .from("grades")
        .upsert(gradeData, {
          onConflict: "assessment_id,student_id",
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to save grade");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "upsert_grade",
        entity_type: "grade",
        entity_id: result.id,
        description: `Grade saved for student ${data.student_id} in assessment ${data.assessment_id}`,
        metadata: {
          student_id: data.student_id,
          assessment_id: data.assessment_id,
          score: data.score,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      toast.success("Grade saved successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save grade: ${error.message}`);
    },
  });
}

/**
 * Bulk create/update grades
 */
export function useBulkUpsertGrades() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (
      grades: Omit<GradeInsert, "submitted_by" | "submitted_at" | "tenant_id">[]
    ) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile not found");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "grades");

      // Get assessment IDs to check verification status
      const assessmentIds = [...new Set(grades.map((g) => g.assessment_id))];

      // Check if any assessments are locked/verified (prevent updates)
      const { data: assessments, error: assessmentError } = await supabase
        .from("assessments")
        .select("id, workflow_status, grade_status")
        .in("id", assessmentIds)
        .eq("tenant_id", profile.tenant_id);

      if (assessmentError) throw assessmentError;

      // Check for locked/verified assessments
      const lockedAssessments =
        assessments?.filter(
          (a) =>
            a.workflow_status === "released" ||
            a.workflow_status === "exam_verified" ||
            a.grade_status === "released" ||
            a.grade_status === "exam_verified"
        ) || [];

      if (lockedAssessments.length > 0) {
        const lockedIds = lockedAssessments.map((a) => a.id).join(", ");
        throw new Error(
          `Cannot update grades: Assessment(s) ${lockedIds} have been verified/released. ` +
            `Please contact the exam officer to unlock if changes are needed.`
        );
      }

      const gradesWithSubmitter = grades.map((grade) => ({
        ...grade,
        submitted_by: profile.id,
        submitted_at: new Date().toISOString(),
        tenant_id: profile.tenant_id,
      }));

      const { data, error } = await supabase
        .from("grades")
        .upsert(gradesWithSubmitter, {
          onConflict: "assessment_id,student_id",
        })
        .select();

      if (error) throw error;

      // Log audit event for bulk grade operation
      if (data && data.length > 0) {
        const { logAuditEvent } = await import("@/lib/audit/auditLogger");
        await logAuditEvent({
          action: "bulk_upsert_grades",
          entity_type: "grade",
          description: `Bulk upserted ${data.length} grade(s) for assessment ${
            grades[0]?.assessment_id || "unknown"
          }`,
          metadata: {
            grade_count: data.length,
            assessment_id: grades[0]?.assessment_id,
            student_ids: grades.map((g) => g.student_id),
          },
          user_id: profile.id,
          tenant_id: profile.tenant_id,
        }).catch((err) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      }

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      const count = Array.isArray(data) ? data.length : 0;
      toast.success(`${count} grades saved successfully`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to save grades: ${error.message}`);
    },
  });
}

/**
 * Verify grade
 */
export function useVerifyGrade() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (gradeId: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "verify", "grades", gradeId);

      // Get grade to verify tenant isolation
      const { data: grade, error: gradeError } = await supabase
        .from("grades")
        .select("id, assessment_id, tenant_id")
        .eq("id", gradeId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (gradeError) throw gradeError;
      if (!grade) throw new Error("Grade not found or access denied");

      const { error } = await supabase
        .from("grades")
        .update({
          verified_by: profile.id,
          verified_at: new Date().toISOString(),
        })
        .eq("id", gradeId)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "verify_grade",
        entity_type: "grade",
        entity_id: gradeId,
        description: `Grade verified for assessment ${grade.assessment_id}`,
        metadata: {
          assessment_id: grade.assessment_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      toast.success("Grade verified successfully");
    },
    onError: (error) => {
      toast.error(`Failed to verify grade: ${error.message}`);
    },
  });
}

/**
 * Delete grade
 */
export function useDeleteGrade() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "grades", id);

      // Get grade to check verification status and for audit log
      const { data: grade, error: gradeError } = await supabase
        .from("grades")
        .select("id, assessment_id, student_id, score, verified_at")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (gradeError) throw gradeError;
      if (!grade) throw new Error("Grade not found or access denied");

      // Check if grade is verified (prevent deletion of verified grades)
      if (grade.verified_at) {
        throw new Error(
          "Cannot delete verified grade. Please contact the exam officer."
        );
      }

      // Check assessment status
      const { data: assessment } = await supabase
        .from("assessments")
        .select("workflow_status, grade_status")
        .eq("id", grade.assessment_id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (
        assessment &&
        (assessment.workflow_status === "released" ||
          assessment.workflow_status === "exam_verified" ||
          assessment.grade_status === "released")
      ) {
        throw new Error(
          "Cannot delete grade: Assessment has been verified/released."
        );
      }

      const { error } = await supabase
        .from("grades")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_grade",
        entity_type: "grade",
        entity_id: id,
        description: `Grade deleted for student ${grade.student_id} in assessment ${grade.assessment_id}`,
        metadata: {
          assessment_id: grade.assessment_id,
          student_id: grade.student_id,
          score: grade.score,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      toast.success("Grade deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete grade: ${error.message}`);
    },
  });
}

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Calculate letter grade from score
 */
export function calculateLetterGrade(
  score: number,
  totalMarks: number
): string {
  const percentage = (score / totalMarks) * 100;

  if (percentage >= 90) return "A";
  if (percentage >= 80) return "A-";
  if (percentage >= 75) return "B+";
  if (percentage >= 70) return "B";
  if (percentage >= 65) return "B-";
  if (percentage >= 60) return "C+";
  if (percentage >= 55) return "C";
  if (percentage >= 50) return "C-";
  if (percentage >= 45) return "D+";
  if (percentage >= 40) return "D";
  if (percentage >= 35) return "D-";
  return "E";
}

/**
 * Get grade statistics for an assessment
 */
export function useAssessmentStats(assessmentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["assessment_stats", assessmentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data: grades, error } = await supabase
        .from("grades")
        .select("score")
        .eq("assessment_id", assessmentId)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      const scores = grades?.map((g) => Number(g.score)) || [];
      const total = scores.length;

      if (total === 0) {
        return {
          total: 0,
          average: 0,
          highest: 0,
          lowest: 0,
          passed: 0,
          failed: 0,
        };
      }

      const sum = scores.reduce((a, b) => a + b, 0);
      const average = sum / total;
      const highest = Math.max(...scores);
      const lowest = Math.min(...scores);

      // Assuming passing mark is 40%
      const { data: assessment } = await supabase
        .from("assessments")
        .select("passing_marks, total_marks")
        .eq("id", assessmentId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const passingScore =
        assessment?.passing_marks || (assessment?.total_marks || 100) * 0.4;
      const passed = scores.filter((s) => s >= passingScore).length;
      const failed = total - passed;

      return {
        total,
        average: Math.round(average * 100) / 100,
        highest,
        lowest,
        passed,
        failed,
      };
    },
    enabled: !!assessmentId && !!profile?.tenant_id,
  });
}

/**
 * Get assessment statistics for a specific teacher
 */
export function useTeacherAssessmentStats(teacherId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["teacher_assessment_stats", teacherId, profile?.tenant_id],
    queryFn: async () => {
      if (!teacherId || !profile?.tenant_id) return null;

      // Get assessments assigned to this teacher
      const { data: assessments, error } = await supabase
        .from("assessments")
        .select(
          `
          id,
          name,
          workflow_status,
          class_section_id,
          class_sections!inner(
            id,
            enrollments!inner(
              student_id
            )
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("teacher_id", teacherId);

      if (error) throw error;

      if (!assessments || assessments.length === 0) {
        return {
          totalAssessments: 0,
          ungradedSubmissions: 0,
          gradedSubmissions: 0,
          pendingVerification: 0,
        };
      }

      // Count total students across all assessments
      let totalStudents = 0;
      let gradedCount = 0;

      for (const assessment of assessments) {
        const studentCount =
          assessment.class_sections?.enrollments?.length || 0;
        totalStudents += studentCount;

        // Count grades for this assessment
        const { count } = await supabase
          .from("grades")
          .select("id", { count: "exact", head: true })
          .eq("assessment_id", assessment.id);

        gradedCount += count || 0;
      }

      const ungradedSubmissions = totalStudents - gradedCount;
      const pendingVerification = assessments.filter(
        (a) =>
          a.workflow_status === "submitted" ||
          a.workflow_status === "hod_verified"
      ).length;

      return {
        totalAssessments: assessments.length,
        ungradedSubmissions: Math.max(0, ungradedSubmissions),
        gradedSubmissions: gradedCount,
        pendingVerification,
      };
    },
    enabled: !!teacherId,
  });
}

/**
 * Get class performance overview for a teacher
 */
export function useClassPerformanceOverview(teacherId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_performance_overview", teacherId, profile?.tenant_id],
    queryFn: async () => {
      if (!teacherId || !profile?.tenant_id) return [];

      // Get teacher's classes from timetable
      const { data: timetableSlots, error: slotsError } = await supabase
        .from("timetable_slots")
        .select(
          `
          class_section_id,
          course_id,
          class_sections!inner(
            id,
            name
          ),
          courses!inner(
            id,
            name
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("teacher_id", teacherId);

      if (slotsError) throw slotsError;

      if (!timetableSlots || timetableSlots.length === 0) return [];

      // Get unique class-course combinations
      const uniqueCombos = new Map<
        string,
        {
          classId: string;
          className: string;
          courseId: string;
          courseName: string;
        }
      >();
      timetableSlots.forEach((slot) => {
        const key = `${slot.class_section_id}-${slot.course_id}`;
        if (!uniqueCombos.has(key)) {
          uniqueCombos.set(key, {
            classId: slot.class_section_id,
            className: slot.class_sections?.name || "Unknown",
            courseId: slot.course_id,
            courseName: slot.courses?.name || "Unknown",
          });
        }
      });

      // Get current and previous terms for trend calculation
      const { data: terms } = await supabase
        .from("terms")
        .select("id, term_number, start_date")
        .eq("tenant_id", profile.tenant_id)
        .order("term_number", { ascending: false })
        .limit(2);

      const currentTerm = terms?.[0];
      const previousTerm = terms?.[1];

      // Calculate average grade for each class-course combination
      const performanceData = await Promise.all(
        Array.from(uniqueCombos.values()).map(async (combo) => {
          // Get current term assessments for this class and course
          const currentTermQuery = supabase
            .from("assessments")
            .select("id, term_id")
            .eq("tenant_id", profile.tenant_id)
            .eq("class_section_id", combo.classId)
            .eq("course_id", combo.courseId)
            .eq("teacher_id", teacherId)
            .eq("workflow_status", "released");

          if (currentTerm) {
            currentTermQuery.eq("term_id", currentTerm.id);
          }

          const { data: currentAssessments } = await currentTermQuery;

          // Calculate current term average
          let currentAverage = 0;
          if (currentAssessments && currentAssessments.length > 0) {
            const assessmentIds = currentAssessments.map((a) => a.id);
            const { data: grades } = await supabase
              .from("grades")
              .select("score, assessments!inner(total_marks)")
              .eq("tenant_id", profile.tenant_id)
              .in("assessment_id", assessmentIds);

            if (grades && grades.length > 0) {
              const totalMarks = grades.reduce(
                (sum, g) => sum + (g.assessments?.total_marks || 100),
                0
              );
              const totalScores = grades.reduce((sum, g) => sum + g.score, 0);
              currentAverage =
                totalMarks > 0 ? (totalScores / totalMarks) * 100 : 0;
            }
          }

          // Calculate previous term average for trend comparison
          let previousAverage = 0;
          if (previousTerm) {
            const { data: previousAssessments } = await supabase
              .from("assessments")
              .select("id")
              .eq("tenant_id", profile.tenant_id)
              .eq("class_section_id", combo.classId)
              .eq("course_id", combo.courseId)
              .eq("teacher_id", teacherId)
              .eq("term_id", previousTerm.id)
              .eq("workflow_status", "released");

            if (previousAssessments && previousAssessments.length > 0) {
              const assessmentIds = previousAssessments.map((a) => a.id);
              const { data: grades } = await supabase
                .from("grades")
                .select("score, assessments!inner(total_marks)")
                .eq("tenant_id", profile.tenant_id)
                .in("assessment_id", assessmentIds);

              if (grades && grades.length > 0) {
                const totalMarks = grades.reduce(
                  (sum, g) => sum + (g.assessments?.total_marks || 100),
                  0
                );
                const totalScores = grades.reduce((sum, g) => sum + g.score, 0);
                previousAverage =
                  totalMarks > 0 ? (totalScores / totalMarks) * 100 : 0;
              }
            }
          }

          // Determine trend
          let trend: "improving" | "declining" | "stable" = "stable";
          if (previousAverage > 0) {
            const difference = currentAverage - previousAverage;
            if (difference > 2) {
              trend = "improving";
            } else if (difference < -2) {
              trend = "declining";
            }
          }

          return {
            class_name: combo.className,
            course_name: combo.courseName,
            average_grade: Math.round(currentAverage * 10) / 10,
            trend,
          };
        })
      );

      return performanceData;
    },
    enabled: !!teacherId && !!profile?.tenant_id,
  });
}

/**
 * Get student academic performance for parent view
 */
export function useStudentAcademicPerformance(
  studentId: string,
  termId: string
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      "student_academic_performance",
      studentId,
      termId,
      profile?.tenant_id,
    ],
    queryFn: async () => {
      if (!studentId || !termId || !profile?.tenant_id) return null;

      // Get all released assessments for this student in this term
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("class_section_id")
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollments) return null;

      const { data: assessments } = await supabase
        .from("assessments")
        .select(
          `
          id,
          name,
          total_marks,
          courses!inner(
            id,
            name
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("class_section_id", enrollments.class_section_id)
        .eq("term_id", termId)
        .eq("workflow_status", "released");

      if (!assessments || assessments.length === 0) return null;

      const assessmentIds = assessments.map((a) => a.id);

      // Get all grades for this student
      const { data: grades } = await supabase
        .from("grades")
        .select(
          `
          score,
          grade,
          remarks,
          assessments!inner(
            id,
            total_marks,
            courses!inner(
              name
            )
          )
        `
        )
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .in("assessment_id", assessmentIds);

      if (!grades || grades.length === 0) return null;

      // Calculate overall average
      const totalMarks = grades.reduce(
        (sum, g) => sum + (g.assessments?.total_marks || 100),
        0
      );
      const totalScores = grades.reduce((sum, g) => sum + g.score, 0);
      const overallAverage =
        totalMarks > 0 ? (totalScores / totalMarks) * 100 : 0;
      const overallGrade = calculateLetterGrade(overallAverage, 100);

      // Calculate subject-wise averages
      const subjectMap = new Map<
        string,
        { scores: number[]; totalMarks: number[] }
      >();
      grades.forEach((grade) => {
        const subjectName = grade.assessments?.courses?.name || "Unknown";
        if (!subjectMap.has(subjectName)) {
          subjectMap.set(subjectName, { scores: [], totalMarks: [] });
        }
        const subject = subjectMap.get(subjectName)!;
        subject.scores.push(grade.score);
        subject.totalMarks.push(grade.assessments?.total_marks || 100);
      });

      const subjectAverages = Array.from(subjectMap.entries()).map(
        ([subjectName, data]) => {
          const totalSubjectMarks = data.totalMarks.reduce((a, b) => a + b, 0);
          const totalSubjectScores = data.scores.reduce((a, b) => a + b, 0);
          const average =
            totalSubjectMarks > 0
              ? (totalSubjectScores / totalSubjectMarks) * 100
              : 0;
          return {
            subjectName,
            average: Math.round(average * 10) / 10,
            remarks:
              grades.find((g) => g.assessments?.courses?.name === subjectName)
                ?.remarks || null,
          };
        }
      );

      // Calculate actual class position
      // Get all students in the same class
      const { data: classEnrollments } = await supabase
        .from("enrollments")
        .select("student_id")
        .eq("tenant_id", profile.tenant_id)
        .eq("class_section_id", enrollments.class_section_id)
        .eq("status", "active");

      if (!classEnrollments || classEnrollments.length === 0) {
        return {
          overallAverage: Math.round(overallAverage * 10) / 10,
          overallGrade,
          subjectAverages,
          classPosition: 1,
          totalStudents: 0,
        };
      }

      // Calculate average for each student in the class
      const studentAverages = await Promise.all(
        classEnrollments.map(async (enrollment) => {
          const { data: studentAssessments } = await supabase
            .from("assessments")
            .select("id")
            .eq("tenant_id", profile.tenant_id)
            .eq("class_section_id", enrollments.class_section_id)
            .eq("term_id", termId)
            .eq("workflow_status", "released");

          if (!studentAssessments || studentAssessments.length === 0) {
            return { studentId: enrollment.student_id, average: 0 };
          }

          const assessmentIds = studentAssessments.map((a) => a.id);
          const { data: studentGrades } = await supabase
            .from("grades")
            .select("score, assessments!inner(total_marks)")
            .eq("student_id", enrollment.student_id)
            .eq("tenant_id", profile.tenant_id)
            .in("assessment_id", assessmentIds);

          if (!studentGrades || studentGrades.length === 0) {
            return { studentId: enrollment.student_id, average: 0 };
          }

          const totalMarks = studentGrades.reduce(
            (sum, g) => sum + (g.assessments?.total_marks || 100),
            0
          );
          const totalScores = studentGrades.reduce(
            (sum, g) => sum + g.score,
            0
          );
          const average = totalMarks > 0 ? (totalScores / totalMarks) * 100 : 0;

          return { studentId: enrollment.student_id, average };
        })
      );

      // Sort by average (descending) and find position
      studentAverages.sort((a, b) => b.average - a.average);
      const position =
        studentAverages.findIndex((s) => s.studentId === studentId) + 1;

      return {
        overallAverage: Math.round(overallAverage * 10) / 10,
        overallGrade,
        subjectAverages,
        classPosition: position || 1,
        totalStudents: classEnrollments.length,
      };
    },
    enabled: !!studentId && !!termId && !!profile?.tenant_id,
  });
}

/**
 * Get assignments for a student
 */
export function useStudentAssignments(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_assignments", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      // Get student's class
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("class_section_id")
        .eq("student_id", studentId)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment) return [];

      // Get assessments that are assignments (or all assessments if no assignment type exists)
      const { data: assessments, error } = await supabase
        .from("assessments")
        .select(
          `
          id,
          name,
          description,
          date,
          due_date,
          total_marks,
          workflow_status,
          courses!inner(
            id,
            name,
            code
          )
        `
        )
        .eq("class_section_id", enrollment.class_section_id)
        .eq("tenant_id", profile.tenant_id)
        .in("workflow_status", ["draft", "submitted", "released"])
        .order("due_date", { ascending: true });

      if (error) throw error;

      // Transform to assignment format
      return (assessments || []).map((assessment) => ({
        id: assessment.id,
        title: assessment.name,
        description: assessment.description || "",
        due_date: assessment.due_date || assessment.date,
        total_marks: assessment.total_marks || 100,
        course_name: assessment.courses?.name || "Unknown",
        course_code: assessment.courses?.code || "",
        status: assessment.workflow_status,
      }));
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}
