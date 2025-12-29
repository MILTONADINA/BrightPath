import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// Hook to get all subjects for a school (for assignment)
export function useAvailableSubjects() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available_subjects", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("subjects")
        .select(`id, name, code, category`)
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });
}

// Alias for backward compatibility
export const useAvailableCourses = useAvailableSubjects;

// Hook to get classes for a school
export function useAvailableClasses() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available_classes", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("classes")
        .select(`
          id,
          name,
          code,
          grade_levels(name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });
}

// Hook to get teacher's assigned subjects via timetable_entries
// teacherId here is the user.id - we need to look up the staff record
export function useTeacherCourses(userId?: string) {
  return useQuery({
    queryKey: ["teacher_subjects", userId],
    queryFn: async () => {
      if (!userId) return [];

      // First, get staff record for this user
      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (staffError || !staffRecord) {
        console.warn("No staff record found for user:", userId);
        return [];
      }

      // Get subjects from timetable_entries
      const { data, error } = await supabase
        .from("timetable_entries")
        .select(`
          subject_id,
          subjects(
            id,
            name,
            code,
            category
          )
        `)
        .eq("teacher_id", staffRecord.id);

      if (error) throw error;

      // Get unique subjects
      const uniqueSubjects = Array.from(
        new Map(
          (data || [])
            .filter((entry): entry is typeof entry & { subjects: NonNullable<typeof entry.subjects> } => 
              entry.subjects !== null
            )
            .map((entry) => [entry.subjects.id, entry.subjects])
        ).values()
      );

      return uniqueSubjects;
    },
    enabled: !!userId,
  });
}

// Alias for backward compatibility
export const useTeacherSubjects = useTeacherCourses;

// Hook to assign subjects to a teacher via timetable_entries
// Note: This requires a timetable to exist first
export function useAssignTeacherCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      userId, // The user ID (not staff ID)
      subjectId, // Subject to assign (formerly courseId)
      classId, // Class to assign (formerly classSectionId)
      timetableId, // Required: parent timetable
    }: {
      userId: string;
      subjectId: string;
      classId: string;
      timetableId?: string;
    }) => {
      if (!userId || !subjectId || !classId) {
        throw new Error("User, subject, and class are required");
      }

      // Get staff record for user
      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (staffError || !staffRecord) {
        throw new Error("No staff record found for user. Please ensure the user has a staff profile.");
      }

      // If no timetable provided, try to find an active one
      let targetTimetableId = timetableId;
      if (!targetTimetableId && profile?.tenant_id) {
        const { data: timetable } = await supabase
          .from("timetables")
          .select("id")
          .eq("tenant_id", profile.tenant_id)
          .eq("is_active", true)
          .maybeSingle();
        
        targetTimetableId = timetable?.id;
      }

      if (!targetTimetableId) {
        throw new Error("No active timetable found. Please create a timetable first.");
      }

      // Create timetable entry
      const { data, error } = await supabase
        .from("timetable_entries")
        .insert({
          tenant_id: profile?.tenant_id,
          timetable_id: targetTimetableId,
          teacher_id: staffRecord.id,
          subject_id: subjectId,
          class_id: classId,
          day_of_week: "monday",
          period_number: 1,
          start_time: "08:00:00",
          end_time: "09:00:00",
          room: null,
        })
        .select()
        .maybeSingle();

      if (error) {
        if (error.code === '23505') {
          throw new Error("Teacher is already assigned to this subject/class/period");
        }
        throw error;
      }

      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["teacher_subjects", variables.userId] });
      toast.success("Subject assigned to teacher. Update schedule in Timetable as needed.");
    },
    onError: (error: Error) => {
      toast.error(`Failed to assign subject: ${error.message}`);
    },
  });
}

// Alias for backward compatibility
export const useAssignTeacherSubject = useAssignTeacherCourse;
