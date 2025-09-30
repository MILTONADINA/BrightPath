import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Staff = Database["public"]["Tables"]["staff"]["Row"];
type StaffInsert = Database["public"]["Tables"]["staff"]["Insert"];
type StaffUpdate = Database["public"]["Tables"]["staff"]["Update"];

export interface StaffWithDetails extends Staff {
  profiles: {
    full_name: string;
    email: string;
    phone: string | null;
    avatar_url: string | null;
  } | null;
  departments: {
    name: string;
  } | null;
  _count?: {
    courses: number;
    timetable_slots: number;
  };
}

export interface TeacherCourseAssignment {
  id: string;
  staff_id: string;
  course_id: string;
  class_section_id: string;
  is_primary: boolean;
  created_at?: string;
  staff: StaffWithDetails;
  courses: {
    name: string;
    code: string;
  };
  class_sections: {
    name: string;
  };
}

// ============================================================================
// STAFF QUERIES
// ============================================================================

/**
 * Get all staff for a school
 */
export function useStaff(
  departmentId?: string,
  role?: string,
  searchQuery?: string
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff", profile?.school_id, departmentId, role, searchQuery],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      let query = supabase
        .from("staff")
        .select(`
          *,
          profiles!inner(
            full_name,
            email,
            phone,
            avatar_url,
            school_id
          ),
          departments(name)
        `)
        .eq("profiles.school_id", profile.school_id);

      if (departmentId) {
        query = query.eq("department_id", departmentId);
      }

      if (role) {
        query = query.eq("role", role);
      }

      if (searchQuery) {
        query = query.or(
          `profiles.full_name.ilike.%${searchQuery}%,profiles.email.ilike.%${searchQuery}%,employee_id.ilike.%${searchQuery}%`
        );
      }

      const { data, error } = await query.order("profiles.full_name");

      if (error) throw error;

      // Get additional counts for each staff member
      const staffWithCounts = await Promise.all(
        (data || []).map(async (staff) => {
          // Count courses assigned to this teacher
          const { count: coursesCount } = await supabase
            .from("teacher_course_assignments")
            .select("id", { count: "exact", head: true })
            .eq("staff_id", staff.id);

          // Count timetable slots for this teacher
          const { count: slotsCount } = await supabase
            .from("timetable_slots")
            .select("id", { count: "exact", head: true })
            .eq("teacher_id", staff.profile_id);

          return {
            ...staff,
            _count: {
              courses: coursesCount || 0,
              timetable_slots: slotsCount || 0,
            },
          };
        })
      );

      return staffWithCounts as StaffWithDetails[];
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get single staff member
 */
export function useStaffMember(staffId: string) {
  return useQuery({
    queryKey: ["staff_member", staffId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("staff")
        .select(`
          *,
          profiles(
            full_name,
            email,
            phone,
            avatar_url,
            date_of_birth,
            address,
            emergency_contact_name,
            emergency_contact_phone
          ),
          departments(name, description)
        `)
        .eq("id", staffId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!staffId,
  });
}

/**
 * Get staff by role (teachers, admin, etc.)
 */
export function useStaffByRole(role: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff_by_role", profile?.school_id, role],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("staff")
        .select(`
          *,
          profiles!inner(
            full_name,
            email,
            school_id
          )
        `)
        .eq("profiles.school_id", profile.school_id)
        .eq("role", role)
        .order("profiles.full_name");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.school_id && !!role,
  });
}

// ============================================================================
// STAFF MUTATIONS
// ============================================================================

/**
 * Create staff member
 */
export function useCreateStaff() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      staffData,
      profileData,
    }: {
      staffData: Omit<StaffInsert, "profile_id" | "school_id">;
      profileData: {
        full_name: string;
        email: string;
        phone?: string;
        date_of_birth?: string;
        address?: string;
        emergency_contact_name?: string;
        emergency_contact_phone?: string;
      };
    }) => {
      // First create the profile
      const { data: newProfile, error: profileError } = await supabase
        .from("profiles")
        .insert({
          ...profileData,
          school_id: profile?.school_id,
          role: staffData.role,
        })
        .select()
        .single();

      if (profileError) throw profileError;

      // Then create the staff record
      const { data: newStaff, error: staffError } = await supabase
        .from("staff")
        .insert({
          ...staffData,
          profile_id: newProfile.id,
          school_id: profile?.school_id,
        })
        .select()
        .single();

      if (staffError) throw staffError;

      return { staff: newStaff, profile: newProfile };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff_by_role"] });
      toast.success("Staff member created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create staff: ${error.message}`);
    },
  });
}

/**
 * Update staff member
 */
export function useUpdateStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      staffData,
      profileData,
    }: {
      id: string;
      staffData: Partial<StaffUpdate>;
      profileData?: {
        full_name?: string;
        email?: string;
        phone?: string;
        date_of_birth?: string;
        address?: string;
        emergency_contact_name?: string;
        emergency_contact_phone?: string;
      };
    }) => {
      // Update staff record
      if (Object.keys(staffData).length > 0) {
        const { error: staffError } = await supabase
          .from("staff")
          .update(staffData)
          .eq("id", id);

        if (staffError) throw staffError;
      }

      // Update profile if provided
      if (profileData && Object.keys(profileData).length > 0) {
        const { data: staff } = await supabase
          .from("staff")
          .select("profile_id")
          .eq("id", id)
          .single();

        if (staff) {
          const { error: profileError } = await supabase
            .from("profiles")
            .update(profileData)
            .eq("id", staff.profile_id);

          if (profileError) throw profileError;
        }
      }

      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff_member"] });
      queryClient.invalidateQueries({ queryKey: ["staff_by_role"] });
      toast.success("Staff member updated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update staff: ${error.message}`);
    },
  });
}

/**
 * Delete staff member
 */
export function useDeleteStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      // Get profile_id first
      const { data: staff } = await supabase
        .from("staff")
        .select("profile_id")
        .eq("id", id)
        .single();

      if (staff) {
        // Delete staff record
        const { error: staffError } = await supabase
          .from("staff")
          .delete()
          .eq("id", id);

        if (staffError) throw staffError;

        // Delete profile
        const { error: profileError } = await supabase
          .from("profiles")
          .delete()
          .eq("id", staff.profile_id);

        if (profileError) throw profileError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff_by_role"] });
      toast.success("Staff member deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete staff: ${error.message}`);
    },
  });
}

// ============================================================================
// DEPARTMENTS
// ============================================================================

/**
 * Get departments
 */
export function useDepartments() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["departments", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("departments")
        .select("*")
        .eq("school_id", profile.school_id)
        .order("name");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Create department
 */
export function useCreateDepartment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { name: string; description?: string }) => {
      const { data: result, error } = await supabase
        .from("departments")
        .insert({
          ...data,
          school_id: profile?.school_id,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      toast.success("Department created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create department: ${error.message}`);
    },
  });
}

// ============================================================================
// TEACHER COURSE ASSIGNMENTS
// ============================================================================

/**
 * Get teacher course assignments
 */
export function useTeacherAssignments(teacherId?: string) {
  return useQuery({
    queryKey: ["teacher_assignments", teacherId],
    queryFn: async () => {
      let query = supabase
        .from("teacher_course_assignments")
        .select(`
          *,
          staff(profiles(full_name)),
          courses(name, code),
          class_sections(name)
        `);

      if (teacherId) {
        query = query.eq("staff_id", teacherId);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as TeacherCourseAssignment[];
    },
  });
}

/**
 * Create teacher course assignment
 */
export function useCreateTeacherAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      staff_id: string;
      course_id: string;
      class_section_id: string;
      is_primary?: boolean;
    }) => {
      const { data: result, error } = await supabase
        .from("teacher_course_assignments")
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher_assignments"] });
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Teacher assignment created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create assignment: ${error.message}`);
    },
  });
}

/**
 * Delete teacher assignment
 */
export function useDeleteTeacherAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("teacher_course_assignments")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher_assignments"] });
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Assignment deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete assignment: ${error.message}`);
    },
  });
}

// ============================================================================
// STATISTICS
// ============================================================================

/**
 * Get staff statistics
 */
export function useStaffStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff_stats", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Total staff
      const { count: totalStaff } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true })
        .eq("school_id", profile.school_id);

      // Teachers
      const { count: teachers } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true })
        .eq("school_id", profile.school_id)
        .eq("role", "teacher");

      // Admin staff
      const { count: admin } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true })
        .eq("school_id", profile.school_id)
        .eq("role", "admin");

      // Support staff
      const { count: support } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true })
        .eq("school_id", profile.school_id)
        .eq("role", "support");

      return {
        totalStaff: totalStaff || 0,
        teachers: teachers || 0,
        admin: admin || 0,
        support: support || 0,
      };
    },
    enabled: !!profile?.school_id,
  });
}
