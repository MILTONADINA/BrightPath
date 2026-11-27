import {
  fetchAllStableKeysetRows,
  type StableKeysetPageLoader,
  type StableKeysetRow,
} from "../_shared/paginated-read.ts";

export interface StudentGradeQuery<T> {
  eq(column: string, value: unknown): StudentGradeQuery<T>;
  is(column: string, value: unknown): StudentGradeQuery<T>;
  gt(column: string, value: unknown): StudentGradeQuery<T>;
  lte(column: string, value: unknown): StudentGradeQuery<T>;
  order(
    column: string,
    options: { ascending: boolean },
  ): StudentGradeQuery<T>;
  limit(
    count: number,
  ): PromiseLike<{ data: T[] | null; error: unknown }>;
}

export function studentGradePage<T>(
  open: () => StudentGradeQuery<T>,
  scope: {
    studentId: string;
    tenantId: string;
    termId?: string;
    /**
     * Alias of an `!inner`-embedded assessments relation. When set, the page
     * also requires that embedded assessment to be live (INV-CONTRACT-031):
     * a tombstoned assessment never contributes to a report.
     */
    liveAssessmentEmbed?: string;
  },
) {
  return (
    afterId: string | null,
    createdAtCutoff: string,
    pageSize: number,
  ) => {
    let query = open()
      .eq("student_id", scope.studentId)
      .eq("tenant_id", scope.tenantId)
      .is("deleted_at", null)
      .lte("created_at", createdAtCutoff);
    if (scope.liveAssessmentEmbed) {
      query = query.is(`${scope.liveAssessmentEmbed}.deleted_at`, null);
    }
    if (scope.termId) query = query.eq("term_id", scope.termId);
    if (afterId !== null) query = query.gt("id", afterId);
    return query.order("id", { ascending: true }).limit(pageSize);
  };
}

export function fetchAllStudentGrades<T extends StableKeysetRow>(
  loadPage: StableKeysetPageLoader<T>,
): Promise<T[]> {
  return fetchAllStableKeysetRows(
    loadPage,
    { pageSize: 500, context: "Student-report grade history" },
  );
}
