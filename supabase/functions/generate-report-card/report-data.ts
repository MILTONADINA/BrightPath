export interface ReportGradeScore {
  marks_obtained: number | string | null;
  max_marks?: number | string | null;
  percentage?: number | string | null;
}

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Supabase resolves read failures; treating null data as [] for an error lies. */
export function requireGrades<T>(data: T[] | null, error: unknown): T[] {
  if (error) throw new Error("Failed to load report-card grades");
  return data ?? [];
}

/** Summaries retain raw points but average comparable 0-100 percentages. */
export function summarizeGrades(rows: ReportGradeScore[]): {
  totalScore: number;
  averagePercentage: number;
} {
  let totalScore = 0;
  let totalPercentage = 0;
  for (const row of rows) {
    const marks = finiteNumber(row.marks_obtained) ?? 0;
    totalScore += marks;
    const storedPercentage = finiteNumber(row.percentage);
    const maxMarks = finiteNumber(row.max_marks);
    totalPercentage += storedPercentage ??
      (maxMarks && maxMarks > 0 ? (marks / maxMarks) * 100 : 0);
  }
  return {
    totalScore,
    averagePercentage: rows.length > 0 ? totalPercentage / rows.length : 0,
  };
}
