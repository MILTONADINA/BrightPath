/**
 * Grade Completeness Hooks
 * 
 * Hooks for the CompletenessCheck page
 */

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchTermsForCompleteness,
  fetchClassesForCompleteness,
  fetchSubjectsForCompleteness,
  fetchGradeCompletenessData,
  fetchMissingGrades,
  type AssessmentCompletion,
  type MissingGrade,
} from "@/lib/api/exams";

export type { AssessmentCompletion, MissingGrade };

/**
 * Hook to fetch terms for completeness filter
 */
export function useCompletenessTerms() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["completeness-terms", profile?.tenant_id],
    queryFn: () => fetchTermsForCompleteness(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Hook to fetch classes for completeness filter
 */
export function useCompletenessClasses() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["completeness-classes", profile?.tenant_id],
    queryFn: () => fetchClassesForCompleteness(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Hook to fetch subjects for completeness filter
 */
export function useCompletenessSubjects() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["completeness-subjects", profile?.tenant_id],
    queryFn: () => fetchSubjectsForCompleteness(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Hook to fetch grade completeness data for a term
 */
export function useGradeCompletenessData(termId: string | undefined) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["completeness-data", profile?.tenant_id, termId],
    queryFn: () => fetchGradeCompletenessData(profile!.tenant_id!, termId!),
    enabled: !!profile?.tenant_id && !!termId,
  });
}

/**
 * Get missing grades for an assessment (not a hook - used imperatively)
 */
export async function getMissingGradesForAssessment(
  tenantId: string,
  assessmentId: string,
  subjectId: string,
  classSectionId: string
): Promise<MissingGrade[]> {
  return fetchMissingGrades(tenantId, assessmentId, subjectId, classSectionId);
}
