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

/**
 * INV-CONTRACT-006: there is deliberately NO letter-grade function here.
 *
 * This hook used to export `calculateGrade(percentage)`, a private 12-band
 * ladder ("A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "E")
 * that matched no backend definition and no tenant's
 * `grading_systems.grade_ranges`. The parent dashboard lettered its term
 * average through it, so a child averaging 82% was shown "A-" to the parent
 * while the backend-stamped "B" was shown to the student, on the same marks.
 *
 * Callers that need a letter for an aggregate read the school's own bands
 * (GET /grading/scale/effective via `fetchEffectiveGradeScale`, readable by
 * students and parents) and pass them to `letterFromScale` from
 * `@/lib/grades/letter-from-scale`, which returns null when no scale is
 * configured so the percentage is shown alone.
 */
