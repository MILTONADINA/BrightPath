import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as enrollmentsApi from "@/lib/api/enrollments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// Re-export types from API layer
export type { Enrollment } from "@/lib/api/enrollments";

// Import types for local use
type Enrollment = enrollmentsApi.Enrollment;
type EnrollmentInsert = Omit<Enrollment, 'id' | 'created_at' | 'updated_at'>;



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
      const data = await enrollmentsApi.fetchStudentEnrollmentsWithDetails(studentId, profile.tenant_id);
      return data as unknown as EnrollmentWithDetails[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Get all enrollments for a class section
 */
export function useClassEnrollments(classId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollments", "class", classId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const data = await enrollmentsApi.fetchClassEnrollmentsWithDetails(classId, profile.tenant_id, 'enrolled');
      return data as unknown as EnrollmentWithDetails[];
    },
    enabled: !!classId && !!profile?.tenant_id,
  });
}

/**
 * Get enrollment statistics for a class section
 */
export function useClassEnrollmentStats(classId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["enrollment_stats", classId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { enrolled: 0, capacity: 0, available: 0, percentFull: 0 };
      return enrollmentsApi.fetchClassEnrollmentStats(classId, profile.tenant_id);
    },
    enabled: !!classId && !!profile?.tenant_id,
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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "enrollments");

      // Check if student is already enrolled
      const existing = await enrollmentsApi.checkExistingEnrollment(
        data.student_id,
        data.class_section_id,
        data.academic_year_id,
        'active'
      );

      if (existing) {
        throw new Error("Student is already enrolled in this class for this academic year");
      }

      // Check class capacity
      const capacity = await enrollmentsApi.getClassCapacity(data.class_section_id, profile.tenant_id);
      if (capacity) {
        const count = await enrollmentsApi.getActiveEnrollmentCount(data.class_section_id, profile.tenant_id);
        if (count >= capacity) {
          throw new Error("Class is at full capacity");
        }
      }

      // Create enrollment
      const result = await enrollmentsApi.createEnrollmentWithTenant(
        {
          student_id: data.student_id,
          class_section_id: data.class_section_id,
          grade_level_id: data.grade_level_id ?? '',
          academic_year_id: data.academic_year_id,
          term_id: data.term_id,
          enrollment_date: data.enrollment_date,
        },
        profile.tenant_id
      );

      if (!result) {
        throw new Error('Failed to create enrollment. You may not have permission to enroll students in this class.');
      }

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_enrollment",
        entity_type: "enrollment",
        entity_id: result.id,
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
      const oldEnrollment = await enrollmentsApi.getEnrollmentById(id, profile.tenant_id);

      const result = await enrollmentsApi.updateEnrollmentById(id, profile.tenant_id, data);

      if (!result) throw new Error("Enrollment not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_enrollment",
        entity_type: "enrollment",
        entity_id: id,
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
      newClassId,
    }: {
      enrollmentId: string;
      newClassId: string;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "enrollments", enrollmentId);

      // Get old enrollment for audit
      const oldEnrollment = await enrollmentsApi.getEnrollmentById(enrollmentId, profile.tenant_id);

      if (!oldEnrollment) throw new Error("Original enrollment not found");

      // Complete old enrollment
      await enrollmentsApi.completeEnrollment(enrollmentId, profile.tenant_id);

      // Create new enrollment
      const newEnrollment = await enrollmentsApi.createTransferEnrollment(
        oldEnrollment.student_id,
        newClassId,
        oldEnrollment.grade_level_id,
        oldEnrollment.academic_year_id,
        profile.tenant_id
      );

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
      const user = await authApi.getCurrentUser();
      if (!user) throw new Error("Not authenticated");

      const profile = await authApi.fetchUserProfile(user.id);
      if (!profile?.tenant_id) throw new Error("User profile is not fully loaded");

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(user.id, "update", "enrollments", enrollmentId);

      // Get enrollment data for audit
      const enrollment = await enrollmentsApi.getEnrollmentById(enrollmentId, profile.tenant_id);

      await enrollmentsApi.updateEnrollmentById(enrollmentId, profile.tenant_id, { status: 'withdrawn' });

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "withdraw_enrollment",
        entity_type: "enrollment",
        entity_id: enrollmentId,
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
      const enrollment = await enrollmentsApi.getEnrollmentById(id, profile.tenant_id);

      await enrollmentsApi.deleteEnrollmentById(id, profile.tenant_id);

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_enrollment",
        entity_type: "enrollment",
        entity_id: id,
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
      gradeLevelId,
      academicYearId,
    }: {
      studentIds: string[];
      classSectionId: string;
      gradeLevelId: string;
      academicYearId: string;
    }) => {
      const user = await authApi.getCurrentUser();
      if (!user) throw new Error("Not authenticated");

      const profile = await authApi.fetchUserProfile(user.id);
      if (!profile) throw new Error("Profile not found");
      if (!profile.tenant_id) throw new Error("Tenant ID not found");

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(user.id, "create", "enrollments");

      const data = await enrollmentsApi.bulkEnrollStudents(
        studentIds,
        classSectionId,
        gradeLevelId,
        academicYearId,
        profile.tenant_id
      );

      // Log audit event
      if (data && data.length > 0) {
        const { logAuditEvent } = await import("@/lib/audit/auditLogger");
        await logAuditEvent({
          action: "bulk_enroll_students",
          entity_type: "enrollment",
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
      toast.success(`${data?.length || 0} students enrolled successfully`);
    },
    onError: (error) => {
      toast.error(`Failed to enroll students: ${error.message}`);
    },
  });
}
