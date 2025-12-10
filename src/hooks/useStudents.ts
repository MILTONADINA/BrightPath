import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

type Student = Database["public"]["Tables"]["students"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export interface StudentWithProfile extends Student {
  profiles: Profile;
  enrollments?: Array<{
    id: string;
    class_sections: {
      name: string;
    } | null;
  }>;
}

export interface StudentFormData {
  full_name: string;
  email: string;
  phone: string | null;
  date_of_birth: string | null;
  gender: "male" | "female" | "other" | null;
  admission_number: string;
  admission_date: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  medical_info: string | null;
}

// ============================================================================
// STUDENTS QUERIES
// ============================================================================

export function useStudents(searchQuery?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["students", profile?.tenant_id, profile?.school_id, searchQuery],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return [];

      // Build the query with joins and limit
      let query = supabase
        .from("students")
        .select(
          `
          id,
          profile_id,
          admission_number,
          admission_date,
          status,
          guardian_name,
          guardian_phone,
          guardian_email,
          guardian_relationship,
          medical_info,
          created_at,
          updated_at,
          profiles!inner(
            id,
            full_name,
            email,
            phone,
            date_of_birth,
            gender,
            school_id
          ),
          enrollments(
            id,
            class_sections(name)
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("profiles.school_id", profile.school_id)
        .order("admission_number", { ascending: true })
        .limit(1000);

      // Add search filter if provided (sanitize to prevent injection)
      if (searchQuery && searchQuery.trim()) {
        // Use existing sanitization utility
        const { sanitizeSearchQuery } = await import(
          "@/lib/input-sanitization"
        );
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.or(
          `admission_number.ilike.%${sanitizedQuery}%,profiles.full_name.ilike.%${sanitizedQuery}%,guardian_name.ilike.%${sanitizedQuery}%`
        );
      }

      const { data, error } = await query;

      if (error) {
        prodConsole.error("Error fetching students:", error);
        throw error;
      }

      return data as StudentWithProfile[];
    },
    enabled: !!profile?.school_id,
  });
}

export function useStudent(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("students")
        .select(
          `
          *,
          profiles(
            id,
            full_name,
            email,
            phone,
            date_of_birth,
            gender,
            address
          ),
          enrollments(
            id,
            status,
            enrollment_date,
            class_sections(
              id,
              name,
              programs(name, level)
            ),
            academic_years(name, is_current)
          )
        `
        )
        .eq("id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Student not found");
      return data;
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
    mutationFn: async (studentData: StudentFormData) => {
      // Check quota before creating student
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User not authenticated");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "students");

      const { checkQuotaAvailable, incrementUsage } = await import(
        "@/lib/entitlements/quotaService"
      );
      const quotaCheck = await checkQuotaAvailable(
        profile.tenant_id,
        "max_students",
        1
      );

      if (!quotaCheck.allowed) {
        throw new Error(
          quotaCheck.reason ||
            "Student limit reached. Please upgrade your plan."
        );
      }

      // Use RPC function to create student with profile atomically
      const { data, error } = await supabase.rpc(
        "create_student_with_profile",
        {
          p_full_name: studentData.full_name,
          p_email: studentData.email,
          p_phone: studentData.phone,
          p_date_of_birth: studentData.date_of_birth,
          p_gender: studentData.gender,
          p_admission_number: studentData.admission_number,
          p_admission_date: studentData.admission_date,
          p_guardian_name: studentData.guardian_name,
          p_guardian_phone: studentData.guardian_phone,
          p_guardian_email: studentData.guardian_email,
          p_guardian_relationship: studentData.guardian_relationship,
          p_medical_info: studentData.medical_info,
        }
      );

      if (error) {
        prodConsole.error("Student creation error:", error);

        // Log to database for debugging (use only columns that exist: error_type, message, stack_trace, metadata)
        await supabase
          .from("error_logs")
          .insert({
            tenant_id: profile?.tenant_id || null,
            user_id: profile?.id || null,
            error_type: "student_creation_failed",
            message: error.message,
            stack_trace: error.stack || null,
            metadata: {
              severity: "high",
              function: "create_student_with_profile",
              data: {
                full_name: studentData.full_name,
                email: studentData.email,
                admission_number: studentData.admission_number,
              },
            },
          })
          .then(({ error: logError }) => {
            if (logError) prodConsole.error("Failed to log error:", logError);
          });

        // Provide user-friendly error messages
        if (error.message?.includes("foreign key constraint")) {
          if (
            error.message?.includes("school_id") ||
            error.message?.includes("tenant_id")
          ) {
            throw new Error(
              "Your account setup is incomplete. Please contact support."
            );
          }
          throw new Error(
            "Data validation error. Please check all fields and try again."
          );
        }
        if (
          error.message?.includes("duplicate key") ||
          error.message?.includes("already exists")
        ) {
          if (error.message?.includes("admission_number")) {
            throw new Error(
              "A student with this admission number already exists."
            );
          }
          throw new Error(
            "A student with this email or admission number already exists."
          );
        }
        if (error.message?.includes("User profile not found")) {
          throw new Error(
            "Your account is not properly set up. Please log out and log back in, or contact support."
          );
        }

        throw new Error(`Failed to create student: ${error.message}`);
      }

      // Log audit event
      if (data) {
        const { logAuditEvent } = await import("@/lib/audit/auditLogger");
        await logAuditEvent({
          action: "create_student",
          entity_type: "student",
          entity_id: data.id || data.student_id,
          description: `Student created: ${studentData.full_name} (${studentData.admission_number})`,
          metadata: {
            admission_number: studentData.admission_number,
            email: studentData.email,
          },
          user_id: profile.id,
          tenant_id: profile.tenant_id,
        }).catch((err) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      }

      return data;
    },
    onSuccess: () => {
      // Increment usage counter after successful creation
      if (profile?.tenant_id) {
        import("@/lib/entitlements/quotaService").then(({ incrementUsage }) => {
          incrementUsage(profile.tenant_id!, "max_students", 1).catch((err) => {
            prodConsole.error("Failed to increment student usage:", err);
          });
        });
      }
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
      profileId,
      data,
    }: {
      studentId: string;
      profileId: string;
      data: StudentFormData;
    }) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "students", studentId);

      // Get old values for audit log
      const { data: oldStudent } = await supabase
        .from("students")
        .select("admission_number")
        .eq("id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      // Update profile
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: data.full_name,
          email: data.email,
          phone: data.phone,
          date_of_birth: data.date_of_birth,
          gender: data.gender,
        })
        .eq("id", profileId);

      if (profileError) throw profileError;

      // Update student
      const { error: studentError } = await supabase
        .from("students")
        .update({
          admission_number: data.admission_number,
          admission_date: data.admission_date,
          guardian_name: data.guardian_name,
          guardian_phone: data.guardian_phone,
          guardian_email: data.guardian_email,
          guardian_relationship: data.guardian_relationship,
          medical_info: data.medical_info,
        })
        .eq("id", studentId);

      if (studentError) throw studentError;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_student",
        entity_type: "student",
        entity_id: studentId,
        description: `Student updated: ${data.full_name} (${
          oldStudent?.admission_number || "Unknown"
        })`,
        metadata: {
          admission_number: oldStudent?.admission_number,
          email: data.email,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["student"] });
      toast.success("Student updated successfully");
    },
    onError: (error) => {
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
    }) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "students", studentId);

      // Get old values for audit log
      const { data: oldStudent } = await supabase
        .from("students")
        .select("status, admission_number")
        .eq("id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("students")
        .update({ status })
        .eq("id", studentId);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_student_status",
        entity_type: "student",
        entity_id: studentId,
        description: `Student status changed: ${
          oldStudent?.admission_number || "Unknown"
        } from ${oldStudent?.status} to ${status}`,
        old_values: { status: oldStudent?.status },
        new_values: { status },
        metadata: {
          admission_number: oldStudent?.admission_number,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success("Student status updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update student status: ${error.message}`);
    },
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      studentId,
      profileId,
    }: {
      studentId: string;
      profileId: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "students", studentId);

      // Get student data before deletion for audit
      const { data: student } = await supabase
        .from("students")
        .select("admission_number")
        .eq("id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      // Delete student (will cascade to related records)
      const { error: studentError } = await supabase
        .from("students")
        .delete()
        .eq("id", studentId);

      if (studentError) throw studentError;

      // Delete profile
      const { error: profileError } = await supabase
        .from("profiles")
        .delete()
        .eq("id", profileId);

      if (profileError) throw profileError;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_student",
        entity_type: "student",
        entity_id: studentId,
        description: `Student deleted: ${
          student?.admission_number || "Unknown"
        }`,
        metadata: {
          admission_number: student?.admission_number,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success("Student deleted successfully");
    },
    onError: (error) => {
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
    queryKey: ["student_stats", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Get total count
      const { count: totalCount, error: totalError } = await supabase
        .from("students")
        .select("id, profiles!inner(id)", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id);

      if (totalError) throw totalError;

      // Get active count
      const { count: activeCount, error: activeError } = await supabase
        .from("students")
        .select("id, profiles!inner(id)", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id)
        .eq("status", "active");

      if (activeError) throw activeError;

      // Get suspended count
      const { count: suspendedCount, error: suspendedError } = await supabase
        .from("students")
        .select("id, profiles!inner(id)", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id)
        .eq("status", "suspended");

      if (suspendedError) throw suspendedError;

      // Get new students this term (last 3 months)
      const threeMonthsAgo = new Date();
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

      const { count: newCount, error: newError } = await supabase
        .from("students")
        .select("id, profiles!inner(id)", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id)
        .gte("admission_date", threeMonthsAgo.toISOString());

      if (newError) throw newError;

      return {
        total: totalCount || 0,
        active: activeCount || 0,
        suspended: suspendedCount || 0,
        newThisTerm: newCount || 0,
      };
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get children (students) for a parent
 * Uses explicit parent_student_links table for reliable relationship management
 */
export function useChildrenForParent(parentProfileId: string) {
  return useQuery({
    queryKey: ["parent_children", parentProfileId],
    queryFn: async () => {
      if (!parentProfileId) return [];

      // Get parent's tenant_id
      const { data: parentProfile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", parentProfileId)
        .maybeSingle();

      if (!parentProfile?.tenant_id) return [];

      // Find students via explicit parent_student_links table
      const { data: links, error: linksError } = await supabase
        .from("parent_student_links")
        .select(
          `
          student_id,
          relationship,
          is_primary,
          can_view_grades,
          can_view_attendance,
          can_view_fees,
          can_make_payments,
          students!inner(
            id,
            admission_number,
            status,
            guardian_name,
            guardian_phone,
            guardian_email,
            profiles!inner(
              id,
              full_name,
              email,
              phone,
              date_of_birth,
              gender
            ),
            enrollments(
              id,
              class_section_id,
              class_sections(
                name
              )
            )
          )
        `
        )
        .eq("parent_id", parentProfileId)
        .eq("tenant_id", parentProfile.tenant_id)
        .order("is_primary", { ascending: false });

      if (linksError) {
        // Fallback to legacy email/phone matching if links table doesn't exist yet
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn(
          "parent_student_links table may not exist, falling back to legacy matching:",
          linksError
        );

        // Legacy fallback
        const { data: parentProfileFull } = await supabase
          .from("profiles")
          .select("email, phone")
          .eq("id", parentProfileId)
          .maybeSingle();

        if (!parentProfileFull) return [];

        const { data: students, error } = await supabase
          .from("students")
          .select(
            `
            id,
            admission_number,
            status,
            guardian_name,
            guardian_phone,
            guardian_email,
            profiles!inner(
              id,
              full_name,
              email,
              phone,
              date_of_birth,
              gender
            ),
            enrollments(
              id,
              class_section_id,
              class_sections(
                name
              )
            )
          `
          )
          .or(
            `guardian_email.eq.${parentProfileFull.email},guardian_phone.eq.${parentProfileFull.phone}`
          )
          .eq("status", "active")
          .eq("tenant_id", parentProfile.tenant_id)
          .order("admission_number", { ascending: true });

        if (error) throw error;
        return students || [];
      }

      // Transform links to student format
      return (links || []).map((link) => ({
        ...link.students,
        relationship: link.relationship,
        is_primary: link.is_primary,
        permissions: {
          can_view_grades: link.can_view_grades,
          can_view_attendance: link.can_view_attendance,
          can_view_fees: link.can_view_fees,
          can_make_payments: link.can_make_payments,
        },
      }));
    },
    enabled: !!parentProfileId,
  });
}
