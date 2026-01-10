import { useQuery } from "@tanstack/react-query";
import * as gradesApi from "@/lib/api/grades";

// Re-export types from API
export type { StudentStatsResult as StudentStats } from "@/lib/api/grades";

/**
 * Get comprehensive statistics for a student
 * Uses correct schema: marks_obtained/max_marks (not score), class_section_id (not class_id)
 */
export function useStudentStats(studentId: string, classSectionId?: string, termId?: string) {
  return useQuery({
    queryKey: ["student-stats", studentId, classSectionId, termId],
    queryFn: async () => {
      return gradesApi.fetchStudentStats(studentId, classSectionId, termId);
    },
    enabled: !!studentId,
  });
}

// Utility functions are still exported for components that need them directly
export function calculateGrade(percentage: number): string {
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "A-";
  if (percentage >= 75) return "B+";
  if (percentage >= 70) return "B";
  if (percentage >= 65) return "B-";
  if (percentage >= 60) return "C+";
  if (percentage >= 55) return "C";
  if (percentage >= 50) return "C-";
  if (percentage >= 45) return "D+";
  if (percentage >= 40) return "D";
  if (percentage >= 35) return "D-";
  return "E";
}
