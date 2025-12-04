import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
      if (!teacherId || !courseId || !classSectionId) {
        throw new Error("Teacher, course, and class are required");
      }

      // Create timetable slot to assign teacher to course
      const { data, error } = await supabase
        .from("timetable_slots")
        .insert({
          teacher_id: teacherId,
          course_id: courseId,
          class_section_id: classSectionId,
          day_of_week: 1, // Monday as default - can be updated in timetable
          start_time: "08:00",
          end_time: "09:00",
          room: null,
        })
        .select()
        .maybeSingle();

      if (error) {
        // Handle duplicate assignment
        if (error.code === '23505') {
          throw new Error("Teacher is already assigned to this course and class");
        }
        throw error;
      }

      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["teacher_courses", variables.teacherId] });
      toast.success("Course assigned to teacher. Update schedule in Timetable as needed.");
    },
    onError: (error: Error) => {
      toast.error(`Failed to assign course: ${error.message}`);
    },
  });
}
