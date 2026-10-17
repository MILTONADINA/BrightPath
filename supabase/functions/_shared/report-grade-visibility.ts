interface AssessmentReleaseSource {
  status?: string | null;
}

export interface ReportGradeVisibilitySource {
  verified_at?: unknown;
  assessments?: AssessmentReleaseSource | AssessmentReleaseSource[] | null;
  assessment?: AssessmentReleaseSource | AssessmentReleaseSource[] | null;
}

export type ReportGradePublicationState =
  | "empty"
  | "pending"
  | "partial"
  | "published";

export interface ReportGradeVisibility<T> {
  visibleRows: T[];
  rawCount: number;
  visibleCount: number;
  hiddenCount: number;
  publicationState: ReportGradePublicationState;
  totalsFinal: boolean;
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
  return reportGradeVisibility(rows).visibleRows;
}

/** Keep hidden-row truth without disclosing an unreleased mark. */
export function reportGradeVisibility<T extends ReportGradeVisibilitySource>(
  rows: T[] | null | undefined,
): ReportGradeVisibility<T> {
  const allRows = rows ?? [];
  const visibleRows = allRows.filter((row) =>
    row.verified_at !== null && row.verified_at !== undefined ||
    assessmentIsReleased(row.assessments ?? row.assessment)
  );
  const hiddenCount = allRows.length - visibleRows.length;
  const publicationState: ReportGradePublicationState = allRows.length === 0
    ? "empty"
    : visibleRows.length === 0
    ? "pending"
    : hiddenCount > 0
    ? "partial"
    : "published";
  return {
    visibleRows,
    rawCount: allRows.length,
    visibleCount: visibleRows.length,
    hiddenCount,
    publicationState,
    totalsFinal: hiddenCount === 0,
  };
}
