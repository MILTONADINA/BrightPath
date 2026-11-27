// INV-CONTRACT-006 — the backend is authoritative for how a report card scores
// a subject. `buildCardData` in
// backend/src/academic/report-cards/report-cards.helpers.ts groups a term's
// grades BY SUBJECT and collapses each subject to a WEIGHTED mean of its
// assessments (`Σ percentage × weight / Σ weight`, Decimal, half-up to 2dp),
// then averages those per-subject scores.
//
// This file used to average the raw assessment rows instead: every assessment
// was its own report row and every row counted once. Math 50% at weight 70 plus
// Math 100% at weight 30, alongside English 70%, printed two Math rows and an
// "official" average of 73.3% where the canonical card prints Math 65% and an
// overall of 67.5%. The edge document and the backend PDF for the same student,
// the same term and the same marks disagreed — and the edge one is what the
// parent gets from the portal button (apps/portal/src/pages/parent/
// useReportCardGenerator.ts).
//
// The scoring rule itself now lives once, in
// ../_shared/weighted-subject-average.ts, because the JSON student report
// carried the identical unweighted mean (INV-VERIFY-013).
import {
  summarizeWeightedSubjects,
  type WeightedSubjectScore,
} from "../_shared/weighted-subject-average.ts";

type Embedded<T> = T | T[] | null | undefined;

export interface ReportGradeScore {
  subject_id?: string | null;
  marks_obtained: number | string | null;
  max_marks?: number | string | null;
  percentage?: number | string | null;
  remarks?: string | null;
  subjects?: Embedded<{ name?: string | null }>;
  assessments?: Embedded<{ weight?: number | string | null }>;
}

export type ReportSubjectScore = WeightedSubjectScore;

export interface ReportSummary {
  totalScore: number;
  averagePercentage: number;
  subjects: ReportSubjectScore[];
}

/** PostgREST returns a many-to-one embed as an object, but infers an array. */
function firstEmbedded<T>(value: Embedded<T>): T | null {
  if (Array.isArray(value)) return value.length > 0 ? value[0] : null;
  return value ?? null;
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

/**
 * Collapse a term's grade rows to the canonical per-subject weighted scores and
 * the overall average. `totalScore` stays the raw marks total this surface has
 * always displayed alongside them.
 *
 * The unusable-mark policy is `"zero"`: it matches
 * `new Prisma.Decimal(result.percentage ?? 0)` in the canonical helper and the
 * behaviour this document already had.
 */
export function summarizeGrades(rows: ReportGradeScore[]): ReportSummary {
  let totalScore = 0;
  const { subjects, overallAverage } = summarizeWeightedSubjects(
    rows.map((row) => {
      totalScore += finiteNumber(row.marks_obtained) ?? 0;
      const name = firstEmbedded(row.subjects)?.name;
      return {
        key: row.subject_id ?? name ?? "Unknown",
        name: name || "Unknown",
        percentage: row.percentage,
        marksObtained: row.marks_obtained,
        maxMarks: row.max_marks,
        weight: firstEmbedded(row.assessments)?.weight,
        remark: row.remarks,
      };
    }),
    "zero",
  );

  return { totalScore, averagePercentage: overallAverage, subjects };
}
