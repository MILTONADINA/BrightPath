import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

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
    queryKey: ["students", profile?.school_id, searchQuery],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      // Build the query with joins
      let query = supabase
        .from("students")
        .select(`
          *,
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
        `)
        .eq("profiles.school_id", profile.school_id)
        .order("admission_number", { ascending: true });

      // Add search filter if provided
      if (searchQuery && searchQuery.trim()) {
        query = query.or(
          `admission_number.ilike.%${searchQuery}%,profiles.full_name.ilike.%${searchQuery}%,guardian_name.ilike.%${searchQuery}%`,
        );
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching students:", error);
        throw error;
      }

      return data as unknown as StudentWithProfile[];
    },
    enabled: !!profile?.school_id,
  });
}

export function useStudent(studentId: string) {
  return useQuery({
    queryKey: ["student", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select(`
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
        `)
        .eq("id", studentId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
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
      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Missing tenant or school information");
      }

      // Step 1: Create profile first
      const profileData = {
        // Note: In production, this should be linked to an auth.users entry
        // For now, we'll create a profile without auth user (demo purposes)
        id: crypto.randomUUID(), // Generate UUID for demo
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        full_name: studentData.full_name,
        email: studentData.email,
        phone: studentData.phone,
        date_of_birth: studentData.date_of_birth,
        gender: studentData.gender,
      };

      const { data: newProfile, error: profileError } = await supabase
        .from("profiles")
        .insert(profileData)
        .select()
        .single();

      if (profileError) {
        console.error("Profile creation error:", profileError);
        throw new Error(`Failed to create profile: ${profileError.message}`);
      }

      // Step 2: Create student record
      const studentRecord = {
        profile_id: newProfile.id,
        admission_number: studentData.admission_number,
        admission_date: studentData.admission_date,
        status: "active" as const,
        guardian_name: studentData.guardian_name,
        guardian_phone: studentData.guardian_phone,
        guardian_email: studentData.guardian_email,
        guardian_relationship: studentData.guardian_relationship,
        medical_info: studentData.medical_info,
      };

      const { data: newStudent, error: studentError } = await supabase
        .from("students")
        .insert(studentRecord)
        .select()
        .single();

      if (studentError) {
        // Rollback: Delete the profile if student creation fails
        await supabase.from("profiles").delete().eq("id", newProfile.id);
        console.error("Student creation error:", studentError);
        throw new Error(`Failed to create student: ${studentError.message}`);
      }

      return { student: newStudent, profile: newProfile };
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

  return useMutation({
    mutationFn: async ({
      studentId,
      status,
    }: {
      studentId: string;
      status: "active" | "suspended" | "graduated" | "withdrawn";
    }) => {
      const { error } = await supabase
        .from("students")
        .update({ status })
        .eq("id", studentId);

      if (error) throw error;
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

  return useMutation({
    mutationFn: async ({ studentId, profileId }: { studentId: string; profileId: string }) => {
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
        .select("id", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id);

      if (totalError) throw totalError;

      // Get active count
      const { count: activeCount, error: activeError } = await supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id)
        .eq("status", "active");

      if (activeError) throw activeError;

      // Get suspended count
      const { count: suspendedCount, error: suspendedError } = await supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id)
        .eq("status", "suspended");

      if (suspendedError) throw suspendedError;

      // Get new students this term (last 3 months)
      const threeMonthsAgo = new Date();
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

      const { count: newCount, error: newError } = await supabase
        .from("students")
        .select("id", { count: "exact", head: true })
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
