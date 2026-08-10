interface AssessmentReleaseSource {
  status?: string | null;
}

export interface ReportGradeVisibilitySource {
  verified_at?: unknown;
  assessments?: AssessmentReleaseSource | AssessmentReleaseSource[] | null;
  assessment?: AssessmentReleaseSource | AssessmentReleaseSource[] | null;
}

function assessmentIsReleased(
  relation:
    | AssessmentReleaseSource
    | AssessmentReleaseSource[]
    | null
    | undefined,
): boolean {
  if (Array.isArray(relation)) {
    return relation.some((assessment) => assessment.status === "released");
  }
  return relation?.status === "released";
}

/** Match the canonical backend report-card publication predicate. */
export function visibleReportGrades<T extends ReportGradeVisibilitySource>(
  rows: T[] | null | undefined,
): T[] {
  return (rows ?? []).filter((row) =>
    row.verified_at !== null && row.verified_at !== undefined ||
    assessmentIsReleased(row.assessments ?? row.assessment)
  );
}
