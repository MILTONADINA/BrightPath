/**
 * useAssignments Hook
 * Complete CRUD operations for assignments and submissions
 * Includes teacher, student, and parent perspectives
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client"; // Using Edge Functions
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/error-utils";
import type {
  Assignment,
  AssignmentFile,
  AssignmentSubmission,
  SubmissionFile,
  AssignmentStatus,
  SubmissionStatus,
  AssignmentType,
} from "@/types/database";

// ============================================
// Extended Types with Relations
// ============================================

export interface AssignmentWithDetails extends Assignment {
  course?: { id: string; name: string; code: string } | null;
  class?: { id: string; name: string } | null;
  term?: { id: string; name: string } | null;
  created_by_profile?: { id: string; full_name: string } | null;
  files?: AssignmentFile[];
  submission_count?: number;
  graded_count?: number;
}

export interface SubmissionWithDetails extends AssignmentSubmission {
  assignment?: Assignment | null;
  student?: {
    id: string;
    admission_number: string;
    profile?: { id: string; full_name: string; email: string } | null;
  } | null;
  graded_by_profile?: { id: string; full_name: string } | null;
  files?: SubmissionFile[];
}

export interface AssignmentFormData {
  title: string;
  description?: string;
  instructions?: string;
  assignment_type: AssignmentType;
  course_id: string;
  class_section_id: string;
  term_id: string;
  due_date: string;
  close_date?: string;
  total_points?: number;
  passing_points?: number;
  weight?: number;
  allow_late_submission?: boolean;
  late_penalty_percent?: number;
  max_late_days?: number;
  allow_resubmission?: boolean;
  max_resubmissions?: number;
  require_file_upload?: boolean;
  require_text_entry?: boolean;
  allowed_file_types?: string[];
  max_file_size_mb?: number;
  max_files?: number;
}

export interface SubmissionFormData {
  assignment_id: string;
  text_content?: string;
  submission_notes?: string;
}

export interface GradeSubmissionData {
  submission_id: string;
  score: number;
  grade?: string;
  feedback?: string;
  return_to_student?: boolean;
}

// ============================================
// Teacher Hooks - Assignment CRUD
// ============================================

/**
 * Get all assignments for a teacher/school
 */
export function useTeacherAssignments(options?: {
  courseId?: string;
  classId?: string;
  termId?: string;
  status?: AssignmentStatus;
}) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["teacher-assignments", profile?.tenant_id, options],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("assignments")
        .select(
          `
          *,
          course:courses(id, name, code),
          class:classes(id, name),
          term:terms(id, name),
          created_by_profile:profiles!fk_assignments_created_by(id, full_name)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (options?.courseId) {
        query = query.eq("course_id", options.courseId);
      }
      if (options?.classId) {
        query = query.eq("class_section_id", options.classId);
      }
      if (options?.termId) {
        query = query.eq("term_id", options.termId);
      }
      if (options?.status) {
        query = query.eq("status", options.status);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as AssignmentWithDetails[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get a single assignment with full details
 */
export function useAssignment(assignmentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["assignment", assignmentId],
    queryFn: async () => {
      if (!assignmentId) return null;

      const { data, error } = await supabase
        .from("assignments")
        .select(
          `
          *,
          course:courses(id, name, code),
          class:classes(id, name),
          term:terms(id, name),
          created_by_profile:profiles!fk_assignments_created_by(id, full_name),
          files:assignment_files(*)
        `
        )
        .eq("id", assignmentId)
        .single();

      if (error) throw error;

      // Get submission stats
      const { count: submissionCount } = await supabase
        .from("assignment_submissions")
        .select("*", { count: "exact", head: true })
        .eq("assignment_id", assignmentId);

      const { count: gradedCount } = await supabase
        .from("assignment_submissions")
        .select("*", { count: "exact", head: true })
        .eq("assignment_id", assignmentId)
        .in("status", ["graded", "returned"]);

      return {
        ...data,
        submission_count: submissionCount || 0,
        graded_count: gradedCount || 0,
      } as AssignmentWithDetails;
    },
    enabled: !!assignmentId,
  });
}

/**
 * Create a new assignment
 */
export function useCreateAssignment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: AssignmentFormData) => {
      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Missing tenant or school context");
      }

      const { data: assignment, error } = await supabase
        .from("assignments")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
          created_by: profile.id,
          status: "draft",
        })
        .select()
        .single();

      if (error) throw error;
      return assignment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      toast.success("Assignment created successfully");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Update an assignment
 */
export function useUpdateAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: Partial<AssignmentFormData> & { id: string }) => {
      const { data: assignment, error } = await supabase
        .from("assignments")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return assignment;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
      toast.success("Assignment updated successfully");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Publish an assignment
 */
export function usePublishAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const { data, error } = await supabase
        .from("assignments")
        .update({
          status: "published",
          published_at: new Date().toISOString(),
        })
        .eq("id", assignmentId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
      toast.success("Assignment published successfully");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Close an assignment
 */
export function useCloseAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const { data, error } = await supabase
        .from("assignments")
        .update({ status: "closed" })
        .eq("id", assignmentId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
      toast.success("Assignment closed");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Delete an assignment
 */
export function useDeleteAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const { error } = await supabase
        .from("assignments")
        .delete()
        .eq("id", assignmentId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      toast.success("Assignment deleted");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

// ============================================
// Teacher Hooks - Submission Management
// ============================================

/**
 * Get all submissions for an assignment
 */
export function useAssignmentSubmissions(assignmentId: string) {
  return useQuery({
    queryKey: ["assignment-submissions", assignmentId],
    queryFn: async () => {
      if (!assignmentId) return [];

      const { data, error } = await supabase
        .from("assignment_submissions")
        .select(
          `
          *,
          student:students(
            id,
            admission_number,
            profile:profiles(id, full_name, email)
          ),
          graded_by_profile:profiles!fk_submissions_graded_by(id, full_name),
          files:submission_files(*)
        `
        )
        .eq("assignment_id", assignmentId)
        .order("submitted_at", { ascending: false });

      if (error) throw error;
      return data as SubmissionWithDetails[];
    },
    enabled: !!assignmentId,
  });
}

/**
 * Get a single submission with details
 */
export function useSubmission(submissionId: string) {
  return useQuery({
    queryKey: ["submission", submissionId],
    queryFn: async () => {
      if (!submissionId) return null;

      const { data, error } = await supabase
        .from("assignment_submissions")
        .select(
          `
          *,
          assignment:assignments(*),
          student:students(
            id,
            admission_number,
            profile:profiles(id, full_name, email)
          ),
          graded_by_profile:profiles!fk_submissions_graded_by(id, full_name),
          files:submission_files(*)
        `
        )
        .eq("id", submissionId)
        .single();

      if (error) throw error;
      return data as SubmissionWithDetails;
    },
    enabled: !!submissionId,
  });
}

/**
 * Grade a submission
 */
export function useGradeSubmission() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: GradeSubmissionData) => {
      // Use the RPC function for atomic grading
      const { data: result, error } = await supabase.rpc("grade_submission", {
        p_submission_id: data.submission_id,
        p_score: data.score,
        p_grade: data.grade || null,
        p_feedback: data.feedback || null,
        p_return_to_student: data.return_to_student ?? true,
      });

      if (error) throw error;

      const resultObj = result as { success: boolean; error?: string };
      if (!resultObj.success) {
        throw new Error(resultObj.error || "Failed to grade submission");
      }

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["submission", variables.submission_id],
      });
      queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
      toast.success("Submission graded successfully");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Return submission to student for resubmission
 */
export function useReturnSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      submissionId,
      feedback,
    }: {
      submissionId: string;
      feedback?: string;
    }) => {
      const { data, error } = await supabase
        .from("assignment_submissions")
        .update({
          status: "returned",
          feedback,
          returned_at: new Date().toISOString(),
        })
        .eq("id", submissionId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["submission", data.id] });
      queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
      toast.success("Submission returned to student");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

// ============================================
// Student Hooks
// ============================================

/**
 * Get assignments for a student (published assignments for their class)
 */
export function useStudentAssignmentsHook(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student-assignments", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      // Get student's class section(s)
      const { data: enrollments, error: enrollError } = await supabase
        .from("student_enrollments")
        .select("class_id")
        .eq("student_id", studentId)
        .eq("status", "active");

      if (enrollError) throw enrollError;
      if (!enrollments || enrollments.length === 0) return [];

      const classIds = enrollments.map((e) => e.class_id);

      // Get published assignments for those classes
      const { data, error } = await supabase
        .from("assignments")
        .select(
          `
          *,
          course:courses(id, name, code),
          class:classes(id, name),
          term:terms(id, name),
          created_by_profile:profiles!fk_assignments_created_by(id, full_name)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "published")
        .in("class_id", classIds)
        .order("due_date", { ascending: true });

      if (error) throw error;

      // Get submission status for each assignment
      const assignmentsWithStatus = await Promise.all(
        (data || []).map(async (assignment) => {
          const { data: submission } = await supabase
            .from("assignment_submissions")
            .select("id, status, submitted_at, score, grade, feedback")
            .eq("assignment_id", assignment.id)
            .eq("student_id", studentId)
            .order("attempt_number", { ascending: false })
            .limit(1)
            .maybeSingle();

          return {
            ...assignment,
            my_submission: submission,
          };
        })
      );

      return assignmentsWithStatus as (AssignmentWithDetails & {
        my_submission?: {
          id: string;
          status: SubmissionStatus;
          submitted_at: string | null;
          score: number | null;
          grade: string | null;
          feedback: string | null;
        };
      })[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Get student's submission for an assignment
 */
export function useStudentSubmission(assignmentId: string, studentId: string) {
  return useQuery({
    queryKey: ["student-submission", assignmentId, studentId],
    queryFn: async () => {
      if (!assignmentId || !studentId) return null;

      const { data, error } = await supabase
        .from("assignment_submissions")
        .select(
          `
          *,
          files:submission_files(*)
        `
        )
        .eq("assignment_id", assignmentId)
        .eq("student_id", studentId)
        .order("attempt_number", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data as
        | (AssignmentSubmission & { files: SubmissionFile[] })
        | null;
    },
    enabled: !!assignmentId && !!studentId,
  });
}

/**
 * Submit an assignment
 */
export function useSubmitAssignment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: SubmissionFormData & { student_id: string }) => {
      // Use the RPC function for atomic submission
      const { data: result, error } = await supabase.rpc("submit_assignment", {
        p_assignment_id: data.assignment_id,
        p_student_id: data.student_id,
        p_text_content: data.text_content || null,
        p_notes: data.submission_notes || null,
      });

      if (error) throw error;

      const resultObj = result as {
        success: boolean;
        error?: string;
        submission_id?: string;
      };
      if (!resultObj.success) {
        throw new Error(resultObj.error || "Failed to submit assignment");
      }

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          "student-submission",
          variables.assignment_id,
          variables.student_id,
        ],
      });
      queryClient.invalidateQueries({ queryKey: ["student-assignments"] });
      toast.success("Assignment submitted successfully");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Save assignment draft (start working without submitting)
 */
export function useSaveAssignmentDraft() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: SubmissionFormData & { student_id: string }) => {
      if (!profile?.tenant_id) {
        throw new Error("Missing tenant context");
      }

      // Check for existing submission
      const { data: existing } = await supabase
        .from("assignment_submissions")
        .select("id")
        .eq("assignment_id", data.assignment_id)
        .eq("student_id", data.student_id)
        .order("attempt_number", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existing) {
        // Update existing draft
        const { data: submission, error } = await supabase
          .from("assignment_submissions")
          .update({
            text_content: data.text_content,
            submission_notes: data.submission_notes,
            status: "in_progress",
          })
          .eq("id", existing.id)
          .select()
          .single();

        if (error) throw error;
        return submission;
      } else {
        // Create new draft
        const { data: submission, error } = await supabase
          .from("assignment_submissions")
          .insert({
            tenant_id: profile.tenant_id,
            assignment_id: data.assignment_id,
            student_id: data.student_id,
            text_content: data.text_content,
            submission_notes: data.submission_notes,
            status: "in_progress",
            started_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (error) throw error;
        return submission;
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          "student-submission",
          variables.assignment_id,
          variables.student_id,
        ],
      });
      toast.success("Draft saved");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

// ============================================
// File Upload Hooks
// ============================================

/**
 * Upload file to assignment (teacher)
 */
export function useUploadAssignmentFile() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      file,
    }: {
      assignmentId: string;
      file: File;
    }) => {
      if (!profile?.tenant_id) {
        throw new Error("Missing tenant context");
      }

      // Upload to storage
      const fileName = `${Date.now()}_${file.name}`;
      const storagePath = `assignments/${assignmentId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("assignments")
        .upload(storagePath, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("assignments")
        .getPublicUrl(storagePath);

      // Create file record
      const { data: fileRecord, error: dbError } = await supabase
        .from("assignment_files")
        .insert({
          assignment_id: assignmentId,
          tenant_id: profile.tenant_id,
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
          storage_path: storagePath,
          file_url: urlData.publicUrl,
          uploaded_by: profile.id,
        })
        .select()
        .single();

      if (dbError) throw dbError;
      return fileRecord;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["assignment", variables.assignmentId],
      });
      toast.success("File uploaded");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Upload file to submission (student)
 */
export function useUploadSubmissionFile() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      submissionId,
      file,
    }: {
      submissionId: string;
      file: File;
    }) => {
      if (!profile?.tenant_id) {
        throw new Error("Missing tenant context");
      }

      // Upload to storage
      const fileName = `${Date.now()}_${file.name}`;
      const storagePath = `submissions/${submissionId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("submissions")
        .upload(storagePath, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("submissions")
        .getPublicUrl(storagePath);

      // Create file record
      const { data: fileRecord, error: dbError } = await supabase
        .from("submission_files")
        .insert({
          submission_id: submissionId,
          tenant_id: profile.tenant_id,
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
          storage_path: storagePath,
          file_url: urlData.publicUrl,
          uploaded_by: profile.id,
        })
        .select()
        .single();

      if (dbError) throw dbError;
      return fileRecord;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["submission", variables.submissionId],
      });
      queryClient.invalidateQueries({ queryKey: ["student-submission"] });
      toast.success("File uploaded");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Delete a file
 */
export function useDeleteFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      fileId,
      fileType,
      storagePath,
    }: {
      fileId: string;
      fileType: "assignment" | "submission";
      storagePath: string;
    }) => {
      // Delete from storage
      const bucket = fileType === "assignment" ? "assignments" : "submissions";
      await supabase.storage.from(bucket).remove([storagePath]);

      // Delete from database
      // Use Edge Function for file deletion
      try {
        await supabase.functions.invoke('delete-assignment-file', {
          body: { fileId, fileType }
        });
      } catch (error) {
        console.error('Failed to delete file:', error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assignment"] });
      queryClient.invalidateQueries({ queryKey: ["submission"] });
      queryClient.invalidateQueries({ queryKey: ["student-submission"] });
      toast.success("File deleted");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

// ============================================
// Parent Hooks
// ============================================

/**
 * Get assignments for parent's children (read-only view)
 */
export function useParentChildAssignments(childStudentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["parent-child-assignments", childStudentId],
    queryFn: async () => {
      if (!childStudentId || !profile?.tenant_id) return [];

      // Get child's class section(s)
      const { data: enrollments, error: enrollError } = await supabase
        .from("student_enrollments")
        .select("class_section_id")
        .eq("student_id", childStudentId)
        .eq("status", "active");

      if (enrollError) throw enrollError;
      if (!enrollments || enrollments.length === 0) return [];

      const classSectionIds = enrollments.map((e) => e.class_section_id);

      // Get published assignments for those classes
      const { data, error } = await supabase
        .from("assignments")
        .select(
          `
          *,
          course:courses(id, name, code),
          class_section:class_sections(id, name)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "published")
        .in("class_section_id", classSectionIds)
        .order("due_date", { ascending: true });

      if (error) throw error;

      // Get submission status for each assignment
      const assignmentsWithStatus = await Promise.all(
        (data || []).map(async (assignment) => {
          const { data: submission } = await supabase
            .from("assignment_submissions")
            .select("id, status, submitted_at, score, grade")
            .eq("assignment_id", assignment.id)
            .eq("student_id", childStudentId)
            .order("attempt_number", { ascending: false })
            .limit(1)
            .maybeSingle();

          return {
            ...assignment,
            child_submission: submission,
          };
        })
      );

      return assignmentsWithStatus;
    },
    enabled: !!childStudentId && !!profile?.tenant_id,
  });
}

// ============================================
// Bulk Download Hook
// ============================================

/**
 * Download all submissions for an assignment as a ZIP file
 */
export function useBulkDownloadSubmissions() {
  return useMutation({
    mutationFn: async (assignmentId: string) => {
      // Call the Edge Function
      const { data, error } = await supabase.functions.invoke(
        "download-submissions",
        {
          body: { assignment_id: assignmentId },
        }
      );

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      // Convert base64 to blob and download
      const binaryString = atob(data.content);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.content_type });

      // Create download link
      const url = URL.createObjectURL(blob);
      const { downloadFile } = await import("@/lib/utils/download");
      downloadFile(url, data.filename);
      URL.revokeObjectURL(url);

      return data;
    },
    onSuccess: () => {
      toast.success("Download started");
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}
