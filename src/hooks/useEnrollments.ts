import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Enrollment = Database["public"]["Tables"]["enrollments"]["Row"];
type EnrollmentInsert = Database["public"]["Tables"]["enrollments"]["Insert"];

export interface EnrollmentWithDetails extends Enrollment {
  class_sections: {
    id: string;
    name: string;
    programs: {
      name: string;
      level: string;
    } | null;
  } | null;
  academic_years: {
    name: string;
    is_current: boolean;
  } | null;
  students: {
    admission_number: string;
    profiles: {
      full_name: string;
    } | null;
  } | null;
}

// ============================================================================
// ENROLLMENTS QUERIES
// ============================================================================

/**
 * Get all enrollments for a student
 */
export function useStudentEnrollments(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollments", "student", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("enrollments")
        .select(`
          *,
          class_sections(
            id,
            name,
            programs(name, level)
          ),
          academic_years(name, is_current)
        `)
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .order("enrollment_date", { ascending: false });

      if (error) throw error;
      return data as EnrollmentWithDetails[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Get all enrollments for a class section
 */
export function useClassEnrollments(classSectionId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollments", "class", classSectionId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("enrollments")
        .select(`
          *,
          students(
            admission_number,
            profiles(full_name)
          ),
          academic_years(name, is_current)
        `)
        .eq("class_section_id", classSectionId)
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active")
        .order("enrollment_date", { ascending: true });

      if (error) throw error;
      return data as EnrollmentWithDetails[];
    },
    enabled: !!classSectionId && !!profile?.tenant_id,
  });
}

/**
 * Get enrollment statistics for a class section
 */
export function useClassEnrollmentStats(classSectionId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollment_stats", classSectionId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { enrolled: 0, capacity: 0, available: 0, percentFull: 0 };

      // Get class capacity
      const { data: classData, error: classError } = await supabase
        .from("class_sections")
        .select("capacity")
        .eq("id", classSectionId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (classError) throw classError;

      // Count active enrollments
      const { count, error: countError } = await supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("class_section_id", classSectionId)
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      if (countError) throw countError;

      const enrolled = count || 0;
      const capacity = classData?.capacity || 0;
      const available = capacity - enrolled;
      const percentFull = capacity > 0 ? (enrolled / capacity) * 100 : 0;

      return {
        enrolled,
        capacity,
        available,
        percentFull,
      };
    },
    enabled: !!classSectionId && !!profile?.tenant_id,
  });
}

// ============================================================================
// ENROLLMENT MUTATIONS
// ============================================================================

/**
 * Enroll a student in a class section
 */
export function useCreateEnrollment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<EnrollmentInsert, "tenant_id">) => {
      // Get tenant_id from authenticated user
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "enrollments");

      // Check if student is already enrolled in this class for this academic year
      const { data: existing, error: checkError } = await supabase
        .from("enrollments")
        .select("id")
        .eq("student_id", data.student_id)
        .eq("class_section_id", data.class_section_id)
        .eq("academic_year_id", data.academic_year_id)
        .eq("status", "active")
        .maybeSingle();

      if (checkError) throw checkError;

      if (existing) {
        throw new Error("Student is already enrolled in this class for this academic year");
      }

      // Check class capacity
      const { data: stats } = await supabase
        .from("class_sections")
        .select("capacity")
        .eq("id", data.class_section_id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (stats?.capacity) {
        const { count } = await supabase
          .from("enrollments")
          .select("id", { count: "exact", head: true })
          .eq("class_section_id", data.class_section_id)
          .eq("tenant_id", profile.tenant_id)
          .eq("status", "active");

        if (count && count >= stats.capacity) {
          throw new Error("Class is at full capacity");
        }
      }

      // Create enrollment - ensure tenant_id is included
      const { data: result, error } = await supabase
        .from("enrollments")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) {
        throw new Error('Failed to create enrollment. You may not have permission to enroll students in this class.');
      }

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_enrollment",
        entity_type: "enrollment",
        entity_id: result.id,
        description: `Student enrolled in class ${data.class_section_id}`,
        metadata: {
          student_id: data.student_id,
          class_section_id: data.class_section_id,
          academic_year_id: data.academic_year_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Student enrolled successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to enroll student: ${error.message}`);
    },
  });
}

/**
 * Update enrollment status
 */
export function useUpdateEnrollment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Enrollment>;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "enrollments", id);

      // Get old values for audit log
      const { data: oldEnrollment } = await supabase
        .from("enrollments")
        .select("status, student_id, class_section_id")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: result, error } = await supabase
        .from("enrollments")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Enrollment not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_enrollment",
        entity_type: "enrollment",
        entity_id: id,
        description: `Enrollment updated for student ${oldEnrollment?.student_id}`,
        old_values: oldEnrollment ? { status: oldEnrollment.status } : undefined,
        new_values: { status: result.status },
        metadata: {
          student_id: oldEnrollment?.student_id,
          class_section_id: oldEnrollment?.class_section_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Enrollment updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update enrollment: ${error.message}`);
    },
  });
}

/**
 * Transfer student to another class
 */
export function useTransferStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      enrollmentId,
      newClassSectionId,
    }: {
      enrollmentId: string;
      newClassSectionId: string;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "enrollments", enrollmentId);

      // Get old enrollment for audit
      const { data: oldEnrollment, error: fetchError } = await supabase
        .from("enrollments")
        .select("student_id, class_section_id, academic_year_id")
        .eq("id", enrollmentId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!oldEnrollment) throw new Error("Original enrollment not found");

      // Complete old enrollment
      const { error: completeError } = await supabase
        .from("enrollments")
        .update({ status: "completed" })
        .eq("id", enrollmentId)
        .eq("tenant_id", profile.tenant_id);

      if (completeError) throw completeError;

      // Create new enrollment
      const { data: newEnrollment, error: createError } = await supabase
        .from("enrollments")
        .insert({
          student_id: oldEnrollment.student_id,
          class_section_id: newClassSectionId,
          academic_year_id: oldEnrollment.academic_year_id,
          enrollment_date: new Date().toISOString().split("T")[0],
          status: "active",
          tenant_id: profile.tenant_id,
        })
        .select()
        .maybeSingle();

      if (createError) throw createError;
      if (!newEnrollment) {
        throw new Error('Failed to create new enrollment. You may not have permission to enroll students in this class.');
      }
      return newEnrollment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Student transferred successfully");
    },
    onError: (error) => {
      toast.error(`Failed to transfer student: ${error.message}`);
    },
  });
}

/**
 * Withdraw student from class
 */
export function useWithdrawEnrollment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (enrollmentId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) throw new Error("User profile is not fully loaded");

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(user.id, "update", "enrollments", enrollmentId);

      // Get enrollment data for audit
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("student_id, class_section_id, status")
        .eq("id", enrollmentId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("enrollments")
        .update({ status: "withdrawn" })
        .eq("id", enrollmentId)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "withdraw_enrollment",
        entity_type: "enrollment",
        entity_id: enrollmentId,
        description: `Student withdrawn from class ${enrollment?.class_section_id}`,
        old_values: enrollment ? { status: enrollment.status } : undefined,
        new_values: { status: "withdrawn" },
        metadata: {
          student_id: enrollment?.student_id,
          class_section_id: enrollment?.class_section_id,
        },
        user_id: user.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Student withdrawn from class");
    },
    onError: (error) => {
      toast.error(`Failed to withdraw student: ${error.message}`);
    },
  });
}

/**
 * Delete enrollment
 */
export function useDeleteEnrollment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "delete", "enrollments", id);

      // Get enrollment data before deletion for audit
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("student_id, class_section_id")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("enrollments")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_enrollment",
        entity_type: "enrollment",
        entity_id: id,
        description: `Enrollment deleted for student ${enrollment?.student_id} from class ${enrollment?.class_section_id}`,
        metadata: {
          student_id: enrollment?.student_id,
          class_section_id: enrollment?.class_section_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Enrollment deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete enrollment: ${error.message}`);
    },
  });
}

/**
 * Bulk enroll students
 */
export function useBulkEnroll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      studentIds,
      classSectionId,
      academicYearId,
    }: {
      studentIds: string[];
      classSectionId: string;
      academicYearId: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(user.id, "create", "enrollments");

      const enrollments = studentIds.map((studentId) => ({
        student_id: studentId,
        class_section_id: classSectionId,
        academic_year_id: academicYearId,
        enrollment_date: new Date().toISOString().split("T")[0],
        status: "active" as const,
        tenant_id: profile.tenant_id,
      }));

      const { data, error } = await supabase
        .from("enrollments")
        .insert(enrollments)
        .select();

      if (error) throw error;

      // Log audit event
      if (data && data.length > 0) {
        const { logAuditEvent } = await import("@/lib/audit/auditLogger");
        await logAuditEvent({
          action: "bulk_enroll_students",
          entity_type: "enrollment",
          description: `Bulk enrolled ${data.length} student(s) in class ${classSectionId}`,
          metadata: {
            enrollment_count: data.length,
            class_section_id: classSectionId,
            academic_year_id: academicYearId,
            student_ids: studentIds,
          },
          user_id: user.id,
          tenant_id: profile.tenant_id,
        }).catch((err) => {
          import("@/lib/production-logger").then(({ prodConsole }) => {
            prodConsole.error("Failed to log audit event:", err);
          });
        });
      }

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success(`${data.length} students enrolled successfully`);
    },
    onError: (error) => {
      toast.error(`Failed to enroll students: ${error.message}`);
    },
  });
}
