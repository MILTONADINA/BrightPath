import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Get detailed stats for a department
 */
export function useDepartmentStats(departmentId?: string) {
  return useQuery({
    queryKey: ["department-stats", departmentId],
    queryFn: async () => {
      if (!departmentId) return null;

      // Get staff count
      const { count: staffCount } = await supabase
        .from("staff_departments")
        .select("*", { count: "exact", head: true })
        .eq("department_id", departmentId);

      // Get courses count
      const { count: coursesCount } = await supabase
        .from("courses")
        .select("*", { count: "exact", head: true })
        .eq("department_id", departmentId);

      // Get courses IDs first
      const { data: coursesData } = await supabase
        .from("courses")
        .select("id")
        .eq("department_id", departmentId);

      const courseIds = coursesData?.map(c => c.id) || [];

      // Get active assessments
      let activeAssessments = 0;
      if (courseIds.length > 0) {
        const { count } = await supabase
          .from("assessments")
          .select("*", { count: "exact", head: true })
          .in("course_id", courseIds);
        activeAssessments = count || 0;
      }

      // Get assessment IDs
      let assessmentIds: string[] = [];
      if (courseIds.length > 0) {
        const { data: assessmentsData } = await supabase
          .from("assessments")
          .select("id")
          .in("course_id", courseIds);
        assessmentIds = assessmentsData?.map(a => a.id) || [];
      }

      // Get pending grade verifications (for HOD)
      let pendingGrades = 0;
      if (assessmentIds.length > 0) {
        const { count } = await supabase
          .from("grades")
          .select("*", { count: "exact", head: true })
          .in("assessment_id", assessmentIds);
        pendingGrades = count || 0;
      }

      // Get average pass rate for department
      let gradeData: unknown[] = [];
      if (assessmentIds.length > 0) {
        const { data } = await supabase
          .from("grades")
          .select("score")
          .in("assessment_id", assessmentIds);
        gradeData = data || [];
      }

      let passRate = 0;
      if (gradeData.length > 0) {
        const passingGrades = gradeData.filter((g: any) => (g.score || 0) >= 50).length;
        passRate = Math.round((passingGrades / gradeData.length) * 100);
      }

      return {
        staffCount: staffCount || 0,
        coursesCount: coursesCount || 0,
        activeAssessments,
        pendingGrades,
        passRate,
      };
    },
    enabled: !!departmentId,
  });
}
