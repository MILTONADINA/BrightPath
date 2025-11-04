import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// Hook to get all courses for a school (for assignment)
export function useAvailableCourses() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available_courses", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("courses")
        .select(`
          *,
          programs!inner(
            name,
            school_id
          ),
          departments(
            name,
            code
          )
        `)
        .eq("programs.school_id", profile.school_id)
        .order("name");

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });
}

// Hook to get class sections for a school
export function useAvailableClasses() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available_classes", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("class_sections")
        .select(`
          *,
          programs!inner(
            name,
            school_id
          )
        `)
        .eq("programs.school_id", profile.school_id)
        .order("name");

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });
}

// Hook to get teacher's assigned courses
export function useTeacherCourses(teacherId?: string) {
  return useQuery({
    queryKey: ["teacher_courses", teacherId],
    queryFn: async () => {
      if (!teacherId) return [];

      const { data, error } = await supabase
        .from("timetable_slots")
        .select(`
          course_id,
          courses(
            id,
            name,
            code,
            programs(name),
            departments(name)
          )
        `)
        .eq("teacher_id", teacherId);

      if (error) throw error;

      // Get unique courses
      const uniqueCourses = Array.from(
        new Map(
          data
            .filter((slot) => slot.courses)
            .map((slot) => [slot.courses.id, slot.courses])
        ).values()
      );

      return uniqueCourses;
    },
    enabled: !!teacherId,
  });
}

// Hook to assign courses to a teacher (via timetable_slots)
export function useAssignTeacherCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      teacherId,
      courseId,
      classSectionId,
    }: {
      teacherId: string;
      courseId: string;
      classSectionId: string;
    }) => {
      // This is a placeholder - actual course assignment should be done through timetable
      // For now, we'll just validate the data
      if (!teacherId || !courseId || !classSectionId) {
        throw new Error("Teacher, course, and class are required");
      }

      return { teacherId, courseId, classSectionId };
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["teacher_courses", variables.teacherId] });
      toast.success("Course assignment noted. Set up schedule in Timetable.");
    },
    onError: (error: Error) => {
      toast.error(`Failed to assign course: ${error.message}`);
    },
  });
}
