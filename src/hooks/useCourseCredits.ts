/**
 * Course Credits & GPA Hooks
 *
 * Comprehensive hooks for TVET/University credit management,
 * GPA calculation, academic standing, and transcript requests.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// ============================================
// Types
// ============================================

export interface CourseEnrollment {
  id: string;
  student_id: string;
  course_id: string;
  academic_year_id: string;
  term_id: string;
  enrollment_status:
    | "enrolled"
    | "dropped"
    | "completed"
    | "failed"
    | "withdrawn"
    | "incomplete";
  grade_points?: number;
  letter_grade?: string;
  credits_earned: number;
  credits_attempted: number;
  is_repeated: boolean;
  enrolled_at: string;
  completed_at?: string;
  course?: {
    id: string;
    name: string;
    code: string;
    credit_hours: number;
    course_level?: string;
    is_elective: boolean;
  };
}

export interface GPARecord {
  id: string;
  student_id: string;
  term_id?: string;
  academic_year_id?: string;
  gpa_type: "term" | "cumulative" | "major";
  gpa: number;
  credits_attempted: number;
  credits_earned: number;
  quality_points: number;
  academic_standing:
    | "good"
    | "probation"
    | "suspension"
    | "dean_list"
    | "president_list";
  calculated_at: string;
}

export interface TranscriptRequest {
  id: string;
  student_id: string;
  requested_by: string;
  transcript_type: "official" | "unofficial" | "sealed";
  purpose?: string;
  recipient_name?: string;
  recipient_address?: string;
  delivery_method?: "email" | "mail" | "pickup";
  copies_requested: number;
  status: "pending" | "processing" | "ready" | "delivered" | "cancelled";
  fee_amount: number;
  fee_paid: boolean;
  created_at: string;
}

export interface ProgramRequirements {
  id: string;
  program_name: string;
  school_type: "tvet" | "university" | "polytechnic";
  total_credits_required: number;
  core_credits_required: number;
  elective_credits_required: number;
  min_gpa_required: number;
  max_duration_years: number;
}

// ============================================
// Course Enrollment Hooks
// ============================================

/**
 * Fetch course enrollments for a student
 */
export function useStudentEnrollments(studentId?: string, termId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["course-enrollments", studentId, termId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !studentId) throw new Error("Missing context");

      let query = supabase
        .from("student_course_enrollments")
        .select(
          `
          *,
          course:courses(id, name, code, credit_hours, course_level, is_elective)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("student_id", studentId)
        .order("enrolled_at", { ascending: false });

      if (termId) {
        query = query.eq("term_id", termId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as CourseEnrollment[];
    },
    enabled: !!profile?.tenant_id && !!studentId,
  });
}

/**
 * Enroll student in a course
 */
export function useEnrollInCourse() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (enrollment: {
      student_id: string;
      course_id: string;
      academic_year_id: string;
      term_id: string;
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      // Get course credit hours
      const { data: course, error: courseError } = await supabase
        .from("courses")
        .select("credit_hours")
        .eq("id", enrollment.course_id)
        .single();

      if (courseError) throw courseError;

      const { data, error } = await supabase
        .from("student_course_enrollments")
        .insert({
          tenant_id: profile.tenant_id,
          ...enrollment,
          credits_attempted: course?.credit_hours || 0,
          enrollment_status: "enrolled",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["course-enrollments", variables.student_id],
      });
      toast.success("Course enrollment successful");
    },
    onError: (error: Error) => {
      toast.error(`Enrollment failed: ${error.message}`);
    },
  });
}

/**
 * Update enrollment grade
 */
export function useUpdateEnrollmentGrade() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      enrollmentId,
      letterGrade,
      status,
    }: {
      enrollmentId: string;
      letterGrade: string;
      status?: "completed" | "failed";
    }) => {
      // Convert letter grade to points
      const gradePoints = gradeToPoints(letterGrade);

      const { data: enrollment } = await supabase
        .from("student_course_enrollments")
        .select("credits_attempted")
        .eq("id", enrollmentId)
        .single();

      const creditsEarned =
        gradePoints && gradePoints >= 1.0
          ? enrollment?.credits_attempted || 0
          : 0;

      const { data, error } = await supabase
        .from("student_course_enrollments")
        .update({
          letter_grade: letterGrade,
          grade_points: gradePoints,
          credits_earned: creditsEarned,
          enrollment_status:
            status || (gradePoints >= 1.0 ? "completed" : "failed"),
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", enrollmentId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course-enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["gpa-records"] });
      toast.success("Grade updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update grade: ${error.message}`);
    },
  });
}

// ============================================
// GPA Hooks
// ============================================

/**
 * Get GPA records for a student
 */
export function useStudentGPA(studentId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["gpa-records", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !studentId) throw new Error("Missing context");

      const { data, error } = await supabase
        .from("student_gpa_records")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .eq("student_id", studentId)
        .order("calculated_at", { ascending: false });

      if (error) throw error;
      return data as GPARecord[];
    },
    enabled: !!profile?.tenant_id && !!studentId,
  });
}

/**
 * Calculate/recalculate GPA
 */
export function useCalculateGPA() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      studentId,
      termId,
      gpaType = "cumulative",
    }: {
      studentId: string;
      termId?: string;
      gpaType?: "term" | "cumulative" | "major";
    }) => {
      const { data, error } = await supabase.rpc("calculate_student_gpa", {
        p_student_id: studentId,
        p_term_id: termId || null,
        p_gpa_type: gpaType,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["gpa-records", variables.studentId],
      });
      toast.success("GPA calculated");
    },
    onError: (error: Error) => {
      toast.error(`GPA calculation failed: ${error.message}`);
    },
  });
}

// ============================================
// Transcript Hooks
// ============================================

/**
 * Get transcript requests
 */
export function useTranscriptRequests(studentId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["transcript-requests", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      let query = supabase
        .from("transcript_requests")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (studentId) {
        query = query.eq("student_id", studentId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as TranscriptRequest[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Request a transcript
 */
export function useRequestTranscript() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: {
      student_id: string;
      transcript_type: "official" | "unofficial" | "sealed";
      purpose?: string;
      recipient_name?: string;
      recipient_address?: string;
      delivery_method?: "email" | "mail" | "pickup";
      copies_requested?: number;
    }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("No context");

      // Calculate fee based on type
      const feeAmount =
        request.transcript_type === "official"
          ? 500
          : request.transcript_type === "sealed"
          ? 1000
          : 0;

      const { data, error } = await supabase
        .from("transcript_requests")
        .insert({
          tenant_id: profile.tenant_id,
          requested_by: profile.id,
          fee_amount: feeAmount * (request.copies_requested || 1),
          ...request,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["transcript-requests", variables.student_id],
      });
      toast.success("Transcript request submitted");
    },
    onError: (error: Error) => {
      toast.error(`Request failed: ${error.message}`);
    },
  });
}

/**
 * Update transcript request status
 */
export function useUpdateTranscriptStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      requestId,
      status,
      feePaid,
    }: {
      requestId: string;
      status?: TranscriptRequest["status"];
      feePaid?: boolean;
    }) => {
      const updates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (status) {
        updates.status = status;
        if (status === "ready") updates.processed_at = new Date().toISOString();
        if (status === "delivered")
          updates.delivered_at = new Date().toISOString();
      }
      if (feePaid !== undefined) updates.fee_paid = feePaid;

      const { data, error } = await supabase
        .from("transcript_requests")
        .update(updates)
        .eq("id", requestId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transcript-requests"] });
      toast.success("Request updated");
    },
    onError: (error: Error) => {
      toast.error(`Update failed: ${error.message}`);
    },
  });
}

// ============================================
// Program Requirements Hooks
// ============================================

/**
 * Get program credit requirements
 */
export function useProgramRequirements() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["program-requirements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const { data, error } = await supabase
        .from("program_credit_requirements")
        .select("*")
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
      return data as ProgramRequirements[];
    },
    enabled: !!profile?.tenant_id,
  });
}

// ============================================
// Utility Functions
// ============================================

/**
 * Convert letter grade to grade points
 */
export function gradeToPoints(letterGrade: string): number | null {
  const gradeMap: Record<string, number> = {
    "A+": 4.0,
    A: 4.0,
    "A-": 3.7,
    "B+": 3.3,
    B: 3.0,
    "B-": 2.7,
    "C+": 2.3,
    C: 2.0,
    "C-": 1.7,
    "D+": 1.3,
    D: 1.0,
    "D-": 0.7,
    F: 0.0,
  };
  return gradeMap[letterGrade.toUpperCase()] ?? null;
}

/**
 * Get academic standing label
 */
export function getStandingLabel(
  standing: GPARecord["academic_standing"]
): string {
  const labels: Record<GPARecord["academic_standing"], string> = {
    good: "Good Standing",
    probation: "Academic Probation",
    suspension: "Academic Suspension",
    dean_list: "Dean's List",
    president_list: "President's List",
  };
  return labels[standing] || standing;
}

/**
 * Check if student meets graduation requirements
 */
export function checkGraduationEligibility(
  gpa: number,
  creditsEarned: number,
  requirements: ProgramRequirements
): { eligible: boolean; issues: string[] } {
  const issues: string[] = [];

  if (creditsEarned < requirements.total_credits_required) {
    issues.push(
      `Need ${requirements.total_credits_required - creditsEarned} more credits`
    );
  }
  if (gpa < requirements.min_gpa_required) {
    issues.push(
      `GPA ${gpa.toFixed(2)} below minimum ${requirements.min_gpa_required}`
    );
  }

  return { eligible: issues.length === 0, issues };
}
