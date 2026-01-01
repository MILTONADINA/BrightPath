import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { api } from "@/lib/api";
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

          // Get timetable entry count (using staff.id, not profile_id)
          const { count } = await supabase
            .from("timetable_entries")
            .select("id", { count: "exact", head: true })
            .eq("teacher_id", staffMember.id);

          return {
            ...staffMember,
            departments,
            _count: {
              timetable_entries: count || 0,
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
      designation?: string;
    }) => {
      // Check quota before creation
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

      const { data: result } = await api.post("/staff", {
        fullName: data.full_name,
        email: data.email,
        phone: data.phone,
        departmentId: data.department_id,
        hireDate: data.hire_date,
      });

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
        description: `Staff member deleted: ${staffProfile?.full_name || "Unknown"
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
        description: `Department deleted: ${department?.name || "Unknown"} (${department?.code || "Unknown"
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

/**
 * Teacher Class Assignments
 * Queries staff_class_assignments table for class teacher, subject teacher, assistant roles
 */
export interface TeacherAssignment {
  id: string;
  tenant_id: string;
  staff_id: string;
  class_id: string;
  subject_id: string | null;
  role: "class_teacher" | "subject_teacher" | "assistant";
  is_active: boolean;
  start_date: string;
  end_date: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  staff?: {
    id: string;
    profiles?: { full_name: string | null };
  };
  classes?: {
    id: string;
    name: string | null;
  };
  subjects?: {
    id: string;
    name: string | null;
    code: string | null;
  };
}

export function useTeacherAssignments(classId?: string, staffId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["teacher_assignments", profile?.tenant_id, classId, staffId],
    queryFn: async (): Promise<TeacherAssignment[]> => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("staff_class_assignments")
        .select(`
          *,
          staff!inner(
            id,
            profiles!inner(full_name)
          ),
          classes(id, name),
          subjects(id, name, code)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (classId) {
        query = query.eq("class_id", classId);
      }
      if (staffId) {
        query = query.eq("staff_id", staffId);
      }

      const { data, error } = await query;
      if (error) {
        prodConsole.error("Failed to fetch teacher assignments:", error);
        throw error;
      }
      return (data || []) as TeacherAssignment[];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useClassTeachers(classId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_teachers", profile?.tenant_id, classId],
    queryFn: async () => {
      if (!profile?.tenant_id || !classId) return [];

      const { data, error } = await supabase
        .from("staff_class_assignments")
        .select(`
          *,
          staff!inner(
            id,
            designation,
            profiles!inner(full_name)
          )
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("class_id", classId)
        .eq("role", "class_teacher")
        .eq("is_active", true);

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id && !!classId,
  });
}

export function useCreateTeacherAssignment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      staff_id: string;
      class_id: string;
      subject_id?: string | null;
      role: "class_teacher" | "subject_teacher" | "assistant";
      start_date: string;
      end_date?: string | null;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User not authenticated");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "staff");

      // Check if assignment already exists
      const { data: existing } = await supabase
        .from("staff_class_assignments")
        .select("id")
        .eq("tenant_id", profile.tenant_id)
        .eq("staff_id", data.staff_id)
        .eq("class_id", data.class_id)
        .eq("role", data.role)
        .eq("is_active", true)
        .maybeSingle();

      if (existing) {
        throw new Error("This assignment already exists");
      }

      // For class_teacher role, ensure only one per class
      if (data.role === "class_teacher") {
        const { data: existingClassTeacher } = await supabase
          .from("staff_class_assignments")
          .select("id")
          .eq("tenant_id", profile.tenant_id)
          .eq("class_id", data.class_id)
          .eq("role", "class_teacher")
          .eq("is_active", true)
          .maybeSingle();

        if (existingClassTeacher) {
          throw new Error("This class already has a class teacher. Remove the existing one first.");
        }
      }

      const { data: assignment, error } = await supabase
        .from("staff_class_assignments")
        .insert({
          tenant_id: profile.tenant_id,
          staff_id: data.staff_id,
          class_id: data.class_id,
          subject_id: data.subject_id || null,
          role: data.role,
          start_date: data.start_date,
          end_date: data.end_date || null,
          is_active: true,
        })
        .select()
        .single();

      if (error) throw error;

      // Audit log
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_teacher_assignment",
        entity_type: "staff_class_assignment",
        entity_id: assignment.id,
        description: `Assigned ${data.role} to class`,
        metadata: { staff_id: data.staff_id, class_id: data.class_id, role: data.role },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch(err => prodConsole.error("Audit log failed:", err));

      return assignment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher_assignments"] });
      queryClient.invalidateQueries({ queryKey: ["class_teachers"] });
      toast.success("Teacher assignment created");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create assignment");
    },
  });
}

export function useDeleteTeacherAssignment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User not authenticated");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "staff");

      // Soft delete by setting is_active to false
      const { error } = await supabase
        .from("staff_class_assignments")
        .update({
          is_active: false,
          end_date: new Date().toISOString().split("T")[0],
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Audit log
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_teacher_assignment",
        entity_type: "staff_class_assignment",
        entity_id: id,
        description: `Removed teacher assignment`,
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch(err => prodConsole.error("Audit log failed:", err));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher_assignments"] });
      queryClient.invalidateQueries({ queryKey: ["class_teachers"] });
      toast.success("Teacher assignment removed");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to remove assignment");
    },
  });
}
