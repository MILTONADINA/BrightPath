import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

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
    queryKey: ["assessments", profile?.school_id, classId, termId],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      let query = supabase
        .from("assessments")
        .select(`
          *,
          class_sections!inner(
            name,
            programs(name)
          ),
          courses(name, code),
          terms(name, is_current)
        `);

      if (classId) {
        query = query.eq("class_section_id", classId);
      }

      if (termId) {
        query = query.eq("term_id", termId);
      }

      const { data, error } = await query.order("date", { ascending: false });

      if (error) throw error;

      // Count grades for each assessment
      const assessmentsWithCounts = await Promise.all(
        (data || []).map(async (assessment) => {
          const { count } = await supabase
            .from("grades")
            .select("id", { count: "exact", head: true })
            .eq("assessment_id", assessment.id);

          return {
            ...assessment,
            _count: { grades: count || 0 },
          };
        })
      );

      return assessmentsWithCounts as AssessmentWithDetails[];
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get single assessment with full details
 */
export function useAssessment(assessmentId: string) {
  return useQuery({
    queryKey: ["assessment", assessmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessments")
        .select(`
          *,
          class_sections(
            name,
            capacity,
            programs(name, level)
          ),
          courses(name, code, credits),
          terms(name, term_number, is_current)
        `)
        .eq("id", assessmentId)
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
  return useQuery({
    queryKey: ["grades", "assessment", assessmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("grades")
        .select(`
          *,
          students(
            admission_number,
            profiles(full_name)
          )
        `)
        .eq("assessment_id", assessmentId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as unknown as GradeWithDetails[];
    },
    enabled: !!assessmentId,
  });
}

/**
 * Get student grades
 */
export function useStudentGrades(studentId: string) {
  return useQuery({
    queryKey: ["grades", "student", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("grades")
        .select(`
          *,
          assessments(
            name,
            total_marks,
            assessment_type,
            date,
            courses(name, code),
            terms(name)
          )
        `)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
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
    mutationFn: async (data: Omit<AssessmentInsert, "created_by">) => {
      const { data: result, error } = await supabase
        .from("assessments")
        .insert({
          ...data,
          created_by: profile?.id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create assessment");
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

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Assessment> }) => {
      const { data: result, error } = await supabase
        .from("assessments")
        .update(data)
        .eq("id", id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Assessment not found");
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

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("assessments")
        .delete()
        .eq("id", id);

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

  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "draft" | "published" | "submitted" | "verified" | "released";
    }) => {
      const { error } = await supabase
        .from("assessments")
        .update({ status })
        .eq("id", id);

      if (error) throw error;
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
    mutationFn: async (data: Omit<GradeInsert, "submitted_by" | "submitted_at">) => {
      const gradeData = {
        ...data,
        submitted_by: profile?.id,
        submitted_at: new Date().toISOString(),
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
    mutationFn: async (grades: Omit<GradeInsert, "submitted_by" | "submitted_at" | "tenant_id">[]) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile not found");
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
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      toast.success(`${data.length} grades saved successfully`);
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
      const { error } = await supabase
        .from("grades")
        .update({
          verified_by: profile?.id,
          verified_at: new Date().toISOString(),
        })
        .eq("id", gradeId);

      if (error) throw error;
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

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("grades").delete().eq("id", id);
      if (error) throw error;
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
export function calculateLetterGrade(score: number, totalMarks: number): string {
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
  return useQuery({
    queryKey: ["assessment_stats", assessmentId],
    queryFn: async () => {
      const { data: grades, error } = await supabase
        .from("grades")
        .select("score")
        .eq("assessment_id", assessmentId);

      if (error) throw error;

      const scores = grades.map((g) => g.score);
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
        .maybeSingle();

      const passingScore = assessment?.passing_marks || (assessment?.total_marks || 100) * 0.4;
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
    enabled: !!assessmentId,
  });
}
