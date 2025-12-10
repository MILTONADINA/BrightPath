import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import type { StaffMember, StaffDepartment } from "@/types/common";

type Staff = Database["public"]["Tables"]["staff"]["Row"];
type StaffInsert = Database["public"]["Tables"]["staff"]["Insert"];

export function useStaff() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff", profile?.tenant_id, profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("staff")
        .select(
          `
          *,
          profiles!inner(
            full_name,
            email,
            phone,
            school_id
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("profiles.school_id", profile.school_id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Fetch departments and timetable counts for each staff member
      const staffWithDetails = await Promise.all(
        (data || []).map(async (staffMember) => {
          // Get departments
          const { data: depts } = await supabase
            .from("staff_departments")
            .select(
              `
              department_id,
              is_primary,
              departments!inner(
                name,
                code
              )
            `
            )
            .eq("staff_id", staffMember.id)
            .eq("tenant_id", profile.tenant_id);

          const departments =
            depts?.map((d) => ({
              department_id: d.department_id,
              department_name: (d.departments as { name?: string })?.name || "",
              department_code: (d.departments as { code?: string })?.code || "",
              is_primary: d.is_primary || false,
            })) || [];

          // Get timetable count
          const { count } = await supabase
            .from("timetable_slots")
            .select("id", { count: "exact", head: true })
            .eq("teacher_id", staffMember.profile_id)
            .eq("tenant_id", profile.tenant_id);

          return {
            ...staffMember,
            departments,
            _count: {
              timetable_slots: count || 0,
            },
          };
        })
      );

      return staffWithDetails as StaffMember[];
    },
    enabled: !!profile?.school_id && !!profile?.tenant_id,
  });
}

export function useStaffMember(staffId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff", staffId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("staff")
        .select(
          `
          *,
          profiles(
            full_name,
            email,
            phone
          )
        `
        )
        .eq("id", staffId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Staff member not found");
      return data;
    },
    enabled: !!staffId && !!profile?.tenant_id,
  });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      full_name: string;
      email: string;
      phone: string;
      department_id: string | null;
      hire_date: string;
    }) => {
      // Check quota before creating staff
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User not authenticated");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "staff");

      const { checkQuotaAvailable, incrementUsage } = await import(
        "@/lib/entitlements/quotaService"
      );
      const quotaCheck = await checkQuotaAvailable(
        profile.tenant_id,
        "max_staff",
        1
      );

      if (!quotaCheck.allowed) {
        throw new Error(
          quotaCheck.reason || "Staff limit reached. Please upgrade your plan."
        );
      }

      const { data: result, error } = await supabase
        .rpc("create_staff_with_profile", {
          p_full_name: data.full_name,
          p_email: data.email,
          p_phone: data.phone,
          p_department_id: data.department_id,
          p_hire_date: data.hire_date,
        })
        .single();

      if (error) {
        // Log to database for debugging (use only columns that exist: error_type, message, stack_trace, metadata)
        await supabase
          .from("error_logs")
          .insert({
            tenant_id: profile?.tenant_id || null,
            user_id: profile?.id || null,
            error_type: "staff_creation_failed",
            message: error.message,
            stack_trace: error.stack || null,
            metadata: {
              severity: "high",
              function: "create_staff_with_profile",
              data: { full_name: data.full_name, email: data.email },
            },
          })
          .then(({ error: logError }) => {
            if (logError) prodConsole.error("Failed to log error:", logError);
          });

        // Provide user-friendly error messages for common issues
        if (error.message?.includes("foreign key constraint")) {
          if (error.message?.includes("department_id")) {
            throw new Error(
              "Invalid department selected. Please choose a valid department or leave it blank."
            );
          }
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
          throw new Error(
            "A staff member with this email or employee number already exists."
          );
        }
        throw error;
      }
      if (!result) throw new Error("Failed to create staff member");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_staff",
        entity_type: "staff",
        entity_id: result.id || result.staff_id,
        description: `Staff member created: ${data.full_name} (${data.email})`,
        metadata: {
          email: data.email,
          department_id: data.department_id,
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
      // Increment usage counter after successful creation
      if (profile?.tenant_id) {
        import("@/lib/entitlements/quotaService").then(({ incrementUsage }) => {
          incrementUsage(profile.tenant_id!, "max_staff", 1).catch(
            async (error) => {
              const { prodConsole } = await import("@/lib/production-logger");
              prodConsole.error("Failed to increment staff usage:", error);
            }
          );
        });
      }
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff member created successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create staff");
    },
  });
}

export function useUpdateStaff() {
  const queryClient = useQueryClient();
  const { profile: authProfile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      profile,
      staff,
    }: {
      id: string;
      profile?: Partial<{ full_name: string; email: string; phone: string }>;
      staff?: Partial<Staff>;
    }) => {
      if (!authProfile?.id || !authProfile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(authProfile.id, "update", "staff", id);

      // Get old values for audit log
      const { data: oldStaff } = await supabase
        .from("staff")
        .select("employee_number")
        .eq("id", id)
        .eq("tenant_id", authProfile.tenant_id)
        .maybeSingle();

      const { data: staffData, error: staffQueryError } = await supabase
        .from("staff")
        .select("profile_id")
        .eq("id", id)
        .maybeSingle();

      if (staffQueryError) throw staffQueryError;
      if (!staffData) throw new Error("Staff member not found");

      if (profile) {
        const { error: profileError } = await supabase
          .from("profiles")
          .update(profile)
          .eq("id", staffData.profile_id);

        if (profileError) throw profileError;
      }

      if (staff) {
        const { error: staffError } = await supabase
          .from("staff")
          .update(staff)
          .eq("id", id);

        if (staffError) throw staffError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update: ${error.message}`);
    },
  });
}

export function useDeleteStaff() {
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
      await requirePermission(profile.id, "delete", "staff", id);

      // Get staff data before deletion for audit
      const { data: staffData } = await supabase
        .from("staff")
        .select("employee_number, profile_id")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: staffProfile } = staffData?.profile_id
        ? await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", staffData.profile_id)
            .maybeSingle()
        : { data: null };

      const { error } = await supabase
        .from("staff")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_staff",
        entity_type: "staff",
        entity_id: id,
        description: `Staff member deleted: ${
          staffProfile?.full_name || "Unknown"
        } (${staffData?.employee_number || "Unknown"})`,
        metadata: {
          employee_number: staffData?.employee_number,
          full_name: staffProfile?.full_name,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });
}

export function useStaffStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff_stats", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Get all staff for this school
      const { data: staff, error } = await supabase
        .from("staff")
        .select(
          `
          id,
          profiles!inner(id, school_id)
        `
        )
        .eq("profiles.school_id", profile.school_id);

      if (error) throw error;

      const totalStaff = staff.length;

      // Get role distribution from user_roles
      const staffIds = staff.map((s) => s.profiles!.id);

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .in("user_id", staffIds);

      const teachers = roles?.filter((r) => r.role === "teacher").length || 0;
      const admin =
        roles?.filter((r) => r.role === "admin" || r.role === "principal")
          .length || 0;
      const support = totalStaff - teachers - admin;

      return { totalStaff, teachers, admin, support };
    },
    enabled: !!profile?.school_id,
  });
}

export function useDepartments() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["departments", profile?.school_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !profile?.school_id) return [];

      const { data, error } = await supabase
        .from("departments")
        .select(
          "id, tenant_id, school_id, name, code, description, head_id, is_active, created_at, updated_at"
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("school_id", profile.school_id)
        .order("name");

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id && !!profile?.school_id,
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      code: string;
      description?: string;
      type?: string;
      tags?: string[];
      head_id?: string;
    }) => {
      if (!profile?.school_id || !profile?.tenant_id || !profile?.id) {
        throw new Error("School ID and Tenant ID required");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "departments");

      const { data: department, error } = await supabase
        .from("departments")
        .insert({
          name: data.name.trim(),
          code: data.code.trim().toUpperCase(),
          description: data.description?.trim() || null,
          school_id: profile.school_id,
          tenant_id: profile.tenant_id,
          head_id: data.head_id || null,
        })
        .select()
        .single();

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_department",
        entity_type: "department",
        entity_id: department.id,
        description: `Department created: ${data.name} (${data.code})`,
        metadata: {
          name: data.name,
          code: data.code,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return department;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      toast.success("Department created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create department: ${error.message}`);
    },
  });
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<{
        name: string;
        code: string;
        description?: string;
        head_id?: string | null;
      }>;
    }) => {
      if (!profile?.school_id || !profile?.id) {
        throw new Error("School ID required");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "departments", id);

      // Get old values for audit log
      const { data: oldDepartment } = await supabase
        .from("departments")
        .select("name, code")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: department, error } = await supabase
        .from("departments")
        .update({
          ...data,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("school_id", profile.school_id)
        .select()
        .single();

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_department",
        entity_type: "department",
        entity_id: id,
        description: `Department updated: ${oldDepartment?.name || "Unknown"}`,
        old_values: oldDepartment
          ? { name: oldDepartment.name, code: oldDepartment.code }
          : undefined,
        new_values: { name: department.name, code: department.code },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return department;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      toast.success("Department updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update department: ${error.message}`);
    },
  });
}

export function useDeleteDepartment() {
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
      await requirePermission(profile.id, "delete", "departments", id);

      // Get department data before deletion for audit
      const { data: department } = await supabase
        .from("departments")
        .select("name, code")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("departments")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_department",
        entity_type: "department",
        entity_id: id,
        description: `Department deleted: ${department?.name || "Unknown"} (${
          department?.code || "Unknown"
        })`,
        metadata: {
          name: department?.name,
          code: department?.code,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      toast.success("Department deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete department: ${error.message}`);
    },
  });
}

export function useTeacherAssignments() {
  return useQuery({
    queryKey: ["teacher_assignments"],
    queryFn: async () => [],
  });
}

export function useCreateTeacherAssignment() {
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => data,
  });
}

export function useDeleteTeacherAssignment() {
  return useMutation({
    mutationFn: async (id: string) => id,
  });
}
