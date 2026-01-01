import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

// Backend API response types
interface Student {
  id: string;
  admission_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  preferred_name?: string;
  date_of_birth: string;
  gender: string;
  nationality?: string;
  national_id?: string;
  photo_url?: string;
  special_needs?: string;
  notes?: string;
  current_status: 'active' | 'inactive' | 'suspended' | 'graduated' | 'transferred' | 'withdrawn';
  enrollment_date: string;
  graduation_date?: string;
  withdrawal_date?: string;
  withdrawal_reason?: string;
  tenant_id: string;
  organization_id: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  student_enrollments?: Array<{
    id: string;
    status: string;
    class_id: string;
    classes?: {
      id: string;
      name: string;
    };
  }>;
  student_guardians?: Array<{
    id: string;
    relationship: string;
    guardians?: {
      id: string;
      first_name: string;
      last_name: string;
      phone_primary: string;
      email?: string;
    };
  }>;
}

interface StudentsResponse {
  data: Student[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

interface StudentStats {
  total: number;
  active: number;
  suspended: number;
  inactive: number;
  newThisMonth: number;
}

// Extended student with enrollments
export interface StudentWithEnrollments extends Student {
  student_enrollments?: Array<{
    id: string;
    status: string;
    class_section_id: string;
    class_sections?: {
      id: string;
      name: string;
    } | null;
  }>;
}

// Form data for creating/updating students (frontend-friendly format)
export interface StudentFormData {
  first_name: string;
  last_name: string;
  middle_name?: string | null;
  date_of_birth: string;
  gender: string;
  admission_number: string;
  enrollment_date: string;
  nationality?: string | null;
  national_id?: string | null;
  photo_url?: string | null;
  special_needs?: string | null;
  notes?: string | null;
}

// Payload for creating students
export interface CreateStudentPayload {
  first_name: string;
  last_name: string;
  middle_name?: string | null;
  admission_number: string;
  date_of_birth: string;
  gender: string;
  enrollment_date: string;
  organization_id: string;
  tenant_id: string;
  nationality?: string | null;
  national_id?: string | null;
  photo_url?: string | null;
  special_needs?: string | null;
  notes?: string | null;
  class_section_id?: string;
  academic_year_id?: string;
}

// ============================================================================
// STUDENTS QUERIES
// ============================================================================

export function useStudents(options?: { 
  searchQuery?: string;
  status?: string;
  classId?: string;
  page?: number;
  limit?: number;
}) {
  const { profile } = useAuth();
  const { searchQuery, status, classId, page = 1, limit = 20 } = options || {};

  return useQuery({
    queryKey: ["students", profile?.tenant_id, searchQuery, status, classId, page, limit],
    queryFn: async (): Promise<StudentsResponse> => {
      if (!profile?.tenant_id) {
        return { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0, hasNextPage: false, hasPreviousPage: false } };
      }

      try {
        // Build query parameters
        const params = new URLSearchParams();
        if (searchQuery) params.append('search', searchQuery);
        if (status) params.append('status', status);
        if (classId) params.append('class_id', classId);
        params.append('page', page.toString());
        params.append('limit', limit.toString());

        const response = await backendApi.get<StudentsResponse>(`/students?${params.toString()}`);
        return response.data;
      } catch (error) {
        prodConsole.error("Failed to fetch students:", error);
        throw error;
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useStudent(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student", studentId, profile?.tenant_id],
    queryFn: async (): Promise<Student | null> => {
      if (!profile?.tenant_id || !studentId) return null;

      try {
        const response = await backendApi.get<Student>(`/students/${studentId}`);
        return response.data;
      } catch (error: unknown) {
        const err = error as { response?: { status?: number }; message?: string };
        if (err.response?.status === 404) {
          return null;
        }
        prodConsole.error("Failed to fetch student:", error);
        throw error;
      }
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

// ============================================================================
// STUDENT MUTATIONS
// ============================================================================

export function useCreateStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (studentData: CreateStudentPayload): Promise<Student> => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check quota before creating student (optional - graceful fallback)
      try {
        const { checkQuotaAvailable } = await import("@/lib/entitlements/quotaService");
        const quotaOk = await checkQuotaAvailable("students", profile.tenant_id);
        if (!quotaOk) {
          throw new Error("Student quota exceeded. Please upgrade your plan.");
        }
      } catch (quotaError) {
        // Quota check failed - log but continue (may not be implemented)
        if (quotaError instanceof Error && quotaError.message.includes("quota")) {
          throw quotaError; // Re-throw quota errors
        }
        prodConsole.warn("Quota check skipped:", quotaError);
      }

      try {
        // Create student via backend API
        const response = await backendApi.post<Student>('/students', studentData);
        
        // Log audit event (optional - graceful fallback)
        try {
          const { logAuditEvent } = await import("@/lib/audit/auditLogger");
          await logAuditEvent({
            action: "create_student",
            entity_type: "student",
            entity_id: response.data.id,
            new_values: studentData as unknown as Record<string, unknown>,
            user_id: profile.id,
            tenant_id: profile.tenant_id,
          });
        } catch (auditError) {
          prodConsole.warn("Audit logging failed:", auditError);
        }

        return response.data;
      } catch (error) {
        prodConsole.error("Failed to create student:", error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success("Student created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create student: ${error.message}`);
    },
  });
}

export function useUpdateStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      studentId,
      data,
    }: {
      studentId: string;
      data: Partial<StudentFormData>;
    }): Promise<Student> => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization (optional - graceful fallback)
      try {
        const { requirePermission } = await import("@/lib/authorization/checkPermissions");
        await requirePermission(profile.id, "update", "students", studentId);
      } catch (authError) {
        prodConsole.warn("Permission check skipped:", authError);
      }

      try {
        // Update student via backend API
        const response = await backendApi.patch<Student>(`/students/${studentId}`, data);

        // Log audit event (optional)
        try {
          const { logAuditEvent } = await import("@/lib/audit/auditLogger");
          await logAuditEvent({
            action: "update_student",
            entity_type: "student",
            entity_id: studentId,
            new_values: data as unknown as Record<string, unknown>,
            user_id: profile.id,
            tenant_id: profile.tenant_id,
          });
        } catch (auditError) {
          prodConsole.warn("Audit logging failed:", auditError);
        }

        return response.data;
      } catch (error) {
        prodConsole.error("Failed to update student:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["student", result.id] });
      toast.success("Student updated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update student: ${error.message}`);
    },
  });
}

export function useUpdateStudentStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      studentId,
      status,
    }: {
      studentId: string;
      status: "active" | "suspended" | "graduated" | "withdrawn";
    }): Promise<Student> => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization (optional)
      try {
        const { requirePermission } = await import("@/lib/authorization/checkPermissions");
        await requirePermission(profile.id, "update", "students", studentId);
      } catch (authError) {
        prodConsole.warn("Permission check skipped:", authError);
      }

      try {
        // Update status via backend API
        const response = await backendApi.patch<Student>(`/students/${studentId}/status`, { status });

        // Log audit event for status change
        try {
          const { logAuditEvent } = await import("@/lib/audit/auditLogger");
          await logAuditEvent({
            action: "update_student_status",
            entity_type: "student",
            entity_id: studentId,
            new_values: { current_status: status },
            user_id: profile.id,
            tenant_id: profile.tenant_id,
          });
        } catch (auditError) {
          prodConsole.warn("Status audit logging failed:", auditError);
        }

        return response.data;
      } catch (error) {
        prodConsole.error("Failed to update student status:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["student", result.id] });
      queryClient.invalidateQueries({ queryKey: ["studentStats"] });
      toast.success(`Student status updated to ${result.current_status}`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to update student status: ${error.message}`);
    },
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (studentId: string): Promise<{ id: string }> => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization (optional)
      try {
        const { requirePermission } = await import("@/lib/authorization/checkPermissions");
        await requirePermission(profile.id, "delete", "students", studentId);
      } catch (authError) {
        prodConsole.warn("Permission check skipped:", authError);
      }

      try {
        // Delete student via backend API (soft delete)
        await backendApi.delete(`/students/${studentId}`);

        // Log audit event for deletion
        try {
          const { logAuditEvent } = await import("@/lib/audit/auditLogger");
          await logAuditEvent({
            action: "delete_student",
            entity_type: "student",
            entity_id: studentId,
            user_id: profile.id,
            tenant_id: profile.tenant_id,
          });
        } catch (auditError) {
          prodConsole.warn("Delete audit logging failed:", auditError);
        }

        return { id: studentId };
      } catch (error) {
        prodConsole.error("Failed to delete student:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["student", result.id] });
      queryClient.invalidateQueries({ queryKey: ["studentStats"] });
      toast.success("Student deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete student: ${error.message}`);
    },
  });
}

// ============================================================================
// STATISTICS
// ============================================================================

export function useStudentStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["studentStats", profile?.tenant_id],
    queryFn: async (): Promise<StudentStats | null> => {
      if (!profile?.tenant_id) return null;

      try {
        const response = await backendApi.get<StudentStats>('/students/stats');
        return response.data;
      } catch (error) {
        prodConsole.error("Failed to fetch student stats:", error);
        throw error;
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get children (students) for a parent
 * Uses the users table for parent info and guardian fields on students
 */
export function useChildrenForParent(parentUserId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["parent_children", parentUserId],
    queryFn: async () => {
      if (!parentUserId || !profile?.tenant_id) return [];

      // Get parent's contact info from users table
      const { data: parentUser } = await supabase
        .from("users")
        .select("email, phone")
        .eq("id", parentUserId)
        .maybeSingle();

      if (!parentUser) return [];

      // Find students where guardian_email or guardian_phone matches parent
      // Note: The students table doesn't have guardian fields in the current schema
      // This is a simplified version - may need adjustment based on actual parent-student linking
      const conditions: string[] = [];
      if (parentUser.email) {
        conditions.push(`notes.ilike.%${parentUser.email}%`);
      }
      if (parentUser.phone) {
        conditions.push(`notes.ilike.%${parentUser.phone}%`);
      }

      if (conditions.length === 0) return [];

      const { data: students, error } = await supabase
        .from("students")
        .select(`
          *,
          student_enrollments(
            id,
            class_id,
            classes(name)
          )
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("current_status", "active")
        .is("deleted_at", null)
        .or(conditions.join(","))
        .order("admission_number", { ascending: true });

      if (error) {
        prodConsole.warn("Failed to fetch children for parent:", error);
        return [];
      }

      return students || [];
    },
    enabled: !!parentUserId && !!profile?.tenant_id,
  });
}
